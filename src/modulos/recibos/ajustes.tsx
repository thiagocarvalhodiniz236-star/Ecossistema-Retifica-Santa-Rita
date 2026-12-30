'use client';

import { ImageUp } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { useAvisoRapido } from '@/componentes/aviso-rapido';
import { Aviso, Painel } from '@/componentes/basicos';
import { BotaoSalvar, Campo } from '@/componentes/formulario';
import { Janela } from '@/componentes/janela';
import { avancarNumeracao, salvarAjustes, trocarLogo } from './acoes';
import type { Ajustes } from './esquema';
import { formatarNumero } from './texto';

const LADO_MAXIMO = 500;

/** Diminui a imagem no próprio aparelho e a converte para PNG, que a tela e o PDF aceitam. */
async function prepararLogo(arquivo: File) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(imagem.width * escala));
  tela.height = Math.max(1, Math.round(imagem.height * escala));
  const desenho = tela.getContext('2d')!;
  desenho.imageSmoothingQuality = 'high';
  desenho.drawImage(imagem, 0, 0, tela.width, tela.height);
  return new Promise<Blob>((pronto, falha) => tela.toBlob((b) => (b ? pronto(b) : falha(new Error('imagem'))), 'image/png'));
}

export function Logomarca({ logo }: { logo: string | null }) {
  const avisar = useAvisoRapido();
  const campo = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const enviar = (arquivo: File) =>
    iniciar(async () => {
      setErro('');
      let imagem: Blob;
      try {
        imagem = await prepararLogo(arquivo);
      } catch {
        return setErro('Não foi possível abrir este arquivo. Escolha uma imagem PNG ou JPEG.');
      }
      try {
        const formulario = new FormData();
        formulario.set('logo', imagem, 'logo.png');
        const r = await trocarLogo(formulario);
        if (!r.ok) return setErro(r.erro);
        avisar('Logomarca salva');
      } catch {
        setErro('A conexão falhou. Tente de novo.');
      }
    });
  return (
    <Painel titulo="Logomarca">
      <div className="sr-coluna">
        {erro && (
          <Aviso tom="erro">
            <p>{erro}</p>
          </Aviso>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem protegida por login, já no tamanho certo */}
        {logo ? <img className="sr-logo" src={logo} alt="Logomarca atual" /> : <p className="sr-apoio">Nenhuma logomarca enviada. Os recibos saem só com o nome da empresa.</p>}
        <input
          ref={campo}
          type="file"
          accept="image/png,image/jpeg"
          hidden
          aria-label="Arquivo da logomarca"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = '';
            if (arquivo) enviar(arquivo);
          }}
        />
        <div className="sr-botoes">
          <BotaoSalvar type="button" className="rs-botao" salvando={salvando} onClick={() => campo.current?.click()}>
            <ImageUp className="rs-icone" aria-hidden />
            {logo ? 'Trocar logomarca' : 'Enviar logomarca'}
          </BotaoSalvar>
        </div>
        <p className="rs-apoio">PNG ou JPEG. A troca vale para os próximos recibos; os antigos mantêm a logomarca do dia da emissão.</p>
      </div>
    </Painel>
  );
}

export function AjustesDosRecibos({ inicial, versaoInicial }: { inicial: Ajustes; versaoInicial: number }) {
  const avisar = useAvisoRapido();
  const [dados, setDados] = useState(inicial);
  const [margem, setMargem] = useState(String(inicial.margem_mm));
  const [versao, setVersao] = useState(versaoInicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const salvar = () =>
    iniciar(async () => {
      setErro('');
      setErros({});
      try {
        const r = await salvarAjustes(versao, { ...dados, margem_mm: Number(margem) });
        if (r.ok) {
          setVersao(r.dados.versao);
          return avisar('Ajustes dos recibos salvos');
        }
        setErros(r.campos ?? {});
        setErro(r.erro);
      } catch {
        setErro('A conexão falhou e não sabemos se foi salvo. Abra a página de novo para conferir.');
      }
    });
  return (
    <Painel titulo="Impressão dos recibos">
      <form
        className="sr-formulario"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        {erro && (
          <Aviso tom="erro">
            <p>{erro}</p>
          </Aviso>
        )}
        <div className="rs-form">
          <Campo rotulo="Margens da folha A4 (mm)" largura="m" type="number" min={8} max={25} value={margem} erro={erros.margem_mm} onChange={(e) => setMargem(e.target.value)} />
          <Campo
            rotulo="Texto no rodapé"
            opcional
            largura="m"
            maxLength={120}
            value={dados.texto_rodape}
            erro={erros.texto_rodape}
            onChange={(e) => setDados({ ...dados, texto_rodape: e.target.value })}
          />
        </div>
        <div>
          <label className="sr-marcar">
            <input type="checkbox" checked={dados.mostrar_logo} onChange={(e) => setDados({ ...dados, mostrar_logo: e.target.checked })} />
            Imprimir a logomarca
          </label>
          <label className="sr-marcar">
            <input type="checkbox" checked={dados.impressao_automatica} onChange={(e) => setDados({ ...dados, impressao_automatica: e.target.checked })} />
            Abrir a impressão logo depois de emitir
          </label>
        </div>
        <div className="sr-botoes">
          <BotaoSalvar salvando={salvando}>Salvar ajustes dos recibos</BotaoSalvar>
        </div>
      </form>
    </Painel>
  );
}

export function NumeracaoDosRecibos({ proximo, podeAvancar }: { proximo: number; podeAvancar: boolean }) {
  const avisar = useAvisoRapido();
  const [aberta, setAberta] = useState(false);
  const [numero, setNumero] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const confirmar = () =>
    iniciar(async () => {
      setErro('');
      try {
        const r = await avancarNumeracao(Number(numero));
        if (!r.ok) return setErro(r.erro);
        setAberta(false);
        avisar('Numeração avançada');
      } catch {
        setErro('A conexão falhou. Confira o próximo número antes de tentar de novo.');
      }
    });
  return (
    <Painel titulo="Numeração dos recibos">
      <div className="sr-coluna">
        <dl className="rs-numeros">
          <div>
            <dt>Próximo recibo</dt>
            <dd>{formatarNumero(proximo)}</dd>
          </div>
        </dl>
        <p className="rs-apoio">O sistema controla a sequência. Um número usado nunca se repete, nem quando o recibo é cancelado.</p>
        {podeAvancar && (
          <div className="sr-botoes">
            <button
              type="button"
              className="rs-botao"
              onClick={() => {
                setNumero('');
                setErro('');
                setAberta(true);
              }}
            >
              Avançar numeração
            </button>
          </div>
        )}
      </div>
      <Janela titulo="Avançar a numeração?" aberta={aberta} aoFechar={() => setAberta(false)}>
        <p>Use para continuar uma sequência que já existe em papel ou em outro sistema. Os números pulados não poderão ser usados depois.</p>
        <Campo rotulo="Número do próximo recibo" inputMode="numeric" maxLength={9} autoComplete="off" value={numero} erro={erro} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))} />
        <div className="acoes">
          <button type="button" className="rs-botao" onClick={() => setAberta(false)}>
            Voltar
          </button>
          <BotaoSalvar type="button" salvando={salvando} onClick={confirmar}>
            Confirmar número
          </BotaoSalvar>
        </div>
      </Janela>
    </Painel>
  );
}
