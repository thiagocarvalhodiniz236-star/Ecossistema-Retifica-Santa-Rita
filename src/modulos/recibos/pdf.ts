import 'server-only';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { formatarData, formatarDia, formatarHora, formatarReais } from '@/lib/formato';
import {
  declaracao, escalaDoPapel, formatarNumero, linhasDaEmpresa, localEData, nomeDoPagamento, nomeLegal, tamanhoDoCorpo, tamanhoDoValor, trechosDoRecibo,
  type AjustesDoPapel, type ReciboNoPapel,
} from './texto';

const PAPEL_MM = 72 / 25.4;
const LARGURA = 210 * PAPEL_MM;
const ALTURA = 297 * PAPEL_MM;
const OURO = '#b8901f';
// Em WOFF, e não nas letras WOFF2 das telas: o PDFKit corrompe os acentos ao recortar arquivos WOFF2.
const FONTES = {
  Regular: 'barlow-latin-400-normal', Semi: 'barlow-latin-600-normal', Negrito: 'barlow-latin-700-normal',
  CondSemi: 'barlow-condensed-latin-600-normal', CondNegrito: 'barlow-condensed-latin-700-normal',
};
// Sem ligaduras: "fi" como um só caractere aparece certo, mas quebra copiar e pesquisar no PDF.
const SEM_LIGADURA = { features: { liga: false, clig: false } as unknown as PDFKit.Mixins.OpenTypeFeatures[] };

