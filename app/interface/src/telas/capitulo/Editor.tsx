import { Extension, InputRule } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Botao } from '../../componentes/Botao.tsx';
import { Leitor } from '../../componentes/Leitor.tsx';
import { useAcoesDoCapitulo } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import { paraMarkdown, paraOEditor } from '../../utilidades/markdownDoEditor.ts';
import estilos from './Capitulo.module.css';

const t = textos.editor;

/** `***` numa linha vazia vira o ornamento de mudança de cena. */
const MudancaDeCena = Extension.create({
  name: 'mudancaDeCena',
  addInputRules() {
    return [
      new InputRule({
        find: /^\*\*\*$/,
        handler: ({ chain, range }) => {
          chain().deleteRange(range).setHorizontalRule().run();
        },
      }),
    ];
  },
});

/** O modo de edição (05_interface.md, seção 6.5 d): salvo sozinho, sem mudar o visual. */
export default function Editor({
  historiaId,
  numero,
  titulo,
  texto,
  aoConcluir,
}: {
  historiaId: string;
  numero: number;
  titulo: string;
  texto: string;
  aoConcluir: () => void;
}) {
  const { editar } = useAcoesDoCapitulo(historiaId, numero);
  const [falha, setFalha] = useState<'conflito' | 'outra' | undefined>(undefined);
  const salvo = useRef(texto);
  const pendente = useRef<string | undefined>(undefined);
  const fila = useRef<Promise<void>>(Promise.resolve());
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { mutateAsync } = editar;

  /** Grava o que falta, um pedido de cada vez. */
  const gravar = useCallback(() => {
    clearTimeout(espera.current);
    fila.current = fila.current.then(async () => {
      const novo = pendente.current;
      if (novo === undefined || novo === salvo.current || novo === '') return;
      try {
        await mutateAsync({ texto: novo, anterior: salvo.current });
        salvo.current = novo;
        setFalha(undefined);
      } catch (erro) {
        setFalha((erro as { status?: number }).status === 409 ? 'conflito' : 'outra');
      }
    });
    return fila.current;
  }, [mutateAsync]);

  const editor = useEditor({
    extensions: [Document, Paragraph, Text, Italic, HorizontalRule, UndoRedo, MudancaDeCena],
    content: paraOEditor(texto),
    autofocus: 'start',
    editorProps: { attributes: { 'aria-label': t.rotulo, role: 'textbox' } },
    onUpdate: ({ editor: atual }) => {
      pendente.current = paraMarkdown(atual.getJSON());
      clearTimeout(espera.current);
      espera.current = setTimeout(() => void gravar(), 800);
    },
  });

  useEffect(() => () => void gravar(), [gravar]);

  const concluir = useCallback(() => void gravar().then(aoConcluir), [gravar, aoConcluir]);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') concluir();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [concluir]);

  return (
    <>
      <div className={estilos.faixaDaEdicao}>
        <span role="status">
          {falha === 'conflito' ? t.conflito : falha === 'outra' ? t.erro : t.editando}
        </span>
        {falha === 'conflito' ? (
          <Botao onClick={() => window.location.reload()}>{t.recarregar}</Botao>
        ) : (
          <Botao variante="principal" onClick={concluir}>
            {t.concluir}
          </Botao>
        )}
      </div>
      <Leitor numero={numero} titulo={titulo} texto="">
        <EditorContent editor={editor} className={estilos.editor} />
      </Leitor>
    </>
  );
}
