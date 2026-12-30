'use client';

import { CloudOff } from 'lucide-react';
import { Vazio } from '@/componentes/basicos';

export default function Falha({ reset }: { reset: () => void }) {
  return (
    <div className="rs-pagina">
      <section className="rs-painel" role="alert">
        <Vazio
          icone={CloudOff}
          titulo="Esta tela não carregou"
          acao={
            <button type="button" className="rs-botao" onClick={() => (navigator.onLine ? location.reload() : reset())}>
              Tentar de novo
            </button>
          }
        >
          Nada foi perdido. Confira a internet e tente de novo. Se continuar, avise o administrador.
        </Vazio>
      </section>
    </div>
  );
}
