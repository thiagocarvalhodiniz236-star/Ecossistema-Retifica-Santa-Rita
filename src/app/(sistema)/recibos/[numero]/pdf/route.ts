import { notFound } from 'next/navigation';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { lerAjustes, lerImagem, lerRecibo } from '@/modulos/recibos/consultas';
import { reciboEmPdf } from '@/modulos/recibos/pdf';
import { ehSegundaVia, formatarNumero } from '@/modulos/recibos/texto';

export async function GET(pedido: Request, { params }: { params: Promise<{ numero: string }> }) {
  await exigirSessao('recibos.ver');
  const recibo = await lerRecibo((await params).numero);
  if (!recibo) notFound();
  const ajustes = await lerAjustes();
  const logo = ajustes.mostrar_logo && recibo.logo_id ? await lerImagem(recibo.logo_id) : null;
  const original = new URL(pedido.url).searchParams.get('emitido') === '1';
  const pdf = await reciboEmPdf(recibo, ajustes, logo, ehSegundaVia(recibo.impressoes, original));
  const banco = await bancoDoUsuario();
  const { error } = await banco.rpc('registrar_saida_do_recibo', { p_numero: recibo.numero, p_pdf: true });
  if (error) throw new Error(error.message);
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="recibo-${formatarNumero(recibo.numero)}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}
