import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Pessoa } from '../banco/apoio';
import { abrirComo, empresaPronta, pessoaPronta } from './apoio';

const emitir = async (p: Pessoa, mais: object = {}) => {
  const dados = { nome: 'Cliente Teste', valor_centavos: 10000, data_recebimento: '2026-01-05', os: '', tipo_pagamento: 'pix', ...mais };
  const { data, error } = await p.cliente.rpc('emitir_recibo', { p_chave: randomUUID(), p_dados: dados, p_confirmar: true });
  if (error) throw error;
  return data as number;
};
/** A janela de impressão não abre em teste: conta os pedidos e avisa que terminou, como o navegador faz. */
const semImpressora = (page: Page) =>
  page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.impressoes = String(Number(document.documentElement.dataset.impressoes ?? 0) + 1);
      window.dispatchEvent(new Event('afterprint'));
    };
  });
/** Espera a página responder: antes disso, o que se digita ou envia se perde. */
const irPara = async (page: Page, caminho: string) => {
  await page.goto(caminho);
  await page.getByText('Atualizado agora').waitFor();
};
const folha = (page: Page) => page.getByRole('article', { name: /Recibo nº|Prévia/ });

test('emitir com prévia, imprimir, 2ª via e PDF', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email, '/recibos');
  await semImpressora(page);
  await expect(page.getByText('Nenhum recibo emitido ainda')).toBeVisible();
  await irPara(page, '/recibos/novo');
  await page.getByRole('button', { name: 'Emitir e imprimir' }).click();
  await expect(page.getByText('Informe o nome de quem pagou.')).toBeVisible();
  await expect(page.getByText('Informe um valor maior que zero.')).toBeVisible();

  await page.getByLabel('Nome de quem pagou').fill('Maria da Oficina');
  await page.getByLabel('CPF ou CNPJ').fill('52998224725');
  await page.getByLabel('Valor recebido').pressSequentially('150050');
  await expect(page.getByLabel('Valor recebido')).toHaveValue('R$ 1.500,50');
  await page.getByLabel('Tipo de pagamento').selectOption('pix');
  await page.getByLabel('Descrição do recebimento').fill('retífica de cabeçote');
  await expect(page.getByLabel('CPF ou CNPJ')).toHaveValue('529.982.247-25');
  await expect(folha(page)).toContainText('PRÉVIA');
  await expect(folha(page)).toContainText('R$ 1.500,50 (um mil e quinhentos reais e cinquenta centavos), referente a retífica de cabeçote');
  await page.getByRole('button', { name: 'Emitir e imprimir' }).click();

  await expect(page).toHaveURL('/recibos/1?emitido=1');
  await expect(page.locator('html')).toHaveAttribute('data-impressoes', '1');
  await expect(folha(page)).toContainText('000001');
  await expect(folha(page)).not.toContainText('2ª VIA');
  await expect(page.getByText('imprimiu o recibo nº 000001')).toBeVisible();
  await irPara(page, '/recibos/1');
  await expect(folha(page)).toContainText('2ª VIA');
  await expect(page.locator('html')).not.toHaveAttribute('data-impressoes');

  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Baixar PDF' }).click()]);
  expect(arquivo.suggestedFilename()).toBe('recibo-000001.pdf');
  const pdf = readFileSync(await arquivo.path()).toString('latin1');
  expect(pdf.startsWith('%PDF')).toBe(true);
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
});

test('recibo igual em seguida pede confirmação', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email);
  await semImpressora(page);
  const preencher = async () => {
    await irPara(page, '/recibos/novo');
    await page.getByLabel('Nome de quem pagou').fill('José Repetido');
    await page.getByLabel('Valor recebido').pressSequentially('5000');
    await page.getByLabel('Tipo de pagamento').selectOption('dinheiro');
    await page.getByRole('button', { name: 'Só emitir' }).click();
  };
  await preencher();
  await expect(page).toHaveURL('/recibos/1?emitido=1');
  await preencher();
  await expect(page.getByText('O recibo nº 000001 foi emitido há menos de 10 minutos')).toBeVisible();
  await page.getByRole('button', { name: 'Emitir mesmo assim' }).click();
  await expect(page).toHaveURL('/recibos/2?emitido=1');
  await expect(page.locator('html')).not.toHaveAttribute('data-impressoes');
});

