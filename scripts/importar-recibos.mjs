// Traz os recibos do sistema anterior (arquivo SQLite) com os números originais e continua a sequência.
// Sem --confirmar, só mostra o que seria feito. O arquivo é aberto apenas para leitura.
//
//   npm run recibos:importar -- --arquivo "copia/recibos.db" --empresa "Retífica Santa Rita" [--confirmar]
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { clienteDoServidor } from './_conta.mjs';

const { values: opcoes } = parseArgs({
  options: { arquivo: { type: 'string' }, empresa: { type: 'string' }, confirmar: { type: 'boolean', default: false } },
});
if (!opcoes.arquivo || !opcoes.empresa) {
  throw new Error('Informe --arquivo com o banco do sistema anterior e --empresa com o nome cadastrado.');
}

const digitos = (t) => String(t ?? '').replace(/\D/g, '');
// O sistema anterior grava "AAAA-MM-DD HH:MM:SS" no horário de São Paulo, sem horário de verão desde 2019.
const quando = (t) => (t ? `${t.replace(' ', 'T')}-03:00` : null);
function empresaDoRecibo(texto) {
  const e = JSON.parse(texto);
  const [cidade, estado = ''] = String(e.cidade ?? '').split(/\s[–-]\s/);
  return {
    nome_fantasia: e.nome_fantasia ?? '', razao_social: e.razao_social ?? '', cnpj: digitos(e.cnpj),
    inscricao_estadual: e.inscricao_estadual ?? '', ramo: e.ramo ?? '', endereco: e.endereco ?? '', cidade, estado,
    cep: digitos(e.cep), telefone: e.telefone ?? '', whatsapp: e.celular ?? '', email: e.email ?? '',
  };
}

const antigo = new DatabaseSync(opcoes.arquivo, { readOnly: true });
const linhas = antigo.prepare('SELECT * FROM recibos ORDER BY numero').all();
const { ultimo_numero: ultimo } = antigo.prepare('SELECT ultimo_numero FROM contador WHERE id = 1').get();
antigo.close();

const recibos = linhas.map((r) => ({
  numero: r.numero,
  nome: r.nome,
  valor_centavos: r.valor_centavos,
  data_recebimento: r.data_recebimento,
  os: r.os ?? '',
  tipo_pagamento: r.tipo_pagamento.toLowerCase(),
  empresa: empresaDoRecibo(r.empresa_snapshot),
  emitido_em: quando(r.emitido_em),
  emitido_por_nome: r.emitido_por ?? 'Sistema anterior',
  situacao: r.status.toLowerCase(),
  cancelado_em: quando(r.cancelado_em),
  cancelado_por_nome: r.status === 'CANCELADO' ? (r.cancelado_por ?? 'Sistema anterior') : null,
  justificativa: r.justificativa_cancelamento,
  substitui: r.substitui_numero,
  substituido_por: r.substituido_por,
  impressoes: r.impressoes,
}));

const servidor = clienteDoServidor();
const empresas = await servidor.from('empresas').select('id').eq('nome', opcoes.empresa);
if (empresas.error) throw empresas.error;
if (empresas.data.length !== 1) throw new Error(`Encontrei ${empresas.data.length} empresas com o nome "${opcoes.empresa}".`);

const cancelados = recibos.filter((r) => r.situacao === 'cancelado').length;
console.log(`${recibos.length} recibos no arquivo (${cancelados} cancelados). Último número: ${ultimo}.`);
if (!opcoes.confirmar) {
  console.log('Nada foi gravado. Rode de novo com --confirmar para importar.');
} else {
  const { data, error } = await servidor.rpc('importar_recibos', { p_empresa: empresas.data[0].id, p_recibos: recibos, p_proximo: ultimo + 1 });
  if (error) throw error;
  const { count, error: falha } = await servidor.from('recibos').select('numero', { count: 'exact', head: true }).eq('empresa_id', empresas.data[0].id).lte('numero', ultimo);
  if (falha) throw falha;
  console.log(`${data} recibos importados agora; ${count} no novo sistema até o número ${ultimo}. O próximo será ${ultimo + 1}.`);
}
