import type { Json } from '@/lib/supabase/banco.types';
import { formatarCep, formatarCnpj } from '@/lib/formato';
import { ROTULOS } from '@/modulos/empresa/esquema';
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
  { valor: 'usuarios', nome: 'Usuários e permissões', tabelas: ['usuarios', 'permissoes'] },
  { valor: 'configuracoes', nome: 'Configurações', tabelas: ['configuracoes'] },
];

const ROTULO_DO_USUARIO: Record<string, string> = { nome: 'Nome', email: 'E-mail', papel: 'Nível' };
const comoCampos = (j: Json): Campos => (j && typeof j === 'object' && !Array.isArray(j) ? j : {});

function mostrar(campo: string, valor: Json | undefined) {
  const t = String(valor ?? '');
  if (!t) return 'vazio';
  if (campo === 'papel') return nomeDoPapel(t);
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
