import { cookies } from 'next/headers';
import Image from 'next/image';
import Link from '@/componentes/link';
import type { ReactNode } from 'react';
import { AvisosRapidos } from '@/componentes/aviso-rapido';
import { MenuCelular, MenuLateral, TrocarTema } from '@/componentes/menu';
import { SituacaoDaConexao, TempoReal } from '@/componentes/tempo-real';
import { exigirSessao, pode } from '@/lib/sessao';
import { MENU } from '@/modulos/registro';
import { nomeDoPapel } from '@/modulos/usuarios/esquema';

export default async function Moldura({ children }: { children: ReactNode }) {
  const sessao = await exigirSessao();
  const tema = (await cookies()).get('tema')?.value ?? 'escritorio';
  const liberados = MENU.filter((m) => pode(sessao, m.permissao)).map((m) => m.href);
  return (
    <TempoReal>
      <AvisosRapidos>
        <a href="#conteudo" className="rs-botao sr-pular">
          Ir para o conteúdo
        </a>
        <div className="rs-app sr-app">
          <nav className="rs-lateral" aria-label="Menu principal">
            <div className="rs-marca">
              <Image src="/marca/simbolo-menu.png" width={50} height={29} alt="" unoptimized priority />
              <span style={{ font: '600 17px/18px var(--font-titulo)', color: 'var(--prata)' }}>
                Retífica
                <br />
                Santa Rita
              </span>
            </div>
            <MenuLateral liberados={liberados} />
            <Link href="/minha-conta" className="conta">
              <b>{sessao.nome}</b>
              {nomeDoPapel(sessao.papel)}
            </Link>
          </nav>
          <div className="sr-principal">
            <header className="rs-topo">
              <span className="sr-empresa">{sessao.empresa}</span>
              <div className="fim">
                <SituacaoDaConexao />
                <TrocarTema inicial={tema} />
              </div>
            </header>
            <main id="conteudo" tabIndex={-1}>
              {children}
            </main>
          </div>
          <MenuCelular liberados={liberados} />
        </div>
      </AvisosRapidos>
    </TempoReal>
  );
}
