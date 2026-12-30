import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { Cabeca, Painel } from '@/componentes/basicos';
import { exigirSessao, pode } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { FormularioDaEmpresa } from '@/modulos/empresa/formulario-empresa';
import { AjustesDosRecibos, Logomarca, NumeracaoDosRecibos } from '@/modulos/recibos/ajustes';
import { lerAjustes, lerLogoAtual } from '@/modulos/recibos/consultas';

export const metadata: Metadata = { title: 'Configurações' };

export default async function Configuracoes() {
  const sessao = await exigirSessao('configuracoes.editar');
  const banco = await bancoDoUsuario();
  const [empresa, ajustes, logo, proximo] = await Promise.all([
    banco
      .from('configuracoes')
      .select('nome_fantasia, razao_social, cnpj, inscricao_estadual, ramo, telefone, whatsapp, email, cep, endereco, cidade, estado, versao')
      .single(),
    lerAjustes(),
    lerLogoAtual(),
    banco.rpc('proximo_recibo'),
  ]);
  if (empresa.error) throw new Error(empresa.error.message);
  if (proximo.error) throw new Error(proximo.error.message);
  const { versao, ...dados } = empresa.data;
  const { versao: versaoDosAjustes, ...inicial } = ajustes;
  return (
    <div className="rs-pagina">
      <Cabeca titulo="Configurações" apoio="Estes dados saem nos recibos e serão usados nas ordens de serviço." />
      <div className="sr-grade">
        <div className="sr-coluna">
          <Painel titulo="Dados da empresa">
            <FormularioDaEmpresa inicial={dados} versaoInicial={versao} />
          </Painel>
          <AjustesDosRecibos inicial={inicial} versaoInicial={versaoDosAjustes} />
        </div>
        <div className="sr-coluna">
          <Logomarca logo={logo && `/logo/${logo}`} />
          <NumeracaoDosRecibos proximo={proximo.data} podeAvancar={pode(sessao, 'administrador')} />
          <Painel titulo="Modelos de recibo">
            Textos prontos para emitir mais rápido.{' '}
            <Link className="rs-link" href="/recibos/modelos">
              Ver modelos
            </Link>
          </Painel>
        </div>
      </div>
    </div>
  );
}
