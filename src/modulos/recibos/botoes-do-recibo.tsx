'use client';

import { Ban, FileDown, PencilLine, Plus, Printer } from 'lucide-react';
import Link from '@/componentes/link';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso } from '@/componentes/basicos';
import { AreaDeTexto, BotaoSalvar } from '@/componentes/formulario';
import { Janela } from '@/componentes/janela';
import { cancelarRecibo, registrarImpressao } from './acoes';
import { formatarNumero } from './texto';

type Propriedades = { numero: number; recemEmitido: boolean; imprimirAgora: boolean; cancelado: boolean; podeEmitir: boolean; podeCancelar: boolean };

export function BotoesDoRecibo({ numero, recemEmitido, imprimirAgora, cancelado, podeEmitir, podeCancelar }: Propriedades) {
  const avisar = useAvisoRapido();
  const [cancelando, setCancelando] = useState(false);
  const jaAbriu = useRef(false);

  // Vale também para Ctrl+P: toda impressão desta tela é contada.
  useEffect(() => {
    const contar = () => {
      registrarImpressao(numero)
        .then((r) => !r.ok && avisar(r.erro))
        .catch(() => avisar('A conexão falhou e esta impressão não foi registrada.'));
    };
    window.addEventListener('afterprint', contar);
    return () => window.removeEventListener('afterprint', contar);
  }, [numero, avisar]);

  const imprimir = useCallback(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll<HTMLImageElement>('.papel img')].map((i) => i.decode().catch(() => {})));
    window.print();
  }, []);

  useEffect(() => {
    if (!imprimirAgora || jaAbriu.current) return;
    jaAbriu.current = true;
    // Tira o pedido do endereço, para recarregar a página não imprimir de novo.
    window.history.replaceState(null, '', `/recibos/${numero}${recemEmitido ? '?emitido=1' : ''}`);
    void imprimir();
  }, [imprimirAgora, numero, recemEmitido, imprimir]);

  return (
    <div className="sr-botoes sr-nao-imprimir">
      <button type="button" className="rs-botao principal" onClick={imprimir}>
        <Printer className="rs-icone" aria-hidden />
        Imprimir
      </button>
      <a className="rs-botao" href={`/recibos/${numero}/pdf${recemEmitido ? '?emitido=1' : ''}`} download>
        <FileDown className="rs-icone" aria-hidden />
        Baixar PDF
      </a>
      {recemEmitido && podeEmitir && (
        <Link className="rs-botao" href="/recibos/novo">
          <Plus className="rs-icone" aria-hidden />
          Novo recibo
        </Link>
      )}
      {!cancelado && podeCancelar && (
        <>
          {podeEmitir && (
            <Link className="rs-botao" href={`/recibos/novo?corrigir=${numero}`}>
              <PencilLine className="rs-icone" aria-hidden />
              Corrigir
            </Link>
          )}
          <button type="button" className="rs-botao perigo" onClick={() => setCancelando(true)}>
            <Ban className="rs-icone" aria-hidden />
            Cancelar recibo
          </button>
          <JanelaDeCancelamento numero={numero} aberta={cancelando} aoFechar={() => setCancelando(false)} />
        </>
      )}
    </div>
  );
}

function JanelaDeCancelamento({ numero, aberta, aoFechar }: { numero: number; aberta: boolean; aoFechar: () => void }) {
  const avisar = useAvisoRapido();
  const [salvando, iniciar] = useTransition();
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [erroNoCampo, setErroNoCampo] = useState('');
  const confirmar = () =>
    iniciar(async () => {
      setErro('');
      setErroNoCampo('');
      try {
        const r = await cancelarRecibo(numero, texto);
        if (r.ok) {
          aoFechar();
          return avisar(`Recibo nº ${formatarNumero(numero)} cancelado`);
        }
        if (r.campos?.justificativa) return setErroNoCampo(r.campos.justificativa);
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou. Confira a situação do recibo antes de tentar de novo.');
      }
    });
  return (
    <Janela titulo={`Cancelar o recibo nº ${formatarNumero(numero)}?`} aberta={aberta} aoFechar={aoFechar}>
      <p>O recibo continua no histórico, sai dos totais e o número não volta a ser usado. O cancelamento é definitivo.</p>
      {erro && (
        <Aviso tom="erro">
          <p>{erro}</p>
        </Aviso>
      )}
      <AreaDeTexto rotulo="Justificativa" value={texto} maxLength={500} erro={erroNoCampo} onChange={(e) => setTexto(e.target.value)} />
      <div className="acoes">
        <button type="button" className="rs-botao" onClick={aoFechar}>
          Voltar
        </button>
        <BotaoSalvar type="button" className="rs-botao perigo" salvando={salvando} onClick={confirmar}>
          Confirmar cancelamento
        </BotaoSalvar>
      </div>
    </Janela>
  );
}
