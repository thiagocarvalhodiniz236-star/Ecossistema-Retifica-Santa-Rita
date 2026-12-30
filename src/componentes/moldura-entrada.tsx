import Image from 'next/image';
import type { ReactNode } from 'react';

export function MolduraDeEntrada({ titulo, apoio, children }: { titulo: string; apoio: string; children: ReactNode }) {
  return (
    <div className="sr-entrada">
      <div className="sr-entrada-marca">
        <Image src="/marca/logo-fundo-escuro.png" width={785} height={605} alt="Retífica Santa Rita" priority unoptimized />
      </div>
      <main className="sr-entrada-form">
        <div>
          <div>
            <h1 className="rs-h1">{titulo}</h1>
            <p className="sr-apoio">{apoio}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
