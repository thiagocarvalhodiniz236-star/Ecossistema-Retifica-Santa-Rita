import { randomInt } from 'node:crypto';

const LETRAS = 'abcdefghjkmnpqrstuvwxyz';
const bloco = () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('');

/** Fácil de ditar e de digitar no celular. Vale só até o primeiro acesso, quando a pessoa cria a dela. */
export const senhaTemporaria = () => `${bloco()}-${bloco()}-${randomInt(1000, 10000)}`;
