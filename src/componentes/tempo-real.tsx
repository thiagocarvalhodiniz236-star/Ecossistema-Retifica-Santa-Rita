'use client';

import { CloudCheck, CloudOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, startTransition, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { bancoNoNavegador } from '@/lib/supabase/navegador';

type Conexao = 'conectando' | 'ligada' | 'fora';
const Contexto = createContext<Conexao>('ligada');
export const useConexao = () => useContext(Contexto);

const TABELAS = ['usuarios', 'configuracoes', 'auditoria', 'recibos', 'recibos_modelos', 'configuracoes_recibos'] as const;

/** Atualiza a tela aberta quando algo muda no banco. O banco só avisa sobre o que a pessoa pode ver. */
export function TempoReal({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [conexao, definirConexao] = useState<Conexao>('conectando');
  const [atualizando, iniciar] = useTransition();
  const andamento = useRef({ ocupado: false, pendente: false });

  // Uma atualização por vez: o que muda durante uma delas entra na próxima, em vez de disputar com ela.
  useEffect(() => {
    andamento.current.ocupado = atualizando;
    if (atualizando || !andamento.current.pendente) return;
    andamento.current.pendente = false;
    iniciar(() => router.refresh());
  }, [atualizando, router]);

  useEffect(() => {
    const banco = bancoNoNavegador();
    let espera: ReturnType<typeof setTimeout> | undefined;
    let caiu = false;
    // Em transição: uma mudança urgente aqui, antes de a página terminar de carregar, faria o React refazê-la.
    const setConexao = (c: Conexao) => startTransition(() => definirConexao(c));
    const atualizar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        if (andamento.current.ocupado) andamento.current.pendente = true;
        else iniciar(() => router.refresh());
      }, 250);
    };

    const canal = banco.channel('empresa');
    for (const table of TABELAS) canal.on('postgres_changes', { event: '*', schema: 'public', table }, atualizar);
    canal.subscribe((estado) => {
      if (estado === 'SUBSCRIBED') {
        setConexao('ligada');
        if (caiu) atualizar();
        caiu = false;
      } else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') {
        caiu = true;
        setConexao('fora');
      }
    });

    const saiu = () => {
      caiu = true;
      setConexao('fora');
    };
    const voltou = () => {
      setConexao(canal.state === 'joined' ? 'ligada' : 'conectando');
      atualizar();
    };
    // Confere tudo ao voltar para a aba: o celular pode ter suspendido a conexão.
    const olhou = () => document.visibilityState === 'visible' && atualizar();
    window.addEventListener('offline', saiu);
    window.addEventListener('online', voltou);
    document.addEventListener('visibilitychange', olhou);
    // Quem perde o acesso deixa de receber avisos do banco. Esta conferência fecha a tela que ficou aberta.
    const conferencia = setInterval(olhou, 60_000);
    return () => {
      clearTimeout(espera);
      clearInterval(conferencia);
      window.removeEventListener('offline', saiu);
      window.removeEventListener('online', voltou);
      document.removeEventListener('visibilitychange', olhou);
      void banco.removeChannel(canal);
    };
  }, [router]);

  return <Contexto value={conexao}>{children}</Contexto>;
}

export function SituacaoDaConexao() {
  const conexao = useConexao();
  const Icone = conexao === 'fora' ? CloudOff : CloudCheck;
  const texto = { ligada: 'Atualizado agora', conectando: 'Conectando', fora: 'Sem conexão' }[conexao];
  return (
    <span className={`rs-vivo ${conexao === 'fora' ? 'fora' : ''}`} role="status">
      <Icone className="rs-icone p" aria-hidden />
      {texto}
    </span>
  );
}
