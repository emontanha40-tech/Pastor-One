// Somente doubles de fetch. Sem rede, aplicação, banco ou arquivos reais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAssessorClient, ApiError } from '../public/conexao/api.js';
const response=(data,status=200,type='application/json')=>({status,ok:status>=200&&status<300,headers:new Headers({'content-type':type}),json:async()=>data});

test('consultas fechadas usam mesma origem, no-store e nunca shell ou URL externa',async()=>{
  const calls=[];const api=createAssessorClient(async(...args)=>{calls.push(args);return response({});});
  for (const method of ['sessao','igrejas','distrito','fontes']) await api[method]('https://externo.invalid');
  assert.deepEqual(calls.map(c=>c[0]),['/api/v1/eu','/api/v1/igrejas','/api/v1/distrito','/api/v1/fontes']);
  for (const [,options] of calls) {
    assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');
    assert.equal(options.credentials,'same-origin');assert.equal(options.redirect,'error');
    assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.body,undefined);
    assert.equal(options.headers.Authorization,undefined);
  }
  assert.equal(api.request,undefined);assert.ok(Object.isFrozen(api));
});
test('login mantém credenciais sintéticas no corpo, sem query string',async()=>{
  let call;const api=createAssessorClient(async(...args)=>{call=args;return response({ok:true});});
  await api.entrar(' exemplo ','senha-ficticia','123456');
  assert.equal(call[0],'/api/v1/entrar');assert.equal(call[1].method,'POST');
  assert.deepEqual(JSON.parse(call[1].body),{usuario:'exemplo',senha:'senha-ficticia',codigo:'123456'});
});
test('entrada inválida não executa requisição',async()=>{
  let calls=0;const api=createAssessorClient(async()=>{calls++;return response({});});
  for (const values of [['','ficticia','123456'],['exemplo','','123456'],['exemplo','ficticia','abc'],['exemplo','ficticia',123456]]) {
    await assert.rejects(api.entrar(...values),e=>e instanceof ApiError&&e.code==='entrada');
  }
  assert.equal(calls,0);
});
for (const [status,code] of [[401,'sessao'],[403,'negado'],[503,'indisponivel'],[500,'falha']]) {
  test(`HTTP ${status} produz erro seguro sem ler corpo sensível`,async()=>{
    let reads=0;const res=response({},status);res.json=async()=>{reads++;throw new Error('SEGREDO_FICTICIO');};
    const api=createAssessorClient(async()=>res);
    await assert.rejects(api.sessao(),e=>e.code===code&&!e.message.includes('SEGREDO'));
    assert.equal(reads,0);
  });
}
test('HTML de login ou proxy não é interpretado como JSON',async()=>{
  const api=createAssessorClient(async()=>response('<html>ficticio</html>',200,'text/html'));
  await assert.rejects(api.sessao(),e=>e.code==='resposta');
});
test('JSON inválido não expõe detalhes da exceção',async()=>{
  const res=response({});res.json=async()=>{throw new Error('SEGREDO_FICTICIO');};
  await assert.rejects(createAssessorClient(async()=>res).sessao(),e=>e.code==='resposta'&&!e.message.includes('SEGREDO'));
});
test('exceções de rede não expõem URL, mensagens ou causas',async()=>{
  const api=createAssessorClient(async()=>{throw new Error('https://privado.invalid/?token=FICTICIO');});
  await assert.rejects(api.sessao(),e=>e.code==='rede'&&!e.message.includes('privado')&&!e.cause);
});
test('requisição com timeout é abortada e convertida em erro seguro',async()=>{
  let aborted=false;
  const api=createAssessorClient((_url,{signal})=>new Promise((_resolve,reject)=>{
    signal.addEventListener('abort',()=>{aborted=true;reject(new Error('FICTICIO'));},{once:true});
  }),5);
  await assert.rejects(api.sessao(),e=>e.code==='rede');assert.equal(aborted,true);
});
test('zero e lista vazia são preservados; null e valores primitivos são recusados',async()=>{
  assert.deepEqual(await createAssessorClient(async()=>response([])).igrejas(),[]);
  assert.deepEqual(await createAssessorClient(async()=>response({membros:0})).distrito(),{membros:0});
  for (const value of [null,'texto',42]) await assert.rejects(createAssessorClient(async()=>response(value)).sessao(),e=>e.code==='resposta');
});
test('saída usa exclusivamente o endpoint de encerramento de sessão',async()=>{
  let call;const api=createAssessorClient(async(...args)=>{call=args;return response({ok:true});});
  await api.sair();assert.equal(call[0],'/api/v1/sair');assert.equal(call[1].method,'POST');assert.equal(call[1].body,'{}');
});

