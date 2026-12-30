# Recibos

Recria o sistema de recibos usado na empresa: mesmas palavras, mesma numeração e mesmas regras de emissão, correção e cancelamento.

## Fluxo

1. **Emitir.** A pessoa preenche ao lado da prévia da folha. O número só é reservado na gravação, dentro da mesma operação.
2. **Imprimir ou baixar o PDF.** A primeira impressão é a original. As seguintes saem com "2ª VIA". Cada saída é contada e fica no histórico.
3. **Corrigir.** Cancela o original e emite outro com número novo. Um aponta para o outro.
4. **Cancelar.** Exige justificativa, é definitivo e não libera o número.

Um recibo emitido não muda nem é apagado, nem pelo dono do banco (gatilho `proteger_recibo`). Ele guarda os dados da empresa e a logomarca do dia da emissão.

| Ação | Permissão |
| --- | --- |
| Consultar, imprimir e baixar | `recibos.ver` |
| Emitir | `recibos.emitir` |
| Cancelar | `recibos.cancelar` |
| Corrigir | `recibos.emitir` e `recibos.cancelar` |
| Modelos, logomarca, margens e rodapé | `configuracoes.editar` |
| Total recebido no mês | `relatorios.ver_valores` |
| Avançar a numeração | só o Administrador |

## Contra recibo em dobro

- Cada tentativa leva uma chave. Clique duplo ou conexão que caiu devolve o mesmo recibo.
- Um recibo com nome, valor, data, O.S. e pagamento iguais em menos de 10 minutos pede confirmação.

## O papel

`texto.ts` tem as palavras e as medidas. `documento.tsx` desenha a tela e a impressão, e `pdf.ts` repete o desenho no PDF: uma mudança em um precisa ir para o outro. Textos muito longos diminuem o conteúdo para caber em uma folha A4 (`escalaDoPapel`).

## Trazer os recibos do sistema anterior

Faça no dia da troca, com o sistema anterior já parado, para a numeração não se dividir.

1. Preencha os dados da empresa e envie a logomarca em Configurações. Os recibos antigos usam a logomarca atual.
2. Copie o `recibos.db` do computador onde o sistema anterior roda. O arquivo tem dados de clientes: não o coloque no repositório.
3. Confira e depois grave, com as variáveis da nuvem em `.env.local`:

```bash
npm run recibos:importar -- --arquivo "copia/recibos.db" --empresa "Retífica Santa Rita"
npm run recibos:importar -- --arquivo "copia/recibos.db" --empresa "Retífica Santa Rita" --confirmar
```

O arquivo é aberto só para leitura. Repetir o comando não duplica nada. O próximo recibo continua do último número.
