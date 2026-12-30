import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import { Cabeca, Vazio } from '@/componentes/basicos';
import { Busca, Filtro, FiltroData, LimparFiltros, Paginas } from '@/componentes/lista';
import { lerBusca, lerData, lerOpcao, lerPagina, type Parametros } from '@/lib/consulta';
import { exigirSessao } from '@/lib/sessao';
import { lerAtividades } from '@/modulos/auditoria/consultas';
import { AREAS } from '@/modulos/auditoria/descricao';
import { ListaDeAtividades } from '@/modulos/auditoria/lista-atividades';

export const metadata: Metadata = { title: 'Histórico de atividades' };
const POR_PAGINA = 20;

export default async function Historico({ searchParams }: { searchParams: Promise<Parametros> }) {
  await exigirSessao('usuarios.ver_auditoria');
  const p = await searchParams;
  const pagina = lerPagina(p);
  const { atividades, total, rotulos } = await lerAtividades({
    busca: lerBusca(p),
    area: lerOpcao(p, 'area', AREAS.map((a) => a.valor)),
    de: lerData(p, 'de'),
    ate: lerData(p, 'ate'),
    pagina,
    porPagina: POR_PAGINA,
  });
  return (
    <div className="rs-pagina">
      <Cabeca titulo="Histórico de atividades" apoio="Quem fez, quando, o que mudou, o valor anterior e o novo. Ninguém pode editar ou apagar." />
      <section className="rs-painel">
        <div className="rs-ferramentas">
          <Busca rotulo="Buscar por pessoa ou registro" />
          <Filtro chave="area" rotulo="Área" todos="Todas as áreas" opcoes={AREAS} />
          <FiltroData chave="de" rotulo="De" />
          <FiltroData chave="ate" rotulo="Até" />
        </div>
        {atividades.length ? (
          <>
            <ListaDeAtividades atividades={atividades} rotulos={rotulos} />
            <Paginas pagina={pagina} porPagina={POR_PAGINA} total={total} o={['atividade', 'atividades']} />
          </>
        ) : (
          <Vazio icone={SearchX} titulo="Nenhuma atividade encontrada" acao={<LimparFiltros />}>
            Mude o período ou limpe os filtros para ver todas.
          </Vazio>
        )}
      </section>
    </div>
  );
}
