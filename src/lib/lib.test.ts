import { describe, expect, it } from 'vitest';
import { destinoSeguro, faixa, lerBusca, lerData, lerOrdem, lerPagina } from './consulta';
import { cnpjValido, formatarCnpj, formatarQuando } from './formato';

describe('formato', () => {
  it('mostra data e hora de São Paulo', () => {
    const agora = new Date('2026-12-30T17:40:00Z');
    expect(formatarQuando('2026-12-30T17:32:00Z', agora)).toBe('hoje, 14h32');
    expect(formatarQuando('2026-12-30T02:30:00Z', agora)).toBe('ontem, 23h30');
    expect(formatarQuando('2026-12-01T12:05:00Z', agora)).toBe('01/12/2026, 09h05');
  });
  it('confere CNPJ numérico e alfanumérico', () => {
    expect(cnpjValido('11222333000181')).toBe(true);
    expect(cnpjValido('12ABC34501DE35')).toBe(true);
    expect(cnpjValido('11222333000182')).toBe(false);
    expect(cnpjValido('00000000000000')).toBe(false);
    expect(formatarCnpj('11222333000181')).toBe('11.222.333/0001-81');
  });
});

describe('consulta', () => {
  it('normaliza a busca e neutraliza curingas', () => {
    expect(lerBusca({ busca: ' João_50% ' })).toBe('joao\\_50\\%');
  });
  it('ignora valores inválidos do endereço', () => {
    expect(lerPagina({ pagina: '-3' })).toBe(1);
    expect(lerPagina({ pagina: 'x' })).toBe(1);
    expect(lerData({ de: '2026-13-45' }, 'de')).toBe('');
    expect(lerOrdem({ ordem: '-senha' }, ['nome'], 'nome')).toEqual({ coluna: 'nome', sobe: true });
    expect(lerOrdem({ ordem: '-nome' }, ['nome'], 'nome')).toEqual({ coluna: 'nome', sobe: false });
    expect(faixa(3)).toEqual([20, 29]);
  });
  it('só volta para dentro do sistema depois do login', () => {
    expect(destinoSeguro('/usuarios?pagina=2')).toBe('/usuarios?pagina=2');
    for (const d of ['https://mal.com', '//mal.com', '/\\mal.com', 'javascript:alert(1)', '/sair', undefined]) expect(destinoSeguro(d)).toBe('/');
  });
});
