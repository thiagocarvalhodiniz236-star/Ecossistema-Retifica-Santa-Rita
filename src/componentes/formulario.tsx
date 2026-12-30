'use client';

import { LoaderCircle, TriangleAlert } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import type { Conflito } from '@/lib/resultado';
import { Aviso } from './basicos';
import { useConexao } from './tempo-real';

type Base = { rotulo: string; ajuda?: ReactNode; erro?: string; opcional?: boolean; largura?: 'm' | 't' };

function Moldura({ id, rotulo, ajuda, erro, opcional, largura, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={`rs-campo ${largura ?? ''}`}>
      <label htmlFor={id}>
        {rotulo} {opcional && <span className="opc">(opcional)</span>}
      </label>
      {children}
      {erro ? (
        <span className="falha" id={`${id}-ajuda`}>
          <TriangleAlert className="rs-icone p" aria-hidden />
          {erro}
        </span>
      ) : (
        ajuda && (
          <span className="ajuda" id={`${id}-ajuda`}>
            {ajuda}
          </span>
        )
      )}
    </div>
  );
}

const ligar = (id: string, { erro, ajuda }: Base) => ({
  id,
  className: 'rs-entrada',
  'aria-invalid': erro ? true : undefined,
  'aria-describedby': erro || ajuda ? `${id}-ajuda` : undefined,
});

export function Campo({ rotulo, ajuda, erro, opcional, largura, ...resto }: Base & Omit<ComponentProps<'input'>, 'id'>) {
  const id = useId();
  const base = { rotulo, ajuda, erro, opcional, largura };
  return (
    <Moldura id={id} {...base}>
      <input {...ligar(id, base)} {...resto} />
    </Moldura>
  );
}

export function AreaDeTexto({ rotulo, ajuda, erro, opcional, largura, ...resto }: Base & Omit<ComponentProps<'textarea'>, 'id'>) {
  const id = useId();
  const base = { rotulo, ajuda, erro, opcional, largura };
  return (
    <Moldura id={id} {...base}>
      <textarea {...ligar(id, base)} {...resto} />
    </Moldura>
  );
}

export function Selecao({ rotulo, ajuda, erro, opcional, largura, children, ...resto }: Base & Omit<ComponentProps<'select'>, 'id'>) {
  const id = useId();
  const base = { rotulo, ajuda, erro, opcional, largura };
  return (
    <Moldura id={id} {...base}>
      <select {...ligar(id, base)} {...resto}>
        {children}
      </select>
    </Moldura>
  );
}

export function CampoSenha(props: Base & Omit<ComponentProps<'input'>, 'id' | 'type'>) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="sr-senha">
      <Campo {...props} type={visivel ? 'text' : 'password'} />
      <button type="button" className="rs-link" aria-pressed={visivel} onClick={() => setVisivel(!visivel)}>
        {visivel ? 'Esconder senha' : 'Mostrar senha'}
      </button>
    </div>
  );
}

/** Fica bloqueado enquanto salva e enquanto não há conexão. */
export function BotaoSalvar({ salvando, children, ...resto }: ComponentProps<'button'> & { salvando: boolean }) {
  const conexao = useConexao();
  return (
    <button type="submit" className="rs-botao principal" {...resto} disabled={salvando || conexao === 'fora' || resto.disabled}>
      {salvando && <LoaderCircle className="rs-icone rs-gira" aria-hidden />}
      {salvando ? 'Salvando' : children}
    </button>
  );
}

/** Mostra o que a outra pessoa mudou e deixa escolher entre os dois conjuntos de dados. */
export function AvisoDeConflito<T extends Record<string, string>>({
  conflito,
  meus,
  rotulos,
  aoUsarAtuais,
  aoManterMeus,
}: {
  conflito: Conflito<T>;
  meus: T;
  rotulos: Partial<Record<keyof T, string>>;
  aoUsarAtuais: () => void;
  aoManterMeus: () => void;
}) {
  const diferentes = Object.entries(rotulos).filter(([c]) => conflito.atual[c] !== meus[c]);
  return (
    <Aviso tom="atencao">
      <p>
        <strong>{conflito.quem} mudou este cadastro enquanto você editava.</strong> Nada seu foi salvo ainda.
      </p>
      {diferentes.length > 0 && (
        <div className="rs-tabela-rolar">
          <table className="sr-comparar">
            <thead>
              <tr>
                <th scope="col">Campo</th>
                <th scope="col">Está salvo</th>
                <th scope="col">Você digitou</th>
              </tr>
            </thead>
            <tbody>
              {diferentes.map(([c, rotulo]) => (
                <tr key={c}>
                  <th scope="row">{rotulo}</th>
                  <td>{conflito.atual[c] || 'vazio'}</td>
                  <td>{meus[c] || 'vazio'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="sr-botoes">
        <button type="button" className="rs-botao" onClick={aoUsarAtuais}>
          Usar os dados salvos
        </button>
        <button type="button" className="rs-botao" onClick={aoManterMeus}>
          Manter os meus e revisar
        </button>
      </div>
    </Aviso>
  );
}
