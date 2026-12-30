'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso } from '@/componentes/basicos';
import { AvisoDeConflito, BotaoSalvar, Campo, Selecao } from '@/componentes/formulario';
import type { Conflito } from '@/lib/resultado';
import { NOME_DO_MODULO } from '@/modulos/registro';
import { atualizarUsuario, criarUsuario, type Credencial } from './acoes';
import { JanelaDaCredencial } from './credencial';
import { alternarPermissao, nomeDoPapel, PAPEIS, permissoesIniciais, type DadosDoUsuario, type PermissaoDoCatalogo } from './esquema';

type Existente = { id: string; versao: number; dados: DadosDoUsuario; souEu: boolean };

export function FormularioDeUsuario({ catalogo, existente }: { catalogo: PermissaoDoCatalogo[]; existente?: Existente }) {
  const router = useRouter();
  const avisar = useAvisoRapido();
  const [salvando, iniciar] = useTransition();
  const [dados, setDados] = useState<DadosDoUsuario>(
    existente?.dados ?? { nome: '', email: '', papel: 'funcionario', permissoes: permissoesIniciais('funcionario', catalogo) },
  );
  // Versão que esta pessoa está editando. Não acompanha o tempo real: é o que detecta o conflito.
  const [versao, setVersao] = useState(existente?.versao ?? 0);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [conflito, setConflito] = useState<Conflito<DadosDoUsuario> | null>(null);
  const [credencial, setCredencial] = useState<Credencial | null>(null);

  const mudar = (novo: Partial<DadosDoUsuario>) => setDados((d) => ({ ...d, ...novo }));
  const comTexto = ({ permissoes, papel, ...d }: DadosDoUsuario) => ({
    ...d,
    papel: nomeDoPapel(papel),
    permissoes: catalogo.filter((c) => permissoes.includes(`${c.modulo}.${c.acao}`)).map((c) => c.rotulo).join(', '),
  });

  const salvar = () =>
    iniciar(async () => {
      setErro('');
      setErros({});
      setConflito(null);
      try {
        if (!existente) {
          const r = await criarUsuario(dados);
          if (r.ok) return setCredencial(r.dados);
          setErros(r.campos ?? {});
          return setErro(r.erro);
        }
        const r = await atualizarUsuario(existente.id, versao, dados);
        if (r.ok) {
          setVersao(r.dados.versao);
          return avisar('Cadastro salvo');
        }
        if (r.conflito) return setConflito(r.conflito);
        setErros(r.campos ?? {});
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou e não sabemos se foi salvo. Confira a lista antes de tentar de novo.');
      }
    });

  const modulos = [...new Set(catalogo.map((c) => c.modulo))];
  const papel = PAPEIS.find((p) => p.valor === dados.papel)!;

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
          conflito={{ ...conflito, atual: comTexto(conflito.atual) }}
          meus={comTexto(dados)}
          rotulos={{ nome: 'Nome', email: 'E-mail', papel: 'Nível', permissoes: 'Permissões' }}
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
        <Campo rotulo="Nome completo" largura="m" value={dados.nome} maxLength={120} autoComplete="off" erro={erros.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <Campo rotulo="E-mail de acesso" largura="m" type="email" inputMode="email" value={dados.email} maxLength={160} autoComplete="off" erro={erros.email} ajuda="A pessoa usa este e-mail para entrar." onChange={(e) => mudar({ email: e.target.value })} />
        <Selecao
          rotulo="Nível de acesso"
          largura="m"
          value={dados.papel}
          disabled={existente?.souEu}
          ajuda={existente?.souEu ? 'Você não pode mudar o próprio nível.' : papel.ajuda}
          onChange={(e) => {
            const novo = e.target.value as DadosDoUsuario['papel'];
            mudar({ papel: novo, permissoes: permissoesIniciais(novo, catalogo) });
          }}
        >
          {PAPEIS.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.nome}
            </option>
          ))}
        </Selecao>
      </div>

      {dados.papel === 'administrador' ? (
        <Aviso>
          <p>O Administrador tem todas as permissões. Não é preciso marcar uma por uma.</p>
        </Aviso>
      ) : (
        <div className="sr-coluna">
          <div>
            <h3 className="rs-h2">Permissões</h3>
            <p className="sr-apoio">Mudar o nível volta às permissões iniciais dele. Depois, marque ou desmarque à vontade.</p>
          </div>
          <div className="sr-permissoes">
            {modulos.map((m) => (
              <fieldset key={m}>
                <legend>{NOME_DO_MODULO[m] ?? m}</legend>
                {catalogo
                  .filter((c) => c.modulo === m)
                  .map((c) => {
                    const chave = `${c.modulo}.${c.acao}`;
                    const reservada = dados.papel === 'funcionario' && !c.funcionario_pode;
                    return (
                      <label key={chave} className="sr-marcar">
                        <input
                          type="checkbox"
                          disabled={reservada}
                          checked={dados.permissoes.includes(chave)}
                          onChange={(e) => mudar({ permissoes: alternarPermissao(dados.permissoes, chave, e.target.checked, catalogo) })}
                        />
                        <span>
                          {c.rotulo}
                          {reservada && <small className="rs-apoio"> (só Gerente)</small>}
                        </span>
                      </label>
                    );
                  })}
              </fieldset>
            ))}
          </div>
        </div>
      )}
      <div className="sr-botoes">
        <BotaoSalvar salvando={salvando}>{existente ? 'Salvar cadastro' : 'Cadastrar usuário'}</BotaoSalvar>
      </div>
      <JanelaDaCredencial
        credencial={credencial}
        aoFechar={() => {
          if (!credencial) return;
          setCredencial(null);
          router.push(`/usuarios/${credencial.id}`);
        }}
      />
    </form>
  );
}
