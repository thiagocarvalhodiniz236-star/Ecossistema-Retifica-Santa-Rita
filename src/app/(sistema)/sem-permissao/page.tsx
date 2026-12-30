import { Lock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Vazio } from '@/componentes/basicos';

export const metadata: Metadata = { title: 'Sem permissão' };

export default function SemPermissao() {
  return (
    <div className="rs-pagina">
      <section className="rs-painel">
        <Vazio icone={Lock} titulo="Você não tem acesso a esta área" acao={<Link className="rs-botao" href="/">Ir para o painel</Link>}>
          Se precisar dela no seu trabalho, peça ao administrador para liberar.
        </Vazio>
      </section>
    </div>
  );
}