// ---- Seções ligadas ao Meu Assessor (15/11/2026): lista fechada, área restrita, código e PDF ----
test('rotas fora da lista fechada são recusadas antes de qualquer requisição',async()=>{
  let calls=0;const api=createAssessorClient(async()=>{calls++;return response({});});
  for (const p of ['/membros/pessoa','/visitas/1/detalhes','/escola-sabatina/reclassificar','/escola-sabatina/pessoa','/../eu','/nomeacoes/x']) {
    await assert.rejects(api.ler(p),e=>e.code==='entrada',p);
  }
  await assert.rejects(api.ler('/membros',{nome:'Fulano de Tal'}),e=>e.code==='entrada');   // espaço/nome na URL: não
  assert.equal(calls,0);
});
test('leituras da lista passam com parâmetros simples na URL',async()=>{
  const urls=[];const api=createAssessorClient(async(u)=>{urls.push(u);return response({});});
  await api.ler('/nomeacoes/12');await api.ler('/planejamento/itinerario',{ano:2026,igreja_id:3});await api.ler('/fidelidade',{tipo:'dizimo'});
  assert.deepEqual(urls,['/api/v1/nomeacoes/12','/api/v1/planejamento/itinerario?ano=2026&igreja_id=3','/api/v1/fidelidade?tipo=dizimo']);
});
test('403 em rota 🔒 vira pedido de código, sem ler o corpo; em outras, recusa',async()=>{
  let reads=0;const res=response({},403);res.json=async()=>{reads++;return {};};
  const api=createAssessorClient(async()=>res);
  await assert.rejects(api.ler('/fidelidade'),e=>e.code==='restrito');
  await assert.rejects(api.ler('/financas/mes'),e=>e.code==='restrito');
  await assert.rejects(api.ler('/distrito'),e=>e.code==='negado');
  assert.equal(reads,0);
});
test('código errado NÃO derruba a sessão (401 do /confirmar vira "codigo")',async()=>{
  let call;const api=createAssessorClient(async(...a)=>{call=a;return response({},401);});
  await assert.rejects(api.confirmar('123456'),e=>e.code==='codigo');
  assert.equal(call[0],'/api/v1/confirmar');assert.deepEqual(JSON.parse(call[1].body),{codigo:'123456'});
  await assert.rejects(api.confirmar('12a456'),e=>e.code==='entrada');
});
test('perguntas aos agentes vão no corpo; nome de pessoa nunca na URL',async()=>{
  const calls=[];const api=createAssessorClient(async(...a)=>{calls.push(a);return response({resposta:'ok'});});
  await api.secretario('Grupo pode ter ancião?');await api.planejador('Plano 2027',[['pastor','a'.repeat(5000)],['assessor','b']]);
  await api.fidelidadePessoa('Pessoa Ficticia','dizimo');
  assert.deepEqual(calls.map(c=>c[0]),['/api/v1/secretario','/api/v1/planejador','/api/v1/fidelidade/pessoa']);
  assert.ok(calls.every(c=>c[1].method==='POST'&&c[1].body.length<8192));
  assert.equal(JSON.parse(calls[1][1].body).historico[0][1].length,700);
  assert.deepEqual(JSON.parse(calls[2][1].body),{nome:'Pessoa Ficticia',tipo:'dizimo'});
});
test('PDF só de rota .pdf da lista e só com tipo application/pdf',async()=>{
  const ok={status:200,ok:true,headers:new Headers({'content-type':'application/pdf','content-disposition':'attachment; filename="relacao-oficiais.pdf"'}),blob:async()=>'PDF'};
  const api=createAssessorClient(async()=>ok);
  assert.deepEqual(await api.pdf('/relatorios/nomeacoes/3.pdf'),{blob:'PDF',nome:'relacao-oficiais.pdf'});
  await assert.rejects(api.pdf('/distrito'),e=>e.code==='entrada');
  const html=createAssessorClient(async()=>response('<html>',200,'text/html'));
  await assert.rejects(html.pdf('/relatorios/distrito.pdf'),e=>e.code==='resposta');
});
test('404 de seção ainda não publicada no backend vira aviso claro (sem detalhes)',async()=>{
  const api=createAssessorClient(async()=>response({detail:'interno'},404));
  await assert.rejects(api.ler('/comissao-intencional/1'),e=>e.code==='ausente'&&!e.message.includes('interno'));
});
test('áudio e comandos: rotas próprias, token validado, nada vai sem o formato certo',async()=>{
  const calls=[];const api=createAssessorClient(async(...a)=>{calls.push(a);return response({ok:true});});
  await api.transcrever('A'.repeat(200),'mp4');await api.comando('marcar visita sexta');await api.confirmarComando('abcdefghijklmnop','nao');
  assert.deepEqual(calls.map(c=>c[0]),['/api/v1/transcrever','/api/v1/comando','/api/v1/comando/confirmar']);
  assert.deepEqual(JSON.parse(calls[2][1].body),{token:'abcdefghijklmnop',resposta:'nao'});
  await assert.rejects(api.transcrever('A'.repeat(200),'exe'),e=>e.code==='entrada');
  await assert.rejects(api.confirmarComando('token com espaço','sim'),e=>e.code==='entrada');
  await assert.rejects(api.confirmarComando('abcdefghijklmnop','talvez'),e=>e.code==='entrada');
  assert.equal(calls.length,3);
});
