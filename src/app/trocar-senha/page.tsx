import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MolduraDeEntrada } from '@/componentes/moldura-entrada';
import { exigirLogin } from '@/lib/sessao';
import { FormularioDeSenha } from '@/modulos/usuarios/formulario-senha';

export const metadata: Metadata = { title: 'Criar senha' };

export default async function TrocarSenha() {
  const eu = await exigirLogin();
  if (!eu.trocarSenha) redirect('/');
  return (
    <MolduraDeEntrada titulo={`Olá, ${eu.nome.split(' ')[0]}`} apoio="Para continuar, troque a senha temporária por uma que só você saiba.">
      <FormularioDeSenha primeiroAcesso />
    </MolduraDeEntrada>
  );
}
