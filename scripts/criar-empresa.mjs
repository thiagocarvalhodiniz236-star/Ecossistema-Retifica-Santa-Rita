// Cria uma empresa e o primeiro administrador dela. Os outros usuários são criados por ele, dentro do sistema.
// Uso: npm run empresa:criar -- --empresa "Nome" --nome "Pessoa" --email pessoa@exemplo.com
import { parseArgs } from 'node:util';
import { senhaTemporaria } from '../src/modulos/usuarios/senha.ts';
import { clienteDoServidor, criarEmpresa } from './_conta.mjs';

const { values: v } = parseArgs({
  options: { empresa: { type: 'string' }, nome: { type: 'string' }, email: { type: 'string' } },
});
if (!v.empresa || !v.nome || !v.email) {
  console.error('Informe --empresa, --nome e --email.');
  process.exit(1);
}
const senha = senhaTemporaria();
await criarEmpresa(clienteDoServidor(), { ...v, senha });
console.log(`Empresa criada: ${v.empresa}\nLogin: ${v.email}\nSenha temporária: ${senha}\nEla será trocada no primeiro acesso.`);
