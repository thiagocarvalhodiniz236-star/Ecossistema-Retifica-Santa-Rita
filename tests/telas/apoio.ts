import { expect, type Browser, type Page } from '@playwright/test';
import { novaEmpresa, novaPessoa, SENHA, type Papel, type Pessoa } from '../banco/apoio';

export { novaEmpresa, SENHA };

/** Pessoa que já passou pelo primeiro acesso. */
export async function pessoaPronta(admin: Pessoa, papel: Papel, permissoes: string[] = [], nome = 'Pessoa Teste') {
  const p = await novaPessoa(admin, papel, permissoes, nome);
  await p.cliente.rpc('confirmar_troca_de_senha');
  return p;
}

export async function empresaPronta() {
  const e = await novaEmpresa();
  await e.admin.cliente.rpc('confirmar_troca_de_senha');
  return e;
}

export async function preencherEntrada(page: Page, email: string, senha = SENHA) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

/** Antes disso, o que se digita ou envia se perde. */
async function esperarPronta(page: Page) {
  await page.getByText('Atualizado agora').waitFor();
  // Sobra de conteúdo escondido indica que a página foi montada duas vezes.
  await expect(page.locator('div[hidden][id^="S:"]')).toHaveCount(0);
}

export async function irPara(page: Page, caminho: string) {
  await page.goto(caminho);
  await esperarPronta(page);
}

/** Abre outro "computador", com login próprio. */
export async function abrirComo(browser: Browser, email: string, caminho = '/') {
  const page = await (await browser.newContext()).newPage();
  await page.goto(caminho);
  await preencherEntrada(page, email);
  await esperarPronta(page);
  return page;
}