test('corrigir gera outro número e cancelar é definitivo', async ({ browser }) => {
  const { admin } = await empresaPronta();
  await emitir(admin, { nome: 'Nome Errado' });
  const page = await abrirComo(browser, admin.email, '/recibos/1');
  await semImpressora(page);
  await page.getByRole('link', { name: 'Corrigir' }).click();
  await page.getByLabel('Nome de quem pagou').fill('Nome Certo');
  await page.getByRole('button', { name: 'Só emitir' }).click();
  await expect(page.getByText('Descreva o motivo com pelo menos 5 letras.')).toBeVisible();
  await page.getByLabel('Justificativa da correção').fill('Nome digitado errado');
  await page.getByRole('button', { name: 'Só emitir' }).click();
  await expect(page).toHaveURL('/recibos/2?emitido=1');
  await expect(folha(page)).toContainText('Este recibo substitui o recibo nº 000001');
  await page.getByRole('link', { name: 'Recibo nº 000001' }).click();
  await expect(page).toHaveURL('/recibos/1');
  await expect(folha(page)).toContainText('Justificativa: Nome digitado errado');
  await expect(page.getByRole('button', { name: 'Cancelar recibo' })).toHaveCount(0);

  await irPara(page, '/recibos/2');
  await page.getByRole('button', { name: 'Cancelar recibo' }).click();
  await page.getByLabel('Justificativa').fill('Pagamento devolvido');
  await page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  await expect(page.getByText('Recibo nº 000002 cancelado')).toBeVisible();
  await expect(folha(page)).toContainText('CANCELADO');
});

test('lista: busca por nome, CPF e número, filtros e atualização sozinha', async ({ browser }) => {
  const { admin } = await empresaPronta();
  await emitir(admin, { nome: 'João Antônio', documento: '52998224725', tipo_pagamento: 'cheque' });
  await emitir(admin, { nome: 'Outra Pessoa', data_recebimento: '2026-02-10' });
  const page = await abrirComo(browser, admin.email, '/recibos');
  const linhas = page.locator('tbody tr');
  await expect(linhas).toHaveCount(2);
  const busca = page.getByLabel('Buscar por nome, CPF/CNPJ, número ou O.S.');
  for (const termo of ['joao', '529.982', '000001']) {
    await busca.fill(termo);
    await expect(linhas).toHaveCount(1);
    await expect(linhas).toContainText('João Antônio');
    await busca.fill('');
    await expect(linhas).toHaveCount(2);
  }
  await page.getByLabel('Pagamento').selectOption('cheque');
  await expect(linhas).toHaveCount(1);
  await page.getByLabel('Pagamento').selectOption('');
  await page.getByLabel('Recebido de').fill('2026-02-01');
  await expect(linhas).toContainText('Outra Pessoa');
  await irPara(page, '/recibos');
  await emitir(admin, { nome: 'Chegou Agora' });
  await expect(page.getByText('Chegou Agora')).toBeVisible();
});

test('modelos, logomarca, ajustes e numeração', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const page = await abrirComo(browser, admin.email, '/recibos/modelos');
  await page.getByRole('button', { name: 'Criar modelo' }).click();
  await page.getByLabel('Nome do modelo').fill('Retífica de cabeçote');
  await page.getByLabel('Tipo de pagamento').selectOption('pix');
  await page.getByLabel('Descrição do recebimento').fill('retífica completa');
  await page.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.getByText('Modelo salvo')).toBeVisible();

  await irPara(page, '/configuracoes');
  const [escolha] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Enviar logomarca' }).click()]);
  await escolha.setFiles('src/app/apple-icon.png');
  await expect(page.getByAltText('Logomarca atual')).toBeVisible();
  await page.getByLabel('Margens da folha A4 (mm)').fill('50');
  await page.getByRole('button', { name: 'Salvar ajustes dos recibos' }).click();
  await expect(page.getByText('Use uma margem entre 8 e 25 mm.')).toBeVisible();
  await page.getByLabel('Margens da folha A4 (mm)').fill('12');
  await page.getByLabel('Texto no rodapé').fill('Obrigado pela preferência');
  await page.getByRole('button', { name: 'Salvar ajustes dos recibos' }).click();
  await expect(page.getByText('Ajustes dos recibos salvos')).toBeVisible();
  await page.getByRole('button', { name: 'Avançar numeração' }).click();
  await page.getByLabel('Número do próximo recibo').fill('120');
  await page.getByRole('button', { name: 'Confirmar número' }).click();
  await expect(page.getByText('000120')).toBeVisible();

  await irPara(page, '/recibos/novo');
  await page.getByLabel('Modelo').selectOption({ label: 'Retífica de cabeçote' });
  await expect(page.getByLabel('Descrição do recebimento')).toHaveValue('retífica completa');
  await expect(page.getByLabel('Tipo de pagamento')).toHaveValue('pix');
  await expect(folha(page).getByRole('img')).toBeVisible();
  await expect(folha(page)).toContainText('Obrigado pela preferência');
  await page.getByLabel('Nome de quem pagou').fill('Com Modelo');
  await page.getByLabel('Valor recebido').pressSequentially('100');
  await page.getByRole('button', { name: 'Só emitir' }).click();
  await expect(page).toHaveURL('/recibos/120?emitido=1');
});

