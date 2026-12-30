'use client';

import { Copy } from 'lucide-react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Janela } from '@/componentes/janela';
import type { Credencial } from './acoes';

/** A senha aparece só nesta janela. Depois de fechada, só gerando outra. */
export function JanelaDaCredencial({ credencial, aoFechar }: { credencial: Credencial | null; aoFechar: () => void }) {
  const avisar = useAvisoRapido();
  const copiar = async () => {
    if (!credencial) return;
    try {
      await navigator.clipboard.writeText(`Endereço: ${location.origin}\nE-mail: ${credencial.email}\nSenha temporária: ${credencial.senha}`);
      avisar('Acesso copiado');
    } catch {
      avisar('Não foi possível copiar. Selecione e copie a senha.');
    }
  };
  return (
    <Janela titulo={`Acesso de ${credencial?.nome ?? ''}`} aberta={credencial !== null} aoFechar={aoFechar}>
      <p>Entregue estes dados à pessoa agora. A senha não aparece de novo e será trocada no primeiro acesso.</p>
      <dl className="sr-credencial">
        <div>
          <dt>E-mail</dt>
          <dd>{credencial?.email}</dd>
        </div>
        <div>
          <dt>Senha temporária</dt>
          <dd data-testid="senha-temporaria">{credencial?.senha}</dd>
        </div>
      </dl>
      <div className="acoes">
        <button type="button" className="rs-botao" onClick={copiar}>
          <Copy className="rs-icone" aria-hidden />
          Copiar acesso
        </button>
        <button type="button" className="rs-botao principal" onClick={aoFechar}>
          Já entreguei
        </button>
      </div>
    </Janela>
  );
}
