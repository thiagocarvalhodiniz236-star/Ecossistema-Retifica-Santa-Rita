export type Conflito<T> = { quem: string; atual: T; versao: number };
export type Resultado<T = undefined, C = never> =
  | { ok: true; dados: T }
  | { ok: false; erro: string; campos?: Record<string, string>; conflito?: Conflito<C> };

const MENSAGENS: Record<string, string> = {
  proprio_acesso: 'Você não pode mudar o próprio nível nem desativar o próprio acesso. Peça a outro administrador.',
  ultimo_administrador: 'A empresa precisa de pelo menos um administrador ativo. Nada foi salvo.',
  permissao_invalida: 'Uma das permissões não pode ser liberada para este nível. Nada foi salvo.',
  recibo_nao_encontrado: 'Este recibo não foi encontrado.',
  recibo_ja_cancelado: 'Este recibo já foi cancelado por outra pessoa. Nada foi alterado.',
  justificativa_curta: 'Descreva o motivo com pelo menos 5 letras.',
  data_no_futuro: 'A data do recebimento não pode estar no futuro.',
  numeracao_so_aumenta: 'O próximo número precisa ser maior que o atual. Números já usados não voltam.',
};
const PADRAO = 'Não foi possível salvar. Nada foi alterado. Tente de novo em instantes.';

export const mensagemDoBanco = (erro: { message: string; code?: string }) =>
  MENSAGENS[erro.message] ?? (erro.code === '42501' ? 'Você não tem permissão para fazer isso. Nada foi salvo.' : PADRAO);

/** Registra a falha para quem mantém o sistema e devolve uma mensagem que a pessoa entende. */
export function falhou(erro: { message: string; code?: string }): { ok: false; erro: string } {
  if (!MENSAGENS[erro.message]) console.error('Falha ao gravar:', erro.code, erro.message);
  return { ok: false, erro: mensagemDoBanco(erro) };
}

export const camposComErro = (problemas: readonly { path: PropertyKey[]; message: string }[]) => ({
  ok: false as const,
  erro: 'Confira os campos marcados. Nada foi salvo.',
  campos: Object.fromEntries(problemas.toReversed().map((p) => [String(p.path[0]), p.message])),
});
