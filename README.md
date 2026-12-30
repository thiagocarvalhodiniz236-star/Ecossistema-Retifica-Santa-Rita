# Sistema de Gestão Integrada para Retífica

Sistema da Retífica Santa Rita: ferramentas, estoque, recibos, ordens de serviço, clientes, usuários e relatórios em um só lugar.

**Situação:** etapas prontas: 1 (estrutura, banco de dados, login, usuários e histórico de atividades) e 4 (recibos).

- [Plano do sistema](https://claude.ai/artifact/NfBrscKGdHoQpJVAF8PWST) e [Design System](https://claude.ai/artifact/M5WApKgurxYDSS5hWSvH8s) (acesso restrito)
- [Arquitetura e regras do código](docs/arquitetura.md)
- [Como funcionam os recibos](docs/recibos.md)
- [Como publicar na nuvem](docs/publicar.md)

## Rodar no computador

Precisa de Node 22.18 ou mais novo e Docker.

```bash
npm install
npm run banco:iniciar    # banco, login e tempo real, só neste computador
npm run banco:ambiente   # cria o .env.local
npm run banco:exemplo    # empresa e pessoas fictícias; mostra o login e a senha
npm run dev              # http://localhost:3000
```

## Conferir antes de entregar

| Comando | O que confere |
| --- | --- |
| `npm run lint` e `npm run tipos` | Erros no código |
| `npm run teste` | Regras e formatos |
| `npm run teste:banco` | Separação entre empresas, permissões, auditoria, numeração e tempo real |
| `npm run build && npm run teste:telas` | Telas reais com vários usuários, contraste e larguras de 375, 768 e 1280px |

Os testes criam dados e só rodam no banco local. O mesmo conjunto roda no GitHub em cada pull request.
