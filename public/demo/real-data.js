// Modo REAL do Pastor One: converte as respostas do Meu Assessor (/api/v1, as mesmas do WhatsApp) no formato
// que as telas do visual moderno já usam. Não guarda nada (sem storage, sem cache), não registra respostas e não
// inventa números: o que faltar aparece como "sem dados", com a fonte ausente indicada.
export const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const DIAS = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];

export function todayIso(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return `${DIAS[d.getDay()]}, ${iso.slice(8, 10)} ${MESES[d.getMonth()]}`;
}

const list = (v) => (Array.isArray(v) ? v : []);
const text = (v) => (v == null ? '' : String(v));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

/** Respostas da API -> modelo das telas. `parts` traz cada resposta (ou null quando aquela fonte falhou). */
export function viewModel(parts, today = todayIso()) {
  const { eu, distrito, aniversarios, semVisita, visitas, agenda, alertas } = parts;
  const igrejas = list(distrito?.igrejas);
  const visitasPorIgreja = new Map(list(visitas?.por_igreja).map((p) => [text(p.igreja), num(p.total) ?? 0]));
  const comAlerta = new Set(list(alertas?.alertas).map((a) => text(a.igreja)).filter(Boolean));
  const churches = igrejas.map((i) => text(i.nome)).filter(Boolean);
  const district = igrejas.map((i) => {
    const pontos = i.no_c1s1 ? num(i.c1s1_pontos) : null;
    return {
      name: text(i.nome), members: num(i.membros) ?? 0, visits: visitas ? (visitasPorIgreja.get(text(i.nome)) ?? 0) : null,
      indicator: pontos, delta: '', status: alertas ? (comAlerta.has(text(i.nome)) ? 'Acompanhar' : 'Em dia') : 'Sem dados',
    };
  });
  const birthdays = list(aniversarios?.aniversariantes).filter((a) => /^\d{4}-\d{2}-\d{2}/.test(text(a.data))).map((a) => ({
    label: text(a.nome), church: text(a.igreja), day: text(a.data).slice(8, 10),
    month: MESES[Number(text(a.data).slice(5, 7)) - 1] || '', today: text(a.data).slice(0, 10) === (text(aniversarios.hoje) || today),
  }));
  let next = 1;
  const events = list(agenda?.agenda?.dias).flatMap((dia) => list(dia.eventos).map((e) => ({
    id: next++, title: text(e.titulo).slice(0, 120), date: text(dia.data).slice(0, 10) || today,
    time: e.dia_inteiro ? 'Dia todo' : text(e.inicio).slice(11, 16), church: text(e.calendario).slice(0, 60),
    done: false, kind: 'calendar',
  })));
  const visitCards = list(semVisita?.pessoas).slice(0, 9).map((p, i) => ({
    id: i + 1, title: text(p.nome), church: text(p.igreja),
    description: p.ultima ? `Última visita há ${num(p.dias) ?? '?'} dias.` : 'Sem visita registrada.', status: 'pendente',
  }));
  const missing = Object.entries({ aniversarios, semVisita, visitas, agenda, alertas }).filter(([, v]) => v == null).map(([k]) => k);
  return {
    usuario: text(eu?.usuario), demoBackend: Boolean(eu?.demo), today, churches, district, birthdays, events, visitCards,
    visitsMonth: visitas ? (num(visitas.total) ?? 0) : null, members: district.reduce((s, c) => s + c.members, 0),
    districtName: text(distrito?.distrito || distrito?.nome_distrito || ''), missing,
  };
}

/** Busca tudo de uma vez. Sessão e distrito são obrigatórios; o resto, se falhar, vira "sem dados". */
export async function loadReal(client, today = todayIso()) {
  const [eu, distrito] = await Promise.all([client.sessao(), client.distrito()]);
  const optional = await Promise.allSettled([client.aniversarios(), client.semVisita(), client.visitas(),
    client.agenda(today, today), client.alertas()]);
  const [aniversarios, semVisita, visitas, agenda, alertas] = optional.map((r) => (r.status === 'fulfilled' ? r.value : null));
  return viewModel({ eu, distrito, aniversarios, semVisita, visitas, agenda, alertas }, today);
}

const NOMES_FONTE = { aniversarios: 'aniversários', semVisita: 'membros sem visita', visitas: 'visitas', agenda: 'agenda', alertas: 'alertas' };
export const missingNote = (missing) => (missing.length ? `Sem dados agora: ${missing.map((k) => NOMES_FONTE[k] || k).join(', ')}.` : '');
