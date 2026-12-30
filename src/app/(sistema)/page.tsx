import { ClipboardCheck, History } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Cabeca, Painel, Vazio } from '@/componentes/basicos';
import { exigirSessao, pode } from '@/lib/sessao';
import { lerAtividades } from '@/modulos/auditoria/consultas';
import { ListaDeAtividades } from '@/modulos/auditoria/lista-atividades';

export const metadata: Metadata = { title: 'Painel inicial' };

export default async function PaginaInicial() {
  const sessao = await exigirSessao();
  const veHistorico = pode(sessao, 'usuarios.ver_auditoria');
  const { atividades, rotulos } = veHistorico ? await lerAtividades({ porPagina: 8 }) : { atividades: [], rotulos: {} };
  return (
    <div className="rs-pagina">
      <Cabeca titulo="Painel inicial" apoio={`Olá, ${sessao.nome.split(' ')[0]}.`} />
      {veHistorico ? (
        <section className="rs-painel">
          <header>
            <h2 className="rs-h2">Últimas alterações</h2>
            <Link className="rs-link" href="/historico">
              Ver histórico
            </Link>
          </header>
          {atividades.length ? (
            <ListaDeAtividades atividades={atividades} rotulos={rotulos} />
          ) : (
            <Vazio icone={History} titulo="Nenhuma alteração ainda">
              Cada cadastro ou mudança aparece aqui, com quem fez e quando.
            </Vazio>
          )}
        </section>
      ) : (
        <Painel>
          <Vazio icone={ClipboardCheck} titulo="Seu acesso está pronto">
            As áreas liberadas para você aparecem no menu assim que entram em funcionamento.
          </Vazio>
        </Painel>
      )}
    </div>
  );
}
