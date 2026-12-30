import { expect, test } from '@playwright/test';
import { abrirComo, empresaPronta, pessoaPronta } from './apoio';

test('o que um cadastra aparece na tela do outro sem recarregar', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const outro = await pessoaPronta(admin, 'administrador', [], 'Segundo Admin');
  const [a, b] = await Promise.all([abrirComo(browser, admin.email, '/usuarios'), abrirComo(browser, outro.email, '/usuarios')]);
  await pessoaPronta(admin, 'funcionario', [], 'Apareceu Sozinho');
  await expect(a.getByRole('link', { name: 'Apareceu Sozinho' })).toBeVisible();
  await expect(b.getByRole('link', { name: 'Apareceu Sozinho' })).toBeVisible();
});

test('duas pessoas no mesmo cadastro: a segunda vê a diferença e decide', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const outro = await pessoaPronta(admin, 'administrador', [], 'Segundo Admin');
  const p = await pessoaPronta(admin, 'funcionario', [], 'Nome Original');
  const [a, b] = await Promise.all([abrirComo(browser, admin.email, `/usuarios/${p.id}`), abrirComo(browser, outro.email, `/usuarios/${p.id}`)]);
  await b.getByLabel('Nome completo').fill('Nome do Segundo');
  await a.getByLabel('Nome completo').fill('Nome do Primeiro');
  await a.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(a.getByText('Cadastro salvo')).toBeVisible();
  await expect(b.getByRole('heading', { name: 'Nome do Primeiro' })).toBeVisible();
  await expect(b.getByLabel('Nome completo')).toHaveValue('Nome do Segundo');
  await b.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(b.getByText('Dona Teste mudou este cadastro enquanto você editava.')).toBeVisible();
  await expect(b.getByRole('cell', { name: 'Nome do Primeiro' })).toBeVisible();
  await b.getByRole('button', { name: 'Manter os meus e revisar' }).click();
  await b.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(b.getByText('Cadastro salvo')).toBeVisible();
  await expect(a.getByRole('heading', { name: 'Nome do Segundo' })).toBeVisible();
});

test('desativar tira a pessoa do sistema, e reativar devolve', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const p = await pessoaPronta(admin, 'gerente', ['usuarios.ver_auditoria'], 'Vai Sair');
  const [chefe, dela] = await Promise.all([abrirComo(browser, admin.email, `/usuarios/${p.id}`), abrirComo(browser, p.email)]);
  await chefe.getByRole('button', { name: 'Desativar' }).click();
  await expect(chefe.getByRole('heading', { name: 'Desativar Vai Sair?' })).toBeVisible();
  await chefe.getByRole('button', { name: 'Desativar usuário' }).click();
  await expect(chefe.getByText('Esta pessoa não consegue entrar no sistema.')).toBeVisible();
  await dela.goto('/historico');
  await expect(dela.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await chefe.getByRole('button', { name: 'Reativar' }).click();
  await chefe.getByRole('button', { name: 'Reativar usuário' }).click();
  await expect(chefe.getByRole('button', { name: 'Desativar' })).toBeVisible();
  await abrirComo(browser, p.email);
});

test('sem internet, avisa e bloqueia o salvamento', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email, '/configuracoes');
  await page.context().setOffline(true);
  await expect(page.getByText('Sem conexão')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar dados da empresa' })).toBeDisabled();
  await page.context().setOffline(false);
  await expect(page.getByText('Atualizado agora')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar dados da empresa' })).toBeEnabled();
});

test('dados da empresa: valida, salva e registra quem mudou', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email, '/configuracoes');
  await page.getByLabel('CNPJ').fill('11.222.333/0001-82');
  await page.getByRole('button', { name: 'Salvar dados da empresa' }).click();
  await expect(page.getByText('CNPJ inválido.')).toBeVisible();
  await page.getByLabel('CNPJ').fill('11222333000181');
  await page.getByLabel('Nome da empresa').fill('Retífica do Teste');
  await page.getByRole('button', { name: 'Salvar dados da empresa' }).click();
  await expect(page.getByText('Dados da empresa salvos')).toBeVisible();
  await expect(page.getByLabel('CNPJ')).toHaveValue('11.222.333/0001-81');
  await expect(page.getByRole('banner').getByText('Retífica do Teste')).toBeVisible();
  await page.goto('/historico?area=configuracoes');
  await expect(page.getByRole('listitem').filter({ hasText: 'Dona Teste alterou os dados da empresa' })).toBeVisible();
});
