import { z } from 'zod';
import { exigirSessao } from '@/lib/sessao';
import { lerImagem } from '@/modulos/recibos/consultas';

/** Logomarca da empresa de quem está logado. Uma imagem gravada nunca muda, então o navegador pode guardá-la. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await exigirSessao();
  const { id } = await params;
  const imagem = z.uuid().safeParse(id).success ? await lerImagem(id) : null;
  if (!imagem) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(imagem), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=31536000, immutable' },
  });
}
