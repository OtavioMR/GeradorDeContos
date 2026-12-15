import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react';
import estilos from './CampoDeTexto.module.css';

interface PropsComuns {
  /** Rótulo sempre visível: nunca só o texto de exemplo. */
  rotulo: ReactNode;
  dica?: ReactNode;
  /** Erro escrito embaixo e ligado ao campo para o leitor de tela. */
  erro?: string | undefined;
  /** Esconde o rótulo na tela, mas o leitor de tela continua lendo. */
  rotuloInvisivel?: boolean;
}

function Moldura({
  rotulo,
  dica,
  erro,
  rotuloInvisivel,
  idDoCampo,
  idDaDica,
  idDoErro,
  children,
}: PropsComuns & { idDoCampo: string; idDaDica: string; idDoErro: string; children: ReactNode }) {
  return (
    <div className={estilos.campo}>
      <label
        htmlFor={idDoCampo}
        className={rotuloInvisivel ? 'soParaLeitorDeTela' : estilos.rotulo}
      >
        {rotulo}
      </label>
      {children}
      {dica ? (
        <p id={idDaDica} className={estilos.dica}>
          {dica}
        </p>
      ) : null}
      {erro ? (
        <p id={idDoErro} className={estilos.erro}>
          {erro}
        </p>
      ) : null}
    </div>
  );
}

/** Texto curto, de uma linha. */
export function CampoDeTexto({
  rotulo,
  dica,
  erro,
  rotuloInvisivel,
  className,
  id,
  ...resto
}: PropsComuns & Omit<ComponentProps<'input'>, 'type'>) {
  const gerado = useId();
  const idDoCampo = id ?? gerado;
  const idDaDica = `${idDoCampo}-dica`;
  const idDoErro = `${idDoCampo}-erro`;
  return (
    <Moldura {...{ rotulo, dica, erro, rotuloInvisivel, idDoCampo, idDaDica, idDoErro }}>
      <input
        {...resto}
        id={idDoCampo}
        type="text"
        className={[estilos.entrada, className ?? ''].join(' ').trim()}
        aria-describedby={
          [dica ? idDaDica : '', erro ? idDoErro : ''].join(' ').trim() || undefined
        }
        aria-invalid={erro ? true : undefined}
      />
    </Moldura>
  );
}

/** Texto longo: a área cresce com o texto. */
export function AreaDeTexto({
  rotulo,
  dica,
  erro,
  rotuloInvisivel,
  className,
  id,
  value,
  ...resto
}: PropsComuns & ComponentProps<'textarea'>) {
  const gerado = useId();
  const idDoCampo = id ?? gerado;
  const idDaDica = `${idDoCampo}-dica`;
  const idDoErro = `${idDoCampo}-erro`;
  const area = useRef<HTMLTextAreaElement>(null);

  // Cresce junto com o texto, sem barra de rolagem própria.
  useEffect(() => {
    const elemento = area.current;
    if (!elemento) return;
    elemento.style.height = 'auto';
    elemento.style.height = `${elemento.scrollHeight}px`;
  }, [value]);

  return (
    <Moldura {...{ rotulo, dica, erro, rotuloInvisivel, idDoCampo, idDaDica, idDoErro }}>
      <textarea
        {...resto}
        ref={area}
        id={idDoCampo}
        value={value}
        className={[estilos.entrada, estilos.area, className ?? ''].join(' ').trim()}
        aria-describedby={
          [dica ? idDaDica : '', erro ? idDoErro : ''].join(' ').trim() || undefined
        }
        aria-invalid={erro ? true : undefined}
      />
    </Moldura>
  );
}
