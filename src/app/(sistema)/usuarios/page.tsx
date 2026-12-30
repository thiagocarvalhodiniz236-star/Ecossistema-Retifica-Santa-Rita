import { CircleCheck, Clock, SearchX, UserPlus, UserX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Cabeca, Etiqueta, Vazio } from '@/componentes/basicos';
import { Busca, Coluna, Filtro, LimparFiltros, Paginas } from '@/componentes/lista';
import { faixa, lerBusca, lerOpcao, lerOrdem, lerPagina, POR_PAGINA, type Parametros } from '@/lib/consulta';
import { formatarData } from '@/lib/formato';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { nomeDoPapel, PAPEIS } from '@/modulos/usuarios/esquema';

export const metadata: Metadata = { title: 'Usuários e permissões' };

export default async function Usuarios({ searchParams }: { searchParams: Promise<Parametros> }) {
  await exigirSessao('administrador');
  const p = await searchParams;
  const pagina = lerPagina(p);
  const busca = lerBusca(p);
  const papel = lerOpcao(p, 'nivel', ['administrador', 'gerente', 'funcionario']);
  const situacao = lerOpcao(p, 'situacao', ['ativo', 'desativado']);
  const ordem = lerOrdem(p, ['nome', 'papel', 'criado_em'], 'nome');

  const banco = await bancoDoUsuario();
  let consulta = banco.from('usuarios').select('id, nome, email, papel, ativo, trocar_senha, criado_em', { count: 'exact' });
  if (busca) consulta = consulta.like('busca', `%${busca}%`);
  if (papel) consulta = consulta.eq('papel', papel);
  if (situacao) consulta = consulta.eq('ativo', situacao === 'ativo');
  const { data, count, error } = await consulta.order(ordem.coluna, { ascending: ordem.sobe }).order('id').range(...faixa(pagina));
  if (error && error.code !== 'PGRST103') throw new Error(error.message);
  const usuarios = data ?? [];

  return (
    <div className="rs-pagina">
      <Cabeca titulo="Usuários e permissões" apoio="Quem entra no sistema e o que cada pessoa pode fazer.">
        <Link href="/usuarios/novo" className="rs-botao principal">
          <UserPlus className="rs-icone" aria-hidden />
          Cadastrar usuário
        </Link>
      </Cabeca>
      <section className="rs-painel">
        <div className="rs-ferramentas">
          <Busca rotulo="Buscar por nome ou e-mail" />
          <Filtro chave="nivel" rotulo="Nível" todos="Todos os níveis" opcoes={PAPEIS.map(({ valor, nome }) => ({ valor, nome }))} />
          <Filtro
            chave="situacao"
            rotulo="Situação"
            todos="Todas as situações"
            opcoes={[
              { valor: 'ativo', nome: 'Ativo' },
              { valor: 'desativado', nome: 'Desativado' },
            ]}
          />
        </div>
        {usuarios.length ? (
          <>
            <table className="rs-tabela sr-tabela">
              <thead>
                <tr>
                  <Coluna chave="nome" padrao="sobe">
                    Nome
                  </Coluna>
                  <Coluna chave="papel">Nível</Coluna>
                  <th scope="col">Situação</th>
                  <Coluna chave="criado_em">Cadastro</Coluna>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <Link href={`/usuarios/${u.id}`} className="sr-registro">
                        {u.nome}
                      </Link>
                      <small>{u.email}</small>
                    </td>
                    <td>{nomeDoPapel(u.papel)}</td>
                    <td>
                      <SituacaoDoUsuario {...u} />
                    </td>
                    <td>{formatarData(u.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Paginas pagina={pagina} porPagina={POR_PAGINA} total={count ?? 0} o={['usuário', 'usuários']} />
          </>
        ) : (
          <Vazio icone={SearchX} titulo="Nenhum usuário encontrado" acao={<LimparFiltros />}>
            Confira a escrita ou limpe os filtros para ver todos.
          </Vazio>
        )}
      </section>
    </div>
  );
}

function SituacaoDoUsuario({ ativo, trocar_senha }: { ativo: boolean; trocar_senha: boolean }) {
  if (!ativo) return <Etiqueta icone={UserX}>Desativado</Etiqueta>;
  if (trocar_senha) return <Etiqueta icone={Clock} tom="informacao">Senha temporária</Etiqueta>;
  return <Etiqueta icone={CircleCheck} tom="sucesso">Ativo</Etiqueta>;
}
