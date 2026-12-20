import { z } from 'zod';
import {
  RegistroDeContinuidadeDaIA,
  RevisaoDaIA,
  TAMANHOS,
  Tamanho,
  cenasDoTamanho,
  esquemaDoPlano,
  modeloPorId,
  palavrasAlvoDoTamanho,
  type PlanoDeCenas,
  type Trabalho,
  surpresasDoCapitulo,
} from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import {
  MARCA_DE_CENA,
  contarCenas,
  gravarPlano,
  gravarRevisaoDaIA,
  lerInfoDoCapitulo,
  lerPlano,
  recalcularProgressoDaHistoria,
  salvarCapitulo,
} from '../../dominio/capitulos.ts';
import { gravarRegistroDaIA, lerRegistroDeContinuidade } from '../../dominio/continuidade.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { avaliacoesParaOPedido } from '../../dominio/avaliacoes.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerMapa, marcarCapituloNoMapa } from '../../dominio/mapa.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { contarPalavras, ultimaFraseCompleta } from '../../ia/posprocessamento.ts';
import {
  alvoDaCena,
  camadaDoCapituloAnterior,
  formatarCapituloDoMapa,
  formatarPlano,
  nomeDoFinal,
} from '../../pedidos/capitulo.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDaContinuidade } from '../../pedidos/continuidade.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import { montarPedidoDeContinuidade } from './continuidade.ts';
import { montarPedidoDeRevisao } from './revisao.ts';
import type { DefinicaoDeReceita, PassoPlanejado } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

/** O que a rota guarda nos parâmetros do trabalho que escreve um capítulo. */
export const ParametrosDaEscrita = z.object({
  tamanho: Tamanho,
  pedido: z.string().optional(),
  /** Só o plano de cenas, sem escrever (o botão "Ver o plano de cenas antes"). */
  soPlano: z.boolean().optional(),
  /** Gera o plano primeiro (não havia um que servisse). */
  fazerPlano: z.boolean().optional(),
  /** O texto que o capítulo já tinha, quando o trabalho continua um capítulo incompleto. */
  textoInicial: z.string().optional(),
  /** "Acrescentar uma cena": uma cena a mais no fim de um capítulo que ficou curto. */
  cenaExtra: z.boolean().optional(),
  /** "Refazer": escreve de novo um capítulo pronto, com uma instrução opcional. */
  refazer: z.boolean().optional(),
  instrucao: z.string().optional(),
  /** Séries: registra a continuidade ao fim da escrita sem atrasar o estado pronto do capítulo. */
  registrarContinuidade: z.boolean().optional(),
  /** Roda `revisar_capitulo` ao fim da escrita sem atrasar o estado pronto do capítulo. */
  revisarCapitulo: z.boolean().optional(),
});
export type ParametrosDaEscrita = z.infer<typeof ParametrosDaEscrita>;

const SEPARADOR = `\n\n${MARCA_DE_CENA}\n\n`;

const lerParametros = (trabalho: Trabalho): ParametrosDaEscrita =>
  ParametrosDaEscrita.parse(trabalho.parametros);

/** O que vai como "pedido do leitor": o do capítulo e, no Refazer, a instrução. */
const pedidoDoLeitor = (p: ParametrosDaEscrita): { pedidoPontual?: string } => {
  const partes = [p.pedido, p.instrucao].filter(Boolean);
  return partes.length > 0 ? { pedidoPontual: partes.join(' ') } : {};
};

/** Quantas cenas o plano tem: o tamanho decide (o curto tem 2 cenas, escritas numa chamada só). */
export const cenasDoPlano = (tamanho: Tamanho): number => cenasDoTamanho(tamanho);

const ehCurto = (tamanho: Tamanho) => tamanho.tipo === 'curto';

function cenasEscritasNoTexto(texto: string | undefined): number {
  return texto ? contarCenas(texto) : 0;
}

