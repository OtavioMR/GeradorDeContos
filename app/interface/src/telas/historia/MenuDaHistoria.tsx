import { CORES_DE_CAPA, RespostaDeCapitulo, type Historia } from '@gc/compartilhado';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAvisos } from '../../componentes/Aviso.tsx';
import { Botao } from '../../componentes/Botao.tsx';
import { CampoDeTexto } from '../../componentes/CampoDeTexto.tsx';
import { Dialogo } from '../../componentes/Dialogo.tsx';
import { Menu } from '../../componentes/Menu.tsx';
import { chamar } from '../../dados/cliente.ts';
import { useAcoesDaHistoria } from '../../dados/historias.ts';
import { textos } from '../../textos/pt-BR.ts';
import { exportar } from '../../utilidades/exportar.ts';
import { tituloDe } from './situacao.ts';
import estilos from './Historia.module.css';

const t = textos.historia;

/** O menu `⋯` de uma história (05_interface.md, 6.2 e 6.4), usado na estante e na visão geral. */
export function MenuDaHistoria({
  historia,
  aberto,
  aoMudar,
  comAbrir = false,
  aoRemover,
}: {
  historia: Historia;
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  comAbrir?: boolean;
  /** Chamado depois de ir para a lixeira (a visão geral volta para a Biblioteca). */
  aoRemover?: () => void;
}) {
  const acoes = useAcoesDaHistoria();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const [dialogo, setDialogo] = useState<'renomear' | 'cor' | undefined>();
  const [titulo, setTitulo] = useState('');
  const { id } = historia;
  const falhou = () => avisar({ texto: t.erro });

  const exportarComo = (formato: 'md' | 'txt') => {
    void chamar(`/api/historias/${id}/capitulos/1`, { esquema: RespostaDeCapitulo }).then(
      ({ capitulo, texto }) => {
        if (!texto.trim()) return avisar({ texto: t.semTexto });
        exportar(capitulo?.titulo || tituloDe(historia), texto, formato);
      },
      falhou,
    );
  };

  // `mutateAsync`: o aviso precisa aparecer mesmo que a capa já tenha saído da estante.
  const paraALixeira = () => {
    void acoes.paraALixeira.mutateAsync(id).then(
      ({ id: naLixeira }) => {
        avisar({
          texto: t.naLixeira,
          acao: {
            rotulo: t.desfazer,
            aoClicar: () => void acoes.restaurar.mutateAsync(naLixeira).catch(falhou),
          },
        });
        aoRemover?.();
      },
      (erro: Error) => avisar({ texto: erro.message }),
    );
  };

  const renomear = (evento: FormEvent) => {
    evento.preventDefault();
    if (!titulo.trim()) return;
    void acoes.renomear.mutateAsync({ id, titulo: titulo.trim() }).catch(falhou);
    setDialogo(undefined);
  };

  const arquivar = () => {
    const arquivada = !historia.arquivada;
    void acoes.mudar.mutateAsync({ id, arquivada }).then(() => {
      if (!arquivada) return;
      avisar({
        texto: t.arquivada,
        acao: {
          rotulo: t.desfazer,
          aoClicar: () => void acoes.mudar.mutateAsync({ id, arquivada: false }).catch(falhou),
        },
      });
    }, falhou);
  };

  const duplicar = () => {
    void acoes.duplicar.mutateAsync(id).then(() => avisar({ texto: t.duplicada }), falhou);
  };

  return (
    <>
      <Menu
        rotulo={t.menu(tituloDe(historia))}
        aberto={aberto}
        aoMudar={aoMudar}
        itens={[
          ...(comAbrir
            ? [
                {
                  rotulo: textos.biblioteca.abrir,
                  aoEscolher: () => void navegar(`/historia/${id}`),
                },
              ]
            : []),
          {
            rotulo: t.renomear,
            aoEscolher: () => {
              setTitulo(historia.titulo);
              setDialogo('renomear');
            },
          },
          { rotulo: t.cor, aoEscolher: () => setDialogo('cor') },
          { rotulo: t.duplicar, aoEscolher: duplicar },
          { rotulo: t.exportarMd, aoEscolher: () => exportarComo('md') },
          { rotulo: t.exportarTxt, aoEscolher: () => exportarComo('txt') },
          { rotulo: historia.arquivada ? t.desarquivar : t.arquivar, aoEscolher: arquivar },
          { rotulo: t.lixeira, aoEscolher: paraALixeira },
        ]}
      />

      {dialogo === 'renomear' ? (
        <Dialogo titulo={t.renomear} aoFechar={() => setDialogo(undefined)}>
          <form onSubmit={renomear}>
            <CampoDeTexto
              rotulo={t.novoTitulo}
              value={titulo}
              maxLength={200}
              onChange={(evento) => setTitulo(evento.target.value)}
            />
            <div className={estilos.botoes}>
              <Botao type="submit" variante="principal">
                {t.salvarTitulo}
              </Botao>
              <Botao onClick={() => setDialogo(undefined)}>{t.fechar}</Botao>
            </div>
          </form>
        </Dialogo>
      ) : null}

      {dialogo === 'cor' ? (
        <Dialogo titulo={t.cor} aoFechar={() => setDialogo(undefined)}>
          <div className={estilos.cores}>
            {CORES_DE_CAPA.map((cor) => (
              <Botao
                key={cor}
                aria-pressed={historia.capa.cor === cor}
                variante={historia.capa.cor === cor ? 'principal' : 'normal'}
                icone={
                  <span
                    className={estilos.amostra}
                    style={{ background: `var(--capa-${cor})` }}
                    aria-hidden="true"
                  />
                }
                onClick={() => {
                  void acoes.mudar.mutateAsync({ id, capa: { cor } }).catch(falhou);
                  setDialogo(undefined);
                }}
              >
                {t.cores[cor]}
              </Botao>
            ))}
          </div>
        </Dialogo>
      ) : null}
    </>
  );
}
