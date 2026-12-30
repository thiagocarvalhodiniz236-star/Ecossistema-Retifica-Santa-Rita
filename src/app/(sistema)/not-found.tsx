import { SearchX } from 'lucide-react';
import Link from '@/componentes/link';
import { Vazio } from '@/componentes/basicos';

export default function NaoEncontrado() {
  return (
    <div className="rs-pagina">
      <section className="rs-painel">
        <Vazio icone={SearchX} titulo="Registro não encontrado" acao={<Link className="rs-botao" href="/">Ir para o painel</Link>}>
          O endereço está incompleto ou o registro não existe nesta empresa.
        </Vazio>
      </section>
    </div>
  );
}