/** Os passos de escrita das cenas que faltam. */
function passosDeEscrita(p: ParametrosDaEscrita): PassoPlanejado[] {
  if (p.cenaExtra) return [{ rotulo: 'Cena extra', tarefa: 'escrever_cena' }];
  if (ehCurto(p.tamanho)) {
    return [{ rotulo: 'Escrevendo o capítulo', tarefa: 'escrever_capitulo_curto' }];
  }
  const total = cenasDoPlano(p.tamanho);
  const prontas = Math.min(cenasEscritasNoTexto(p.textoInicial), total - 1);
  const passos: PassoPlanejado[] = [];
  for (let cena = prontas + 1; cena <= total; cena++) {
    passos.push({ rotulo: `Cena ${cena} de ${total}`, tarefa: 'escrever_cena' });
  }
  return passos;
}

/** `gerar_capitulo` e `continuar_capitulo` (04_ia.md, seções 8 e 11.2). */
export function receitaGerarCapitulo(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos(trabalho) {
      const p = lerParametros(trabalho);
      const passos: PassoPlanejado[] = [];
      if (p.fazerPlano || p.soPlano) {
        passos.push({ rotulo: 'Planejando as cenas', tarefa: 'plano_de_cenas' });
      }
      if (!p.soPlano) {
        passos.push(...passosDeEscrita(p));
        if (p.registrarContinuidade) {
          passos.push({
            rotulo: 'Registrando a continuidade',
            tarefa: 'registrar_continuidade',
          });
        }
        if (p.revisarCapitulo) {
          passos.push({
            rotulo: 'Revisando o capítulo',
            tarefa: 'revisar_capitulo',
          });
        }
      }
      return passos;
    },

    async pedido({ trabalho, passo, anteriores, parcial }) {
      const p = lerParametros(trabalho);
      const capitulo = trabalho.capitulo ?? 1;
      const historiaId = trabalho.historiaId ?? '';

      if (passo.tarefa === 'registrar_continuidade' || passo.tarefa === 'revisar_capitulo') {
        const partes: string[] = [];
        if (p.textoInicial?.trim()) partes.push(p.textoInicial.trim());
        for (const item of trabalho.passos) {
          if (
            item.tarefa === 'plano_de_cenas' ||
            item.tarefa === 'registrar_continuidade' ||
            item.tarefa === 'revisar_capitulo'
          ) {
            continue;
          }
          const texto = anteriores.get(item.numero)?.trim();
          if (texto) partes.push(texto);
        }
        return passo.tarefa === 'registrar_continuidade'
          ? montarPedidoDeContinuidade(caminhos, historiaId, capitulo, partes.join(SEPARADOR))
          : montarPedidoDeRevisao(caminhos, historiaId, capitulo, partes.join(SEPARADOR));
      }

      const [guia, regras, historia, plano] = await Promise.all([
        lerGuia(caminhos),
        lerRegras(caminhos),
        lerHistoria(caminhos, historiaId),
        lerPlano(caminhos, historiaId, capitulo),
      ]);
      const meta = palavrasAlvoDoTamanho(p.tamanho);
      const total = cenasDoPlano(p.tamanho);
      const [camadaHistoria, camadaBiblia, camadaContinuidade, camadaAnterior] = await Promise.all([
        camadaDaHistoria(caminhos, historia),
        camadaDaBiblia(caminhos, historia),
        camadaDaContinuidade(caminhos, historiaId, capitulo),
        camadaDoCapituloAnterior(caminhos, historiaId, capitulo),
      ]);
      const avaliacoes = await avaliacoesParaOPedido(caminhos);
      const base = {
        guia,
        regras,
        ...(avaliacoes ? { avaliacoes } : {}),
        historia: camadaHistoria,
        ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
        ...(camadaContinuidade ? { continuidade: camadaContinuidade } : {}),
        ...(camadaAnterior ? { capituloAnterior: camadaAnterior } : {}),
      };
      const totalDeCapitulos =
        historia.tipo === 'serie' ? (historia.serie?.capitulosPlanejados ?? 1) : 1;
      const surpresas = surpresasDoCapitulo(historia.acontecimentos, capitulo, totalDeCapitulos)
        .map((item) => item.descricao.trim())
        .join('\n');
      const temSurpresa = surpresas !== '';
      const temCapituloAnterior = Boolean(camadaAnterior);
      const temContinuidade = Boolean(camadaContinuidade);

      if (passo.tarefa === 'plano_de_cenas') {
        let capituloDoMapa: string | undefined;
        if (historia.tipo === 'serie') {
          const mapa = await lerMapa(caminhos, historiaId).catch(() => undefined);
          const capMapa = mapa?.capitulos.find((item) => item.numero === capitulo);
          if (capMapa) {
            capituloDoMapa = formatarCapituloDoMapa(capMapa, historia.acontecimentos);
          }
        }
        const esquema = esquemaDoPlano(total);
        const pedido = await montarPedido({
          ...base,
          tarefa: 'plano_de_cenas',
          dados: {
            capitulo,
            cenas: total,
            palavras: meta,
            temCapituloAnterior,
            temContinuidade,
            temSurpresa,
            surpresas,
            ...(capituloDoMapa ? { capituloDoMapa } : {}),
            ...pedidoDoLeitor(p),
          },
        });
        return {
          tarefa: 'plano_de_cenas',
          sistema: pedido.sistema,
          mensagem: pedido.mensagem,
          prosa: false,
          esquema: esquemaParaIA(esquema),
          validar: (valor) => {
            esquema.parse(valor);
          },
        };
      }

      if (!plano) throw new Error('O capítulo não tem plano de cenas.');
      const tipoDeFinal = nomeDoFinal(plano.final.tipo);
      const dadosComuns = {
        capitulo,
        tipoDeFinal,
        descricaoDoFinal: plano.final.descricao,
        ...pedidoDoLeitor(p),
      };

      if (passo.tarefa === 'escrever_capitulo_curto') {
        const pedido = await montarPedido({
          ...base,
          tarefa: 'escrever_capitulo_curto',
          plano: formatarPlano(plano),
          dados: {
            ...dadosComuns,
            palavras: meta,
            minimo: TAMANHOS.curto.minimo,
            maximo: TAMANHOS.curto.maximo,
            temCapituloAnterior,
            temContinuidade,
            temSurpresa,
            surpresas,
          },
        });
        return {
          tarefa: 'escrever_capitulo_curto',
          sistema: pedido.sistema,
          mensagem: pedido.mensagem,
          prosa: true,
          palavrasAlvo: meta,
        };
      }

      // Uma cena: o que as cenas anteriores já escreveram vai em <texto_ja_escrito>.
      const cenasDesteTrabalho = trabalho.passos.filter((item) => item.tarefa === 'escrever_cena');
      const prontasAntes = p.cenaExtra
        ? total
        : Math.min(cenasEscritasNoTexto(p.textoInicial), total - 1);
      const numero =
        prontasAntes + cenasDesteTrabalho.findIndex((item) => item.numero === passo.numero) + 1;
      const cena = p.cenaExtra
        ? {
            objetivo:
              'Acrescente uma cena que aprofunde o que acabou de acontecer, com ação, diálogo e detalhes que importam, e leve o capítulo ao seu final',
            local: 'o mesmo lugar ou um próximo',
            momento: 'logo depois da cena anterior',
            personagens: plano.cenas.at(-1)?.personagens ?? [],
            avancoEmocional: 'o que as cenas anteriores deixaram em aberto',
          }
        : (plano.cenas.find((item) => item.numero === numero) ?? plano.cenas[numero - 1]);
      if (!cena) throw new Error(`O plano não tem a cena ${numero}.`);
      const totalDeCenas = p.cenaExtra ? total + 1 : total;

      const escritas: string[] = [];
      if (p.textoInicial?.trim()) escritas.push(p.textoInicial.trim());
      for (const anterior of cenasDesteTrabalho) {
        if (anterior.numero >= passo.numero) break;
        const texto = anteriores.get(anterior.numero)?.trim();
        if (texto) escritas.push(texto);
      }
      const jaEscrito = escritas.join(SEPARADOR);
      const retomando = parcial.trim() !== '';
      const alvo = alvoDaCena(meta, contarPalavras(jaEscrito), totalDeCenas - numero + 1);
      const faltam = retomando ? Math.max(300, alvo - contarPalavras(parcial)) : alvo;

      const pedido = await montarPedido({
        ...base,
        tarefa: retomando ? 'continuar' : 'escrever_cena',
        plano: formatarPlano(plano, numero),
        textoJaEscrito: retomando
          ? `${jaEscrito ? `${jaEscrito}${SEPARADOR}` : ''}${ultimaFraseCompleta(parcial)}`
          : jaEscrito,
        dados: {
          ...dadosComuns,
          cena: numero,
          total: totalDeCenas,
          proxima: numero + 1,
          ultima: numero === totalDeCenas,
          objetivo: cena.objetivo,
          local: cena.local,
          momento: cena.momento,
          personagens: cena.personagens.join(', ') || 'a definir',
          avancoEmocional: cena.avancoEmocional,
          palavras: retomando ? faltam : alvo,
          minimo: Math.round(alvo * 0.85),
          maximo: Math.round(alvo * 1.15),
          temTextoAnterior: jaEscrito !== '',
          temCapituloAnterior,
          temContinuidade,
          temSurpresa,
          surpresas,
        },
      });
      return {
        tarefa: retomando ? 'continuar' : 'escrever_cena',
        sistema: pedido.sistema,
        mensagem: pedido.mensagem,
        prosa: true,
        palavrasAlvo: faltam,
        ...(jaEscrito && !retomando ? { sobreposicaoCom: jaEscrito } : {}),
      };
    },

    resumo(trabalho, textos) {
      const p = lerParametros(trabalho);
      const capitulo = trabalho.capitulo ?? 1;
      if (p.soPlano) return `O plano do capítulo ${capitulo} ficou pronto`;
      let palavras = 0;
      for (const passo of trabalho.passos) {
        if (
          passo.tarefa !== 'plano_de_cenas' &&
          passo.tarefa !== 'registrar_continuidade' &&
          passo.tarefa !== 'revisar_capitulo'
        )
          palavras += contarPalavras(textos.get(passo.numero) ?? '');
      }
      return `O capítulo ${capitulo} ficou pronto (${palavras.toLocaleString('pt-BR')} palavras)`;
    },

    async aoMudar(trabalho, textos) {
      const p = lerParametros(trabalho);
      const capitulo = trabalho.capitulo ?? 1;
      const historiaId = trabalho.historiaId;
      if (!historiaId) return;
      const total = cenasDoPlano(p.tamanho);

      // 1. O plano de cenas, assim que o passo termina.
      const passoDoPlano = trabalho.passos.find((passo) => passo.tarefa === 'plano_de_cenas');
      if (passoDoPlano?.estado === 'concluido' && passoDoPlano.fim) {
        const existente = await lerPlano(caminhos, historiaId, capitulo);
        if (existente?.geradoEm !== passoDoPlano.fim) {
          const bruto: unknown = JSON.parse(textos.get(passoDoPlano.numero) ?? 'null');
          const lido = esquemaDoPlano(total).parse(bruto);
          const alvo = Math.round(palavrasAlvoDoTamanho(p.tamanho) / total);
          const plano: PlanoDeCenas = {
            formato: 1,
            capitulo,
            titulo: lido.titulo,
            geradoEm: passoDoPlano.fim,
            aprovado: false,
            cenas: lido.cenas.map((cena, indice) => ({
              ...cena,
              numero: indice + 1,
              palavrasAlvo: alvo,
            })),
            final: lido.final,
          };
          await gravarPlano(caminhos, historiaId, plano);
        }
      }
      if (p.soPlano) return;

      // 2. O texto do capítulo: as cenas prontas e a que está pela metade.
      const ehProsa = (tarefa: Trabalho['passos'][number]['tarefa']) =>
        tarefa !== 'plano_de_cenas' &&
        tarefa !== 'registrar_continuidade' &&
        tarefa !== 'revisar_capitulo';
      const partes: string[] = [];
      if (p.textoInicial?.trim()) partes.push(p.textoInicial.trim());
      let cenasDoTrabalho = 0;
      const passosDeProsa = trabalho.passos.filter((passo) => ehProsa(passo.tarefa));
      for (const passo of passosDeProsa) {
        const texto = (textos.get(passo.numero) ?? '').trim();
        if (texto === '') continue;
        partes.push(texto);
        cenasDoTrabalho += passo.tarefa === 'escrever_capitulo_curto' ? total : 1;
      }
      if (partes.length === 0) return;
      const corpo = partes.join(SEPARADOR);

      const plano = await lerPlano(caminhos, historiaId, capitulo);
      const historia = await lerHistoria(caminhos, historiaId);
      const prosaTerminou =
        trabalho.estado === 'concluido' ||
        (passosDeProsa.length > 0 && passosDeProsa.every((passo) => passo.estado === 'concluido'));
      const passoDeEscrita = [...passosDeProsa].reverse().find((passo) => passo.modelo);
      const modelo = passoDeEscrita?.modelo ? modeloPorId(passoDeEscrita.modelo) : undefined;
      await salvarCapitulo(caminhos, historiaId, capitulo, {
        titulo: plano?.titulo ?? historia.titulo,
        corpo,
        situacao: prosaTerminou ? 'pronto' : 'incompleto',
        trabalho: trabalho.id,
        motivo: p.textoInicial ? 'continuado' : p.refazer ? 'refeito' : 'gerado',
        ...(p.instrucao ? { instrucao: p.instrucao } : {}),
        ...(modelo ? { ia: { provedor: modelo.provedor, modelo: modelo.id } } : {}),
        tamanho: p.tamanho,
        ...(p.pedido ? { pedido: p.pedido } : {}),
        cenas: (p.textoInicial ? cenasEscritasNoTexto(p.textoInicial) : 0) + cenasDoTrabalho,
      });

      // 3. A história: progresso somado de todos os capítulos e situação no mapa (séries).
      await recalcularProgressoDaHistoria(caminhos, historiaId, {
        tituloFallback: historia.tipo === 'conto' ? plano?.titulo : undefined,
      });
      if (prosaTerminou && historia.tipo === 'serie') {
        await marcarCapituloNoMapa(caminhos, historiaId, capitulo, 'escrito');
      }

      // 4. Registro de continuidade (séries): salvo quando o passo termina, sem bloquear o texto.
      const passoDeContinuidade = trabalho.passos.find(
        (passo) => passo.tarefa === 'registrar_continuidade',
      );
      if (passoDeContinuidade?.estado === 'concluido' && passoDeContinuidade.fim) {
        const existente = await lerRegistroDeContinuidade(caminhos, historiaId, capitulo).catch(
          () => undefined,
        );
        if (existente?.geradoEm !== passoDeContinuidade.fim) {
          const bruto: unknown = JSON.parse(textos.get(passoDeContinuidade.numero) ?? 'null');
          const lido = RegistroDeContinuidadeDaIA.parse(bruto);
          await gravarRegistroDaIA(caminhos, historiaId, capitulo, lido, passoDeContinuidade.fim, {
            marcarPosterioresComoDesatualizados: Boolean(p.refazer),
          });
          emitir?.('dados-alterados', { tipo: 'continuidade', id: historiaId });
        }
      }

      // 5. Revisão automática: salva quando o passo termina, sem bloquear o texto.
      const passoDeRevisao = trabalho.passos.find((passo) => passo.tarefa === 'revisar_capitulo');
      if (passoDeRevisao?.estado === 'concluido' && passoDeRevisao.fim) {
        const infoAtual = await lerInfoDoCapitulo(caminhos, historiaId, capitulo).catch(
          () => undefined,
        );
        if (infoAtual?.revisao?.em !== passoDeRevisao.fim) {
          const bruto: unknown = JSON.parse(textos.get(passoDeRevisao.numero) ?? 'null');
          const lido = RevisaoDaIA.parse(bruto);
          await gravarRevisaoDaIA(caminhos, historiaId, capitulo, lido, passoDeRevisao.fim);
          emitir?.('dados-alterados', { tipo: 'historias', id: historiaId });
        }
      }
    },
  };
}
