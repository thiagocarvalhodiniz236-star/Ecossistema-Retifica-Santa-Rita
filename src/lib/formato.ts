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

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export const hojeEmSaoPaulo = (agora = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO }).format(agora);

/** Datas sem hora ("2026-12-30") não passam por fuso horário. */
export const formatarDia = (iso: string) => iso.split('-').reverse().join('/');

export function formatarReais(centavos: number) {
  const inteiro = String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `R$ ${inteiro},${String(centavos % 100).padStart(2, '0')}`;
}

export const soDigitos = (t: string) => t.replace(/\D/g, '');

export const formatarCnpj = (t: string) => t.replace(/^(\w{2})(\w{3})(\w{3})(\w{4})(\d{2})$/, '$1.$2.$3/$4-$5');
export const formatarCpf = (t: string) => t.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
export const formatarDocumento = (t: string) => (t.length === 11 ? formatarCpf(t) : formatarCnpj(t));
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

export function cpfValido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(.)\1+$/.test(cpf)) return false;
  const digito = (n: number) => {
    const soma = [...cpf.slice(0, n)].reduce((s, c, i) => s + Number(c) * (n + 1 - i), 0);
    return ((soma * 10) % 11) % 10;
  };
  return cpf.endsWith(`${digito(9)}${digito(10)}`);
}
