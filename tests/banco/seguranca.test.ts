import { beforeAll, describe, expect, it } from 'vitest';
import { entrar, novaEmpresa, novaPessoa, novoLogin, semLogin, servidor, type Pessoa } from './apoio';

const TABELAS = ['empresas', 'configuracoes', 'configuracoes_recibos', 'usuarios', 'permissoes', 'auditoria'];
let a: { empresaId: string; admin: Pessoa };
let b: { empresaId: string; admin: Pessoa };
let gerente: Pessoa;
let funcionario: Pessoa;

beforeAll(async () => {
  [a, b] = await Promise.all([novaEmpresa(), novaEmpresa()]);
  [gerente, funcionario] = await Promise.all([
    novaPessoa(a.admin, 'gerente', ['ferramentas.ver', 'usuarios.ver_auditoria']),
    novaPessoa(a.admin, 'funcionario', ['ferramentas.ver']),
    novaPessoa(b.admin, 'funcionario', ['ferramentas.ver']),
  ]);
});

describe('separação entre empresas', () => {
  it.each(TABELAS)('%s só mostra registros da própria empresa', async (tabela) => {
    const { data, error } = await a.admin.cliente.from(tabela).select('*');
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    for (const linha of data!) expect(linha.empresa_id ?? linha.id).toBe(a.empresaId);
  });

  it('administrador não altera usuário nem dados de outra empresa', async () => {
    const u = await a.admin.cliente.from('usuarios').update({ nome: 'Invasor' }).eq('id', b.admin.id).select('id');
    const c = await a.admin.cliente.from('configuracoes').update({ telefone: '1' }).eq('empresa_id', b.empresaId).select('empresa_id');
    expect([u.data, c.data]).toEqual([[], []]);
  });

  it('administrador não cadastra usuário nem permissão em outra empresa', async () => {
    const { id } = await novoLogin();
    const u = await a.admin.cliente.from('usuarios').insert({ id, empresa_id: b.empresaId, nome: 'Invasor', email: '', papel: 'administrador' });
    expect(u.error).not.toBeNull();
    const p = await a.admin.cliente.from('permissoes').insert({ usuario_id: b.admin.id, empresa_id: a.empresaId, modulo: 'estoque', acao: 'ver' });
    expect(p.error).not.toBeNull();
  });

  it('ninguém troca um usuário de empresa', async () => {
    const { error } = await a.admin.cliente.from('usuarios').update({ empresa_id: b.empresaId }).eq('id', funcionario.id);
    expect(error?.code).toBe('42501');
  });
});

describe('sem login', () => {
  it.each([...TABELAS, 'permissoes_catalogo', 'numeracoes'])('%s é negada', async (tabela) => {
    const { data, error } = await semLogin().from(tabela).select('*');
    expect(data).toBeNull();
    expect(error?.code).toBe('42501');
  });

  it('não existe cadastro público', async () => {
    const { error } = await semLogin().auth.signUp({ email: 'qualquer@teste.test', password: 'senha-de-teste-1' });
    expect(error?.code).toBe('signup_disabled');
  });

  it('login sem empresa não vê nada', async () => {
    const { email } = await novoLogin();
    const orfao = await entrar(email);
    for (const tabela of [...TABELAS, 'permissoes_catalogo']) {
      expect((await orfao.from(tabela).select('*')).data).toEqual([]);
    }
  });
});

describe('níveis de acesso', () => {
  it('gerente e funcionário veem só o próprio registro e as próprias permissões', async () => {
    for (const pessoa of [gerente, funcionario]) {
      const { data } = await pessoa.cliente.from('usuarios').select('id');
      expect(data).toEqual([{ id: pessoa.id }]);
      const { data: p } = await pessoa.cliente.from('permissoes').select('usuario_id');
      expect(new Set(p!.map((x) => x.usuario_id))).toEqual(new Set([pessoa.id]));
    }
  });

  it('gerente e funcionário não criam usuários nem se promovem', async () => {
    for (const pessoa of [gerente, funcionario]) {
      const { id } = await novoLogin();
      const criar = await pessoa.cliente.rpc('criar_usuario', { p_id: id, p_nome: 'Novo', p_papel: 'administrador', p_permissoes: [] });
      expect(criar.error).not.toBeNull();
      const promover = await pessoa.cliente.from('usuarios').update({ papel: 'administrador' }).eq('id', pessoa.id).select('id');
      expect(promover.data).toEqual([]);
      const liberar = await pessoa.cliente.from('permissoes').insert({ usuario_id: pessoa.id, empresa_id: a.empresaId, modulo: 'estoque', acao: 'ver' });
      expect(liberar.error).not.toBeNull();
    }
  });

  it('auditoria aparece só para quem tem a permissão', async () => {
    expect((await gerente.cliente.from('auditoria').select('id')).data!.length).toBeGreaterThan(0);
    expect((await funcionario.cliente.from('auditoria').select('id')).data).toEqual([]);
  });

  it('dados da empresa: só edita quem tem a permissão', async () => {
    const editar = (p: Pessoa) => p.cliente.from('configuracoes').update({ cidade: 'Teste' }).eq('empresa_id', a.empresaId).select('cidade');
    expect((await editar(funcionario)).data).toEqual([]);
    expect((await editar(a.admin)).data).toEqual([{ cidade: 'Teste' }]);
  });

  it('funcionário não recebe permissão reservada, nem ao ser rebaixado de gerente', async () => {
    const criar = novaPessoa(a.admin, 'funcionario', ['usuarios.ver_auditoria']);
    await expect(criar).rejects.toMatchObject({ message: 'permissao_invalida' });
    const pessoa = await novaPessoa(a.admin, 'gerente', ['usuarios.ver_auditoria']);
    await a.admin.cliente.from('usuarios').update({ papel: 'funcionario' }).eq('id', pessoa.id);
    expect((await pessoa.cliente.from('auditoria').select('id')).data).toEqual([]);
  });

  it('funções internas não são chamadas pela API', async () => {
    const { error } = await a.admin.cliente.schema('interno' as never).rpc('reservar_numero' as never, {} as never);
    expect(error).not.toBeNull();
  });
});

describe('fim do acesso', () => {
  it('desativar bloqueia na hora, mesmo com o login aberto', async () => {
    const pessoa = await novaPessoa(a.admin, 'gerente', ['usuarios.ver_auditoria']);
    expect((await pessoa.cliente.from('auditoria').select('id')).data!.length).toBeGreaterThan(0);
    await a.admin.cliente.from('usuarios').update({ ativo: false }).eq('id', pessoa.id);
    for (const t of TABELAS) expect((await pessoa.cliente.from(t).select('*')).data).toEqual([]);
    expect((await pessoa.cliente.auth.refreshSession()).error).not.toBeNull();
  });

  it('senha nova do administrador derruba os acessos abertos', async () => {
    const pessoa = await novaPessoa(a.admin, 'funcionario');
    await pessoa.cliente.rpc('confirmar_troca_de_senha');
    await a.admin.cliente.from('usuarios').update({ trocar_senha: true }).eq('id', pessoa.id);
    expect((await pessoa.cliente.from('usuarios').select('id')).data).toEqual([]);
    const denovo = await entrar(pessoa.email);
    expect((await denovo.from('usuarios').select('id')).data).toHaveLength(1);
  });

  it('empresa suspensa perde o acesso', async () => {
    const c = await novaEmpresa();
    await servidor.from('empresas').update({ ativa: false }).eq('id', c.empresaId);
    for (const t of TABELAS) expect((await c.admin.cliente.from(t).select('*')).data).toEqual([]);
  });
});
