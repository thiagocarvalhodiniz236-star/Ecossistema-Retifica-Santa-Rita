import { z } from 'zod';
import { cnpjValido, soDigitos } from '@/lib/formato';

export const ESTADOS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

const texto = (max: number) => z.string().trim().max(max, `Use até ${max} letras.`);
const telefone = texto(20).refine((t) => !t || [10, 11].includes(soDigitos(t).length), 'Informe o DDD e o número.');

export const esquemaEmpresa = z.object({
  nome_fantasia: texto(120).min(2, 'Informe o nome da empresa.'),
  razao_social: texto(160),
  cnpj: z.string().transform((t) => t.toUpperCase().replace(/[^0-9A-Z]/g, '')).refine((c) => !c || cnpjValido(c), 'CNPJ inválido. Confira os números.'),
  inscricao_estadual: texto(20),
  ramo: texto(120),
  telefone,
  whatsapp: telefone,
  email: texto(160).refine((e) => !e || z.email().safeParse(e).success, 'Informe um e-mail válido.'),
  cep: z.string().transform(soDigitos).refine((c) => !c || c.length === 8, 'O CEP tem 8 números.'),
  endereco: texto(200),
  cidade: texto(100),
  estado: z.string().refine((e) => !e || ESTADOS.includes(e), 'Escolha o estado.'),
});
export type DadosDaEmpresa = z.infer<typeof esquemaEmpresa>;

export const ROTULOS: Record<keyof DadosDaEmpresa, string> = {
  nome_fantasia: 'Nome da empresa',
  razao_social: 'Razão social',
  cnpj: 'CNPJ',
  inscricao_estadual: 'Inscrição estadual',
  ramo: 'Ramo de atividade',
  telefone: 'Telefone',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  cep: 'CEP',
  endereco: 'Endereço',
  cidade: 'Cidade',
  estado: 'Estado',
};
