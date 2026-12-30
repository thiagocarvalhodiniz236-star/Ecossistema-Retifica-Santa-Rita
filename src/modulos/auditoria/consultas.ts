import 'server-only';
import { faixa } from '@/lib/consulta';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { AREAS } from './descricao';

const COLUNAS = 'id, quando, usuario_id, usuario_nome, tabela, registro_id, registro_rotulo, operacao, antes, depois';
type Filtros = { busca?: string; area?: string; de?: string; ate?: string; registro?: string; pagina?: number; porPagina: number };

// O Brasil não usa horário de verão desde 2019, então São Paulo fica sempre em -03:00.
const inicioDoDia = (dia: string) => new Date(`${dia}T00:00:00-03:00`);

export async function lerAtividades({ busca, area, de, ate, registro, pagina = 1, porPagina }: Filtros) {
  const banco = await bancoDoUsuario();
  let consulta = banco.from('auditoria').select(COLUNAS, { count: 'exact' });
  if (busca) consulta = consulta.like('busca', `%${busca}%`);
  if (registro) consulta = consulta.eq('registro_id', registro);
  const tabelas = AREAS.find((a) => a.valor === area)?.tabelas;
  if (tabelas) consulta = consulta.in('tabela', tabelas);
  if (de) consulta = consulta.gte('quando', inicioDoDia(de).toISOString());
  if (ate) consulta = consulta.lt('quando', new Date(inicioDoDia(ate).getTime() + 86_400_000).toISOString());
  const [{ data, count, error }, catalogo] = await Promise.all([
    consulta.order('id', { ascending: false }).range(...faixa(pagina, porPagina)),
    banco.from('permissoes_catalogo').select('modulo, acao, rotulo'),
  ]);
  // Página além do fim: a tela mostra vazio em vez de erro.
  if (error && error.code !== 'PGRST103') throw new Error(error.message);
  if (catalogo.error) throw new Error(catalogo.error.message);
  return {
    atividades: data ?? [],
    total: count ?? 0,
    rotulos: Object.fromEntries(catalogo.data.map((c) => [`${c.modulo}.${c.acao}`, c.rotulo])),
  };
}
