// Palavras e números do recibo. A tela, o papel e o PDF usam exatamente estes textos.
import { formatarDocumento, formatarReais } from '@/lib/formato';

export const PAGAMENTOS = [
  { valor: 'dinheiro', nome: 'Dinheiro', frase: 'dinheiro' },
  { valor: 'pix', nome: 'PIX', frase: 'PIX' },
  { valor: 'cartao_debito', nome: 'Cartão de débito', frase: 'cartão de débito' },
  { valor: 'cartao_credito', nome: 'Cartão de crédito', frase: 'cartão de crédito' },
  { valor: 'transferencia', nome: 'Transferência bancária', frase: 'transferência bancária' },
  { valor: 'cheque', nome: 'Cheque', frase: 'cheque' },
  { valor: 'outros', nome: 'Outros', frase: 'outra forma de pagamento' },
] as const;
export type TipoDePagamento = (typeof PAGAMENTOS)[number]['valor'];

export const MAXIMO_CENTAVOS = 99_999_999_999;
export const nomeDoPagamento = (t: string) => PAGAMENTOS.find((p) => p.valor === t)?.nome ?? t;
export const formatarNumero = (n: number | string) => String(n).padStart(6, '0');

/** Só os números digitados contam, como em caixa eletrônico: 150000 vira R$ 1.500,00. */
export const digitosParaCentavos = (t: string) => Math.min(Number(t.replace(/\D/g, '').slice(0, 11) || 0), MAXIMO_CENTAVOS);

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeDoMes = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1]!;
export function dataPorExtenso(iso: string) {
  const dia = Number(iso.slice(8, 10));
  return `${dia === 1 ? '1º' : dia} de ${nomeDoMes(iso)} de ${iso.slice(0, 4)}`;
}

const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function grupoPorExtenso(n: number) {
  if (n === 100) return 'cem';
  const resto = n % 100;
  const partes = [CENTENAS[Math.floor(n / 100)]];
  if (resto >= 20) partes.push(DEZENAS[Math.floor(resto / 10)], UNIDADES[resto % 10]);
  else partes.push(UNIDADES[resto]);
  return partes.filter(Boolean).join(' e ');
}

// O "e" liga o último grupo só quando ele é menor que 100 ou centena exata: "mil e cem", "mil, cento e dez".
const ligacao = (grupo: number) => (grupo < 100 || grupo % 100 === 0 ? ' e ' : ', ');

function inteiroPorExtenso(v: number) {
  const milhoes = Math.floor(v / 1_000_000);
  const milhares = Math.floor(v / 1000) % 1000;
  const unidades = v % 1000;
  let texto = milhoes ? `${grupoPorExtenso(milhoes)} ${milhoes === 1 ? 'milhão' : 'milhões'}` : '';
  if (milhares) texto += (texto && (unidades ? ', ' : ligacao(milhares))) + `${grupoPorExtenso(milhares)} mil`;
  if (unidades) texto += (texto && ligacao(unidades)) + grupoPorExtenso(unidades);
  return texto;
}

export function valorPorExtenso(centavos: number) {
  if (!centavos) return 'zero real';
  const reais = Math.floor(centavos / 100);
  const resto = centavos % 100;
  const partes: string[] = [];
  if (reais) partes.push(`${inteiroPorExtenso(reais)} ${reais === 1 ? 'real' : reais % 1_000_000 === 0 ? 'de reais' : 'reais'}`);
  if (resto) partes.push(`${grupoPorExtenso(resto)} ${resto === 1 ? 'centavo' : 'centavos'}`);
  return partes.join(' e ');
}

export type Empresa = {
  nome_fantasia: string;
  razao_social: string;
  cnpj: string;
  inscricao_estadual: string;
  ramo: string;
  endereco: string;
  cidade: string;
  estado: string;
  cep: string;
  telefone: string;
  whatsapp: string;
  email: string;
};
export type DadosDoRecibo = {
  nome: string;
  documento: string;
  valor_centavos: number;
  data_recebimento: string;
  os: string;
  tipo_pagamento: string;
  descricao: string;
  observacoes: string;
};
/** O que o papel precisa saber. Sem número e sem emissão, é a prévia. */
export type ReciboNoPapel = DadosDoRecibo & {
  numero: number | null;
  empresa: Empresa;
  situacao: string;
  emitido_em: string | null;
  emitido_por_nome: string;
  cancelado_em: string | null;
  justificativa: string | null;
  substitui: number | null;
  substituido_por: number | null;
};
export type AjustesDoPapel = { margem_mm: number; mostrar_logo: boolean; texto_rodape: string };

export type Trecho = { texto: string; forte?: boolean };
const LACUNA = '__________';

