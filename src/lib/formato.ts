const FUSO = 'America/Sao_Paulo';
const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hour12: false });

export const formatarData = (d: string | Date) => dia.format(new Date(d));
export const formatarHora = (d: string | Date) => hora.format(new Date(d)).replace(':', 'h');

/** "hoje, 14h32", "ontem, 9h05" ou "28/12/2026, 14h32". */
export function formatarQuando(d: string | Date, agora = new Date()) {
  const data = formatarData(d);
  const ontem = formatarData(new Date(agora.getTime() - 86_400_000));
  const nome = data === formatarData(agora) ? 'hoje' : data === ontem ? 'ontem' : data;
  return `${nome}, ${formatarHora(d)}`;
}

export const soDigitos = (t: string) => t.replace(/\D/g, '');

export const formatarCnpj = (t: string) => t.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\d{2})$/, '$1.$2.$3/$4-$5');
export const formatarCep = (t: string) => t.replace(/^(\d{5})(\d{3})$/, '$1-$2');

/** Confere os dois dígitos do CNPJ, inclusive no formato novo, com letras. */
export function cnpjValido(cnpj: string) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false;
  const digito = (base: string) => {
    let peso = 2;
    let soma = 0;
    for (const c of [...base].reverse()) {
      soma += (c.charCodeAt(0) - 48) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = digito(cnpj.slice(0, 12));
  return cnpj.endsWith(`${d1}${digito(cnpj.slice(0, 12) + d1)}`);
}
