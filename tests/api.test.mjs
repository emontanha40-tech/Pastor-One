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
