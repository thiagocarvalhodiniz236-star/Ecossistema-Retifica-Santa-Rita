import type { LucideIcon } from 'lucide-react';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

type Tom = 'informacao' | 'sucesso' | 'atencao' | 'erro';
const ICONE = { informacao: Info, sucesso: CircleCheck, atencao: TriangleAlert, erro: TriangleAlert };

export function Aviso({ tom = 'informacao', children }: { tom?: Tom; children: ReactNode }) {
  const Icone = ICONE[tom];
  return (
    <div className={`rs-aviso ${tom}`} role={tom === 'erro' || tom === 'atencao' ? 'alert' : 'status'}>
      <Icone className="rs-icone" aria-hidden />
      <div className="sr-aviso-texto">{children}</div>
    </div>
  );
}

export function Etiqueta({ tom, icone: Icone, children }: { tom?: Tom; icone: LucideIcon; children: ReactNode }) {
  return (
    <span className={`rs-etiqueta ${tom ?? ''}`}>
      <Icone className="rs-icone p" aria-hidden />
      {children}
    </span>
  );
}

export function Vazio({ icone: Icone, titulo, children, acao }: { icone: LucideIcon; titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="rs-vazio">
      <Icone className="rs-icone g" aria-hidden />
      <h2 className="rs-h2">{titulo}</h2>
      <p>{children}</p>
      {acao}
    </div>
  );
}

export function Cabeca({ titulo, apoio, children }: { titulo: string; apoio?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rs-cabeca">
      <div>
        <h1 className="rs-h1">{titulo}</h1>
        {apoio && <p className="sr-apoio">{apoio}</p>}
      </div>
      {children}
    </div>
  );
}

export function Painel({ titulo, acao, children }: { titulo?: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="rs-painel">
      {titulo && (
        <header>
          <h2 className="rs-h2">{titulo}</h2>
          {acao}
        </header>
      )}
      <div className={titulo ? 'corpo' : 'corpo sr-corpo-cheio'}>{children}</div>
    </section>
  );
}

export function Carregando({ o }: { o: string }) {
  return (
    <div className="rs-pagina" aria-busy="true">
      <span className="rs-esq" style={{ width: 220, height: 30 }} />
      <section className="rs-painel sr-esqueleto">
        {[55, 90, 70, 82, 60, 76].map((l) => (
          <span key={l} className="rs-esq" style={{ width: `${l}%` }} />
        ))}
        <span className="rs-apoio" role="status">
          Carregando {o}
        </span>
      </section>
    </div>
  );
}
