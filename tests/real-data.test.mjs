// Modo real: conversão das respostas do Meu Assessor para as telas. Só dados SINTÉTICOS, sem rede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewModel, loadReal, missingNote, dayLabel } from '../public/demo/real-data.js';

const distrito = { igrejas: [
  { id: 1, nome: 'Igreja Sintética Norte', membros: 120, no_c1s1: true, c1s1_pontos: 71 },
  { id: 2, nome: 'Igreja Sintética Sul', membros: 80, no_c1s1: false, c1s1_pontos: null },
] };
const parts = {
  eu: { usuario: 'dono-teste', demo: false }, distrito,
  aniversarios: { hoje: '2026-11-14', aniversariantes: [{ nome: 'Pessoa Teste', igreja: 'Igreja Sintética Norte', data: '2026-11-14', idade: 30 }] },
  semVisita: { pessoas: [{ nome: 'Membro Teste', igreja: 'Igreja Sintética Sul', ultima: null, dias: null }] },
  visitas: { total: 3, por_igreja: [{ igreja: 'Igreja Sintética Norte', total: 3 }] },
  agenda: { agenda: { dias: [{ data: '2026-11-14', eventos: [{ titulo: 'Culto teste', inicio: '2026-11-14T19:30:00-03:00', fim: '', dia_inteiro: false, calendario: 'Igreja' }] }] } },
  alertas: { alertas: [{ igreja: 'Igreja Sintética Sul', tipo: 'leitura' }], tipos: [] },
};

test('igrejas, membros e indicador vêm da API; sem C1S1 vira null (a tela mostra —), nunca um número inventado', () => {
  const vm = viewModel(parts, '2026-11-14');
  assert.deepEqual(vm.churches, ['Igreja Sintética Norte', 'Igreja Sintética Sul']);
  assert.equal(vm.members, 200);
  assert.equal(vm.district[0].indicator, 71);
  assert.equal(vm.district[1].indicator, null);
  assert.equal(vm.district[0].status, 'Em dia');
  assert.equal(vm.district[1].status, 'Acompanhar');           // situação = alertas do próprio Meu Assessor
  assert.equal(vm.district[0].visits, 3);
  assert.equal(vm.visitsMonth, 3);
});

test('aniversários, agenda de hoje e membros sem visita no formato das telas', () => {
  const vm = viewModel(parts, '2026-11-14');
  assert.deepEqual(vm.birthdays, [{ label: 'Pessoa Teste', church: 'Igreja Sintética Norte', day: '14', month: 'NOV', today: true }]);
  assert.equal(vm.events[0].title, 'Culto teste');
  assert.equal(vm.events[0].time, '19:30');
  assert.equal(vm.visitCards[0].description, 'Sem visita registrada.');
  assert.deepEqual(vm.missing, []);
});

test('fonte que falhou vira "sem dados" com o nome da fonte (nada é preenchido por exemplo)', () => {
  const vm = viewModel({ eu: parts.eu, distrito, aniversarios: null, semVisita: null, visitas: null, agenda: null, alertas: null }, '2026-11-14');
  assert.deepEqual(vm.birthdays, []);
  assert.deepEqual(vm.events, []);
  assert.equal(vm.visitsMonth, null);
  assert.equal(vm.district[0].status, 'Sem dados');
  assert.match(missingNote(vm.missing), /aniversários, membros sem visita, visitas, agenda, alertas/);
});

test('loadReal: sessão e distrito obrigatórios; o resto tolera falha', async () => {
  const ok = (v) => () => Promise.resolve(v);
  const fail = () => Promise.reject(new Error('x'));
  const client = { sessao: ok(parts.eu), distrito: ok(distrito), aniversarios: fail, semVisita: ok(parts.semVisita),
    visitas: ok(parts.visitas), agenda: (a, b) => (a === b ? Promise.resolve(parts.agenda) : fail()), alertas: ok(parts.alertas) };
  const vm = await loadReal(client, '2026-11-14');
  assert.deepEqual(vm.missing, ['aniversarios']);
  await assert.rejects(loadReal({ ...client, sessao: fail }, '2026-11-14'));
});

test('rótulo do dia em português', () => {
  assert.equal(dayLabel('2026-11-14'), 'SÁBADO, 14 NOV');
});
