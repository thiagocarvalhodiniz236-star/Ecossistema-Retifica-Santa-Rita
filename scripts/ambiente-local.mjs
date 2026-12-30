// Cria o .env.local apontando para o banco de testes deste computador.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const saida = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
});
const s = JSON.parse(saida.slice(saida.indexOf('{')));
writeFileSync(
  '.env.local',
  `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${s.PUBLISHABLE_KEY}\nSUPABASE_SECRET_KEY=${s.SECRET_KEY}\n`,
);
console.log('.env.local criado para', s.API_URL);
