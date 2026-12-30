import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { Aviso, Cabeca, Painel } from '@/componentes/basicos';
import { formatarData } from '@/lib/formato';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { lerAtividades } from '@/modulos/auditoria/consultas';
import { ListaDeAtividades } from '@/modulos/auditoria/lista-atividades';
import { AcessoDoUsuario } from '@/modulos/usuarios/acesso';
import { lerCatalogo } from '@/modulos/usuarios/consultas';
import { nomeDoPapel } from '@/modulos/usuarios/esquema';
import { FormularioDeUsuario } from '@/modulos/usuarios/formulario-usuario';

export const metadata: Metadata = { title: 'Usuário' };

export default async function FichaDoUsuario({ params }: { params: Promise<{ id: string }> }) {
  const eu = await exigirSessao('administrador');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const banco = await bancoDoUsuario();
  const [usuario, catalogo, historico] = await Promise.all([
    banco.from('usuarios').select('id, nome, email, papel, ativo, trocar_senha, versao, criado_em, permissoes(modulo, acao)').eq('id', id).maybeSingle(),
    lerCatalogo(),
    lerAtividades({ registro: id, porPagina: 10 }),
  ]);
  if (usuario.error) throw new Error(usuario.error.message);
  const u = usuario.data;
  if (!u) notFound();
  const souEu = u.id === eu.id;

  return (
    <div className="rs-pagina">
      <Link href="/usuarios" className="sr-voltar">
        <ChevronLeft className="rs-icone p" aria-hidden />
        Usuários e permissões
      </Link>
      <Cabeca titulo={u.nome} apoio={`${nomeDoPapel(u.papel)}, no sistema desde ${formatarData(u.criado_em)}`} />
      {!u.ativo && (
        <Aviso tom="atencao">
          <p>
            <strong>Usuário desativado.</strong> Esta pessoa não consegue entrar no sistema.
          </p>
        </Aviso>
      )}
      {u.ativo && u.trocar_senha && (
        <Aviso>
          <p>A senha temporária ainda não foi trocada. A pessoa cria a própria senha no próximo acesso.</p>
        </Aviso>
      )}
      <div className="sr-grade">
        <Painel titulo="Cadastro">
          <FormularioDeUsuario
            catalogo={catalogo}
            existente={{
              id: u.id,
              versao: u.versao,
              souEu,
              dados: { nome: u.nome, email: u.email, papel: u.papel, permissoes: u.permissoes.map((p) => `${p.modulo}.${p.acao}`) },
            }}
          />
        </Painel>
        <div className="sr-coluna">
          {souEu ? (
            <Painel titulo="Acesso">
              Este é o seu usuário. Para trocar a senha, use{' '}
              <Link className="rs-link" href="/minha-conta">
                Minha conta
              </Link>
              .
            </Painel>
          ) : (
            <AcessoDoUsuario id={u.id} nome={u.nome} ativo={u.ativo} />
          )}
          <section className="rs-painel">
            <header>
              <h2 className="rs-h2">Histórico</h2>
            </header>
            <ListaDeAtividades atividades={historico.atividades} rotulos={historico.rotulos} />
          </section>
        </div>
      </div>
    </div>
  );
}
