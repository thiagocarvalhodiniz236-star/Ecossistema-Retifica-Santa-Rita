'use client';

import { useState } from 'react';
import { Aviso } from '@/componentes/basicos';
import { BotaoSalvar, Campo, CampoSenha } from '@/componentes/formulario';
import { bancoNoNavegador } from '@/lib/supabase/navegador';

/**
 * O login sai direto do navegador para o serviço de autenticação. Assim o limite de tentativas vale por
 * aparelho; passando pelo nosso servidor, todas as empresas dividiriam o mesmo limite.
 */
export function FormularioDeEntrada({ destino }: { destino: string }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  const entrar = async () => {
    if (!email.trim() || !senha) return setErro('Preencha o e-mail e a senha.');
    setErro('');
    setEntrando(true);
    const { error } = await bancoNoNavegador().auth.signInWithPassword({ email: email.trim(), password: senha });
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
        void entrar();
      }}
    >
      {erro && (
        <Aviso tom="erro">
          <p>{erro}</p>
        </Aviso>
      )}
      <Campo rotulo="E-mail" type="email" name="email" inputMode="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
      <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
      <BotaoSalvar salvando={false} disabled={entrando}>
        {entrando ? 'Entrando' : 'Entrar'}
      </BotaoSalvar>
      <p className="rs-apoio">Esqueceu a senha? Peça ao administrador da empresa para gerar uma nova.</p>
    </form>
  );
}
