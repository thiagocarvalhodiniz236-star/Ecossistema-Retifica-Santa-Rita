'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso } from '@/componentes/basicos';
import { BotaoSalvar, CampoSenha } from '@/componentes/formulario';
import { trocarMinhaSenha } from './acoes';

export function FormularioDeSenha({ primeiroAcesso = false }: { primeiroAcesso?: boolean }) {
  const router = useRouter();
  const avisar = useAvisoRapido();
  const [salvando, iniciar] = useTransition();
  const [v, setV] = useState({ atual: '', nova: '', repetida: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');

  const salvar = () => {
    setErro('');
    if (v.nova !== v.repetida) return setErros({ repetida: 'As duas senhas precisam ser iguais.' });
    setErros({});
    iniciar(async () => {
      try {
        const r = await trocarMinhaSenha(v.atual, v.nova);
        if (!r.ok) {
          setErros(r.campos ?? {});
          return setErro(r.campos ? '' : r.erro);
        }
        if (primeiroAcesso) return router.replace('/');
        setV({ atual: '', nova: '', repetida: '' });
        avisar('Senha trocada');
      } catch {
        setErro('A conexão falhou. Tente entrar com a senha nova antes de trocar de novo.');
      }
    });
  };
  const ligar = (c: keyof typeof v) => ({ value: v[c], erro: erros[c], onChange: (e: { target: { value: string } }) => setV({ ...v, [c]: e.target.value }) });

  return (
    <form
      className="sr-formulario"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      {erro && (
        <Aviso tom="erro">
          <p>{erro}</p>
        </Aviso>
      )}
      <CampoSenha rotulo={primeiroAcesso ? 'Senha temporária' : 'Senha atual'} autoComplete="current-password" {...ligar('atual')} />
      <CampoSenha rotulo="Senha nova" ajuda="Pelo menos 10 caracteres, com letras e números." autoComplete="new-password" {...ligar('nova')} />
      <CampoSenha rotulo="Repita a senha nova" autoComplete="new-password" {...ligar('repetida')} />
      <div className="sr-botoes">
        <BotaoSalvar salvando={salvando}>Trocar senha</BotaoSalvar>
      </div>
    </form>
  );
}
