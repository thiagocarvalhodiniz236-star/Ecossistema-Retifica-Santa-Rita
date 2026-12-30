import { LogOut } from 'lucide-react';
import type { Metadata } from 'next';
import { Cabeca, Painel } from '@/componentes/basicos';
import { exigirSessao } from '@/lib/sessao';
import { nomeDoPapel } from '@/modulos/usuarios/esquema';
import { FormularioDeSenha } from '@/modulos/usuarios/formulario-senha';

export const metadata: Metadata = { title: 'Minha conta' };

export default async function MinhaConta() {
  const eu = await exigirSessao();
  return (
    <div className="rs-pagina sr-estreita">
      <Cabeca titulo="Minha conta">
        <form action="/sair" method="post">
          <button className="rs-botao">
            <LogOut className="rs-icone" aria-hidden />
            Sair do sistema
          </button>
        </form>
      </Cabeca>
      <Painel titulo="Seus dados">
        <dl className="rs-fatos">
          <div>
            <dt>Nome</dt>
            <dd>{eu.nome}</dd>
          </div>
          <div>
            <dt>E-mail de acesso</dt>
            <dd style={{ overflowWrap: 'anywhere' }}>{eu.email}</dd>
          </div>
          <div>
            <dt>Nível</dt>
            <dd>{nomeDoPapel(eu.papel)}</dd>
          </div>
        </dl>
      </Painel>
      <Painel titulo="Trocar senha">
        <FormularioDeSenha />
      </Painel>
    </div>
  );
}
