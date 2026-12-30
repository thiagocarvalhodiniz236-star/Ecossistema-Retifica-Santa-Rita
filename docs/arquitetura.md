# Arquitetura

Um só programa em Next.js, dividido em módulos, com PostgreSQL no Supabase (banco, login e tempo real).

```
src/app            endereços e páginas
src/modulos/<nome> regras, consultas, ações e telas de cada área
src/componentes    peças usadas por todas as telas
src/lib            sessão, consultas, formatos e conexão com o banco
supabase/migrations estrutura do banco, em ordem
design/tokens.json cores, letras e medidas (gera src/app/tokens.css)
```

## Regras que não mudam

1. **Cada empresa vê só o que é dela.** Toda tabela de uso tem `empresa_id` e RLS com `interno.empresa_atual()`.
2. **A permissão é conferida no banco.** A página chama `exigirSessao('modulo.acao')`, e a política da tabela chama `interno.tem_permissao('modulo', 'acao')`. Esconder um botão não é proteção.
3. **Nada é apagado.** Registros são desativados ou arquivados. A auditoria só aceita inclusão, até para a chave do servidor.
4. **Conflito de edição é avisado.** Quem salva envia a `versao` que abriu. Se o registro mudou, nada é gravado e a tela compara os dois.
5. **O acesso termina na hora.** Desativar alguém, ou gerar uma senha nova, apaga as sessões dela. O banco confere a sessão em cada pedido.
6. **Schema `interno` não é exposto pela API.** Funções com `security definer` ficam só nele.
7. **Dinheiro em centavos**, em `bigint`. Números de recibo e O.S. vêm de `interno.reservar_numero`, dentro da mesma operação que grava o documento.

## Permissões

O catálogo fica em `permissoes_catalogo`: o que existe, com o que cada nível começa e o que o Funcionário não pode receber. Mudar um valor inicial é uma migração nessa tabela. O Administrador tem tudo e não usa linhas em `permissoes`.

## Criar um módulo

1. Migração: `npx supabase migration new <nome> < /dev/null`. A tabela leva `empresa_id`, `versao`, RLS, `grant` explícito e os gatilhos `interno.nova_versao` e `interno.auditar('id', '<coluna do nome>')`.
2. Se a tela atualiza sozinha, inclua a tabela na publicação `supabase_realtime` e em `TABELAS` de `src/componentes/tempo-real.tsx`.
3. `npm run banco:tipos`.
4. Pasta em `src/modulos`, páginas em `src/app/(sistema)` e uma linha em `src/modulos/registro.ts`.
5. Frases da auditoria em `src/modulos/auditoria/descricao.ts`.
6. Testes de banco (outra empresa, sem permissão, conflito) e de tela.

## Decisões

- **O login sai do navegador direto para o Supabase**, para o limite de tentativas valer por aparelho.
- **Sem recuperação de senha por e-mail.** O administrador gera uma senha temporária, trocada no primeiro acesso. Não depende de serviço de e-mail.
- **A chave secreta** só cria login, troca e-mail e gera senha (`src/lib/supabase/admin.ts`). O resto usa o login da pessoa.
- **O menu mostra só áreas prontas** e liberadas para a pessoa.
- **A logomarca fica no banco** (`logos`, PNG de até 1 MB), protegida pelo login como o resto. Dispensa outro serviço de arquivos.
- **O administrador geral da plataforma**, os planos e as assinaturas ficam para a etapa 9. Hoje, uma empresa nova é criada com `npm run empresa:criar`.
