import { Building2, KeyRound, UserRound } from 'lucide-react';
import { formatarQuando } from '@/lib/formato';
import { descrever, type Atividade } from './descricao';

const ICONES: Record<string, typeof UserRound> = { usuarios: UserRound, permissoes: KeyRound, configuracoes: Building2 };

export function ListaDeAtividades({ atividades, rotulos }: { atividades: Atividade[]; rotulos: Record<string, string> }) {
  return (
    <ol className="rs-historico sr-historico">
      {atividades.map((a) => {
        const { frase, mudancas } = descrever(a, rotulos);
        const Icone = ICONES[a.tabela] ?? UserRound;
        return (
          <li key={a.id}>
            <Icone className="rs-icone" aria-hidden />
            <div>
              <p>
                <strong>{a.usuario_nome}</strong> {frase}
              </p>
              {mudancas.map((m) => (
                <p className="mudou" key={m.rotulo}>
                  {m.rotulo}: {m.antes && <del>{m.antes}</del>}
                  {m.antes && m.depois && ' para '}
                  {m.depois && <ins>{m.depois}</ins>}
                </p>
              ))}
            </div>
            <time dateTime={a.quando}>{formatarQuando(a.quando)}</time>
          </li>
        );
      })}
    </ol>
  );
}
