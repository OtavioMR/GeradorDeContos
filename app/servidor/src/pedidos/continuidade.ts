import type { FatoFixoManual, RegistroDeContinuidade } from '@gc/compartilhado';
import type { Caminhos } from '../armazem/pasta.ts';
import {
  calcularEstadoDaHistoria,
  lerFatosManuais,
  listarRegistrosDeContinuidade,
} from '../dominio/continuidade.ts';
import { TETOS, cortarParaCaber, estimarTokens } from './orcamento.ts';

interface OpcoesDeFormatacao {
  qtdUltimosRegistros: number;
  limiteLinhaDoTempo: 'todos' | 12 | 6;
  limiteSabePorPersonagem: number | undefined;
  limiteFatosFixosDeCapitulos: number | undefined;
}

function formatarRegistroDetalhado(reg: RegistroDeContinuidade): string {
  const linhas: string[] = [
    `### Capítulo ${reg.capitulo}${reg.periodo ? ` (${reg.periodo})` : ''}`,
  ];
  if (reg.resumoFactual.trim()) linhas.push(`O que aconteceu: ${reg.resumoFactual.trim()}`);
  if (reg.revelado.length > 0) {
    linhas.push(
      `Revelado: ${reg.revelado.map((r) => `${r.fato} (para: ${r.para.join(', ')})`).join('; ')}`,
    );
  }
  const mudancas = reg.personagens
    .filter((p) => p.mudou?.trim())
    .map((p) => `${p.nome}: ${p.mudou!.trim()}`);
  if (mudancas.length > 0) linhas.push(`Mudanças: ${mudancas.join('; ')}`);
  if (reg.proximoPasso.trim()) linhas.push(`Próximo passo previsto: ${reg.proximoPasso.trim()}`);
  return linhas.join('\n');
}

function montarTexto(
  registros: readonly RegistroDeContinuidade[],
  fatosManuais: readonly FatoFixoManual[],
  opcoes: OpcoesDeFormatacao,
): string {
  const ordenados = [...registros].sort((a, b) => a.capitulo - b.capitulo);
  const estado = calcularEstadoDaHistoria(ordenados, fatosManuais);
  const blocos: string[] = [];

  // 1. Estado atual da história
  const linhasEstado: string[] = ['## Estado atual da história'];
  if (estado.periodoAtual) linhasEstado.push(`Período atual: ${estado.periodoAtual}`);
  if (estado.proximoPasso) linhasEstado.push(`Próximo passo previsto: ${estado.proximoPasso}`);

  if (estado.personagens.length > 0) {
    linhasEstado.push('');
    linhasEstado.push('Personagens:');
    for (const p of estado.personagens) {
      const sabeLista =
        opcoes.limiteSabePorPersonagem !== undefined
          ? p.sabeAgora.slice(-opcoes.limiteSabePorPersonagem)
          : p.sabeAgora;
      const partes = [`estado: ${p.estadoEmocional}`];
      if (sabeLista.length > 0) partes.push(`sabe: ${sabeLista.join('; ')}`);
      if (p.esconde.length > 0) partes.push(`esconde: ${p.esconde.join('; ')}`);
      linhasEstado.push(`- ${p.nome} (${partes.join(' | ')})`);
    }
  }

  if (estado.relacoes.length > 0) {
    linhasEstado.push('');
    linhasEstado.push('Relações:');
    for (const r of estado.relacoes) {
      const nota = r.nota.trim() ? ` — ${r.nota.trim()}` : '';
      linhasEstado.push(
        `- ${r.entre[0]} e ${r.entre[1]}: proximidade ${r.proximidade}/5, confiança ${r.confianca}/5, tensão ${r.tensao}/5${nota}`,
      );
    }
  }

  if (estado.escondido.length > 0) {
    linhasEstado.push('');
    linhasEstado.push('Segredos e o que cada um acredita:');
    for (const s of estado.escondido) {
      const detalhes: string[] = [];
      if (s.quemSabe.length > 0) detalhes.push(`sabem: ${s.quemSabe.join(', ')}`);
      if (s.quemSuspeita.length > 0) detalhes.push(`suspeitam: ${s.quemSuspeita.join(', ')}`);
      if (s.quemAcreditaErrado.length > 0) {
        detalhes.push(
          `acreditam errado: ${s.quemAcreditaErrado.map((c) => `${c.quem} ("${c.acredita}")`).join('; ')}`,
        );
      }
      linhasEstado.push(`- ${s.fato}${detalhes.length > 0 ? ` (${detalhes.join(' | ')})` : ''}`);
    }
  }

  if (estado.pendenciasAbertas.length > 0) {
    linhasEstado.push('');
    linhasEstado.push('Pendências abertas:');
    for (const pend of estado.pendenciasAbertas) {
      linhasEstado.push(`- [${pend.id}] (desde cap. ${pend.desde}): ${pend.descricao}`);
    }
  }

  if (estado.fatosFixos.length > 0) {
    const manuais = estado.fatosFixos.filter((f) => f.manual);
    const deCapitulos = estado.fatosFixos.filter((f) => !f.manual);
    const deCapitulosRecentes =
      opcoes.limiteFatosFixosDeCapitulos !== undefined
        ? deCapitulos.slice(-opcoes.limiteFatosFixosDeCapitulos)
        : deCapitulos;
    const exibidos = [...manuais, ...deCapitulosRecentes];
    if (exibidos.length > 0) {
      linhasEstado.push('');
      linhasEstado.push('Fatos fixos (nunca contradizer):');
      for (const f of exibidos) {
        const origem = f.manual
          ? 'manual'
          : f.capitulo !== undefined
            ? `cap. ${f.capitulo}`
            : 'fixo';
        linhasEstado.push(`- [${f.tipo}; ${origem}] ${f.fato}`);
      }
    }
  }

  blocos.push(linhasEstado.join('\n'));

  // 2. Últimos registros em detalhes
  if (ordenados.length > 0 && opcoes.qtdUltimosRegistros > 0) {
    const ultimos = ordenados.slice(-opcoes.qtdUltimosRegistros);
    const titulo =
      ultimos.length === 1 ? '## Último capítulo (detalhes)' : '## Últimos capítulos (detalhes)';
    blocos.push(`${titulo}\n${ultimos.map(formatarRegistroDetalhado).join('\n\n')}`);
  }

  // 3. Linha do tempo (uma frase por capítulo anterior)
  if (estado.linhaDoTempo.length > 0) {
    let itens = estado.linhaDoTempo;
    let usouCorte = false;
    if (opcoes.limiteLinhaDoTempo !== 'todos' && itens.length > opcoes.limiteLinhaDoTempo + 3) {
      itens = [...itens.slice(0, 3), ...itens.slice(-opcoes.limiteLinhaDoTempo)];
      usouCorte = true;
    }
    const linhasTempo = ['## Linha do tempo'];
    itens.forEach((item, indice) => {
      if (usouCorte && indice === 3) {
        linhasTempo.push('- […]');
      }
      const periodo = item.periodo.trim() ? ` (${item.periodo.trim()})` : '';
      linhasTempo.push(`- Cap. ${item.capitulo}${periodo}: ${item.resumoCurto.trim()}`);
    });
    blocos.push(linhasTempo.join('\n'));
  }

  return blocos.join('\n\n');
}

