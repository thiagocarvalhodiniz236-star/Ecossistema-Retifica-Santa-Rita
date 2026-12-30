import { describe, expect, it } from 'vitest';
import { cpfValido, formatarReais, hojeEmSaoPaulo } from '@/lib/formato';
import { descrever, type Atividade } from '@/modulos/auditoria/descricao';
import { esquemaRecibo } from './esquema';
import { dataPorExtenso, digitosParaCentavos, ehSegundaVia, trechosDoRecibo, valorPorExtenso } from './texto';

const recibo = { nome: 'João Teste', documento: '', valor_centavos: 150000, os: '', tipo_pagamento: 'pix', descricao: '', observacoes: '' };
const frase = (r: Partial<typeof recibo>) => trechosDoRecibo({ ...recibo, ...r }).map((t) => t.texto).join('').replace('\u00a0', ' ');

describe('valores', () => {
  it.each([
    [1, 'um centavo'],
    [100, 'um real'],
    [10000, 'cem reais'],
    [110000, 'um mil e cem reais'],
    [111050, 'um mil, cento e dez reais e cinquenta centavos'],
    [150000, 'um mil e quinhentos reais'],
    [2101600, 'vinte e um mil e dezesseis reais'],
    [100000000, 'um milhão de reais'],
    [123456789, 'um milhão, duzentos e trinta e quatro mil, quinhentos e sessenta e sete reais e oitenta e nove centavos'],
  ])('%i centavos: %s', (centavos, texto) => expect(valorPorExtenso(centavos)).toBe(texto));
  it('formata e lê os números digitados', () => {
    expect(formatarReais(99999999999)).toBe('R$ 999.999.999,99');
    expect(formatarReais(5)).toBe('R$ 0,05');
    expect(digitosParaCentavos('R$ 1.500,007')).toBe(1500007);
    expect(digitosParaCentavos('')).toBe(0);
  });
});

describe('texto do recibo', () => {
  it('sem descrição, repete o modelo do sistema anterior', () => {
    expect(frase({})).toBe('Recebemos de João Teste a importância de R$ 1.500,00 (um mil e quinhentos reais), referente ao pagamento recebido por meio de PIX.');
    expect(frase({ os: '45' })).toContain('referente ao pagamento vinculado à Ordem de Serviço nº 45, recebido por meio de PIX.');
  });
  it('inclui CPF e descrição quando informados', () => {
    expect(frase({ documento: '52998224725', descricao: 'retífica de cabeçote.', os: '45' })).toBe(
      'Recebemos de João Teste, CPF nº 529.982.247-25, a importância de R$ 1.500,00 (um mil e quinhentos reais), referente a retífica de cabeçote (Ordem de Serviço nº 45), com pagamento por meio de PIX.',
    );
  });
  it('data por extenso e 2ª via', () => {
    expect(dataPorExtenso('2026-12-01')).toBe('1º de dezembro de 2026');
    expect([ehSegundaVia(0, false), ehSegundaVia(1, false), ehSegundaVia(1, true)]).toEqual([false, true, false]);
  });
});

describe('validação', () => {
  const erros = (r: object) => esquemaRecibo.safeParse({ ...recibo, data_recebimento: '2026-01-05', ...r }).error?.issues.map((i) => i.path[0]) ?? [];
  it('aceita o mínimo e limpa a pontuação', () => {
    expect(erros({})).toEqual([]);
    expect(esquemaRecibo.parse({ ...recibo, data_recebimento: '2026-01-05', documento: '529.982.247-25' }).documento).toBe('52998224725');
  });
  it('recusa o que não pode ser emitido', () => {
    const amanha = hojeEmSaoPaulo(new Date(Date.now() + 2 * 86_400_000));
    expect(erros({ nome: ' ', valor_centavos: 0, data_recebimento: amanha, tipo_pagamento: '', documento: '123' })).toEqual([
      'nome', 'documento', 'valor_centavos', 'data_recebimento', 'tipo_pagamento',
    ]);
    expect(erros({ data_recebimento: '' })).toContain('data_recebimento');
  });
  it('confere os dígitos do CPF', () => {
    expect([cpfValido('52998224725'), cpfValido('52998224724'), cpfValido('11111111111')]).toEqual([true, false, false]);
  });
});

it.each([
  [{ operacao: 'criou', depois: { emitido_por: 'a', nome: 'X', valor_centavos: 100 } }, 'emitiu o recibo nº 000012'],
  [{ operacao: 'criou', depois: { emitido_por: null, nome: 'X', valor_centavos: 100 } }, 'importou o recibo nº 000012'],
  [{ depois: { situacao: 'cancelado', justificativa: 'erro' } }, 'cancelou o recibo nº 000012'],
  [{ depois: { impressoes: 1 } }, 'imprimiu o recibo nº 000012'],
  [{ depois: { pdfs: 1 } }, 'baixou o PDF do recibo nº 000012'],
])('histórico: %o vira "%s"', (campos, esperada) => {
  const base = { id: 1, quando: '', usuario_id: 'a', usuario_nome: 'Ana', tabela: 'recibos', registro_id: 'b', registro_rotulo: '12', operacao: 'alterou', antes: null };
  expect(descrever({ ...base, ...campos } as Atividade, {}).frase).toBe(esperada);
});
