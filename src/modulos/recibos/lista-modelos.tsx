'use client';

import { Archive, FileText, PencilLine, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso, Vazio } from '@/componentes/basicos';
import { AreaDeTexto, BotaoSalvar, Campo, Selecao } from '@/componentes/formulario';
import { Janela } from '@/componentes/janela';
import { arquivarModelo, salvarModelo } from './acoes';
import type { CamposDoModelo, Modelo } from './esquema';
import { nomeDoPagamento, PAGAMENTOS } from './texto';

const VAZIO: CamposDoModelo = { nome: '', tipo_pagamento: '', descricao: '', observacoes: '' };

export function ListaDeModelos({ modelos }: { modelos: Modelo[] }) {
  const avisar = useAvisoRapido();
  const [aberto, setAberto] = useState<{ tipo: 'salvar' | 'arquivar'; modelo?: Modelo } | null>(null);
  const [dados, setDados] = useState(VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const mudar = (novo: Partial<CamposDoModelo>) => setDados((d) => ({ ...d, ...novo }));
  const abrir = (tipo: 'salvar' | 'arquivar', modelo?: Modelo) => {
    setErro('');
    setErros({});
    setDados(modelo ? { nome: modelo.nome, tipo_pagamento: modelo.tipo_pagamento ?? '', descricao: modelo.descricao, observacoes: modelo.observacoes } : VAZIO);
    setAberto({ tipo, modelo });
  };
  const confirmar = () =>
    iniciar(async () => {
      if (!aberto) return;
      const { tipo, modelo } = aberto;
      setErro('');
      setErros({});
      try {
        const r = tipo === 'arquivar' && modelo ? await arquivarModelo(modelo.id, modelo.versao) : await salvarModelo(dados, modelo && { id: modelo.id, versao: modelo.versao });
        if (r.ok) {
          setAberto(null);
          return avisar(tipo === 'arquivar' ? 'Modelo arquivado' : 'Modelo salvo');
        }
        setErros(r.campos ?? {});
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou. Confira a lista antes de tentar de novo.');
      }
    });

  const novo = (
    <button type="button" className="rs-botao principal" onClick={() => abrir('salvar')}>
      <Plus className="rs-icone" aria-hidden />
      Criar modelo
    </button>
  );
  return (
    <section className="rs-painel">
      {modelos.length ? (
        <>
          <header>
            <h2 className="rs-h2">
              {modelos.length} {modelos.length === 1 ? 'modelo' : 'modelos'}
            </h2>
            {novo}
          </header>
          <ul className="sr-modelos">
            {modelos.map((m) => (
              <li key={m.id}>
                <div>
                  <strong>{m.nome}</strong>
                  <p className="rs-apoio">{[m.tipo_pagamento && nomeDoPagamento(m.tipo_pagamento), m.descricao, m.observacoes].filter(Boolean).join(' · ') || 'Sem textos preenchidos'}</p>
                </div>
                <div className="sr-botoes">
                  <button type="button" className="rs-botao" aria-label={`Editar ${m.nome}`} onClick={() => abrir('salvar', m)}>
                    <PencilLine className="rs-icone" aria-hidden />
                    Editar
                  </button>
                  <button type="button" className="rs-botao" aria-label={`Arquivar ${m.nome}`} onClick={() => abrir('arquivar', m)}>
                    <Archive className="rs-icone" aria-hidden />
                    Arquivar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Vazio icone={FileText} titulo="Nenhum modelo ainda" acao={novo}>
          Crie um modelo para cada recebimento que se repete. Quem emite escolhe o modelo e só completa o nome e o valor.
        </Vazio>
      )}
      <Janela
        titulo={aberto?.tipo === 'arquivar' ? `Arquivar ${aberto.modelo?.nome}?` : aberto?.modelo ? 'Editar modelo' : 'Criar modelo'}
        aberta={aberto !== null}
        aoFechar={() => setAberto(null)}
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            confirmar();
          }}
        >
          {aberto?.tipo === 'arquivar' ? (
            <p>O modelo sai da lista de quem emite. Os recibos já emitidos não mudam.</p>
          ) : (
            <p>Os recibos já emitidos não mudam quando um modelo é alterado.</p>
          )}
          {erro && (
            <Aviso tom="erro">
              <p>{erro}</p>
            </Aviso>
          )}
          {aberto?.tipo === 'salvar' && (
            <div className="rs-form">
              <Campo rotulo="Nome do modelo" value={dados.nome} maxLength={60} autoComplete="off" erro={erros.nome} onChange={(e) => mudar({ nome: e.target.value })} />
              <Selecao rotulo="Tipo de pagamento" opcional value={dados.tipo_pagamento} erro={erros.tipo_pagamento} onChange={(e) => mudar({ tipo_pagamento: e.target.value })}>
                <option value="">Escolher na emissão</option>
                {PAGAMENTOS.map((p) => (
                  <option key={p.valor} value={p.valor}>
                    {p.nome}
                  </option>
                ))}
              </Selecao>
              <Campo
                rotulo="Descrição do recebimento"
                opcional
                value={dados.descricao}
                maxLength={300}
                autoComplete="off"
                erro={erros.descricao}
                ajuda="Completa a frase “referente a…”."
                onChange={(e) => mudar({ descricao: e.target.value })}
              />
              <AreaDeTexto rotulo="Observações" opcional value={dados.observacoes} maxLength={300} erro={erros.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} />
            </div>
          )}
          <div className="acoes">
            <button type="button" className="rs-botao" onClick={() => setAberto(null)}>
              Voltar
            </button>
            <BotaoSalvar salvando={salvando}>{aberto?.tipo === 'arquivar' ? 'Arquivar modelo' : 'Salvar modelo'}</BotaoSalvar>
          </div>
        </form>
      </Janela>
    </section>
  );
}
