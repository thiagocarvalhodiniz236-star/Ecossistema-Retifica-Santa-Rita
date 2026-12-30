import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Cabeca } from '@/componentes/basicos';
import { exigirSessao, pode } from '@/lib/sessao';
import { lerModelos } from '@/modulos/recibos/consultas';
import { ListaDeModelos } from '@/modulos/recibos/lista-modelos';

export const metadata: Metadata = { title: 'Modelos de recibo' };

export default async function ModelosDeRecibo() {
  const sessao = await exigirSessao('configuracoes.editar');
  const modelos = await lerModelos();
  return (
    <div className="rs-pagina">
      <Link href={pode(sessao, 'recibos.ver') ? '/recibos' : '/configuracoes'} className="sr-voltar">
        <ChevronLeft className="rs-icone p" aria-hidden />
        {pode(sessao, 'recibos.ver') ? 'Recibos' : 'Configurações'}
      </Link>
      <Cabeca titulo="Modelos de recibo" apoio="Textos prontos para emitir mais rápido." />
      <ListaDeModelos modelos={modelos} />
    </div>
  );
}
