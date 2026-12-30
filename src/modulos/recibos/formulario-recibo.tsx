'use client';

import { Printer } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition } from 'react';
import { Aviso, Painel } from '@/componentes/basicos';
import { AreaDeTexto, BotaoSalvar, Campo, Selecao } from '@/componentes/formulario';
import { Janela } from '@/componentes/janela';
import { formatarDocumento, formatarReais } from '@/lib/formato';
import { emitirRecibo } from './acoes';
import { DocumentoDoRecibo, TextoDoRecibo } from './documento';
import { limparDocumento, type Modelo } from './esquema';
import { digitosParaCentavos, formatarNumero, PAGAMENTOS, valorPorExtenso, type AjustesDoPapel, type DadosDoRecibo, type Empresa } from './texto';

/** Identifica esta emissão: repetir o mesmo pedido não gera outro número. Funciona também sem https, na rede local. */
function novaChave() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

type Propriedades = {
  hoje: string;
  empresa: Empresa;
  ajustes: AjustesDoPapel & { impressao_automatica: boolean };
  logo: string | null;
  modelos: Modelo[];
  pagadores: { nome: string; documento: string }[];
  corrigir?: { numero: number; dados: DadosDoRecibo };
};

export function FormularioDeRecibo({ hoje, empresa, ajustes, logo, modelos, pagadores, corrigir }: Propriedades) {
  const router = useRouter();
  const idLista = useId();
  const [salvando, iniciar] = useTransition();
  const [dados, setDados] = useState<DadosDoRecibo>(
    corrigir
      ? { ...corrigir.dados, documento: formatarDocumento(corrigir.dados.documento) }
      : { nome: '', documento: '', valor_centavos: 0, data_recebimento: hoje, os: '', tipo_pagamento: '', descricao: '', observacoes: '' },
  );
  const [justificativa, setJustificativa] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [duplicado, setDuplicado] = useState<{ numero: number; imprimir: boolean } | null>(null);
  const chave = useRef('');

  const mudar = (novo: Partial<DadosDoRecibo>) => {
    // Dados diferentes são outro recibo. Sem mudança, a mesma chave evita emitir duas vezes.
    chave.current = '';
    setDados((d) => ({ ...d, ...novo }));
    setErros((e) => Object.fromEntries(Object.entries(e).filter(([c]) => !(c in novo))));
  };
  const escolherNome = (nome: string) => {
    const conhecido = pagadores.find((p) => p.nome === nome);
    mudar({ nome, ...(conhecido?.documento && !dados.documento && { documento: formatarDocumento(conhecido.documento) }) });
  };

  const emitir = (imprimir: boolean, confirmar = false) =>
    iniciar(async () => {
      setErro('');
      setErros({});
      setDuplicado(null);
      chave.current ||= novaChave();
      try {
        const r = await emitirRecibo({ chave: chave.current, dados, confirmar, corrigir: corrigir && { numero: corrigir.numero, justificativa } });
        if (r.ok) return router.push(`/recibos/${r.dados.numero}?emitido=1${imprimir && ajustes.impressao_automatica ? '&imprimir=1' : ''}`);
        if (r.duplicado) return setDuplicado({ numero: r.duplicado, imprimir });
        setErros(r.campos ?? {});
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou e não sabemos se o recibo foi emitido. Tente de novo sem mudar nada: se ele já saiu, o número será o mesmo.');
      }
    });

  const previa = {
    ...dados, documento: limparDocumento(dados.documento), data_recebimento: dados.data_recebimento || hoje, numero: null, empresa, situacao: 'emitido',
    emitido_em: null, emitido_por_nome: '', cancelado_em: null, justificativa: null, substitui: corrigir?.numero ?? null, substituido_por: null,
  };

  return (
    <div className="sr-metades">
      <Painel>
        <form
          className="sr-formulario"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            emitir(true);
          }}
        >
          {erro && (
            <Aviso tom="erro">
              <p>{erro}</p>
            </Aviso>
          )}
          <div className="rs-form">
            {!corrigir && modelos.length > 0 && (
              <Selecao
                rotulo="Modelo"
                opcional
                defaultValue=""
                ajuda="Preenche o pagamento, a descrição e as observações."
                onChange={(e) => {
                  const m = modelos.find((x) => x.id === e.target.value);
                  if (m) mudar({ tipo_pagamento: m.tipo_pagamento ?? dados.tipo_pagamento, descricao: m.descricao, observacoes: m.observacoes });
                }}
              >
                <option value="">Sem modelo</option>
                {modelos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </Selecao>
            )}
            <Campo rotulo="Nome de quem pagou" value={dados.nome} maxLength={150} autoComplete="off" autoFocus list={idLista} erro={erros.nome} onChange={(e) => escolherNome(e.target.value)} />
            <datalist id={idLista}>
              {pagadores.map((p) => (
                <option key={p.nome} value={p.nome} />
              ))}
            </datalist>
            <Campo
              rotulo="CPF ou CNPJ"
              opcional
              largura="m"
              value={dados.documento}
              maxLength={18}
              autoComplete="off"
              erro={erros.documento}
              onChange={(e) => mudar({ documento: e.target.value })}
              onBlur={(e) => mudar({ documento: formatarDocumento(limparDocumento(e.target.value)) })}
            />
            <Campo
              rotulo="Data do recebimento"
              largura="m"
              type="date"
              max={hoje}
              value={dados.data_recebimento}
              erro={erros.data_recebimento}
              onChange={(e) => mudar({ data_recebimento: e.target.value })}
            />
            <Campo
              rotulo="Valor recebido"
              className="rs-entrada sr-valor"
              inputMode="numeric"
              autoComplete="off"
              value={formatarReais(dados.valor_centavos)}
              erro={erros.valor_centavos}
              ajuda={dados.valor_centavos ? valorPorExtenso(dados.valor_centavos) : 'Digite só os números, com os centavos: 150000 vira R$ 1.500,00.'}
              // O cursor fica no fim: os números entram pela direita, como em caixa eletrônico.
              onSelect={(e) => {
                const c = e.currentTarget;
                if (c.selectionStart === c.selectionEnd && c.selectionEnd !== c.value.length) c.setSelectionRange(c.value.length, c.value.length);
              }}
              onChange={(e) => mudar({ valor_centavos: digitosParaCentavos(e.target.value) })}
            />
            <Campo rotulo="Número da O.S." opcional largura="m" value={dados.os} maxLength={30} autoComplete="off" erro={erros.os} onChange={(e) => mudar({ os: e.target.value })} />
            <Selecao rotulo="Tipo de pagamento" largura="m" value={dados.tipo_pagamento} erro={erros.tipo_pagamento} onChange={(e) => mudar({ tipo_pagamento: e.target.value })}>
              <option value="">Escolha</option>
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
              ajuda="Completa a frase “referente a…”. Exemplo: retífica de cabeçote."
              onChange={(e) => mudar({ descricao: e.target.value })}
            />
            <AreaDeTexto rotulo="Observações" opcional value={dados.observacoes} maxLength={300} erro={erros.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} />
            {corrigir && (
              <AreaDeTexto
                rotulo="Justificativa da correção"
                value={justificativa}
                maxLength={500}
                erro={erros.justificativa}
                ajuda="Fica registrada no recibo cancelado."
                onChange={(e) => {
                  chave.current = '';
                  setJustificativa(e.target.value);
                }}
              />
            )}
          </div>
          <div className="sr-so-celular">
            <h2 className="rs-h2">Texto que sairá no recibo</h2>
            <p>
              <TextoDoRecibo recibo={previa} />
            </p>
          </div>
          <div className="sr-botoes">
            <BotaoSalvar salvando={salvando}>
              <Printer className="rs-icone" aria-hidden />
              Emitir e imprimir
            </BotaoSalvar>
            <BotaoSalvar type="button" className="rs-botao" salvando={salvando} onClick={() => emitir(false)}>
              Só emitir
            </BotaoSalvar>
          </div>
        </form>
      </Painel>
      <div className="sr-fixo">
        <DocumentoDoRecibo recibo={previa} ajustes={ajustes} logo={logo} />
      </div>
      <Janela titulo="Recibo igual emitido há pouco" aberta={duplicado !== null} aoFechar={() => setDuplicado(null)}>
        <p>
          O recibo nº {formatarNumero(duplicado?.numero ?? 0)} foi emitido há menos de 10 minutos com o mesmo nome, valor, data, O.S. e pagamento. Emita outro só se for
          mesmo um novo pagamento.
        </p>
        <div className="acoes">
          <button type="button" className="rs-botao" onClick={() => router.push(`/recibos/${duplicado?.numero}`)}>
            Ver o recibo existente
          </button>
          <button type="button" className="rs-botao principal" onClick={() => emitir(duplicado?.imprimir ?? false, true)}>
            Emitir mesmo assim
          </button>
        </div>
      </Janela>
    </div>
  );
}
