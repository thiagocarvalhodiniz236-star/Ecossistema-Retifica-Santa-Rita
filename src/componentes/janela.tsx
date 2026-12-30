'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Janela nativa: prende o foco, fecha com Esc e devolve o foco ao botão que a abriu. */
export function Janela({ titulo, aberta, aoFechar, children }: { titulo: string; aberta: boolean; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (aberta && !d?.open) d?.showModal();
    if (!aberta && d?.open) d.close();
  }, [aberta]);
  return (
    <dialog ref={ref} className="rs-janela" aria-labelledby={id} onClose={aoFechar}>
      {aberta && (
        <>
          <h2 className="rs-h2" id={id}>
            {titulo}
          </h2>
          {children}
        </>
      )}
    </dialog>
  );
}
