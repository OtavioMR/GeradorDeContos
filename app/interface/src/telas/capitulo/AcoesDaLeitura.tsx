import { IDS_DOS_AJUSTES, type CapituloInfo, type Historia } from '@gc/compartilhado';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Botao } from '../../componentes/Botao.tsx';
import { AreaDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { useAcoesDoCapitulo } from '../../dados/capitulos.ts';
import { textos } from '../../textos/pt-BR.ts';
import { exportar, textoSimples } from '../../utilidades/exportar.ts';
import { DialogoDeExportar } from '../historia/DialogoDeExportar.tsx';
import estilos from './Capitulo.module.css';

const t = textos.ajustes;

/** O que vem ao fim do capítulo: próximo capítulo (séries), refazer, copiar, exportar, mudar algo, ajustes e avaliação. */
export function AcoesDaLeitura({
  historiaId,
  tipoDaHistoria,
  numero,
  titulo,
  texto,
  info,
  proximoCapitulo,
}: {
  historiaId: string;
  tipoDaHistoria: Historia['tipo'];
  numero: number;
  titulo: string;
  texto: string;
  info: CapituloInfo;
  proximoCapitulo?: number | undefined;
}) {
  const navegar = useNavigate();
  const acoes = useAcoesDoCapitulo(historiaId, numero);
  const avisar = useAvisos();
  const [maisFormatos, setMaisFormatos] = useState(false);
  const [pedido, setPedido] = useState('');
  const [painel, setPainel] = useState<'refazer' | 'exportar' | undefined>(undefined);
  const [instrucao, setInstrucao] = useState('');
  const [planoNovo, setPlanoNovo] = useState(false);
  const [comentario, setComentario] = useState(info.avaliacao?.comentario ?? '');
  const nota = info.avaliacao?.nota ?? null;
  const ocupado = acoes.mudar.isPending || acoes.refazer.isPending;
  const erro = acoes.mudar.isError || acoes.refazer.isError;

  const mudar = () => {
    if (pedido.trim() !== '' && !ocupado) acoes.mudar.mutate({ pedido: pedido.trim() });
  };
  const copiar = () => {
    void navigator.clipboard.writeText(textoSimples(titulo, texto)).then(
      () => avisar({ texto: t.copiado }),
      () => avisar({ texto: t.naoCopiou }),
    );
  };
  const avaliar = (nova: 'gostei' | 'nao_gostei' | null) =>
    acoes.avaliar.mutate({ nota: nova, ...(comentario.trim() ? { comentario } : {}) });

  return (
    <section className={estilos.acoesDaLeitura} aria-label={t.rotulo}>
      <div className={estilos.linhaDeAcoes}>
        {proximoCapitulo !== undefined ? (
          <Botao
            variante="principal"
            onClick={() => void navegar(`/historia/${historiaId}/capitulo/${proximoCapitulo}`)}
          >
            {t.proximoCapitulo}
          </Botao>
        ) : null}
        <Botao
          variante={proximoCapitulo !== undefined ? 'normal' : 'principal'}
          aria-expanded={painel === 'exportar'}
          onClick={() => setPainel(painel === 'exportar' ? undefined : 'exportar')}
        >
          {t.exportar}
        </Botao>
        <Botao
          aria-expanded={painel === 'refazer'}
          onClick={() => setPainel(painel === 'refazer' ? undefined : 'refazer')}
        >
          {t.refazer}
        </Botao>
        <Botao onClick={copiar}>{t.copiar}</Botao>
      </div>

      {painel === 'exportar' ? (
        <div className={estilos.linhaDeAcoes}>
          <Botao onClick={() => exportar(titulo, texto, 'md')}>{t.markdown}</Botao>
          <Botao onClick={() => exportar(titulo, texto, 'txt')}>{t.textoSimples}</Botao>
          <Botao onClick={() => setMaisFormatos(true)}>{t.maisFormatos}</Botao>
        </div>
      ) : null}

      {maisFormatos ? (
        <DialogoDeExportar
          historia={{ id: historiaId, tipo: tipoDaHistoria }}
          capitulo={numero}
          aoFechar={() => setMaisFormatos(false)}
        />
      ) : null}

      {painel === 'refazer' ? (
        <div className={estilos.painel}>
          <p>{t.refazerExplica}</p>
          <AreaDeTexto
            rotulo={t.instrucao}
            value={instrucao}
            onChange={(e) => setInstrucao(e.target.value)}
          />
          <label className={estilos.opcaoDoRefazer}>
            <input
              type="checkbox"
              checked={planoNovo}
              onChange={(e) => setPlanoNovo(e.target.checked)}
            />
            {t.planoNovo}
          </label>
          <div>
            <Botao
              ocupado={ocupado}
              onClick={() =>
                acoes.refazer.mutate({
                  ...(instrucao.trim() ? { instrucao: instrucao.trim() } : {}),
                  planoNovo,
                })
              }
            >
              {t.refazerCapitulo}
            </Botao>
          </div>
        </div>
      ) : null}

      <div className={estilos.painelDeMudanca}>
        <AreaDeTexto
          rotulo={t.mudarAlgo}
          placeholder={t.mudarExemplo}
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) mudar();
          }}
        />
        <div>
          <Botao ocupado={ocupado} disabled={pedido.trim() === ''} onClick={mudar}>
            {t.mudar}
          </Botao>
        </div>
        <div className={estilos.linhaDeAcoes} role="group" aria-label={t.ajustesRapidos}>
          <span className={estilos.legenda}>{`${t.ajustesRapidos}:`}</span>
          {IDS_DOS_AJUSTES.map((ajuste) => (
            <Botao key={ajuste} disabled={ocupado} onClick={() => acoes.mudar.mutate({ ajuste })}>
              {t.ajustes[ajuste]}
            </Botao>
          ))}
        </div>
        {erro ? <p role="alert">{t.erro}</p> : null}
      </div>

      <div className={estilos.painel}>
        <div className={estilos.linhaDeAcoes} role="group" aria-label={t.oQueAchou}>
          <span>{t.oQueAchou}</span>
          {(['gostei', 'nao_gostei'] as const).map((opcao) => (
            <Botao
              key={opcao}
              aria-pressed={nota === opcao}
              variante={nota === opcao ? 'principal' : 'normal'}
              onClick={() => avaliar(nota === opcao ? null : opcao)}
            >
              {t[opcao]}
            </Botao>
          ))}
        </div>
        {nota ? (
          <AreaDeTexto
            rotulo={t.comentario}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            onBlur={() => {
              if (comentario !== (info.avaliacao?.comentario ?? '')) avaliar(nota);
            }}
          />
        ) : null}
      </div>
    </section>
  );
}