/** Mesmo desenho de documento.tsx, em PDF com texto pesquisável. */
export function reciboEmPdf(r: ReciboNoPapel, ajustes: AjustesDoPapel, logo: Buffer | null, segundaVia: boolean): Promise<Buffer> {
  const e = r.empresa;
  const numero = formatarNumero(r.numero ?? 0);
  const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: `Recibo nº ${numero}`, Author: nomeLegal(e), Subject: 'Recibo de pagamento' } });
  for (const [nome, arquivo] of Object.entries(FONTES)) doc.registerFont(nome, join(process.cwd(), 'src', 'modulos', 'recibos', 'fontes', `${arquivo}.woff`));
  const letra = (fonte: keyof typeof FONTES, tamanho: number, cor = '#000') => doc.font(fonte).fontSize(tamanho).fillColor(cor);

  // Escala do conteúdo: tudo abaixo é medido na folha já ampliada, e a transformação devolve ao tamanho do papel.
  const escala = escalaDoPapel(r, ajustes, ajustes.mostrar_logo && !!logo);
  doc.scale(escala);
  const MM = PAPEL_MM;
  const larguraFolha = LARGURA / escala;
  const alturaFolha = ALTURA / escala;
  // O PDFKit abriria outra página ao passar da altura sem escala.
  doc.page.margins.bottom = ALTURA - alturaFolha;
  const m = (ajustes.margem_mm * MM) / escala;
  const largura = larguraFolha - 2 * m;
  if (r.cancelado_em) {
    // Fica atrás do texto, que continua legível.
    const yMeio = alturaFolha * 0.44;
    doc.save().rotate(-24, { origin: [larguraFolha / 2, yMeio] }).opacity(0.6).lineWidth(3.6).strokeColor('#aa1414');
    const larguraSelo = letra('CondNegrito', 60, '#aa1414').widthOfString('CANCELADO', { characterSpacing: 3 }) + 18 * MM;
    const xSelo = (larguraFolha - larguraSelo) / 2;
    doc.roundedRect(xSelo, yMeio - 38, larguraSelo, 76, 6).stroke();
    doc.text('CANCELADO', xSelo, yMeio - 35, { width: larguraSelo, align: 'center', characterSpacing: 3, lineBreak: false }).restore();
  }
  let y = m;

  // Cabeçalho
  const lado = 33 * MM;
  let xEmpresa = m;
  if (ajustes.mostrar_logo && logo) {
    doc.save().roundedRect(m, y, lado, lado, 2.5 * MM).clip();
    doc.image(logo, m, y, { fit: [lado, lado], align: 'center', valign: 'center' }).restore();
    xEmpresa += lado + 7 * MM;
  }
  const larguraEmpresa = m + largura - xEmpresa;
  letra('CondNegrito', 25).text(e.nome_fantasia.toUpperCase(), xEmpresa, y + 1, { width: larguraEmpresa, characterSpacing: 0.4 });
  if (e.razao_social) letra('Semi', 9.5, '#111').text(e.razao_social, xEmpresa, doc.y + 2, { width: larguraEmpresa, lineGap: 1.8 });
  letra('Regular', 9.5, '#333');
  for (const linha of linhasDaEmpresa(e)) doc.text(linha, xEmpresa, doc.y, { width: larguraEmpresa, lineGap: 1.8, ...SEM_LIGADURA });
  y = Math.max(xEmpresa > m ? y + lado : 0, doc.y) + 5 * MM;
  doc.rect(m, y, largura, 1.2 * MM).fill('#000');
  doc.rect(m, y + 1.2 * MM, largura, 0.5 * MM).fill(OURO);
  y += 8.7 * MM;

  const celula = (x: number, topo: number, larg: number, rotulo: string, valor: string, fonte: keyof typeof FONTES, tamanho: number) => {
    letra('Semi', 8, '#555').text(rotulo.toUpperCase(), x, topo, { width: larg, characterSpacing: 0.6, lineBreak: false });
    letra(fonte, tamanho).text(valor, x, topo + 12, { width: larg, ...SEM_LIGADURA });
  };

  // Identificação
  const largCampo = 30 * MM;
  const altCampo = 14 * MM;
  const xCampos = m + largura - 2 * largCampo;
  doc.lineWidth(0.85).strokeColor('#000').rect(xCampos, y, 2 * largCampo, altCampo).stroke();
  doc.moveTo(xCampos + largCampo, y).lineTo(xCampos + largCampo, y + altCampo).stroke();
  celula(xCampos + 3.5 * MM, y + 1.8 * MM, largCampo - 5 * MM, 'Número', numero, 'CondNegrito', 14.5);
  celula(xCampos + largCampo + 3.5 * MM, y + 1.8 * MM, largCampo - 5 * MM, 'Data', formatarDia(r.data_recebimento), 'CondNegrito', 14.5);
  letra('CondNegrito', 26).text('RECIBO DE PAGAMENTO', m, y + altCampo - 29, { characterSpacing: 0.8, lineBreak: false });
  if (segundaVia) {
    const x = m + doc.widthOfString('RECIBO DE PAGAMENTO', { characterSpacing: 0.8 }) + 2.5 * MM;
    letra('CondSemi', 10);
    const larg = doc.widthOfString('2ª VIA') + 4 * MM;
    doc.rect(x, y + altCampo - 24, larg, 15).stroke();
    doc.text('2ª VIA', x, y + altCampo - 22, { width: larg, align: 'center', lineBreak: false });
  }
  y += altCampo + 8 * MM;

  // Quadro de resumo
  const faixa = 1.6 * MM;
  const pad = 4.5 * MM;
  const interno = largura - faixa;
  const c1 = (interno * 1.5) / 3.75;
  const c2 = interno / 3.75;
  const c3 = interno - c1 - c2;
  const x0 = m + faixa;
  const os = r.os || '—';
  const altQuadro = Math.max(19 * MM, 6.8 * MM + 12 + letra('Semi', 12).heightOfString(os, { width: c2 - 2 * pad }));
  doc.rect(m, y, faixa, altQuadro).fill(OURO);
  doc.rect(x0, y, interno, altQuadro).stroke();
  for (const x of [x0 + c1, x0 + c1 + c2]) doc.moveTo(x, y).lineTo(x, y + altQuadro).stroke();
  celula(x0 + pad, y + 3.4 * MM, c1 - 2 * pad, 'Valor recebido', formatarReais(r.valor_centavos), 'CondNegrito', tamanhoDoValor(r.valor_centavos));
  celula(x0 + c1 + pad, y + 3.4 * MM, c2 - 2 * pad, 'Ordem de Serviço', os, 'Semi', 12);
  celula(x0 + c1 + c2 + pad, y + 3.4 * MM, c3 - 2 * pad, 'Tipo de pagamento', nomeDoPagamento(r.tipo_pagamento), 'Semi', 12);
  y += altQuadro + 9 * MM;

  // Corpo
  const corpo = tamanhoDoCorpo(r);
  const opcoes = { width: largura, lineGap: corpo * 0.33, ...SEM_LIGADURA };
  const trechos = trechosDoRecibo(r);
  doc.x = m;
  doc.y = y;
  trechos.forEach((t, i) => letra(t.forte ? 'Negrito' : 'Regular', corpo, '#111').text(t.texto, { ...opcoes, continued: i < trechos.length - 1 }));
  letra('Regular', corpo, '#111').text(declaracao(e), m, doc.y + 3.5 * MM, opcoes);
  const caixa = (texto: string, topo: number, cor: string, corLetra: string) => {
    const dentro = { width: largura - 7 * MM, lineGap: 1.5, ...SEM_LIGADURA };
    const altura = letra('Regular', 10).heightOfString(texto, dentro) + 5 * MM;
    doc.lineWidth(0.85).strokeColor(cor).rect(m, topo, largura, altura).stroke();
    letra('Regular', 10, corLetra).text(texto, m + 3.5 * MM, topo + 2.5 * MM, dentro);
    return topo + altura;
  };
  let abaixo = doc.y + 3.5 * MM;
  if (r.observacoes) abaixo = caixa(`Observações: ${r.observacoes}`, abaixo, '#999', '#111') + 3.5 * MM;
  if (r.substitui) caixa(`Este recibo substitui o recibo nº ${formatarNumero(r.substitui)}, cancelado.`, abaixo, '#999', '#111');

  // Parte inferior, de baixo para cima
  const emissao = r.emitido_em ? `Emitido em ${formatarData(r.emitido_em)} às ${formatarHora(r.emitido_em)} por ${r.emitido_por_nome}` : '';
  const largEmissao = largura * 0.44;
  const meio = { width: largura * 0.34, align: 'center' as const };
  letra('Regular', 8.5, '#444');
  const altRodape = Math.max(doc.heightOfString(emissao, { width: largEmissao }), ajustes.texto_rodape ? doc.heightOfString(ajustes.texto_rodape, meio) : 0);
  const yRodape = alturaFolha - m - altRodape;
  doc.lineWidth(0.7).strokeColor(OURO).moveTo(m, yRodape - 5).lineTo(m + largura, yRodape - 5).stroke();
  doc.text(emissao, m + largura - largEmissao, yRodape, { width: largEmissao, align: 'right' });
  if (ajustes.texto_rodape) doc.text(ajustes.texto_rodape, m + largura * 0.2, yRodape, meio);
  doc.text('Recibo nº ', m, yRodape, { lineBreak: false });
  const xNumero = m + doc.widthOfString('Recibo nº ');
  letra('Negrito', 8.5).text(numero, xNumero, yRodape, { lineBreak: false });

  const baseAssinatura = yRodape - 5 - 7 * MM;
  const largCarimbo = 58 * MM;
  const altCarimbo = 36 * MM;
  const yCarimbo = baseAssinatura - altCarimbo;
  const xCarimbo = m + largura - largCarimbo;
  doc.strokeColor('#888').dash(2.5, { space: 2 }).roundedRect(xCarimbo, yCarimbo, largCarimbo, altCarimbo, 4).stroke().undash();
  letra('Regular', 7.5, '#666').text('CARIMBO', xCarimbo + 2 * MM, yCarimbo + 1.6 * MM, { characterSpacing: 0.6, lineBreak: false });
  const largAssinatura = largura - largCarimbo - 8 * MM;
  const legal = nomeLegal(e).toUpperCase();
  const altNome = letra('CondNegrito', 13).heightOfString(legal, { width: largAssinatura, characterSpacing: 0.4 });
  const yLinha = baseAssinatura - altNome - 18;
  doc.lineWidth(1).strokeColor('#000').moveTo(m, yLinha).lineTo(m + largAssinatura, yLinha).stroke();
  doc.text(legal, m, yLinha + 5, { width: largAssinatura, align: 'center', characterSpacing: 0.4 });
  letra('Regular', 9.5, '#333').text('Assinatura e carimbo do responsável pelo recebimento.', m, doc.y, { width: largAssinatura, align: 'center' });
  const yLocal = yCarimbo - 4 * MM - 14;
  letra('Regular', 12, '#111').text(localEData(e, r.data_recebimento), m, yLocal, { width: largura });

  if (r.cancelado_em) {
    const substituto = r.substituido_por ? ` Substituído pelo recibo nº ${formatarNumero(r.substituido_por)}.` : '';
    const aviso = `Recibo cancelado em ${formatarData(r.cancelado_em)} às ${formatarHora(r.cancelado_em)}. Justificativa: ${r.justificativa}${substituto}`;
    const altura = letra('Regular', 10).heightOfString(aviso, { width: largura - 7 * MM, lineGap: 1.5, ...SEM_LIGADURA }) + 5 * MM;
    caixa(aviso, yLocal - 5 * MM - altura, '#aa1414', '#7a0f0f');
  }

  return new Promise((pronto, falha) => {
    const partes: Buffer[] = [];
    doc.on('data', (p: Buffer) => partes.push(p));
    doc.on('end', () => pronto(Buffer.concat(partes)));
    doc.on('error', falha);
    doc.end();
  });
}
