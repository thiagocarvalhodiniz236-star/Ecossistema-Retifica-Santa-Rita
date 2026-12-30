# Publicar na nuvem

As contas pertencem à empresa. Senhas e chaves nunca entram no repositório nem em conversas.

## 1. Banco (Supabase)

1. Crie um projeto na região **São Paulo (sa-east-1)**. A região não pode ser trocada depois.
2. Em Authentication, desligue o cadastro público (Allow new users to sign up) e exija senha de 10 caracteres com letras e números. O arquivo `supabase/config.jsonc` só vale para o banco local.
3. Aplique a estrutura: `npx supabase link` e `npx supabase db push`.

## 2. Hospedagem (Vercel)

1. Importe este repositório.
2. Preencha as três variáveis de `.env.example` só no ambiente **Production**. `SUPABASE_SECRET_KEY` é secreta e não recebe o prefixo `NEXT_PUBLIC_`.
3. Em Settings, Environments, Production, Branch Tracking, use a branch `main`.

A região das funções, São Paulo (gru1), perto do banco, já está em `vercel.json`.

## 3. Primeira empresa

Com as variáveis da nuvem em `.env.local`:

```bash
npm run empresa:criar -- --empresa "Retífica Santa Rita" --nome "Nome do administrador" --email email@da.pessoa
```

O comando mostra a senha temporária uma vez. Os demais usuários são cadastrados pelo administrador, dentro do sistema.

Para trazer os recibos do sistema anterior, siga [Recibos](recibos.md#trazer-os-recibos-do-sistema-anterior).

## Antes do uso real

- Plano pago do Supabase: o gratuito não tem backup e pausa após uma semana sem uso.
- Restauração de um backup testada.
- Tentativa de cadastro público recusada no projeto da nuvem.
