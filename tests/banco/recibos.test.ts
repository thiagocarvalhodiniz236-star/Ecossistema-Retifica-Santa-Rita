import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { beforeAll, describe, expect, it } from 'vitest';
import { novaEmpresa, novaPessoa, semLogin, servidor, type Pessoa } from './apoio';

const PNG = '\\x89504e470d0a1a0a00';
const dados = (mais: object = {}) => ({ nome: 'Cliente Teste', valor_centavos: 10000, data_recebimento: '2026-01-05', os: '', tipo_pagamento: 'pix', ...mais });
const emitir = (p: Pessoa, mais: object = {}, extra: object = {}) =>
  p.cliente.rpc('emitir_recibo', { p_chave: randomUUID(), p_dados: dados({ nome: `Cliente ${randomUUID()}`, ...mais }), ...extra });
const ler = async (p: Pessoa, numero: number) => (await p.cliente.from('recibos').select('*').eq('numero', numero).single()).data!;

let a: { empresaId: string; admin: Pessoa };
let b: { empresaId: string; admin: Pessoa };
let emissor: Pessoa;
let leitor: Pessoa;
beforeAll(async () => {
  [a, b] = await Promise.all([novaEmpresa(), novaEmpresa()]);
  [emissor, leitor] = await Promise.all([
    novaPessoa(a.admin, 'funcionario', ['recibos.ver', 'recibos.emitir'], 'Emissora Teste'),
    novaPessoa(a.admin, 'funcionario', ['recibos.ver']),
  ]);
});

