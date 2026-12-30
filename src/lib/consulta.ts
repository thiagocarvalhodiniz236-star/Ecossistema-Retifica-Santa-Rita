// Busca, filtros, ordem e página ficam no endereço, para compartilhar e voltar.
export type Parametros = Record<string, string | string[] | undefined>;
export const POR_PAGINA = 10;

const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';

export function lerPagina(p: Parametros) {
  const n = Number.parseInt(texto(p.pagina), 10);
  return n > 0 && n < 100_000 ? n : 1;
}

export const lerOpcao = <T extends string>(p: Parametros, chave: string, opcoes: readonly T[]): T | '' =>
  opcoes.find((o) => o === texto(p[chave])) ?? '';

/** Mesma regra de interno.normalizar no banco, com os curingas do LIKE neutralizados. */
export const lerBusca = (p: Parametros) =>
  texto(p.busca).slice(0, 80).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\\%_]/g, '\\$&');

export function lerData(p: Parametros, chave: string) {
  const v = texto(p[chave]);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '';
}

export function lerOrdem<T extends string>(p: Parametros, colunas: readonly T[], padrao: T) {
  const bruto = texto(p.ordem);
  const desce = bruto.startsWith('-');
  const coluna = colunas.find((c) => c === (desce ? bruto.slice(1) : bruto));
  return coluna ? { coluna, sobe: !desce } : { coluna: padrao, sobe: true };
}

export const faixa = (pagina: number, porPagina = POR_PAGINA) =>
  [(pagina - 1) * porPagina, pagina * porPagina - 1] as const;

/** Só caminhos deste sistema. Evita que um link leve a pessoa para outro site depois do login. */
export function destinoSeguro(destino: string | string[] | undefined) {
  const d = texto(destino);
  return /^\/(?![/\\])[^\\\s]*$/.test(d) && !/^\/(entrar|sair)\b/.test(d) ? d : '/';
}