/** Sem descrição, o texto é o mesmo do sistema anterior. */
export function trechosDoRecibo(r: Omit<DadosDoRecibo, 'data_recebimento' | 'observacoes'>): Trecho[] {
  const forte = (texto: string): Trecho => ({ texto, forte: true });
  const t: Trecho[] = [{ texto: 'Recebemos de ' }, forte(r.nome || LACUNA)];
  if (r.documento) t.push({ texto: `, ${r.documento.length === 11 ? 'CPF' : 'CNPJ'} nº ${formatarDocumento(r.documento)},` });
  t.push({ texto: ' a importância de ' }, forte(`${formatarReais(r.valor_centavos).replace(' ', '\u00a0')} (${valorPorExtenso(r.valor_centavos)})`));
  const descricao = r.descricao.replace(/[\s.]+$/, '');
  if (descricao) {
    t.push({ texto: ', referente a ' }, forte(descricao));
    if (r.os) t.push({ texto: ' (Ordem de Serviço nº ' }, forte(r.os), { texto: ')' });
    t.push({ texto: ', com pagamento por meio de ' });
  } else if (r.os) {
    t.push({ texto: ', referente ao pagamento vinculado à Ordem de Serviço nº ' }, forte(r.os), { texto: ', recebido por meio de ' });
  } else {
    t.push({ texto: ', referente ao pagamento recebido por meio de ' });
  }
  t.push(forte(PAGAMENTOS.find((p) => p.valor === r.tipo_pagamento)?.frase ?? LACUNA), { texto: '.' });
  return t;
}

export const nomeLegal = (e: Empresa) => e.razao_social || e.nome_fantasia;
export const declaracao = (e: Empresa) =>
  `Declaramos, para os devidos fins, que o valor acima descrito foi efetivamente recebido por ${nomeLegal(e)}.`;

const juntar = (...partes: string[]) => partes.filter(Boolean).join('  ·  ');
const rotular = (rotulo: string, valor: string) => (valor ? `${rotulo}: ${valor}` : '');
const cidadeEstado = (e: Empresa) => [e.cidade, e.estado].filter(Boolean).join(' – ');

/** Linhas do cabeçalho, sem as que a empresa não preencheu. */
export const linhasDaEmpresa = (e: Empresa) =>
  [
    juntar(rotular('CNPJ', formatarDocumento(e.cnpj)), rotular('Inscrição Estadual', e.inscricao_estadual)),
    juntar(e.endereco, cidadeEstado(e), e.cep && `CEP ${e.cep.replace(/^(\d{5})/, '$1-')}`),
    juntar(rotular('Telefone', e.telefone), rotular('Celular', e.whatsapp), e.email),
    e.ramo,
  ].filter(Boolean);

export const localEData = (e: Empresa, iso: string) => `${[cidadeEstado(e), dataPorExtenso(iso)].filter(Boolean).join(', ')}.`;

/** A 2ª via é marcada nas impressões feitas depois da emissão. */
export const ehSegundaVia = (impressoes: number, original: boolean) => impressoes > 0 && !original;

/** Letra do corpo, em pontos: textos longos diminuem para tudo caber em uma folha. */
export function tamanhoDoCorpo(r: ReciboNoPapel) {
  const letras = r.nome.length + r.descricao.length + r.observacoes.length + (r.justificativa?.length ?? 0);
  return letras <= 260 ? 13.5 : letras <= 520 ? 12 : letras <= 800 ? 10.5 : 9.5;
}
/** Valores a partir de R$ 1 milhão usam letra menor para caber em uma linha. */
export const tamanhoDoValor = (centavos: number) => (centavos >= 100_000_000 ? 18 : 22);

const MM = 72 / 25.4;
const ESCALAS = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7];
/**
 * Textos longos com margens largas passariam de uma folha. Estima a altura do conteúdo e devolve a maior
 * escala que cabe. Fica em 1 nos recibos comuns; a folha e a margem nunca mudam. Usada na tela e no PDF.
 */
export function escalaDoPapel(r: ReciboNoPapel, ajustes: AjustesDoPapel, comLogo: boolean) {
  const e = r.empresa;
  const corpo = tamanhoDoCorpo(r);
  const linhas = (texto: string, letra: number, largura: number) => Math.ceil((texto.length * letra * 0.54) / largura);
  const altura = (largura: number) => {
    const doTexto = largura - (comLogo ? 40 * MM : 0);
    const empresa = linhas(e.nome_fantasia, 25, doTexto) * 25 + [e.razao_social, ...linhasDaEmpresa(e)].reduce((t, l) => t + linhas(l, 9.5, doTexto) * 13.5, 3);
    const caixa = (texto: string) => (texto ? linhas(texto, 10, largura - 7 * MM) * 14 + 9.8 * MM : 0);
    const frase = trechosDoRecibo(r).map((t) => t.texto).join('');
    return (
      Math.max(comLogo ? 33 * MM : 0, empresa) + 27.7 * MM +
      8 * MM + Math.max(19 * MM, 9 * MM + 10 + linhas(r.os, 12, largura * 0.26 - 9 * MM) * 15) +
      13.5 * MM + (linhas(frase, corpo, largura) + linhas(declaracao(e), corpo, largura)) * corpo * 1.6 +
      caixa(r.observacoes && `Observações: ${r.observacoes}`) + (r.substitui ? caixa('Este recibo substitui o recibo nº 000000, cancelado.') : 0) +
      (r.cancelado_em ? caixa(`Recibo cancelado em 00/00/0000 às 00h00. Justificativa: ${r.justificativa} Substituído pelo recibo nº 000000.`) : 0) +
      4 * MM + linhas(localEData(e, r.data_recebimento), 12, largura) * 17 + 40 * MM +
      9 * MM + Math.max(1, linhas(ajustes.texto_rodape, 8.5, largura * 0.33), linhas(r.emitido_por_nome, 8.5, largura * 0.44) + 1) * 12
    );
  };
  const m = 2 * ajustes.margem_mm;
  return ESCALAS.find((x) => altura(((210 - m) * MM) / x) <= ((296 - m) * MM) / x) ?? 0.65;
}
