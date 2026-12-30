import type { Json } from '@/lib/supabase/banco.types';
import { formatarCep, formatarCnpj, formatarReais } from '@/lib/formato';
import { ROTULOS } from '@/modulos/empresa/esquema';
import { formatarNumero, nomeDoPagamento } from '@/modulos/recibos/texto';
import { nomeDoPapel } from '@/modulos/usuarios/esquema';

export type Atividade = {
  id: number;
  quando: string;
  usuario_id: string | null;
  usuario_nome: string;
  tabela: string;
  registro_id: string;
  registro_rotulo: string;
  operacao: string;
  antes: Json;
  depois: Json;
};
export type Mudanca = { rotulo: string; antes?: string; depois?: string };
type Campos = Record<string, Json | undefined>;

/** Áreas do filtro e as tabelas que cada uma reúne. */
export const AREAS = [
  { valor: 'recibos', nome: 'Recibos', tabelas: ['recibos', 'recibos_modelos', 'configuracoes_recibos', 'logos', 'numeracoes'] },
  { valor: 'usuarios', nome: 'Usuários e permissões', tabelas: ['usuarios', 'permissoes'] },
  { valor: 'configuracoes', nome: 'Configurações', tabelas: ['configuracoes'] },
];

const ROTULO_DO_USUARIO: Record<string, string> = { nome: 'Nome', email: 'E-mail', papel: 'Nível' };
const ROTULO_DO_MODELO: Record<string, string> = { nome: 'Nome', tipo_pagamento: 'Pagamento', descricao: 'Descrição', observacoes: 'Observações' };
const ROTULO_DA_IMPRESSAO: Record<string, string> = {
  margem_mm: 'Margem (mm)', mostrar_logo: 'Imprimir a logomarca', texto_rodape: 'Texto no rodapé', impressao_automatica: 'Abrir a impressão ao emitir',
};
const comoCampos = (j: Json): Campos => (j && typeof j === 'object' && !Array.isArray(j) ? j : {});

function mostrar(campo: string, valor: Json | undefined) {
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  const t = String(valor ?? '');
  if (!t) return 'vazio';
  if (campo === 'papel') return nomeDoPapel(t);
  if (campo === 'tipo_pagamento') return nomeDoPagamento(t);
  if (campo === 'cnpj') return formatarCnpj(t);
  if (campo === 'cep') return formatarCep(t);
  return t;
}

const comparar = (antes: Campos, depois: Campos, rotulos: Record<string, string>): Mudanca[] =>
  Object.keys(depois)
    .filter((c) => rotulos[c])
    .map((c) => ({ rotulo: rotulos[c]!, antes: mostrar(c, antes[c]), depois: mostrar(c, depois[c]) }));

/** Transforma o registro técnico em uma frase. `rotulos` traz os nomes das permissões do catálogo. */
export function descrever(a: Atividade, rotulos: Record<string, string>): { frase: string; mudancas: Mudanca[] } {
  const antes = comoCampos(a.antes);
  const depois = comoCampos(a.depois);
  const quem = a.usuario_id === a.registro_id ? 'o próprio cadastro' : `o cadastro de ${a.registro_rotulo}`;

  if (a.tabela === 'configuracoes') {
    return { frase: 'alterou os dados da empresa', mudancas: comparar(antes, depois, ROTULOS) };
  }
  if (a.tabela === 'recibos') return descreverRecibo(a, depois);
  if (a.tabela === 'recibos_modelos') {
    const frase =
      a.operacao === 'criou' ? 'criou' : depois.ativo === false ? 'arquivou' : 'alterou';
    return { frase: `${frase} o modelo de recibo ${a.registro_rotulo}`, mudancas: a.operacao === 'criou' ? [] : comparar(antes, depois, ROTULO_DO_MODELO) };
  }
  if (a.tabela === 'configuracoes_recibos') {
    return { frase: 'alterou os ajustes dos recibos', mudancas: comparar(antes, depois, ROTULO_DA_IMPRESSAO) };
  }
  if (a.tabela === 'logos') return { frase: 'trocou a logomarca dos documentos', mudancas: [] };
  if (a.tabela === 'numeracoes') {
    return { frase: 'avançou a numeração dos recibos', mudancas: comparar(antes, depois, { proximo: 'Próximo número' }) };
  }
  if (a.tabela === 'permissoes') {
    const nomes = (l: Json | undefined) => (Array.isArray(l) ? l.map((p) => rotulos[String(p)] ?? String(p)).join(', ') : undefined);
    const liberadas = nomes(depois.liberadas);
    return liberadas
      ? { frase: `liberou permissões para ${a.registro_rotulo}`, mudancas: [{ rotulo: 'Liberadas', depois: liberadas }] }
      : { frase: `retirou permissões de ${a.registro_rotulo}`, mudancas: [{ rotulo: 'Retiradas', antes: nomes(antes.retiradas) }] };
  }
  if (a.tabela === 'usuarios') {
    if (a.operacao === 'criou') {
      return { frase: `cadastrou ${a.registro_rotulo}`, mudancas: [{ rotulo: 'Nível', depois: mostrar('papel', depois.papel) }] };
    }
    const mudancas = comparar(antes, depois, ROTULO_DO_USUARIO);
    if (depois.ativo === false) return { frase: `desativou ${a.registro_rotulo}`, mudancas };
    if (depois.ativo === true) return { frase: `reativou ${a.registro_rotulo}`, mudancas };
    if (depois.trocar_senha === true) return { frase: `gerou uma senha nova para ${a.registro_rotulo}`, mudancas };
    if (depois.trocar_senha === false) return { frase: 'criou a própria senha', mudancas };
    return { frase: `alterou ${quem}`, mudancas };
  }
  return { frase: `${a.operacao} ${a.registro_rotulo || a.tabela}`, mudancas: [] };
}

function descreverRecibo(a: Atividade, depois: Campos): { frase: string; mudancas: Mudanca[] } {
  const recibo = `o recibo nº ${formatarNumero(a.registro_rotulo)}`;
  if (a.operacao === 'criou') {
    const mudancas: Mudanca[] = [
      { rotulo: 'Pagador', depois: mostrar('nome', depois.nome) },
      { rotulo: 'Valor', depois: formatarReais(Number(depois.valor_centavos)) },
    ];
    if (depois.substitui) mudancas.push({ rotulo: 'Substitui o recibo', depois: formatarNumero(Number(depois.substitui)) });
    return { frase: `${depois.emitido_por ? 'emitiu' : 'importou'} ${recibo}`, mudancas };
  }
  if (depois.situacao === 'cancelado') {
    const mudancas: Mudanca[] = [{ rotulo: 'Justificativa', depois: mostrar('justificativa', depois.justificativa) }];
    if (depois.substituido_por) mudancas.push({ rotulo: 'Substituído pelo recibo', depois: formatarNumero(Number(depois.substituido_por)) });
    return { frase: `cancelou ${recibo}`, mudancas };
  }
  return { frase: `${depois.pdfs ? 'baixou o PDF d' : 'imprimiu '}${recibo}`, mudancas: [] };
}
