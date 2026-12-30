import { expect, test } from '@playwright/test';
import { abrirComo, empresaPronta, pessoaPronta, preencherEntrada } from './apoio';

test('sem login vai para a entrada e volta para onde queria', async ({ page }) => {
  const { admin } = await empresaPronta();
  await page.goto('/usuarios?nivel=gerente');
  await expect(page).toHaveURL(/\/entrar\?destino=/);
  await preencherEntrada(page, admin.email, 'senha-errada-1');
  await expect(page.getByText('E-mail ou senha não conferem')).toBeVisible();
  await preencherEntrada(page, admin.email);
  await expect(page).toHaveURL('/usuarios?nivel=gerente');
});

test('cadastrar pessoa, entregar a senha e fazer o primeiro acesso', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const chefe = await abrirComo(browser, admin.email, '/usuarios');
  await chefe.getByRole('link', { name: 'Cadastrar usuário' }).click();
  await chefe.getByRole('button', { name: 'Cadastrar usuário' }).click();
  await expect(chefe.getByText('Informe o nome completo.')).toBeVisible();
  const email = `${crypto.randomUUID()}@teste.test`;
  await chefe.getByLabel('Nome completo').fill('Marina Souza');
  await chefe.getByLabel('E-mail de acesso').fill(email);
  await expect(chefe.getByLabel('Autorizar saldo negativo')).toBeDisabled();
  await chefe.getByLabel('Emitir recibo').check();
  await expect(chefe.getByLabel('Consultar recibos')).toBeChecked();
  await chefe.getByRole('button', { name: 'Cadastrar usuário' }).click();
  const senha = await chefe.getByTestId('senha-temporaria').innerText();
  await chefe.getByRole('button', { name: 'Já entreguei' }).click();
  await expect(chefe.getByRole('heading', { name: 'Marina Souza' })).toBeVisible();
  await expect(chefe.getByLabel('Emitir recibo')).toBeChecked();

  const nova = await (await browser.newContext()).newPage();
  await nova.goto('/');
  await preencherEntrada(nova, email, senha);
  await expect(nova).toHaveURL('/trocar-senha');
  await nova.goto('/minha-conta');
  await expect(nova).toHaveURL('/trocar-senha');
  await nova.getByLabel('Senha temporária').fill(senha);
  await nova.getByLabel('Senha nova', { exact: true }).fill('minha-senha-2026');
  await nova.getByLabel('Repita a senha nova').fill('minha-senha-2026');
  await nova.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(nova.getByText('Olá, Marina.')).toBeVisible();
  await expect(chefe.getByText('criou a própria senha')).toBeVisible();

  await nova.goto('/minha-conta');
  await nova.getByRole('button', { name: 'Sair do sistema' }).click();
  await expect(nova).toHaveURL('/entrar');
  await preencherEntrada(nova, email, senha);
  await expect(nova.getByText('E-mail ou senha não conferem')).toBeVisible();
});

test('e-mail repetido é recusado sem criar nada', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email, '/usuarios/novo');
  await page.getByLabel('Nome completo').fill('Repetida');
  await page.getByLabel('E-mail de acesso').fill(admin.email);
  await page.getByRole('button', { name: 'Cadastrar usuário' }).click();
  await expect(page.getByText('Este e-mail já tem um acesso no sistema.')).toBeVisible();
  await page.goto('/usuarios');
  await expect(page.getByText('1 a 1 de 1 usuário').filter({ visible: true })).toBeVisible();
});

test('trocar o e-mail muda o login e fica na auditoria', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const p = await pessoaPronta(admin, 'funcionario', [], 'Troca Email');
  const page = await abrirComo(browser, admin.email, `/usuarios/${p.id}`);
  const novo = `${crypto.randomUUID()}@teste.test`;
  await page.getByLabel('E-mail de acesso').fill(novo);
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByText('Cadastro salvo')).toBeVisible();
  await expect(page.locator('ins', { hasText: novo })).toBeVisible();
  await page.getByLabel('Nome completo').fill('Troca Email Dois');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await expect(page.getByRole('heading', { name: 'Troca Email Dois' })).toBeVisible();
  await abrirComo(browser, novo);
});

test('funcionário não vê nem abre áreas do administrador', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const f = await pessoaPronta(admin, 'funcionario', ['ferramentas.ver']);
  const page = await abrirComo(browser, f.email);
  await expect(page.getByRole('link', { name: 'Usuários e permissões' })).toHaveCount(0);
  for (const caminho of ['/usuarios', '/usuarios/novo', `/usuarios/${admin.id}`, '/historico', '/configuracoes']) {
    await page.goto(caminho);
    await expect(page).toHaveURL('/sem-permissao');
  }
});

test('ficha de usuário de outra empresa não existe para quem não é dela', async ({ browser }) => {
  const [a, b] = await Promise.all([empresaPronta(), empresaPronta()]);
  const page = await abrirComo(browser, a.admin.email);
  await page.goto(`/usuarios/${b.admin.id}`);
  await expect(page.getByRole('heading', { name: 'Registro não encontrado' })).toBeVisible();
});

test('entrar antes de a página terminar de carregar não perde o que foi digitado', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await (await browser.newContext()).newPage();
  await page.route('**/_next/static/**/*.js*', async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 2000));
    await rota.continue();
  });
  await page.goto('/entrar', { waitUntil: 'commit' });
  await preencherEntrada(page, admin.email);
  await expect(page.getByText('Atualizado agora')).toBeVisible({ timeout: 20_000 });
});
