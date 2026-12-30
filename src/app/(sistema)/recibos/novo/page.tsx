import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from '@/componentes/link';
import { notFound, redirect } from 'next/navigation';
import { Aviso, Cabeca } from '@/componentes/basicos';
import type { Parametros } from '@/lib/consulta';
import { hojeEmSaoPaulo } from '@/lib/formato';
import { exigirSessao } from '@/lib/sessao';
import { lerAjustes, lerEmpresa, lerLogoAtual, lerModelos, lerPagadores, lerRecibo } from '@/modulos/recibos/consultas';
import { FormularioDeRecibo } from '@/modulos/recibos/formulario-recibo';
import { formatarNumero } from '@/modulos/recibos/texto';

export const metadata: Metadata = { title: 'Novo recibo' };

export default async function NovoRecibo({ searchParams }: { searchParams: Promise<Parametros> }) {
  await exigirSessao('recibos.emitir');
  const { corrigir } = await searchParams;
  if (corrigir) await exigirSessao('recibos.cancelar');
  const original = corrigir ? await lerRecibo(String(corrigir)) : null;
  if (corrigir && !original) notFound();
  if (original?.situacao === 'cancelado') redirect(`/recibos/${original.numero}`);
  const [empresa, ajustes, logo, modelos, pagadores] = await Promise.all([lerEmpresa(), lerAjustes(), lerLogoAtual(), lerModelos(), lerPagadores()]);

  return (
    <div className="rs-pagina">
      <Link href={original ? `/recibos/${original.numero}` : '/recibos'} className="sr-voltar">
        <ChevronLeft className="rs-icone p" aria-hidden />
        {original ? `Recibo nº ${formatarNumero(original.numero)}` : 'Recibos'}
      </Link>
      <Cabeca titulo={original ? `Corrigir o recibo nº ${formatarNumero(original.numero)}` : 'Novo recibo'} apoio="Confira a folha antes de emitir. Depois, o recibo não pode ser alterado." />
      {original && (
        <Aviso>
          <p>O recibo original será cancelado com a sua justificativa, e um novo número será emitido com os dados corrigidos.</p>
        </Aviso>
      )}
      <FormularioDeRecibo
        hoje={hojeEmSaoPaulo()}
        empresa={empresa}
        ajustes={ajustes}
        logo={logo && `/logo/${logo}`}
        modelos={modelos}
        pagadores={pagadores}
        corrigir={
          original
            ? {
                numero: original.numero,
                dados: {
                  nome: original.nome, documento: original.documento, valor_centavos: original.valor_centavos, data_recebimento: original.data_recebimento,
                  os: original.os, tipo_pagamento: original.tipo_pagamento, descricao: original.descricao, observacoes: original.observacoes,
                },
              }
            : undefined
        }
      />
    </div>
  );
}
