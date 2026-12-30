import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { abrirComo, empresaPronta, pessoaPronta } from './apoio';

const LARGURAS = [375, 768, 1280];

test('busca sem acento, filtro, ordem e página ficam no endereço', async ({ browser }) => {
  const { admin } = await empresaPronta();
  for (let i = 1; i <= 11; i++) await pessoaPronta(admin, i % 2 ? 'gerente' : 'funcionario', [], `Fábio ${String(i).padStart(2, '0')}`);
  const page = await abrirComo(browser, admin.email, '/usuarios');
  await expect(page.getByText('1 a 10 de 12 usuários')).toBeVisible();
  await page.getByRole('button', { name: 'Página 2' }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(page.getByText('11 a 12 de 12 usuários')).toBeVisible();
  await page.getByLabel('Buscar por nome ou e-mail').fill('fabio');
  await expect(page.getByText('1 a 10 de 11 usuários')).toBeVisible();
  await page.getByLabel('Nível').selectOption('funcionario');
  await expect(page.getByText('1 a 5 de 5 usuários')).toBeVisible();
  await page.getByRole('button', { name: 'Nome' }).click();
  await expect(page.getByRole('row').nth(1)).toContainText('Fábio 10');
  await page.getByLabel('Buscar por nome ou e-mail').fill('ninguém%');
  await expect(page.getByText('Nenhum usuário encontrado')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByText('1 a 10 de 12 usuários')).toBeVisible();
  await expect(page.getByLabel('Buscar por nome ou e-mail')).toHaveValue('');
});

test('acessibilidade e largura em todas as telas, nos dois temas', async ({ browser }) => {
  test.setTimeout(150_000);
  const { admin } = await empresaPronta();
  const p = await pessoaPronta(admin, 'gerente', ['estoque.ver'], 'Leandro Aparecido de Vasconcelos Albuquerque Cavalcanti');
  const recibo = { nome: 'Cliente de Nome Muito Comprido dos Santos Albuquerque', valor_centavos: 99999999, data_recebimento: '2026-01-05', os: '45', tipo_pagamento: 'transferencia' };
  for (let i = 0; i < 2; i++) await admin.cliente.rpc('emitir_recibo', { p_chave: crypto.randomUUID(), p_dados: recibo, p_confirmar: true }).throwOnError();
  await admin.cliente.rpc('cancelar_recibo', { p_numero: 2, p_justificativa: 'Emitido em dobro' }).throwOnError();
  await admin.cliente.from('recibos_modelos').insert({ nome: 'Modelo de teste', descricao: 'retífica de cabeçote' }).throwOnError();
  const page = await abrirComo(browser, admin.email);
  const caminhos = ['/', '/recibos', '/recibos/novo', '/recibos/2', '/recibos/modelos', '/usuarios', '/usuarios/novo', `/usuarios/${p.id}`, '/historico', '/configuracoes', '/minha-conta', '/sem-permissao', '/entrar'];
  for (const tema of ['escritorio', 'oficina']) {
    await page.context().addCookies([{ name: 'tema', value: tema, url: 'http://localhost:3000' }]);
    for (const caminho of caminhos) {
      await page.goto(caminho);
      await page.getByRole('heading', { level: 1 }).or(page.getByRole('heading', { level: 2 })).first().waitFor();
      for (const width of LARGURAS) {
        await page.setViewportSize({ width, height: 800 });
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect.soft(sobra, `${caminho} em ${width}px rola para o lado`).toBeLessThanOrEqual(0);
        if (width === 768) continue;
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`), `${tema} ${caminho} ${width}px`).toEqual([]);
      }
    }
  }
});
