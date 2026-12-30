import './documento.css';
import { formatarData, formatarDia, formatarHora, formatarReais } from '@/lib/formato';
import {
  declaracao, escalaDoPapel, formatarNumero, linhasDaEmpresa, localEData, nomeDoPagamento, nomeLegal, tamanhoDoCorpo, tamanhoDoValor, trechosDoRecibo,
  type AjustesDoPapel, type ReciboNoPapel,
} from './texto';

type Propriedades = { recibo: ReciboNoPapel; ajustes: AjustesDoPapel; logo: string | null; segundaVia?: boolean };

export const TextoDoRecibo = ({ recibo }: { recibo: ReciboNoPapel }) =>
  trechosDoRecibo(recibo).map((t, i) => (t.forte ? <strong key={i}>{t.texto}</strong> : t.texto));

/** A folha A4. É a mesma na prévia, na consulta e na impressão. O PDF segue o mesmo desenho em pdf.ts. */
export function DocumentoDoRecibo({ recibo: r, ajustes, logo, segundaVia }: Propriedades) {
  const numero = r.numero === null ? 'PRÉVIA' : formatarNumero(r.numero);
  const e = r.empresa;
  const medidas = {
    '--margem': ajustes.margem_mm, '--escala': escalaDoPapel(r, ajustes, ajustes.mostrar_logo && !!logo), '--corpo': tamanhoDoCorpo(r), '--valor': tamanhoDoValor(r.valor_centavos),
  } as React.CSSProperties;
  return (
    <div className="papel-area">
      <article className="papel" style={medidas} aria-label={r.numero === null ? 'Prévia do recibo' : `Recibo nº ${numero}`}>
        {r.situacao === 'cancelado' && (
          <div className="papel-selo" aria-hidden>
            CANCELADO
          </div>
        )}
        <div className="papel-cabecalho">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem protegida por login, já no tamanho certo */}
          {ajustes.mostrar_logo && logo && <img src={logo} alt={`Logomarca da ${e.nome_fantasia}`} />}
          <div>
            <p className="papel-empresa">{e.nome_fantasia}</p>
            {e.razao_social && <p className="papel-razao">{e.razao_social}</p>}
            {linhasDaEmpresa(e).map((l) => (
              <p key={l}>{l}</p>
            ))}
          </div>
        </div>
        <div className="papel-filete" />
        <div className="papel-identificacao">
          <p className="papel-titulo">
            RECIBO DE PAGAMENTO {segundaVia && <span className="papel-via">2ª VIA</span>}
          </p>
          <dl>
            <div>
              <dt>Número</dt>
              <dd>{numero}</dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>{formatarDia(r.data_recebimento)}</dd>
            </div>
          </dl>
        </div>
        <dl className="papel-quadro">
          <div>
            <dt>Valor recebido</dt>
            <dd className="valor">{formatarReais(r.valor_centavos)}</dd>
          </div>
          <div>
            <dt>Ordem de Serviço</dt>
            <dd>{r.os || '—'}</dd>
          </div>
          <div>
            <dt>Tipo de pagamento</dt>
            <dd>{nomeDoPagamento(r.tipo_pagamento) || '—'}</dd>
          </div>
        </dl>
        <div className="papel-corpo">
          <p>
            <TextoDoRecibo recibo={r} />
          </p>
          <p>{declaracao(e)}</p>
          {r.observacoes && <p className="papel-nota">Observações: {r.observacoes}</p>}
          {r.substitui && <p className="papel-nota">Este recibo substitui o recibo nº {formatarNumero(r.substitui)}, cancelado.</p>}
        </div>
        <div className="papel-final">
          {r.cancelado_em && (
            <p className="papel-cancelado">
              <strong>
                Recibo cancelado em {formatarData(r.cancelado_em)} às {formatarHora(r.cancelado_em)}.
              </strong>{' '}
              Justificativa: {r.justificativa}
              {r.substituido_por && ` Substituído pelo recibo nº ${formatarNumero(r.substituido_por)}.`}
            </p>
          )}
          <p className="papel-local">{localEData(e, r.data_recebimento)}</p>
          <div className="papel-assinatura">
            <div>
              <strong>{nomeLegal(e).toUpperCase()}</strong>
              Assinatura e carimbo do responsável pelo recebimento.
            </div>
            <span>Carimbo</span>
          </div>
          <div className="papel-rodape">
            <span>
              Recibo nº <strong>{numero}</strong>
            </span>
            <span>{ajustes.texto_rodape}</span>
            <span>{r.emitido_em && `Emitido em ${formatarData(r.emitido_em)} às ${formatarHora(r.emitido_em)} por ${r.emitido_por_nome}`}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
