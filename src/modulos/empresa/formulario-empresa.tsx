'use client';

import { useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso } from '@/componentes/basicos';
import { AvisoDeConflito, BotaoSalvar, Campo, Selecao } from '@/componentes/formulario';
import { formatarCep, formatarCnpj } from '@/lib/formato';
import type { Conflito } from '@/lib/resultado';
import { salvarEmpresa } from './acoes';
import { ESTADOS, ROTULOS, type DadosDaEmpresa } from './esquema';

const mostrar = (d: DadosDaEmpresa): DadosDaEmpresa => ({ ...d, cnpj: formatarCnpj(d.cnpj), cep: formatarCep(d.cep) });

export function FormularioDaEmpresa({ inicial, versaoInicial }: { inicial: DadosDaEmpresa; versaoInicial: number }) {
  const avisar = useAvisoRapido();
  const [salvando, iniciar] = useTransition();
  const [dados, setDados] = useState(() => mostrar(inicial));
  const [versao, setVersao] = useState(versaoInicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [conflito, setConflito] = useState<Conflito<DadosDaEmpresa> | null>(null);

  const ligar = (c: keyof DadosDaEmpresa) => ({
    rotulo: ROTULOS[c],
    value: dados[c],
    erro: erros[c],
    opcional: c !== 'nome_fantasia',
    onChange: (e: { target: { value: string } }) => setDados({ ...dados, [c]: e.target.value }),
  });
  const salvar = () =>
    iniciar(async () => {
      setErro('');
      setErros({});
      setConflito(null);
      try {
        const r = await salvarEmpresa(versao, dados);
        if (r.ok) {
          setVersao(r.dados.versao);
          setDados((d) => mostrar({ ...d, cnpj: d.cnpj.toUpperCase().replace(/[^0-9A-Z]/g, ''), cep: d.cep.replace(/\D/g, '') }));
          return avisar('Dados da empresa salvos');
        }
        if (r.conflito) return setConflito({ ...r.conflito, atual: mostrar(r.conflito.atual) });
        setErros(r.campos ?? {});
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou e não sabemos se foi salvo. Abra a página de novo para conferir.');
      }
    });

  return (
    <form
      className="sr-formulario"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      {conflito && (
        <AvisoDeConflito
          conflito={conflito}
          meus={dados}
          rotulos={ROTULOS}
          aoUsarAtuais={() => {
            setDados(conflito.atual);
            setVersao(conflito.versao);
            setConflito(null);
          }}
          aoManterMeus={() => {
            setVersao(conflito.versao);
            setConflito(null);
          }}
        />
      )}
      {erro && (
        <Aviso tom="erro">
          <p>{erro}</p>
        </Aviso>
      )}
      <div className="rs-form">
        <Campo {...ligar('nome_fantasia')} ajuda="Aparece no topo do sistema." maxLength={120} />
        <Campo {...ligar('razao_social')} largura="m" maxLength={160} />
        <Campo {...ligar('cnpj')} largura="m" maxLength={18} />
        <Campo {...ligar('inscricao_estadual')} largura="m" maxLength={20} />
        <Campo {...ligar('ramo')} largura="m" maxLength={120} ajuda="Sai no cabeçalho dos recibos." />
        <Campo {...ligar('telefone')} largura="t" type="tel" maxLength={20} />
        <Campo {...ligar('whatsapp')} largura="t" type="tel" maxLength={20} />
        <Campo {...ligar('email')} largura="t" type="email" maxLength={160} />
        <Campo {...ligar('cep')} largura="t" inputMode="numeric" maxLength={9} />
        <Campo {...ligar('cidade')} largura="t" maxLength={100} />
        <Selecao {...ligar('estado')} largura="t">
          <option value="">Escolha</option>
          {ESTADOS.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </Selecao>
        <Campo {...ligar('endereco')} maxLength={200} />
      </div>
      <div className="sr-botoes">
        <BotaoSalvar salvando={salvando}>Salvar dados da empresa</BotaoSalvar>
      </div>
    </form>
  );
}
