'use client';

import { CircleCheck } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

const Contexto = createContext<(texto: string) => void>(() => {});
export const useAvisoRapido = () => useContext(Contexto);

/** Confirma uma operação sem interromper a pessoa. */
export function AvisosRapidos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null);
  const mostrar = useCallback((texto: string) => setAviso({ texto, n: Date.now() }), []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);
  return (
    <Contexto value={mostrar}>
      {children}
      <div className="sr-rapidos" role="status" aria-live="polite">
        {aviso && (
          <div className="rs-rapido" key={aviso.n}>
            <CircleCheck className="rs-icone" aria-hidden />
            {aviso.texto}
          </div>
        )}
      </div>
    </Contexto>
  );
}
