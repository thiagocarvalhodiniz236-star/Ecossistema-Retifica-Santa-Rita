'use client';

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

// Destino já pedido e ainda não aberto: dois filtros mudados em seguida se somam, em vez de o segundo desfazer o primeiro.
let pedido: { caminho: string; filtros: URLSearchParams } | null = null;

function useEndereco() {
  const router = useRouter();
  const caminho = usePathname();
  const atuais = useSearchParams();
  const [mudando, iniciar] = useTransition();
  useEffect(() => {
    pedido = null;
  }, [atuais, caminho]);
  const mudar = (novos: Record<string, string>) => {
    const p = new URLSearchParams(pedido?.caminho === caminho ? pedido.filtros : atuais);
    if (!('pagina' in novos)) p.delete('pagina');
    for (const [c, v] of Object.entries(novos)) {
      if (v) p.set(c, v);
      else p.delete(c);
    }
    pedido = { caminho, filtros: p };
    iniciar(() => router.replace(p.size ? `${caminho}?${p}` : caminho, { scroll: false }));
  };
  return { atuais, mudar, mudando };
}

export function Busca({ rotulo }: { rotulo: string }) {
  const { atuais, mudar, mudando } = useEndereco();
  const noEndereco = atuais.get('busca') ?? '';
  const [texto, setTexto] = useState(noEndereco);
  const enviado = useRef(noEndereco);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  // O endereço também muda por fora: botão voltar e "Limpar filtros".
  useEffect(() => {
    if (noEndereco !== enviado.current) {
      enviado.current = noEndereco;
      setTexto(noEndereco);
    }
  }, [noEndereco]);
  useEffect(() => () => clearTimeout(espera.current), []);
  const digitar = (v: string) => {
    setTexto(v);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      enviado.current = v.trim();
      mudar({ busca: v.trim() });
    }, 300);
  };
  return (
    <span className="rs-busca" aria-busy={mudando}>
      <Search className="rs-icone" aria-hidden />
      <input className="rs-entrada" type="search" aria-label={rotulo} placeholder={rotulo} value={texto} maxLength={80} onChange={(e) => digitar(e.target.value)} />
    </span>
  );
}

export function Filtro({ chave, rotulo, todos, opcoes }: { chave: string; rotulo: string; todos: string; opcoes: { valor: string; nome: string }[] }) {
  const { atuais, mudar } = useEndereco();
  return (
    <select className="rs-entrada" aria-label={rotulo} value={atuais.get(chave) ?? ''} onChange={(e) => mudar({ [chave]: e.target.value })}>
      <option value="">{todos}</option>
      {opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.nome}
        </option>
      ))}
    </select>
  );
}

export function FiltroData({ chave, rotulo }: { chave: string; rotulo: string }) {
  const { atuais, mudar } = useEndereco();
  return (
    <label className="sr-filtro-data">
      {rotulo}
      <input className="rs-entrada" type="date" value={atuais.get(chave) ?? ''} onChange={(e) => mudar({ [chave]: e.target.value })} />
    </label>
  );
}

export function LimparFiltros() {
  const { atuais, mudar } = useEndereco();
  return (
    <button type="button" className="rs-botao" onClick={() => mudar(Object.fromEntries([...atuais.keys()].map((c) => [c, ''])))}>
      Limpar filtros
    </button>
  );
}

export function Coluna({ chave, padrao, children }: { chave: string; padrao?: 'sobe' | 'desce'; children: string }) {
  const { atuais, mudar } = useEndereco();
  const ordem = atuais.get('ordem') ?? '';
  const sobe = ordem === chave || (!ordem && padrao === 'sobe');
  const desce = ordem === `-${chave}` || (!ordem && padrao === 'desce');
  const Icone = desce ? ArrowDown : ArrowUp;
  return (
    <th scope="col" aria-sort={sobe ? 'ascending' : desce ? 'descending' : undefined}>
      <button type="button" onClick={() => mudar({ ordem: sobe ? `-${chave}` : chave })}>
        {children}
        {(sobe || desce) && <Icone className="rs-icone p" aria-hidden />}
      </button>
    </th>
  );
}

export function Paginas({ pagina, porPagina, total, o }: { pagina: number; porPagina: number; total: number; o: [singular: string, plural: string] }) {
  const { mudar } = useEndereco();
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  const inicio = Math.min(Math.max(1, pagina - 2), Math.max(1, ultima - 4));
  const numeros = Array.from({ length: Math.min(5, ultima) }, (_, i) => inicio + i);
  const ir = (n: number) => mudar({ pagina: n === 1 ? '' : String(n) });
  return (
    <div className="rs-paginas">
      <span>
        {(pagina - 1) * porPagina + 1} a {Math.min(pagina * porPagina, total)} de {total} {total === 1 ? o[0] : o[1]}
      </span>
      {ultima > 1 && (
        <nav aria-label="Páginas">
          <button type="button" aria-label="Página anterior" disabled={pagina === 1} onClick={() => ir(pagina - 1)}>
            <ChevronLeft className="rs-icone p" aria-hidden />
          </button>
          {numeros.map((n) => (
            <button key={n} type="button" aria-label={`Página ${n}`} aria-current={n === pagina ? 'page' : undefined} onClick={() => ir(n)}>
              {n}
            </button>
          ))}
          <button type="button" aria-label="Próxima página" disabled={pagina === ultima} onClick={() => ir(pagina + 1)}>
            <ChevronRight className="rs-icone p" aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}
