import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import { entrar, novaEmpresa, novaPessoa, servidor, type Pessoa } from './apoio';

let empresaId: string;
let admin: Pessoa;
beforeAll(async () => {
  ({ empresaId, admin } = await novaEmpresa());
});

const auditoriaDe = async (id: string) =>
  (await admin.cliente.from('auditoria').select('*').eq('registro_id', id).order('id')).data!;

describe('auditoria', () => {
  it('guarda quem fez, o valor anterior e o novo, só dos campos que mudaram', async () => {
    const p = await novaPessoa(admin, 'funcionario', ['estoque.ver', 'ferramentas.ver'], 'Nome Antigo');
    const { error } = await admin.cliente.rpc('atualizar_usuario', {
      p_id: p.id, p_versao: 1, p_nome: 'Nome Novo', p_papel: 'funcionario', p_permissoes: ['ferramentas.ver', 'recibos.ver'],
    });
    expect(error).toBeNull();
    const linhas = await auditoriaDe(p.id);
    expect(linhas.map((l) => [l.tabela, l.operacao])).toEqual([
      ['usuarios', 'criou'], ['permissoes', 'alterou'], ['usuarios', 'alterou'], ['permissoes', 'alterou'], ['permissoes', 'alterou'],
    ]);
    expect(linhas.every((l) => l.usuario_id === admin.id && l.usuario_nome === 'Dona Teste')).toBe(true);
    expect(linhas[2]).toMatchObject({ antes: { nome: 'Nome Antigo' }, depois: { nome: 'Nome Novo' } });
    expect(linhas[3].antes).toEqual({ retiradas: ['estoque.ver'] });
    expect(linhas[4].depois).toEqual({ liberadas: ['recibos.ver'] });
  });

  it('salvar sem mudar nada não gera registro', async () => {
    const p = await novaPessoa(admin, 'funcionario', [], 'Igual');
    const antes = (await auditoriaDe(p.id)).length;
    await admin.cliente.rpc('atualizar_usuario', { p_id: p.id, p_versao: 1, p_nome: 'Igual', p_papel: 'funcionario', p_permissoes: [] });
    expect(await auditoriaDe(p.id)).toHaveLength(antes);
  });

  it('não pode ser alterada, apagada nem inventada, nem pela chave do servidor', async () => {
    for (const c of [admin.cliente, servidor]) {
      expect((await c.from('auditoria').update({ usuario_nome: 'x' }).eq('empresa_id', empresaId)).error).not.toBeNull();
      expect((await c.from('auditoria').delete().eq('empresa_id', empresaId)).error).not.toBeNull();
      expect((await c.from('auditoria').insert({ empresa_id: empresaId, usuario_nome: 'x', tabela: 'x', registro_id: 'x', operacao: 'criou' })).error).not.toBeNull();
    }
  });

  it('usuário não pode ser apagado', async () => {
    const p = await novaPessoa(admin, 'funcionario');
    expect((await admin.cliente.from('usuarios').delete().eq('id', p.id)).error?.code).toBe('42501');
    expect((await servidor.auth.admin.deleteUser(p.id)).error).not.toBeNull();
  });
});

describe('edição simultânea', () => {
  it('a segunda pessoa é avisada e nada dela é gravado', async () => {
    const p = await novaPessoa(admin, 'funcionario', ['estoque.ver'], 'Original');
    const outro = await novaPessoa(admin, 'administrador');
    const salvar = (quem: Pessoa, nome: string, permissoes: string[]) =>
      quem.cliente.rpc('atualizar_usuario', { p_id: p.id, p_versao: 1, p_nome: nome, p_papel: 'funcionario', p_permissoes: permissoes });
    const r = await Promise.all([salvar(admin, 'Versão A', ['estoque.ver', 'recibos.ver']), salvar(outro, 'Versão B', [])]);
    const falhas = r.filter((x) => x.error);
    expect(falhas).toHaveLength(1);
    expect(falhas[0]!.error!.message).toBe('conflito_de_edicao');
    const { data } = await admin.cliente.from('usuarios').select('nome, permissoes(modulo)').eq('id', p.id).single();
    expect(data!.permissoes).toHaveLength(data!.nome === 'Versão A' ? 2 : 0);
  });
});

describe('administradores', () => {
  it('ninguém tira o próprio acesso', async () => {
    for (const mudanca of [{ ativo: false }, { papel: 'gerente' }]) {
      const { error } = await admin.cliente.from('usuarios').update(mudanca).eq('id', admin.id);
      expect(error?.message).toBe('proprio_acesso');
    }
  });

  it('dois administradores se removendo ao mesmo tempo: sobra um', async () => {
    const c = await novaEmpresa();
    const segundo = await novaPessoa(c.admin, 'administrador');
    await Promise.all([
      c.admin.cliente.from('usuarios').update({ ativo: false }).eq('id', segundo.id),
      segundo.cliente.from('usuarios').update({ ativo: false }).eq('id', c.admin.id),
    ]);
    const { data } = await servidor.from('usuarios').select('id').eq('empresa_id', c.empresaId).eq('papel', 'administrador').eq('ativo', true);
    expect(data).toHaveLength(1);
  });

  it('virar administrador limpa as permissões individuais', async () => {
    const p = await novaPessoa(admin, 'gerente', ['estoque.ver']);
    await admin.cliente.rpc('atualizar_usuario', { p_id: p.id, p_versao: 1, p_nome: 'Pessoa Teste', p_papel: 'administrador', p_permissoes: ['estoque.ver'] });
    expect((await admin.cliente.from('permissoes').select('acao').eq('usuario_id', p.id)).data).toEqual([]);
    expect((await (await entrar(p.email)).from('usuarios').select('id')).data!.length).toBeGreaterThan(1);
  });
});

describe('numeração', () => {
  it('pedidos simultâneos nunca recebem o mesmo número', () => {
    const conexao = process.env.TESTE_BANCO_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
    const sql = `select interno.reservar_numero('${empresaId}', 'recibo');`;
    const comandos = Array.from({ length: 12 }, () => `(for i in 1 2 3 4 5; do echo "${sql}"; done | psql "${conexao}" -qtA) &`).join('\n');
    const numeros = execFileSync('bash', ['-c', `${comandos}\nwait`], { encoding: 'utf8' }).trim().split('\n').map(Number);
    expect(numeros.sort((x, y) => x - y)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  });
});

describe('tempo real', () => {
  it('avisa quem tem permissão e não vaza para outra empresa', async () => {
    const outra = await novaEmpresa();
    const recebidos: Record<string, string[]> = { dentro: [], fora: [] };
    const ouvir = (nome: string, p: Pessoa) =>
      new Promise<void>((pronto, falha) => {
        p.cliente
          .channel(`teste-${nome}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'usuarios' }, (e) => recebidos[nome]!.push((e.new as { nome: string }).nome))
          .on('system', {}, (e: { status: string; message: string }) => (e.status === 'ok' ? pronto() : falha(new Error(e.message))))
          .subscribe();
      });
    await Promise.all([ouvir('dentro', admin), ouvir('fora', outra.admin)]);
    await novaPessoa(admin, 'funcionario', [], 'Chegou Agora');
    await expect.poll(() => recebidos.dentro, { timeout: 10_000 }).toContain('Chegou Agora');
    expect(recebidos.fora).toEqual([]);
    await Promise.all([admin.cliente.removeAllChannels(), outra.admin.cliente.removeAllChannels()]);
  });
});
