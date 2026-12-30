import type { Metadata } from 'next';
import { Aviso } from '@/componentes/basicos';
import { MolduraDeEntrada } from '@/componentes/moldura-entrada';
import { destinoSeguro, type Parametros } from '@/lib/consulta';
import { FormularioDeEntrada } from './formulario-entrada';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Entrar({ searchParams }: { searchParams: Promise<Parametros> }) {
  const p = await searchParams;
  return (
    <MolduraDeEntrada titulo="Entrar" apoio="Use o e-mail e a senha do seu cadastro.">
      {p.motivo === 'sem-acesso' && (
        <Aviso tom="atencao">
          <p>Seu acesso foi encerrado. Entre de novo ou fale com o administrador.</p>
        </Aviso>
      )}
      <FormularioDeEntrada destino={destinoSeguro(p.destino)} />
    </MolduraDeEntrada>
  );
}
