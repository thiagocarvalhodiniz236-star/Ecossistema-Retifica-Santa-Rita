import { z } from 'zod';
import { cnpjValido, cpfValido, hojeEmSaoPaulo } from '@/lib/formato';
import { MAXIMO_CENTAVOS, PAGAMENTOS } from './texto';

const texto = (max: number) => z.string().trim().max(max, `Use até ${max} letras.`);
const pagamentos = PAGAMENTOS.map((p) => p.valor);

export const limparDocumento = (t: string) => t.toUpperCase().replace(/[^0-9A-Z]/g, '');

export const esquemaRecibo = z.object({
  nome: texto(150).min(2, 'Informe o nome de quem pagou.'),
  documento: z.string().transform(limparDocumento).refine((d) => !d || cpfValido(d) || cnpjValido(d), 'CPF ou CNPJ inválido. Confira os números.'),
  valor_centavos: z.int().min(1, 'Informe um valor maior que zero.').max(MAXIMO_CENTAVOS, 'Valor acima do limite permitido.'),
  data_recebimento: z.iso
    .date('Informe a data do recebimento.')
    .refine((d) => d <= hojeEmSaoPaulo(), 'A data do recebimento não pode estar no futuro.')
    .refine((d) => d >= '2000-01-01', 'Confira o ano da data.'),
  os: texto(30),
  tipo_pagamento: z.enum(pagamentos, 'Escolha o tipo de pagamento.'),
  descricao: texto(300),
  observacoes: texto(300),
});

export const esquemaJustificativa = z.string().trim().min(5, 'Descreva o motivo com pelo menos 5 letras.').max(500, 'Use até 500 letras.');

export const esquemaModelo = z.object({
  nome: texto(60).min(2, 'Informe o nome do modelo.'),
  tipo_pagamento: z.enum(['', ...pagamentos]).transform((t) => t || null),
  descricao: texto(300),
  observacoes: texto(300),
});
export type Modelo = { id: string; versao: number; nome: string; tipo_pagamento: string | null; descricao: string; observacoes: string };
export type CamposDoModelo = { nome: string; tipo_pagamento: string; descricao: string; observacoes: string };

export const esquemaAjustes = z.object({
  margem_mm: z.int('Use um número inteiro.').min(8, 'Use uma margem entre 8 e 25 mm.').max(25, 'Use uma margem entre 8 e 25 mm.'),
  mostrar_logo: z.boolean(),
  texto_rodape: texto(120),
  impressao_automatica: z.boolean(),
});
export type Ajustes = z.infer<typeof esquemaAjustes>;
