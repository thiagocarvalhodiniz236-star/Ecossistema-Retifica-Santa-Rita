import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Cabeca, Painel } from '@/componentes/basicos';
import { exigirSessao } from '@/lib/sessao';
import { lerCatalogo } from '@/modulos/usuarios/consultas';
import { FormularioDeUsuario } from '@/modulos/usuarios/formulario-usuario';

export const metadata: Metadata = { title: 'Cadastrar usuário' };

export default async function NovoUsuario() {
  await exigirSessao('administrador');
  const catalogo = await lerCatalogo();
  return (
    <div className="rs-pagina">
      <Link href="/usuarios" className="sr-voltar">
        <ChevronLeft className="rs-icone p" aria-hidden />
        Usuários e permissões
      </Link>
      <Cabeca titulo="Cadastrar usuário" apoio="O sistema cria uma senha temporária para você entregar à pessoa." />
      <Painel>
        <FormularioDeUsuario catalogo={catalogo} />
      </Painel>
    </div>
  );
}
