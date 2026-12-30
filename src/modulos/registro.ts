import type { LucideIcon } from 'lucide-react';
import { History, House, ReceiptText, Settings, Users } from 'lucide-react';

export type ItemDeMenu = { href: string; nome: string; curto: string; icone: LucideIcon; permissao?: string };

/**
 * Áreas prontas, na ordem do menu. Uma área entra aqui quando é entregue, e cada pessoa vê só o que pode abrir.
 * Ordem final: Painel, Ferramentas, Estoque, Recibos, O.S., Clientes, Usuários, Relatórios, Configurações.
 */
export const MENU: ItemDeMenu[] = [
  { href: '/', nome: 'Painel inicial', curto: 'Painel', icone: House },
  { href: '/recibos', nome: 'Recibos', curto: 'Recibos', icone: ReceiptText, permissao: 'recibos.ver' },
  { href: '/usuarios', nome: 'Usuários e permissões', curto: 'Usuários', icone: Users, permissao: 'administrador' },
  { href: '/historico', nome: 'Histórico de atividades', curto: 'Histórico', icone: History, permissao: 'usuarios.ver_auditoria' },
  { href: '/configuracoes', nome: 'Configurações', curto: 'Ajustes', icone: Settings, permissao: 'configuracoes.editar' },
];

export const NOME_DO_MODULO: Record<string, string> = {
  ferramentas: 'Ferramentas',
  estoque: 'Estoque',
  recibos: 'Recibos',
  ordens: 'Ordens de Serviço',
  clientes: 'Clientes',
  relatorios: 'Relatórios',
  usuarios: 'Usuários e permissões',
  configuracoes: 'Configurações',
};
