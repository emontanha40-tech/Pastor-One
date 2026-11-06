// Configuração de apresentação da demonstração. Não representa uma sessão autenticada.
// A integração futura deverá fornecer district.name a partir do cadastro autorizado.
// Não consultar serviços nem inferir um distrito quando esse cadastro estiver ausente.
export const demoPastorProfile = Object.freeze({
  district: Object.freeze({ name: 'Cornélio Procópio' }),
});

export function districtHeading(profile) {
  const name = profile?.district?.name;
  return typeof name === 'string' && name.trim() ? `Distrito ${name.trim()}` : 'Meu distrito';
}
