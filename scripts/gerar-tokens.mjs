// Gera src/app/tokens.css a partir de design/tokens.json, a fonte única de cores, letras e medidas.
import { readFileSync, writeFileSync } from 'node:fs';

const t = JSON.parse(readFileSync('design/tokens.json', 'utf8'));
const valor = (v, tema) => (typeof v === 'object' ? v[tema] : v);
const grupos = ['color', 'shadow', 'spacing', 'radius', 'tamanho'];
const linhas = (tema, soTemas) =>
  grupos
    .flatMap((g) => t[g].tokens)
    .filter((k) => !soTemas || typeof k.value === 'object')
    .map((k) => `  --${k.name}: ${valor(k.value, tema)};`)
    .join('\n');
const fontes = t.type.fonts
  .map(
    (f) =>
      `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-display:swap;src:url("/fontes/${f.file.split('/').pop()}") format("woff2")}`,
  )
  .join('\n');

writeFileSync(
  'src/app/tokens.css',
  `/* Gerado de design/tokens.json por "npm run design:tokens". Não edite aqui. */
${fontes}
:root {
  color-scheme: light;
${linhas('light')}
  --font-texto: ${t.type.families.texto};
  --font-titulo: ${t.type.families.titulo};
}
[data-tema='oficina'] {
  color-scheme: dark;
${linhas('dark', true)}
}
`,
);
