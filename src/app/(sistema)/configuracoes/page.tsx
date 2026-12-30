import type { Metadata } from 'next';
import { Cabeca, Painel } from '@/componentes/basicos';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { FormularioDaEmpresa } from '@/modulos/empresa/formulario-empresa';

export const metadata: Metadata = { title: 'Configurações' };

export default async function Configuracoes() {
  await exigirSessao('configuracoes.editar');
  const banco = await bancoDoUsuario();
  const { data, error } = await banco
    .from('configuracoes')
    .select('nome_fantasia, razao_social, cnpj, telefone, whatsapp, email, cep, endereco, cidade, estado, versao')
    .single();
  if (error) throw new Error(error.message);
  const { versao, ...dados } = data;
  return (
    <div className="rs-pagina">
      <Cabeca titulo="Configurações" apoio="Estes dados serão usados nos recibos e nas ordens de serviço." />
      <Painel titulo="Dados da empresa">
        <FormularioDaEmpresa inicial={dados} versaoInicial={versao} />
      </Painel>
    </div>
  );
}
