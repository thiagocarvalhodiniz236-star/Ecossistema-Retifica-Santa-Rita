import 'server-only';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import type { PermissaoDoCatalogo } from './esquema';

export async function lerCatalogo(): Promise<PermissaoDoCatalogo[]> {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco
    .from('permissoes_catalogo')
    .select('modulo, acao, rotulo, gerente_inicia, funcionario_inicia, funcionario_pode')
    .order('ordem');
  if (error) throw new Error(error.message);
  return data;
}