describe('emissão', () => {
  it('numera em sequência por empresa, mesmo com pedidos simultâneos', async () => {
    const e = await novaEmpresa();
    const r = await Promise.all(Array.from({ length: 12 }, () => emitir(e.admin)));
    expect(r.map((x) => x.error)).toEqual(Array(12).fill(null));
    expect(r.map((x) => x.data).sort((x, y) => x - y)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  });

  it('guarda quem emitiu, os dados da empresa e a logomarca do dia', async () => {
    const e = await novaEmpresa('Nome do Dia');
    expect((await e.admin.cliente.from('logos').insert({ dados: PNG })).error).toBeNull();
    const { data: numero } = await emitir(e.admin);
    await e.admin.cliente.from('configuracoes').update({ nome_fantasia: 'Nome Novo' }).eq('empresa_id', e.empresaId);
    const r = await ler(e.admin, numero);
    expect(r).toMatchObject({ emitido_por: e.admin.id, emitido_por_nome: 'Dona Teste', situacao: 'emitido', empresa: { nome_fantasia: 'Nome do Dia' } });
    expect(r.logo_id).not.toBeNull();
    expect(r.empresa).not.toHaveProperty('versao');
  });

  it('a mesma chave devolve o mesmo recibo, sem gastar número', async () => {
    const p_chave = randomUUID();
    const pedir = () => emissor.cliente.rpc('emitir_recibo', { p_chave, p_dados: dados({ nome: 'Clique Duplo' }) });
    const [x, y] = await Promise.all([pedir(), pedir()]);
    expect(x.data).toBe(y.data);
    expect((await emissor.cliente.from('recibos').select('numero').eq('nome', 'Clique Duplo')).data).toHaveLength(1);
  });

  it('recibo idêntico pede confirmação e diz qual é', async () => {
    const primeiro = await emitir(emissor, { nome: 'João  Repetido' });
    const segundo = await emitir(emissor, { nome: 'joao repetido' });
    expect(segundo.error).toMatchObject({ message: 'recibo_duplicado', details: String(primeiro.data) });
    expect((await emitir(emissor, { nome: 'João Repetido' }, { p_confirmar: true })).data).toBeGreaterThan(primeiro.data);
  });

  it('recusa data futura, valor zero e campos que a pessoa não controla', async () => {
    expect((await emitir(emissor, { data_recebimento: '2999-01-01' })).error?.message).toBe('data_no_futuro');
    expect((await emitir(emissor, { valor_centavos: 0 })).error).not.toBeNull();
    const { data } = await emitir(emissor, { numero: 9999, situacao: 'cancelado', emitido_por_nome: 'Outro', empresa_id: b.empresaId });
    expect(data).toBeLessThan(9999);
    expect(await ler(emissor, data)).toMatchObject({ situacao: 'emitido', emitido_por_nome: 'Emissora Teste', empresa_id: a.empresaId });
  });
});

describe('cancelamento e correção', () => {
  it('cancelar exige justificativa e é definitivo', async () => {
    const { data: numero } = await emitir(a.admin);
    const cancelar = (p_justificativa: string) => a.admin.cliente.rpc('cancelar_recibo', { p_numero: numero, p_justificativa });
    expect((await cancelar('  oi ')).error?.message).toBe('justificativa_curta');
    expect((await cancelar('valor errado')).error).toBeNull();
    expect((await cancelar('de novo')).error?.message).toBe('recibo_ja_cancelado');
    expect(await ler(a.admin, numero)).toMatchObject({ situacao: 'cancelado', justificativa: 'valor errado', cancelado_por_nome: 'Dona Teste' });
  });

  it('corrigir cancela o original e liga os dois; duas correções ao mesmo tempo geram uma só', async () => {
    const { data: numero } = await emitir(a.admin);
    const corrigir = () => emitir(a.admin, {}, { p_corrigir: numero, p_justificativa: 'nome errado' });
    const r = await Promise.all([corrigir(), corrigir()]);
    const certo = r.find((x) => !x.error)!;
    expect(r.find((x) => x.error)!.error!.message).toBe('recibo_ja_cancelado');
    expect(await ler(a.admin, numero)).toMatchObject({ situacao: 'cancelado', substituido_por: certo.data });
    expect(await ler(a.admin, certo.data)).toMatchObject({ situacao: 'emitido', substitui: numero });
  });

  it('nem o dono do banco altera ou apaga um recibo', async () => {
    const { data: numero } = await emitir(a.admin);
    const conexao = process.env.TESTE_BANCO_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
    const onde = `where empresa_id = '${a.empresaId}' and numero = ${numero}`;
    for (const sql of [`update public.recibos set valor_centavos = 1 ${onde}`, `delete from public.recibos ${onde}`]) {
      expect(() => execFileSync('psql', [conexao, '-v', 'ON_ERROR_STOP=1', '-c', sql], { stdio: 'pipe' })).toThrow(/recibo_nao_pode/);
    }
  });
});

describe('permissões', () => {
  it('ver não emite, emitir não cancela nem corrige', async () => {
    expect((await emitir(leitor)).error?.code).toBe('42501');
    const { data: numero } = await emitir(emissor);
    expect((await emissor.cliente.rpc('cancelar_recibo', { p_numero: numero, p_justificativa: 'sem poder' })).error?.code).toBe('42501');
    expect((await emitir(emissor, {}, { p_corrigir: numero, p_justificativa: 'sem poder' })).error?.code).toBe('42501');
  });

  it('sem a permissão, não vê recibos nem modelos', async () => {
    const fora = await novaPessoa(a.admin, 'funcionario', ['ferramentas.ver']);
    await emitir(emissor);
    for (const t of ['recibos', 'recibos_modelos']) expect((await fora.cliente.from(t).select('*')).data).toEqual([]);
    expect((await fora.cliente.rpc('registrar_saida_do_recibo', { p_numero: 1, p_pdf: false })).error?.code).toBe('42501');
  });

  it('ninguém grava direto na tabela', async () => {
    const { data: numero } = await emitir(a.admin);
    for (const c of [a.admin.cliente, servidor]) {
      expect((await c.from('recibos').update({ valor_centavos: 1 }).eq('numero', numero)).error?.code).toBe('42501');
      expect((await c.from('recibos').delete().eq('numero', numero)).error?.code).toBe('42501');
    }
  });

  it('o total em dinheiro só vai para quem pode ver valores', async () => {
    const resumo = async (p: Pessoa) => (await p.cliente.rpc('resumo_dos_recibos').single()).data as { total: number; recebido_no_mes: number | null };
    const [l, d] = await Promise.all([resumo(leitor), resumo(a.admin)]);
    expect(l.recebido_no_mes).toBeNull();
    expect(d.recebido_no_mes).not.toBeNull();
    expect(l.total).toBeGreaterThan(0);
    expect((await resumo((await novaEmpresa()).admin)).total).toBe(0);
  });

  it('ajustes, logomarca e modelos exigem a permissão de configurar', async () => {
    expect((await emissor.cliente.from('logos').insert({ dados: PNG })).error?.code).toBe('42501');
    expect((await emissor.cliente.from('recibos_modelos').insert({ nome: 'Novo' })).error?.code).toBe('42501');
    expect((await emissor.cliente.from('configuracoes_recibos').update({ margem_mm: 10 }).eq('empresa_id', a.empresaId).select()).data).toEqual([]);
    expect((await a.admin.cliente.from('logos').insert({ dados: '\\x3c7376673e' })).error).not.toBeNull();
    expect((await a.admin.cliente.from('recibos_modelos').insert({ nome: 'Venda de peças' })).error).toBeNull();
    expect((await a.admin.cliente.from('recibos_modelos').insert({ nome: 'venda de pecas' })).error?.code).toBe('23505');
  });

  it('a numeração só avança, e só o administrador avança', async () => {
    const e = await novaEmpresa();
    const gerente = await novaPessoa(e.admin, 'gerente', ['configuracoes.editar']);
    const avancar = (p: Pessoa, p_proximo: number) => p.cliente.rpc('avancar_numeracao_dos_recibos', { p_proximo });
    expect((await avancar(gerente, 50)).error?.code).toBe('42501');
    expect((await avancar(e.admin, 50)).error).toBeNull();
    expect((await avancar(e.admin, 50)).error?.message).toBe('numeracao_so_aumenta');
    expect((await gerente.cliente.rpc('proximo_recibo')).data).toBe(50);
    expect((await emitir(e.admin)).data).toBe(50);
  });
});

describe('separação entre empresas', () => {
  it('uma empresa não vê, cancela nem conta recibos da outra', async () => {
    await b.admin.cliente.from('logos').insert({ dados: PNG });
    await b.admin.cliente.from('recibos_modelos').insert({ nome: 'Da outra' });
    await b.admin.cliente.rpc('avancar_numeracao_dos_recibos', { p_proximo: 700000 });
    const { data: numero } = await emitir(b.admin);
    for (const t of ['recibos', 'recibos_modelos', 'configuracoes_recibos', 'logos']) {
      const { data, error } = await a.admin.cliente.from(t).select('empresa_id');
      expect(error).toBeNull();
      expect(data!.every((l) => l.empresa_id === a.empresaId)).toBe(true);
      expect((await semLogin().from(t).select('*')).error?.code).toBe('42501');
    }
    expect((await a.admin.cliente.rpc('cancelar_recibo', { p_numero: numero, p_justificativa: 'invasão' })).error?.message).toBe('recibo_nao_encontrado');
  });
});

describe('recibos do sistema anterior', () => {
  it('chegam com número, horário e situação, a sequência continua e repetir não duplica', async () => {
    const nome = `Importação ${randomUUID()}`;
    const e = await novaEmpresa(nome);
    const arquivo = join(mkdtempSync(join(tmpdir(), 'recibos-')), 'recibos.db');
    const antigo = new DatabaseSync(arquivo);
    antigo.exec(`
      create table contador (id integer, ultimo_numero integer);
      insert into contador values (1, 7);
      create table recibos (numero integer, nome text, valor_centavos integer, data_recebimento text, os text, tipo_pagamento text, emitido_em text,
        emitido_por text, empresa_snapshot text, status text, cancelado_em text, cancelado_por text, justificativa_cancelamento text,
        substitui_numero integer, substituido_por integer, impressoes integer);`);
    const empresa = JSON.stringify({ nome_fantasia: 'ANTIGA', cnpj: '11.222.333/0001-81', cidade: 'CIDADE – SP', cep: '14600-000', celular: '16 90000-0000' });
    const gravar = antigo.prepare('insert into recibos values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    gravar.run(5, 'Fulano', 12345, '2026-11-01', null, 'CARTAO_DEBITO', '2026-11-04 22:30:00', null, empresa, 'CANCELADO', '2026-11-04 22:40:00', null, 'valor errado', null, 6, 2);
    gravar.run(6, 'Fulano', 12300, '2026-11-01', '88', 'PIX', '2026-11-04 22:40:00', null, empresa, 'EMITIDO', null, null, null, 5, null, 0);
    antigo.close();
    const importar = (...mais: string[]) =>
      execFileSync('node', ['--env-file=.env.local', 'scripts/importar-recibos.mjs', '--arquivo', arquivo, '--empresa', nome, ...mais], { encoding: 'utf8', stdio: 'pipe' });

    expect(importar()).toContain('Nada foi gravado');
    expect((await e.admin.cliente.from('recibos').select('numero')).data).toEqual([]);
    expect(importar('--confirmar')).toContain('2 recibos importados agora');
    expect(importar('--confirmar')).toContain('0 recibos importados agora; 2 no novo sistema');
    expect(await ler(e.admin, 5)).toMatchObject({ tipo_pagamento: 'cartao_debito', situacao: 'cancelado', substituido_por: 6, impressoes: 2, emitido_por: null, os: '' });
    const seis = await ler(e.admin, 6);
    expect(new Date(seis.emitido_em).toISOString()).toBe('2026-11-05T01:40:00.000Z');
    expect(seis.empresa).toMatchObject({ cnpj: '11222333000181', cidade: 'CIDADE', estado: 'SP', cep: '14600000' });
    expect((await emitir(e.admin)).data).toBe(8);
    expect((await e.admin.cliente.rpc('importar_recibos', { p_empresa: e.empresaId, p_recibos: [], p_proximo: 1 })).error?.code).toBe('42501');
  });
});
