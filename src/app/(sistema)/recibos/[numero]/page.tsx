import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { notFound } from 'next/navigation';
import { Aviso, Cabeca, Painel } from '@/componentes/basicos';
import type { Parametros } from '@/lib/consulta';
import { formatarQuando, formatarReais } from '@/lib/formato';
import { exigirSessao, pode } from '@/lib/sessao';
import { lerAtividades } from '@/modulos/auditoria/consultas';
import { ListaDeAtividades } from '@/modulos/auditoria/lista-atividades';
import { BotoesDoRecibo } from '@/modulos/recibos/botoes-do-recibo';
import { lerAjustes, lerRecibo } from '@/modulos/recibos/consultas';
import { DocumentoDoRecibo } from '@/modulos/recibos/documento';
import { ehSegundaVia, formatarNumero } from '@/modulos/recibos/texto';

type Propriedades = { params: Promise<{ numero: string }>; searchParams: Promise<Parametros> };

export async function generateMetadata({ params }: Propriedades): Promise<Metadata> {
  const { numero } = await params;
  // Vira o nome sugerido quando a pessoa escolhe "Salvar como PDF" na impressão.
  return { title: /^\d{1,9}$/.test(numero) ? `Recibo ${formatarNumero(numero)}` : 'Recibo' };
}

export default async function FichaDoRecibo({ params, searchParams }: Propriedades) {
  const sessao = await exigirSessao('recibos.ver');
  const [{ numero }, p] = await Promise.all([params, searchParams]);
  const [recibo, ajustes] = await Promise.all([lerRecibo(numero), lerAjustes()]);
  if (!recibo) notFound();
  const historico = pode(sessao, 'usuarios.ver_auditoria') ? await lerAtividades({ registro: recibo.id, porPagina: 10 }) : null;
  const recemEmitido = p.emitido === '1';
  const ligacao = (n: number) => (
    <Link className="rs-link" href={`/recibos/${n}`}>
      Recibo nº {formatarNumero(n)}
    </Link>
  );

  return (
    <div className="rs-pagina">
      <Link href="/recibos" className="sr-voltar sr-nao-imprimir">
        <ChevronLeft className="rs-icone p" aria-hidden />
        Recibos
      </Link>
      <div className="sr-nao-imprimir">
        <Cabeca titulo={`Recibo nº ${formatarNumero(recibo.numero)}`} apoio={`${formatarReais(recibo.valor_centavos)}, de ${recibo.nome}`} />
      </div>
      <BotoesDoRecibo
        numero={recibo.numero}
        recemEmitido={recemEmitido}
        imprimirAgora={p.imprimir === '1'}
        cancelado={recibo.situacao === 'cancelado'}
        podeEmitir={pode(sessao, 'recibos.emitir')}
        podeCancelar={pode(sessao, 'recibos.cancelar')}
      />
      {recibo.cancelado_em && (
        <div className="sr-nao-imprimir">
          <Aviso tom="atencao">
            <p>
              <strong>
                Cancelado por {recibo.cancelado_por_nome}, {formatarQuando(recibo.cancelado_em)}.
              </strong>{' '}
              {recibo.justificativa}
            </p>
          </Aviso>
        </div>
      )}
      <div className="sr-grade sr-ficha">
        <DocumentoDoRecibo
          recibo={recibo}
          ajustes={ajustes}
          logo={recibo.logo_id && `/logo/${recibo.logo_id}`}
          segundaVia={ehSegundaVia(recibo.impressoes, recemEmitido)}
        />
        <div className="sr-coluna sr-nao-imprimir">
          <Painel titulo="Emissão">
            <dl className="rs-fatos sr-fatos">
              <div className="inteiro">
                <dt>Emitido por</dt>
                <dd>{recibo.emitido_por_nome}</dd>
              </div>
              <div className="inteiro">
                <dt>Quando</dt>
                <dd>{formatarQuando(recibo.emitido_em)}</dd>
              </div>
              <div>
                <dt>Impressões</dt>
                <dd>{recibo.impressoes}</dd>
              </div>
              <div>
                <dt>PDFs baixados</dt>
                <dd>{recibo.pdfs}</dd>
              </div>
              {recibo.substitui && (
                <div className="inteiro">
                  <dt>Substitui</dt>
                  <dd>{ligacao(recibo.substitui)}</dd>
                </div>
              )}
              {recibo.substituido_por && (
                <div className="inteiro">
                  <dt>Substituído por</dt>
                  <dd>{ligacao(recibo.substituido_por)}</dd>
                </div>
              )}
            </dl>
          </Painel>
          {historico && (
            <section className="rs-painel">
              <header>
                <h2 className="rs-h2">Histórico</h2>
              </header>
              <ListaDeAtividades atividades={historico.atividades} rotulos={historico.rotulos} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
