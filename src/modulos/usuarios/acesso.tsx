'use client';

import { KeyRound, UserCheck, UserX } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso, Painel } from '@/componentes/basicos';
import { BotaoSalvar } from '@/componentes/formulario';
import { Janela } from '@/componentes/janela';
import { definirAcesso, gerarNovaSenha, type Credencial } from './acoes';
import { JanelaDaCredencial } from './credencial';

type Pedido = 'senha' | 'desativar' | 'reativar';

export function AcessoDoUsuario({ id, nome, ativo }: { id: string; nome: string; ativo: boolean }) {
  const avisar = useAvisoRapido();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [credencial, setCredencial] = useState<Credencial | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const textos = {
    senha: { titulo: `Gerar senha nova para ${nome}?`, texto: 'A senha atual deixa de valer e os aparelhos em que a pessoa está conectada saem do sistema.', botao: 'Gerar senha nova' },
    desativar: { titulo: `Desativar ${nome}?`, texto: 'A pessoa perde o acesso na hora. O cadastro e tudo o que ela fez continuam no histórico, e você pode reativar depois.', botao: 'Desativar usuário' },
    reativar: { titulo: `Reativar ${nome}?`, texto: 'A pessoa volta a entrar com a mesma senha e as mesmas permissões.', botao: 'Reativar usuário' },
  };
  const abrir = (p: Pedido) => {
    setErro('');
    setPedido(p);
  };
  const confirmar = () =>
    iniciar(async () => {
      try {
        if (pedido === 'senha') {
          const r = await gerarNovaSenha(id);
          if (!r.ok) return setErro(r.erro);
          setPedido(null);
          return setCredencial(r.dados);
        }
        const r = await definirAcesso(id, pedido === 'reativar');
        if (!r.ok) return setErro(r.erro);
        setPedido(null);
        avisar(pedido === 'reativar' ? 'Usuário reativado' : 'Usuário desativado');
      } catch {
        setErro('A conexão falhou. Confira a situação do usuário antes de tentar de novo.');
      }
    });
  const t = pedido && textos[pedido];

  return (
    <Painel titulo="Acesso">
      <div className="sr-botoes">
        {ativo && (
          <button type="button" className="rs-botao" onClick={() => abrir('senha')}>
            <KeyRound className="rs-icone" aria-hidden />
            Gerar senha nova
          </button>
        )}
        <button type="button" className={`rs-botao ${ativo ? 'perigo' : ''}`} onClick={() => abrir(ativo ? 'desativar' : 'reativar')}>
          {ativo ? <UserX className="rs-icone" aria-hidden /> : <UserCheck className="rs-icone" aria-hidden />}
          {ativo ? 'Desativar' : 'Reativar'}
        </button>
      </div>
      <Janela titulo={t?.titulo ?? ''} aberta={t !== null} aoFechar={() => setPedido(null)}>
        <p>{t?.texto}</p>
        {erro && (
          <Aviso tom="erro">
            <p>{erro}</p>
          </Aviso>
        )}
        <div className="acoes">
          <button type="button" className="rs-botao" onClick={() => setPedido(null)}>
            Voltar
          </button>
          <BotaoSalvar type="button" className={`rs-botao ${pedido === 'desativar' ? 'perigo' : 'principal'}`} salvando={salvando} onClick={confirmar}>
            {t?.botao}
          </BotaoSalvar>
        </div>
      </Janela>
      <JanelaDaCredencial credencial={credencial} aoFechar={() => setCredencial(null)} />
    </Painel>
  );
}
