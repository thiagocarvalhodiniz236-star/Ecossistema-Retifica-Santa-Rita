import LinkDoNext from 'next/link';
import type { ComponentProps } from 'react';

/**
 * Link do sistema. Carrega a página de destino antes do clique só ao passar o mouse.
 * O padrão do Next carrega todos os links visíveis, e de novo a cada atualização automática da tela.
 */
export default function Link(props: ComponentProps<typeof LinkDoNext>) {
  return <LinkDoNext prefetch={false} {...props} />;
}
