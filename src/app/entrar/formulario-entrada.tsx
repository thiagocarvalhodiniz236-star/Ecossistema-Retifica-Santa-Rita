'use client';

import { useState, useSyncExternalStore } from 'react';
import { Aviso } from '@/componentes/basicos';
import { BotaoSalvar, Campo, CampoSenha } from '@/componentes/formulario';
import { bancoNoNavegador } from '@/lib/supabase/navegador';

const semMudanca = () => () => {};

/**
 * O login sai direto do navegador para o serviço de autenticação. Assim o limite de tentativas vale por
 * aparelho; passando pelo nosso servidor, todas as empresas dividiriam o mesmo limite.
 */
export function FormularioDeEntrada({ destino }: { destino: string }) {
  // Até a página terminar de carregar, enviar só a recarregaria vazia. O botão bloqueado também segura o Enter.
  const pronta = useSyncExternalStore(semMudanca, () => true, () => false);
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  // Lê o formulário, e não um estado, para valer também o que foi digitado antes de a página terminar de carregar.
  const entrar = async (dados: FormData) => {
    const email = String(dados.get('email')).trim();
    const senha = String(dados.get('senha'));
    if (!email || !senha) return setErro('Preencha o e-mail e a senha.');
    setErro('');
    setEntrando(true);
    const { error } = await bancoNoNavegador().auth.signInWithPassword({ email, password: senha });
    // Carrega a página inteira para nada do usuário anterior ficar na memória.
    if (!error) return window.location.assign(destino);
    setEntrando(false);
    setErro(
      error.code === 'invalid_credentials'
        ? 'E-mail ou senha não conferem. Confira e tente de novo.'
        : error.status === 429
          ? 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
          : 'Não foi possível entrar. Confira a internet e tente de novo.',
    );
  };

  return (
    <form
      className="sr-formulario"
      method="post"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void entrar(new FormData(e.currentTarget));
      }}
    >
      {erro && (
        <Aviso tom="erro">
          <p>{erro}</p>
        </Aviso>
      )}
      <Campo rotulo="E-mail" type="email" name="email" inputMode="email" autoComplete="username" autoFocus />
      <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" />
      <BotaoSalvar salvando={false} disabled={entrando || !pronta}>
        {entrando ? 'Entrando' : 'Entrar'}
      </BotaoSalvar>
      <p className="rs-apoio">Esqueceu a senha? Peça ao administrador da empresa para gerar uma nova.</p>
    </form>
  );
}
