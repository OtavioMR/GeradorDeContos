import {
  FORMATOS_DE_EXPORTACAO,
  type FormatoDeExportacao,
  type Historia,
  type PedidoDeExportar,
} from '@gc/compartilhado';
import { useState, type FormEvent } from 'react';
import { Alternador } from '../../componentes/Alternador.tsx';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Opcoes } from '../../componentes/Opcoes.tsx';
import { baixar } from '../../dados/cliente.ts';
import { useBiblia } from '../../dados/biblia.ts';
import { useCapitulos } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import { baixarArquivo } from '../../utilidades/exportar.ts';
import estilos from './DialogoDeExportar.module.css';

const t = textos.exportacao;

type Escopo = 'inteira' | 'alguns' | 'biblia';

/**
 * Exportar (05_interface.md, 7.6): o que exportar (história inteira, capítulos, bíblia) e o formato
 * (Word, PDF, e-book, Markdown, texto). O servidor gera o arquivo na hora; nada fica guardado.
 */
export function DialogoDeExportar({
  historia,
  capitulo,
  aoFechar,
}: {
  historia: Pick<Historia, 'id' | 'tipo'>;
  /** O capítulo de onde veio o pedido: já vem marcado. */
  capitulo?: number;
  aoFechar: () => void;
}) {
  const avisar = useAvisos();
  const capitulos = useCapitulos(historia.id);
  const biblia = useBiblia(historia.id);
  const serie = historia.tipo === 'serie';
  const comTexto = (capitulos.data ?? []).filter((info) => info.palavras > 0);
  const temBiblia = biblia.data?.biblia != null;

  const [escopo, setEscopo] = useState<Escopo>(
    serie && capitulo !== undefined ? 'alguns' : 'inteira',
  );
  const [marcados, setMarcados] = useState<number[]>(capitulo !== undefined ? [capitulo] : []);
  const [comBiblia, setComBiblia] = useState(false);
  const [formato, setFormato] = useState<FormatoDeExportacao>('docx');
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | undefined>();

  const rotulosDoEscopo: Record<Escopo, string> = {
    inteira: serie ? t.inteira : t.conto,
    alguns: t.alguns,
    biblia: t.soBiblia,
  };
  const escopos: Escopo[] = [
    'inteira',
    ...(serie ? (['alguns'] as const) : []),
    ...(temBiblia ? (['biblia'] as const) : []),
  ];
  const rotuloDoFormato = (f: FormatoDeExportacao) => t.formatos[f];

  const alternarCapitulo = (numero: number) =>
    setMarcados((atuais) =>
      atuais.includes(numero) ? atuais.filter((n) => n !== numero) : [...atuais, numero],
    );

  const semNada = escopo !== 'biblia' && comTexto.length === 0 && capitulos.isSuccess;
  const semEscolha = escopo === 'alguns' && marcados.length === 0;

  const exportar = (evento: FormEvent) => {
    evento.preventDefault();
    if (gerando || semNada || semEscolha) return;
    const pedido: PedidoDeExportar = {
      historiaId: historia.id,
      formato,
      ...(escopo === 'alguns' ? { capitulos: [...marcados].sort((a, b) => a - b) } : {}),
      ...(escopo === 'biblia' ? { capitulos: [], biblia: true } : {}),
      ...(escopo === 'inteira' && comBiblia && temBiblia ? { biblia: true } : {}),
    };
    setGerando(true);
    setErro(undefined);
    void baixar('/api/exportar', pedido).then(
      ({ arquivo, nome }) => {
        const arquivoFinal = nome ?? `exportado.${formato}`;
        baixarArquivo(arquivo, arquivoFinal);
        avisar({ texto: t.pronto(arquivoFinal) });
        aoFechar();
      },
      (falha: Error) => {
        setGerando(false);
        setErro(falha.message || t.falhou);
      },
    );
  };

  return (
    <Dialogo titulo={t.titulo} aoFechar={aoFechar}>
      <form onSubmit={exportar} className={estilos.formulario}>
        <p className={estilos.rotulo}>{t.oQue}</p>
        <Opcoes
          rotulo={t.oQue}
          opcoes={escopos.map((e) => rotulosDoEscopo[e])}
          valores={[rotulosDoEscopo[escopo]]}
          permiteOutra={false}
          aoMudar={([rotulo]) =>
            setEscopo(escopos.find((e) => rotulosDoEscopo[e] === rotulo) ?? 'inteira')
          }
        />

        {escopo === 'alguns' ? (
          <fieldset className={estilos.capitulos}>
            <legend className={estilos.legenda}>{t.capitulosRotulo}</legend>
            {comTexto.map((info) => (
              <label key={info.numero} className={estilos.capitulo}>
                <input
                  type="checkbox"
                  checked={marcados.includes(info.numero)}
                  onChange={() => alternarCapitulo(info.numero)}
                />
                <span>{t.capitulo(info.numero, info.titulo)}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        {escopo === 'inteira' ? (
          <Alternador
            rotulo={t.comBiblia}
            checked={comBiblia && temBiblia}
            disabled={!temBiblia}
            onChange={(e) => setComBiblia(e.target.checked)}
          />
        ) : null}
        {escopo === 'inteira' && !temBiblia && biblia.isSuccess ? (
          <p className={estilos.dica}>{t.semBiblia}</p>
        ) : null}

        <p className={estilos.rotulo}>{t.formato}</p>
        <Opcoes
          rotulo={t.formato}
          opcoes={FORMATOS_DE_EXPORTACAO.map(rotuloDoFormato)}
          valores={[rotuloDoFormato(formato)]}
          permiteOutra={false}
          aoMudar={([rotulo]) =>
            setFormato(FORMATOS_DE_EXPORTACAO.find((f) => rotuloDoFormato(f) === rotulo) ?? 'docx')
          }
        />
        <p className={estilos.dica}>{t.dicaDoFormato[formato]}</p>

        {semNada ? <p role="alert">{t.semTexto}</p> : null}
        {semEscolha ? <p className={estilos.dica}>{t.escolhaUm}</p> : null}
        {erro ? <p role="alert">{erro}</p> : null}

        <div className={estilos.botoes}>
          <Botao type="submit" variante="principal" disabled={gerando || semNada || semEscolha}>
            {gerando ? t.gerando : t.exportar}
          </Botao>
          <Botao onClick={aoFechar}>{t.cancelar}</Botao>
        </div>
      </form>
    </Dialogo>
  );
}
