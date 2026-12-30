import { expect, it } from 'vitest';
import { descrever, type Atividade } from './descricao';

const base: Atividade = {
  id: 1, quando: '', usuario_id: 'a', usuario_nome: 'Ana', tabela: 'usuarios', registro_id: 'b', registro_rotulo: 'Bruno', operacao: 'alterou', antes: null, depois: null,
};
it.each([
  [{ operacao: 'criou', depois: { papel: 'gerente' } }, 'cadastrou Bruno'],
  [{ antes: { ativo: true }, depois: { ativo: false } }, 'desativou Bruno'],
  [{ antes: { ativo: false }, depois: { ativo: true } }, 'reativou Bruno'],
  [{ depois: { trocar_senha: true } }, 'gerou uma senha nova para Bruno'],
  [{ usuario_id: 'b', depois: { trocar_senha: false } }, 'criou a própria senha'],
  [{ usuario_id: 'b', depois: { nome: 'B' } }, 'alterou o próprio cadastro'],
  [{ tabela: 'configuracoes', depois: { cidade: 'X' } }, 'alterou os dados da empresa'],
])('%o vira "%s"', (campos, frase) => {
  expect(descrever({ ...base, ...campos } as Atividade, {}).frase).toBe(frase);
});
it('mostra o valor anterior e o novo com nomes compreensíveis', () => {
  const r = descrever({ ...base, antes: { papel: 'gerente', trocar_x: 1 }, depois: { papel: 'funcionario', trocar_x: 2 } }, {});
  expect(r.mudancas).toEqual([{ rotulo: 'Nível', antes: 'Gerente', depois: 'Funcionário' }]);
});
it('traduz as permissões', () => {
  const r = descrever({ ...base, tabela: 'permissoes', depois: { liberadas: ['estoque.ver'] } }, { 'estoque.ver': 'Consultar estoque' });
  expect(r).toEqual({ frase: 'liberou permissões para Bruno', mudancas: [{ rotulo: 'Liberadas', depois: 'Consultar estoque' }] });
});
