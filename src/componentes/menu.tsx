'use client';

import { CircleUserRound, Moon, Sun } from 'lucide-react';
import Link from '@/componentes/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { MENU } from '@/modulos/registro';

const ativo = (href: string, caminho: string) =>
  (href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`)) ? ('page' as const) : undefined;

export function MenuLateral({ liberados }: { liberados: string[] }) {
  const caminho = usePathname();
  return MENU.filter((m) => liberados.includes(m.href)).map(({ href, nome, icone: Icone }) => (
    <Link key={href} href={href} aria-current={ativo(href, caminho)}>
      <Icone className="rs-icone" aria-hidden />
      {nome}
    </Link>
  ));
}

export function MenuCelular({ liberados }: { liberados: string[] }) {
  const caminho = usePathname();
  const itens = [...MENU.filter((m) => liberados.includes(m.href)), { href: '/minha-conta', curto: 'Conta', icone: CircleUserRound }];
  return (
    <nav className="rs-base sr-base" aria-label="Menu" style={{ gridTemplateColumns: `repeat(${itens.length}, 1fr)` }}>
      {itens.map(({ href, curto, icone: Icone }) => (
        <Link key={href} href={href} aria-current={ativo(href, caminho)}>
          <Icone className="rs-icone" aria-hidden />
          {curto}
        </Link>
      ))}
    </nav>
  );
}

export function TrocarTema({ inicial }: { inicial: string }) {
  const [tema, setTema] = useState(inicial);
  const outro = tema === 'oficina' ? 'escritorio' : 'oficina';
  const Icone = tema === 'oficina' ? Sun : Moon;
  const nome = outro === 'oficina' ? 'Usar o tema Oficina (escuro)' : 'Usar o tema Escritório (claro)';
  return (
    <button
      type="button"
      className="rs-botao leve icone"
      aria-label={nome}
      title={nome}
      onClick={() => {
        document.cookie = `tema=${outro}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.dataset.tema = outro;
        setTema(outro);
      }}
    >
      <Icone className="rs-icone" aria-hidden />
    </button>
  );
}
