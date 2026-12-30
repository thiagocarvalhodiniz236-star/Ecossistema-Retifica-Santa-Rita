import { Ban, CircleCheck, FileDown, FileText, Plus, Printer, ReceiptText, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabeca, Etiqueta, Vazio } from '@/componentes/basicos';
import { Busca, Coluna, Filtro, FiltroData, LimparFiltros, Paginas } from '@/componentes/lista';
import { faixa, lerBusca, lerData, lerOpcao, lerOrdem, lerPagina, POR_PAGINA, type Parametros } from '@/lib/consulta';
import { formatarDia, formatarDocumento, formatarReais, hojeEmSaoPaulo } from '@/lib/formato';
import { exigirSessao, pode } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { formatarNumero, nomeDoMes, nomeDoPagamento, PAGAMENTOS } from '@/modulos/recibos/texto';

export const metadata: Metadata = { title: 'Recibos' };

export default async function Recibos({ searchParams }: { searchParams: Promise<Parametros> }) {
  const sessao = await exigirSessao('recibos.ver');
  const p = await searchParams;
  const pagina = lerPagina(p);
  const busca = lerBusca(p);
  const pagamento = lerOpcao(p, 'pagamento', PAGAMENTOS.map((x) => x.valor));
  const situacao = lerOpcao(p, 'situacao', ['emitido', 'cancelado']);
  const de = lerData(p, 'de');
  const ate = lerData(p, 'ate');
  const ordem = p.ordem ? lerOrdem(p, ['numero', 'nome', 'data_recebimento', 'valor_centavos'], 'numero') : { coluna: 'numero', sobe: false };

  const banco = await bancoDoUsuario();
  let consulta = banco
    .from('recibos')
    .select('numero, nome, documento, valor_centavos, data_recebimento, os, tipo_pagamento, situacao', { count: 'exact' });
  // CPF e CNPJ são guardados sem pontuação.
  if (busca) consulta = consulta.like('busca', `%${/^[\d./-]+$/.test(busca) ? busca.replace(/[./-]/g, '') : busca}%`);
  if (pagamento) consulta = consulta.eq('tipo_pagamento', pagamento);
  if (situacao) consulta = consulta.eq('situacao', situacao);
  if (de) consulta = consulta.gte('data_recebimento', de);
  if (ate) consulta = consulta.lte('data_recebimento', ate);
  const [lista, resumo] = await Promise.all([
    consulta.order(ordem.coluna, { ascending: ordem.sobe }).order('numero', { ascending: false }).range(...faixa(pagina)),
    banco.rpc('resumo_dos_recibos').single(),
  ]);
  if (lista.error && lista.error.code !== 'PGRST103') throw new Error(lista.error.message);
  if (resumo.error) throw new Error(resumo.error.message);
  const recibos = lista.data ?? [];
  const r = resumo.data;
  const mes = nomeDoMes(hojeEmSaoPaulo());
  const novo = pode(sessao, 'recibos.emitir') && (
    <Link href="/recibos/novo" className="rs-botao principal">
      <Plus className="rs-icone" aria-hidden />
      Novo recibo
    </Link>
  );

  return (
    <div className="rs-pagina">
      <Cabeca titulo="Recibos" apoio="Emita, imprima e consulte os recibos de pagamento.">
        <div className="sr-botoes">
          {pode(sessao, 'configuracoes.editar') && (
            <Link href="/recibos/modelos" className="rs-botao">
              <FileText className="rs-icone" aria-hidden />
              Modelos
            </Link>
          )}
          {novo}
        </div>
      </Cabeca>
      {r.total > 0 && (
        <section className="rs-painel sr-numeros" aria-label="Resumo">
          <dl className="rs-numeros">
            {/* O valor vem vazio do banco para quem não pode ver totais em dinheiro. */}
            {r.recebido_no_mes !== null && (
              <div>
                <dt>Recebido em {mes}, sem os cancelados</dt>
                <dd>{formatarReais(r.recebido_no_mes)}</dd>
              </div>
            )}
            <div>
              <dt>Emitidos em {mes}</dt>
              <dd>{r.no_mes}</dd>
            </div>
            <div>
              <dt>Cancelados em {mes}</dt>
              <dd>{r.cancelados_no_mes}</dd>
            </div>
            <div>
              <dt>Total de recibos</dt>
              <dd>{r.total}</dd>
            </div>
            <div>
              <dt>Último número</dt>
              <dd>{formatarNumero(r.ultimo)}</dd>
            </div>
          </dl>
        </section>
      )}
      <section className="rs-painel">
        {r.total === 0 ? (
          <Vazio icone={ReceiptText} titulo="Nenhum recibo emitido ainda" acao={novo}>
            Os recibos emitidos aparecem aqui, prontos para consultar, imprimir de novo ou baixar em PDF.
          </Vazio>
        ) : (
          <>
            <div className="rs-ferramentas">
              <Busca rotulo="Buscar por nome, CPF/CNPJ, número ou O.S." />
              <Filtro chave="pagamento" rotulo="Pagamento" todos="Todos os pagamentos" opcoes={PAGAMENTOS.map(({ valor, nome }) => ({ valor, nome }))} />
              <Filtro
                chave="situacao"
                rotulo="Situação"
                todos="Todas as situações"
                opcoes={[
                  { valor: 'emitido', nome: 'Emitido' },
                  { valor: 'cancelado', nome: 'Cancelado' },
                ]}
              />
              <div className="sr-periodo">
                <FiltroData chave="de" rotulo="Recebido de" />
                <FiltroData chave="ate" rotulo="Até" />
              </div>
            </div>
            {recibos.length ? (
              <>
                <table className="rs-tabela sr-tabela sr-tabela-larga">
                  <thead>
                    <tr>
                      <Coluna chave="numero" padrao="desce">
                        Número
                      </Coluna>
                      <Coluna chave="nome">Quem pagou</Coluna>
                      <Coluna chave="data_recebimento">Recebido em</Coluna>
                      <th scope="col" className="sr-extra">
                        Pagamento
                      </th>
                      <Coluna chave="valor_centavos">Valor</Coluna>
                      <th scope="col">Situação</th>
                      <th scope="col" className="sr-extra">
                        <span className="rs-oculto">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recibos.map((x) => {
                      const numero = formatarNumero(x.numero);
                      const cancelado = x.situacao === 'cancelado';
                      return (
                        <tr key={x.numero}>
                          <td>
                            <Link href={`/recibos/${x.numero}`} className="sr-registro" aria-label={`Recibo ${numero}`}>
                              {numero}
                            </Link>
                          </td>
                          <td>
                            {x.nome}
                            {(x.documento || x.os) && <small>{[x.documento && formatarDocumento(x.documento), x.os && `O.S. ${x.os}`].filter(Boolean).join(' · ')}</small>}
                            <small className="sr-so-medio">{nomeDoPagamento(x.tipo_pagamento)}</small>
                          </td>
                          <td>{formatarDia(x.data_recebimento)}</td>
                          <td className="sr-extra">{nomeDoPagamento(x.tipo_pagamento)}</td>
                          <td>
                            <strong className={cancelado ? 'sr-riscado' : undefined}>{formatarReais(x.valor_centavos)}</strong>
                          </td>
                          <td>
                            {cancelado ? (
                              <Etiqueta icone={Ban} tom="erro">
                                Cancelado
                              </Etiqueta>
                            ) : (
                              <Etiqueta icone={CircleCheck} tom="sucesso">
                                Emitido
                              </Etiqueta>
                            )}
                          </td>
                          <td className="sr-extra">
                            <div className="sr-acoes">
                              <Link href={`/recibos/${x.numero}?imprimir=1`} prefetch={false} className="rs-botao leve icone" aria-label={`Imprimir o recibo ${numero}`} title="Imprimir">
                                <Printer className="rs-icone" aria-hidden />
                              </Link>
                              <a href={`/recibos/${x.numero}/pdf`} download className="rs-botao leve icone" aria-label={`Baixar o PDF do recibo ${numero}`} title="Baixar PDF">
                                <FileDown className="rs-icone" aria-hidden />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Paginas pagina={pagina} porPagina={POR_PAGINA} total={lista.count ?? 0} o={['recibo', 'recibos']} />
              </>
            ) : (
              <Vazio icone={SearchX} titulo="Nenhum recibo encontrado" acao={<LimparFiltros />}>
                Confira a escrita, mude o período ou limpe os filtros para ver todos.
              </Vazio>
            )}
          </>
        )}
      </section>
    </div>
  );
}
