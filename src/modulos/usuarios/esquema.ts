import { z } from 'zod';

export const PAPEIS = [
  { valor: 'administrador', nome: 'Administrador', ajuda: 'Acesso completo, inclusive a usuários e permissões.' },
  { valor: 'gerente', nome: 'Gerente', ajuda: 'Acesso aos módulos e relatórios que você liberar.' },
  { valor: 'funcionario', nome: 'Funcionário', ajuda: 'Acesso só ao que você liberar.' },
] as const;
export const nomeDoPapel = (p: string) => PAPEIS.find((x) => x.valor === p)?.nome ?? p;

export type PermissaoDoCatalogo = {
  modulo: string;
  acao: string;
  rotulo: string;
  gerente_inicia: boolean;
  funcionario_inicia: boolean;
  funcionario_pode: boolean;
};

export const esquemaUsuario = z.object({
  nome: z.string().trim().min(2, 'Informe o nome completo.').max(120, 'Use até 120 letras.'),
  email: z.string().trim().toLowerCase().max(160, 'Use até 160 letras.').pipe(z.email('Informe um e-mail válido, como nome@empresa.com.br.')),
  papel: z.enum(['administrador', 'gerente', 'funcionario']),
  permissoes: z.array(z.string().regex(/^[a-z]+\.[a-z_]+$/)).max(100),
});
export type DadosDoUsuario = z.infer<typeof esquemaUsuario>;

export const esquemaSenha = z
  .string()
  .min(10, 'Use pelo menos 10 caracteres.')
  .max(72, 'Use até 72 caracteres.')
  .regex(/[a-zA-Z]/, 'Inclua pelo menos uma letra.')
  .regex(/\d/, 'Inclua pelo menos um número.');

/** Permissões com que o nível começa, segundo o catálogo do banco. */
export const permissoesIniciais = (papel: string, catalogo: PermissaoDoCatalogo[]) =>
  catalogo
    .filter((c) => (papel === 'gerente' ? c.gerente_inicia : papel === 'funcionario' && c.funcionario_inicia))
    .map((c) => `${c.modulo}.${c.acao}`);

/** Quem pode agir num módulo precisa poder abri-lo. Desligar "ver" desliga o resto. */
export function alternarPermissao(atuais: string[], chave: string, ligar: boolean, catalogo: PermissaoDoCatalogo[]) {
  const [modulo] = chave.split('.');
  const ver = `${modulo}.ver`;
  const temVer = catalogo.some((c) => `${c.modulo}.${c.acao}` === ver);
  if (ligar) return [...new Set([...atuais, chave, ...(temVer ? [ver] : [])])];
  return chave === ver ? atuais.filter((p) => !p.startsWith(`${modulo}.`)) : atuais.filter((p) => p !== chave);
}
