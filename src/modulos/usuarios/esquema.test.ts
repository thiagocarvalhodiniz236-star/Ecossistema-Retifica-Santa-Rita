import { describe, expect, it } from 'vitest';
import { alternarPermissao, esquemaSenha, esquemaUsuario, permissoesIniciais, type PermissaoDoCatalogo } from './esquema';
import { senhaTemporaria } from './senha';

const p = (modulo: string, acao: string, g = false, f = false): PermissaoDoCatalogo => ({
  modulo, acao, rotulo: acao, gerente_inicia: g, funcionario_inicia: f, funcionario_pode: true,
});
const catalogo = [p('estoque', 'ver', true, true), p('estoque', 'editar', true), p('usuarios', 'ver_auditoria')];

describe('permissões', () => {
  it('cada nível começa com o que o catálogo define', () => {
    expect(permissoesIniciais('gerente', catalogo)).toEqual(['estoque.ver', 'estoque.editar']);
    expect(permissoesIniciais('funcionario', catalogo)).toEqual(['estoque.ver']);
    expect(permissoesIniciais('administrador', catalogo)).toEqual([]);
  });
  it('ligar uma ação liga a consulta, e desligar a consulta desliga as ações', () => {
    expect(alternarPermissao([], 'estoque.editar', true, catalogo).sort()).toEqual(['estoque.editar', 'estoque.ver']);
    expect(alternarPermissao(['estoque.ver', 'estoque.editar', 'usuarios.ver_auditoria'], 'estoque.ver', false, catalogo)).toEqual(['usuarios.ver_auditoria']);
    expect(alternarPermissao([], 'usuarios.ver_auditoria', true, catalogo)).toEqual(['usuarios.ver_auditoria']);
  });
});

describe('validações', () => {
  it('a senha temporária cumpre as regras de senha', () => {
    for (let i = 0; i < 50; i++) expect(esquemaSenha.safeParse(senhaTemporaria()).success).toBe(true);
  });
  it('recusa senha curta ou sem número', () => {
    for (const s of ['curta1', 'semnumeroalgum', '1234567890']) expect(esquemaSenha.safeParse(s).success).toBe(false);
  });
  it('limpa nome e e-mail', () => {
    const r = esquemaUsuario.parse({ nome: '  Ana  ', email: ' ANA@Exemplo.com ', papel: 'gerente', permissoes: [] });
    expect([r.nome, r.email]).toEqual(['Ana', 'ana@exemplo.com']);
  });
});
