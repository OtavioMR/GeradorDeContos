import { RevisaoDaIA, type Trabalho } from '@gc/compartilhado';
import type { Caminhos } from '../../armazem/pasta.ts';
import { analisarRaioX, formatarRaioXParaPedido } from '../../analise/raioX.ts';
import { gravarRevisaoDaIA, lerTextoDoCapitulo } from '../../dominio/capitulos.ts';
import { listarRegistrosDeContinuidade } from '../../dominio/continuidade.ts';
import { lerGuia, lerRegras } from '../../dominio/gosto.ts';
import { lerHistoria } from '../../dominio/historias.ts';
import { listarElenco } from '../../dominio/personagens.ts';
import { esquemaParaIA } from '../../ia/esquemas.ts';
import { camadaDaBiblia } from '../../pedidos/biblia.ts';
import { camadaDoCapituloAnterior } from '../../pedidos/capitulo.ts';
import { camadaDaContinuidade } from '../../pedidos/continuidade.ts';
import { camadaDaHistoria } from '../../pedidos/historia.ts';
import { montarPedido } from '../../pedidos/montador.ts';
import type { DefinicaoDeReceita, PedidoDoPasso } from '../receita.ts';

type Emitir = (evento: string, dados: unknown) => void;

/** Nomes conhecidos da história para o Raio-x (elenco, personagens simples e continuidade). */
export async function nomesConhecidosDaHistoria(
  caminhos: Caminhos,
  historiaId: string,
): Promise<string[]> {
  const [historia, elenco, registros] = await Promise.all([
    lerHistoria(caminhos, historiaId),
    listarElenco(caminhos, historiaId).catch(() => []),
    listarRegistrosDeContinuidade(caminhos, historiaId).catch(() => []),
  ]);
  const nomes = new Set<string>();
  for (const p of elenco) {
    const nome = p.campos.nome?.valor?.trim();
    if (nome) nomes.add(nome);
  }
  for (const p of historia.personagensSimples ?? []) {
    if (p.nome.trim()) nomes.add(p.nome.trim());
  }
  for (const reg of registros) {
    for (const p of reg.personagens) {
      if (p.nome.trim()) nomes.add(p.nome.trim());
    }
  }
  return [...nomes];
}

/** Helper compartilhado para montar o pedido de `revisar_capitulo` (04_ia.md, seção 12.4). */
export async function montarPedidoDeRevisao(
  caminhos: Caminhos,
  historiaId: string,
  capitulo: number,
  textoDoCapitulo: string,
): Promise<PedidoDoPasso> {
  const [guia, regras, historia, textoAnterior, nomes] = await Promise.all([
    lerGuia(caminhos),
    lerRegras(caminhos),
    lerHistoria(caminhos, historiaId),
    capitulo > 1 ? lerTextoDoCapitulo(caminhos, historiaId, capitulo - 1) : undefined,
    nomesConhecidosDaHistoria(caminhos, historiaId),
  ]);
  const [camadaHistoria, camadaBiblia, camadaContinuidade, camadaAnterior] = await Promise.all([
    camadaDaHistoria(caminhos, historia),
    camadaDaBiblia(caminhos, historia),
    camadaDaContinuidade(caminhos, historiaId, capitulo),
    camadaDoCapituloAnterior(caminhos, historiaId, capitulo),
  ]);
  const raioX = analisarRaioX({
    corpo: textoDoCapitulo,
    textoAnterior: textoAnterior?.corpo,
    regras,
    nomesConhecidos: nomes,
  });

  const pedido = await montarPedido({
    tarefa: 'revisar_capitulo',
    guia,
    regras,
    historia: camadaHistoria,
    ...(camadaBiblia ? { biblia: camadaBiblia } : {}),
    ...(camadaContinuidade ? { continuidade: camadaContinuidade } : {}),
    ...(camadaAnterior ? { capituloAnterior: camadaAnterior } : {}),
    dados: {
      capitulo,
      raioX: formatarRaioXParaPedido(raioX),
      textoDoCapitulo: textoDoCapitulo.trim(),
    },
  });

  return {
    tarefa: 'revisar_capitulo',
    sistema: pedido.sistema,
    mensagem: pedido.mensagem,
    prosa: false,
    esquema: esquemaParaIA(RevisaoDaIA),
    validar: (valor) => {
      RevisaoDaIA.parse(valor);
    },
  };
}

/** Receita avulsa `revisar_capitulo`: analisa um capítulo pronto sem alterar o texto. */
export function receitaRevisarCapitulo(caminhos: Caminhos, emitir?: Emitir): DefinicaoDeReceita {
  return {
    passos: (trabalho: Trabalho) => [
      {
        rotulo: `Revisando o capítulo ${trabalho.capitulo ?? 1}`,
        tarefa: 'revisar_capitulo',
      },
    ],

    async pedido({ trabalho }) {
      const historiaId = trabalho.historiaId;
      if (!historiaId) throw new Error('Esta tarefa precisa de uma história.');
      const capitulo = trabalho.capitulo ?? 1;
      const texto = await lerTextoDoCapitulo(caminhos, historiaId, capitulo);
      if (!texto || texto.corpo.trim() === '') {
        throw new Error(`O capítulo ${capitulo} ainda não tem texto para revisar.`);
      }
      return montarPedidoDeRevisao(caminhos, historiaId, capitulo, texto.corpo);
    },

    resumo: (trabalho, textos) => {
      const capitulo = trabalho.capitulo ?? 1;
      try {
        const lido = RevisaoDaIA.parse(JSON.parse(textos.get(1) ?? 'null'));
        const qtd = lido.avisos.length;
        return qtd === 0
          ? `Revisão do capítulo ${capitulo} concluída (nenhum aviso)`
          : `Revisão do capítulo ${capitulo} concluída (${qtd} ${qtd === 1 ? 'aviso' : 'avisos'})`;
      } catch {
        return `Revisão do capítulo ${capitulo} concluída`;
      }
    },

    async aoMudar(trabalho, textos) {
      if (trabalho.estado !== 'concluido' || !trabalho.historiaId) return;
      const capitulo = trabalho.capitulo ?? 1;
      const bruto: unknown = JSON.parse(textos.get(1) ?? 'null');
      const lido = RevisaoDaIA.parse(bruto);
      const passo = trabalho.passos[0];
      await gravarRevisaoDaIA(
        caminhos,
        trabalho.historiaId,
        capitulo,
        lido,
        passo?.fim ?? new Date().toISOString(),
      );
      emitir?.('dados-alterados', { tipo: 'historias', id: trabalho.historiaId });
    },
  };
}
