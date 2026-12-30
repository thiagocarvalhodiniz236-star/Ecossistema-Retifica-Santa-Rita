import { SearchX } from 'lucide-react';
import Link from '@/componentes/link';
import { Vazio } from '@/componentes/basicos';

export default function NaoEncontrado() {
  return (
    <div className="rs-pagina">
      <section className="rs-painel">
        <Vazio icone={SearchX} titulo="Página não encontrada" acao={<Link className="rs-botao" href="/">Ir para o painel</Link>}>
          Confira o endereço ou volte ao painel.
        </Vazio>
      </section>
    </div>
  );
}