test('cada um vê só o que pode', async ({ browser }) => {
  const [a, b] = await Promise.all([empresaPronta(), empresaPronta()]);
  await emitir(a.admin);
  const [leitor, fora] = await Promise.all([pessoaPronta(a.admin, 'funcionario', ['recibos.ver']), pessoaPronta(a.admin, 'funcionario', ['ferramentas.ver'])]);
  const [dele, defora, outra] = await Promise.all([leitor, fora, b.admin].map((p) => abrirComo(browser, p.email)));
  await dele!.goto('/recibos/1');
  await expect(folha(dele!)).toBeVisible();
  for (const nome of ['Cancelar recibo', 'Corrigir']) await expect(dele!.getByText(nome)).toHaveCount(0);
  for (const caminho of ['/recibos/novo', '/recibos/modelos', '/recibos/novo?corrigir=1']) {
    await dele!.goto(caminho);
    await expect(dele!).toHaveURL('/sem-permissao');
  }
  await dele!.goto('/recibos');
  await expect(dele!.getByRole('region', { name: 'Resumo' })).toContainText('Total de recibos');
  await expect(dele!.getByRole('region', { name: 'Resumo' })).not.toContainText('sem os cancelados');
  await defora!.goto('/recibos/1');
  await expect(defora!).toHaveURL('/sem-permissao');
  await outra!.goto('/recibos/1');
  await expect(outra!.getByRole('heading', { name: 'Registro não encontrado' })).toBeVisible();
});

test('o pior caso cabe em uma folha A4, na tela e impresso', async ({ browser }) => {
  const { admin } = await empresaPronta();
  const longo = (n: number) => 'Conjunto de serviços de retífica do motor a diesel '.repeat(12).slice(0, n).trim();
  const banco = admin.cliente;
  await banco.from('configuracoes').update({
    nome_fantasia: 'Retífica de Motores e Autopeças do Interior', razao_social: 'Retífica de Motores e Autopeças do Interior Paulista Ltda', cnpj: '11222333000181',
    inscricao_estadual: '642.000.000.000', ramo: 'Retífica de motores (diesel, álcool e gasolina)', endereco: 'Avenida Doutor Francisco de Assis Pereira Barreto, 12345, Jardim das Américas',
    cidade: 'São José do Rio Preto', estado: 'SP', cep: '15000000', telefone: '(17) 3000-0000', whatsapp: '(17) 90000-0000', email: 'atendimento@retifica.test',
  }).not('empresa_id', 'is', null).throwOnError();
  await banco.from('configuracoes_recibos').update({ margem_mm: 25, texto_rodape: longo(120) }).not('empresa_id', 'is', null).throwOnError();
  await banco.from('logos').insert({ dados: `\\x${readFileSync('src/app/apple-icon.png').toString('hex')}` }).throwOnError();
  const numero = await emitir(admin, { nome: longo(150), documento: '11222333000181', valor_centavos: 98765432199, os: '123456789012345678901234567890', tipo_pagamento: 'transferencia', descricao: longo(300), observacoes: longo(300) });
  await banco.rpc('cancelar_recibo', { p_numero: numero, p_justificativa: longo(500) }).throwOnError();
  await banco.rpc('registrar_saida_do_recibo', { p_numero: numero, p_pdf: false }).throwOnError();
  const page = await abrirComo(browser, admin.email, `/recibos/${numero}`);
  const papel = page.locator('.papel');
  const sobra = () =>
    papel.evaluate((p) => {
      const corpo = p.querySelector('.papel-corpo')!.getBoundingClientRect().bottom;
      return { altura: p.scrollHeight - p.clientHeight, largura: p.scrollWidth - p.clientWidth, sobrepoe: corpo > p.querySelector('.papel-final')!.getBoundingClientRect().top + 1 };
    });
  expect(await sobra()).toEqual({ altura: 0, largura: 0, sobrepoe: false });
  await page.emulateMedia({ media: 'print' });
  expect(await sobra()).toEqual({ altura: 0, largura: 0, sobrepoe: false });
  const impresso = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  expect(impresso.match(/\/Type \/Page\b/g)).toHaveLength(1);
  const pdf = (await (await page.request.get(`/recibos/${numero}/pdf`)).body()).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
});