/**
 * Formata a camada 6 (`<continuidade>`) dos pedidos de IA (04_ia.md, seções 9.1, 10 e 13):
 * estado atual + 2 últimos registros + linha do tempo de uma frase por capítulo.
 * Se passar de `maxTokens` (padrão 7.000), compacta progressivamente antes de cortar.
 */
export function formatarContinuidadeParaPedido(
  registrosAnteriores: readonly RegistroDeContinuidade[],
  fatosManuais: readonly FatoFixoManual[] = [],
  maxTokens: number = TETOS.continuidade,
): string | undefined {
  if (registrosAnteriores.length === 0 && fatosManuais.length === 0) return undefined;

  const niveis: OpcoesDeFormatacao[] = [
    {
      qtdUltimosRegistros: 2,
      limiteLinhaDoTempo: 'todos',
      limiteSabePorPersonagem: undefined,
      limiteFatosFixosDeCapitulos: undefined,
    },
    {
      qtdUltimosRegistros: 1,
      limiteLinhaDoTempo: 'todos',
      limiteSabePorPersonagem: undefined,
      limiteFatosFixosDeCapitulos: undefined,
    },
    {
      qtdUltimosRegistros: 1,
      limiteLinhaDoTempo: 12,
      limiteSabePorPersonagem: undefined,
      limiteFatosFixosDeCapitulos: undefined,
    },
    {
      qtdUltimosRegistros: 1,
      limiteLinhaDoTempo: 6,
      limiteSabePorPersonagem: 5,
      limiteFatosFixosDeCapitulos: 20,
    },
  ];

  let texto = '';
  for (const nivel of niveis) {
    texto = montarTexto(registrosAnteriores, fatosManuais, nivel);
    if (estimarTokens(texto) <= maxTokens) return texto;
  }
  return cortarParaCaber(texto, maxTokens, 'inicio');
}

/**
 * Lê os registros anteriores (`capitulo < numeroAtual`) e os fatos manuais aplicáveis
 * (`!capitulo || capitulo < numeroAtual`) e devolve a camada 6 pronta.
 */
export async function camadaDaContinuidade(
  caminhos: Caminhos,
  historiaId: string,
  numeroAtual: number,
): Promise<string | undefined> {
  if (!historiaId) return undefined;
  const [registros, fatosManuais] = await Promise.all([
    listarRegistrosDeContinuidade(caminhos, historiaId).catch(() => []),
    lerFatosManuais(caminhos, historiaId).catch(() => []),
  ]);
  const anteriores = registros.filter((r) => r.capitulo < numeroAtual);
  const manuaisAplicaveis = fatosManuais.filter(
    (f) => f.capitulo === undefined || f.capitulo < numeroAtual,
  );
  return formatarContinuidadeParaPedido(anteriores, manuaisAplicaveis);
}
