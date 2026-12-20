# 03. Dados: como as histórias ficam guardadas

> Responde: onde cada coisa fica, em que formato, como nada se perde e como os formatos podem mudar no futuro sem estragar o que já existe.
> Os tipos abaixo são o contrato. Na sessão de desenvolvimento eles viram esquemas zod em `app/compartilhado/src/esquemas/`.

---

## 1. Princípios

1. **Arquivos comuns, legíveis sem o app.** JSON para dados estruturados e Markdown para texto. Os capítulos abrem em qualquer editor.
2. **Gravação segura.** O servidor grava num arquivo temporário e depois troca pelo definitivo. Se o PC desligar no meio, o arquivo antigo continua inteiro. No Windows, a troca é tentada de novo algumas vezes, caso o antivírus ou o indexador esteja segurando o arquivo.
3. **Só o servidor escreve.** Mexer nos arquivos à mão com o app aberto não é suportado. Com o app fechado, pode, desde que o formato continue válido.
4. **Todo arquivo JSON tem `"formato": N`.** Quando a estrutura mudar, uma migração converte os arquivos antigos (seção 11).
5. **Nada é apagado de verdade sem eu pedir.** Excluir manda para a lixeira. Reescrever guarda a versão anterior.
6. **Arquivos de leitura são gerados, nunca lidos de volta.** Exemplo: `biblia.md` é gerado a partir de `biblia.json` só para eu ler fora do app.

---

## 2. Onde ficam

| O quê | Caminho |
|---|---|
| Dados reais (uso diário) | `Documentos\Histórias - Gerador de Contos\` (dá para mudar em Configurações) |
| Dados de teste (desenvolvimento) | `GeradorDeContos\.dados-dev\` |
| Onde o app publicado procura os dados | `publicado\local.json` → `{ "pastaDeDados": "..." }` |

### 2.1 Estrutura da pasta de dados

```
Histórias - Gerador de Contos/
├─ config.json                          preferências do app
├─ gosto/
│  ├─ guia.md                           o guia de preferências (editável no app)
│  └─ regras.json                       regras rápidas
├─ personagens/                         galeria (Etapa 2; seção 5.4)
│  └─ <id>.json
├─ historias/
│  └─ o-lado-esquerdo--k7f3q/           nome legível + id
│     ├─ historia.json                  dados gerais e escolhas do planejamento
│     ├─ elenco/                        cópias dos personagens para esta história
│     │  └─ <id>.json                   (o mesmo id do personagem da galeria)
│     ├─ biblia.json                    bíblia estruturada (Etapa 2)
│     ├─ biblia.md                      versão de leitura, gerada automaticamente
│     ├─ biblia.versoes/v001.json ...
│     ├─ mapa.json                      mapa de capítulos (Etapa 3)
│     ├─ mapa.versoes/
│     ├─ capitulos/
│     │  ├─ 01.md                       texto atual do capítulo 1
│     │  ├─ 01.json                     dados do capítulo (título, versões, avaliação)
│     │  ├─ 01.plano.json               plano de cenas
│     │  └─ 01.versoes/
│     │     ├─ v001.md
│     │     └─ v002.md
│     └─ continuidade/                  (Etapa 3)
│        └─ 01.json                     registro do capítulo 1
├─ trabalhos/
│  └─ <id>/
│     ├─ trabalho.json
│     └─ passo-03.md                    texto parcial de cada passo
├─ lixeira/
│  └─ 2026-12-14T2310--o-lado-esquerdo/
│     ├─ (o item excluído)
│     └─ origem.json                    de onde veio, para restaurar
├─ backups/
│  └─ 2026-12-14.zip
├─ exportados/                          arquivos exportados (PDF, e-book...)
├─ registros/
│  ├─ servidor-2026-12-14.log
│  ├─ uso-2026-12.jsonl
│  └─ pedidos/                          só com o modo de depuração ligado
├─ .ia/                                 pasta VAZIA onde as IAs rodam
└─ .trava                               impede dois servidores na mesma pasta
```

- **Primeira execução** é quando a pasta de dados ainda não existe ao ligar o servidor. O servidor cria as subpastas, mas **não cria nenhum arquivo de dados**: sem `config.json`, vale a configuração padrão, e o arquivo nasce na primeira mudança (o tema, por exemplo).
- **Nome da pasta da história:** título simplificado + `--` + id curto. Ao renomear a história, a pasta é renomeada junto, mas só quando não há geração em andamento naquela história.
- **Ids:** 8 caracteres aleatórios, só letras minúsculas e números (`nanoid`).
- **Datas:** sempre ISO 8601 com fuso (`2026-12-14T23:10:00-03:00`).

---

## 3. Tipos comuns

```ts
type Id = string;                       // "k7f3q2ma"
type DataHora = string;                 // ISO 8601

type Origem = 'eu' | 'ia' | 'aberto';
// eu     = "Eu defini"      (a IA nunca muda)
// ia     = "A IA decidiu"   (a IA pode desenvolver, e eu posso mudar)
// aberto = "Em aberto"      (decidir depois; a IA resolve só se a cena pedir)
//
// As cinco marcas da tela (05_interface, 9.2) saem de origem + valor + livre:
//   Eu defini    = origem 'eu'
//   A IA decide  = origem 'ia', sem valor (a IA escolhe no Resumo)
//   A IA decidiu = origem 'ia', com valor e justificativa
//   Tanto faz    = livre: true
//   Em aberto    = origem 'aberto'

interface Escolha<T = string> {
  valor?: T;                            // vazio quando ainda não decidido
  origem: Origem;
  livre?: boolean;                      // "Tanto faz": a IA decide caso a caso, durante a escrita
  justificativa?: string;               // por que a IA escolheu (1 frase)
  travada?: boolean;                    // nunca pode mudar
}

type Tamanho =
  | { tipo: 'curto' | 'normal' | 'longo' | 'gigante' }
  | { tipo: 'personalizado'; palavras?: number; cenas?: number };

type Provedor = 'claude' | 'agy' | 'falso';
type IdDoModelo = string;               // do catálogo: "claude-sonnet", "agy-gemini-carbon"...
type GrupoDeTarefa = 'escrita' | 'planejamento' | 'leves' | 'continuidade' | 'revisao';
type CorDeCapa = 'vinho' | 'marinho' | 'musgo' | 'couro' | 'grafite' | 'ameixa' | 'ocre' | 'petroleo';
```

---

## 4. Configuração e gosto

### 4.1 `config.json`

```ts
interface Config {
  formato: 1;
  aparencia: {
    tema: 'escuro' | 'claro' | 'sistema';          // padrão: escuro
    tamanhoDaLetra: number;                         // leitura, em px; padrão 19
    larguraDaLeitura: 'estreita' | 'normal' | 'larga';
    fonteDeLeitura: 'serifada' | 'sem-serifa';     // Alegreya | Alegreya Sans
  };
  ia: {
    porGrupo: Record<GrupoDeTarefa, IdDoModelo>;   // IA padrão de cada tipo de tarefa
    esforco: Record<GrupoDeTarefa, 'padrao' | 'baixo' | 'medio' | 'alto'>;
    seCotaAcabar: { acao: 'perguntar' } | { acao: 'trocar'; para: IdDoModelo };
    programas: { claude?: string; agy?: string };  // caminhos, se não forem os padrões
    apagarConversasDoAgy: boolean;                  // padrão: true (privacidade)
    avisoDePrivacidadeVisto: Partial<Record<Provedor, DataHora>>;
  };
  escrita: {
    tamanhoPadrao: Tamanho;                         // padrão: normal
    revisaoAutomatica: boolean;                     // Etapa 3; padrão: true
    usarAvaliacoesNosPedidos: boolean;              // Etapa 4; padrão: false
  };
  dados: { backupDiario: boolean; manterBackups: number };   // true, 10
  avancado: { depuracao: boolean };
  boasVindasConcluidaEm?: DataHora;                 // sem isto, o app abre nas boas-vindas
  ultimaPosicao?: { historiaId: Id; capitulo?: number; posicao?: number };
}
```

### 4.2 `gosto/regras.json`

```ts
interface RegrasRapidas {
  formato: 1;
  regras: {
    id: Id;
    texto: string;                       // "Nunca descrever roupa em lista"
    tipo: 'fazer' | 'evitar';
    ativa: boolean;
    origem: 'eu' | 'aprendida' | 'sugestao-inicial';
    criadaEm: DataHora;
    historiaDeOrigem?: Id;               // se veio de um "Mudar algo"
  }[];
}
```

Uma regra apagada vai para `lixeira/regras/<id>.json` (a tela oferece **Desfazer**).

O app começa com algumas regras de **sugestão inicial** contra vícios comuns de escrita de IA (lista em [04_ia.md](04_ia.md), seção 12.1), que eu posso apagar ou desativar.

---

## 5. Histórias

### 5.1 `historia.json`

```ts
interface Historia {
  formato: 1;
  id: Id;
  titulo: string;
  tipo: 'conto' | 'serie';
  situacao: 'planejando' | 'biblia_pronta' | 'escrevendo' | 'pausada' | 'concluida';
  arquivada: boolean;
  criadaEm: DataHora;
  alteradaEm: DataHora;
  capa: { cor: CorDeCapa };

  premissa: Escolha;                     // texto livre
  escolhas: Record<IdDoCampo, Escolha>;  // perguntas do catálogo (seção 5.2)
  personagensSimples?: { nome: string; descricao: string }[];   // Etapa 1, antes da galeria
  elenco: Id[];                          // Etapa 2: ids em elenco/
  acontecimentos: Acontecimento[];       // Rodada 5 (Etapa 2)

  tamanho: Tamanho;                      // padrão da história
  serie?: {
    capitulosPlanejados: number;         // de 2 a 100 (D76)
    tamanhoPorCapitulo?: Record<string, Tamanho>;   // exceções por número do capítulo ("5": gigante)
  };
  ia?: Partial<Record<GrupoDeTarefa, IdDoModelo>>;   // sobrepõe a configuração geral

  biblia: { existe: boolean; aprovada: boolean; versaoAprovada?: number };
  progresso: { capitulosEscritos: number; palavras: number };
  ultimaLeitura?: { capitulo: number; posicao: number; em?: DataHora };   // "continuar de onde parei"
  rascunhoDoPassoAPasso?: {                                // para voltar ao planejamento no ponto certo
    passo: 'premissa' | 'formato' | 'conceito' | 'elenco' | 'dinamica' | 'tom'
         | 'acontecimentos' | 'final' | 'tamanho' | 'resumo' | 'biblia';  // marco 3.1: 'formato' na série; 'personagens' e 'escolhas' antigos são lidos como 'elenco' e 'conceito'
    iaCriaPersonagens?: boolean;                           // "A IA cria os personagens que faltarem"
    ritmo?: 'rapido' | 'completo';                         // sem valor: 'completo' (D67)
  };
}

interface Acontecimento {
  id: Id;
  descricao: string;                     // "um acidente de moto num dia comum"
  momento: 'comeco' | 'meio' | 'fim' | { capitulo: number };   // no conto, só começo, meio ou fim (D69)
  origem: Origem;
  oculto?: boolean;                      // modo surpresa (Etapa 4)
}
```

### 5.2 Catálogo de campos (`compartilhado/src/campos.ts`)

Todas as perguntas do planejamento ficam definidas **num lugar só**. A interface desenha os campos a partir dele, a IA recebe as opções válidas a partir dele, e o pedido mostra as escolhas a partir dele. Uma pergunta nova é uma linha nova no catálogo.

```ts
interface Campo {
  id: IdDoCampo;                         // "ritmo_romance"
  rodada: 'conceito' | 'elenco' | 'dinamica' | 'tom' | 'acontecimentos' | 'final' | 'formato';
  rotulo: string;                        // "Ritmo do relacionamento"
  dica: string;                          // "Quanto tempo até eles admitirem o que sentem."
  tipo: 'opcoes' | 'multipla' | 'escala' | 'texto' | 'numero';
  opcoes?: string[];                     // ["Slow burn", "Rápido", "Complicado", "Vai e volta"]
  extremos?: [string, string];           // escala: ["pouco", "muito"]
  permiteMisto?: boolean;                // acrescenta a opção "Misto"
  permiteEmAberto?: boolean;             // ex.: Final
  noContoBasico: boolean;                // aparece no passo a passo curto da Etapa 1
  etapa: 1 | 2 | 3 | 4;
}
```

Campos do conto básico (Etapa 1): gênero, atmosfera, onde e quando, ponto de vista, tempo verbal, ritmo do romance, ciúme, tipo de conflito, final. O resto (rodadas completas) entra na Etapa 2.

**Marco 2.3:** a Dinâmica ganha como se conhecem, quem demonstra interesse primeiro, primeira demonstração, carinho, insegurança, brigas e reconciliações; o Tom, sete escalas (`tom_romance`, `tom_drama`, `tom_humor`, `tom_suspense`, `tom_melancolia`, `tom_realismo`, `tom_intensidade`) com as posições de `ESCALA_DO_TOM` (D68). `camposDoConto()` dá todas as perguntas de um conto e `camposDaRodada(rodada)` as de uma rodada.

### 5.3 Capítulos

`capitulos/07.md`: o texto atual. Formato:

```markdown
# O que ela não disse

Isadora não olhou para ele quando a sala começou a esvaziar...

— Sem açúcar? — perguntou, sem se virar.

* * *

No sábado, às oito e quarenta e cinco...
```

- Primeira linha: `# título`. Depois só prosa.
- Diálogo com travessão. Parágrafos separados por linha em branco. Mudança de cena: `* * *`.

`capitulos/07.json`:

```ts
interface CapituloInfo {
  formato: 1;
  numero: number;
  titulo: string;
  situacao: 'incompleto' | 'pronto' | 'revisado';   // incompleto: parou no meio (erro, cota ou cancelado com o texto guardado)
  palavras: number;
  caracteres: number;                    // com espaços (como no teste de 43.663)
  cenas: number;
  versaoAtual: number;
  versoes: VersaoInfo[];
  avaliacao?: { nota: 'gostei' | 'nao_gostei'; comentario?: string; em: DataHora };
  revisao?: { em: DataHora; versao?: number; avisos: AvisoDeRevisao[] }; // Etapa 3 (marco 3.6, cada aviso com id e estado: aberto | aplicado | ignorado)
  ultimoPedido?: string;                 // "Neste capítulo eu quero..."
  tamanho?: Tamanho;                     // tamanho usado ao escrever (para detectar capítulo curto)
}

interface VersaoInfo {
  numero: number;                        // v003
  criadaEm: DataHora;
  motivo: 'gerado' | 'continuado' | 'refeito' | 'mudar_algo' | 'ajuste_rapido'
        | 'editado' | 'revisao_aplicada' | 'trecho_reescrito' | 'restaurado';
  instrucao?: string;                    // o pedido do "Mudar algo", por exemplo
  ia?: { provedor: Provedor; modelo: string };
  palavras: number;
  trabalho?: Id;                         // trabalho que gerou esta versão
}
```

Regras das versões:
- Toda ação de IA sobre um capítulo cria uma **versão nova**. A anterior vai para `07.versoes/vNNN.md`.
- **Edição à mão:** grava direto no texto atual (salvamento automático). Uma versão de segurança é criada **antes da primeira edição** depois de uma ação de IA, ou depois de 30 minutos sem editar. Assim dá para desfazer uma sessão de edição inteira sem criar uma versão por tecla.
- **Restaurar** uma versão cria uma versão nova (motivo `restaurado`). Nada é sobrescrito.

`capitulos/07.plano.json`:

```ts
interface PlanoDeCenas {
  formato: 1;
  capitulo: number;
  titulo?: string;                       // título sugerido para o capítulo/conto
  geradoEm: DataHora;
  aprovado: boolean;
  cenas: {
    numero: number;
    objetivo: string;                    // o que tem que acontecer
    local: string;
    momento: string;                     // "sábado de manhã, garoa"
    personagens: string[];
    avancoEmocional: string;             // o que muda entre eles
    palavrasAlvo: number;
  }[];
  final: { tipo: 'gancho' | 'decisao' | 'calmo' | 'revelacao'; descricao: string };
}
```

### 5.4 Personagens (Etapa 2)

A galeria guarda `personagens/<id>.json`. Usar um personagem numa história grava uma **cópia** em `historias/<pasta>/elenco/<id>.json`, com o **mesmo id** (D55), e põe o id em `historia.elenco`. Cada cópia muda sozinha: o que o personagem vive numa história não altera a galeria nem as outras histórias.

A ficha é guardada campo a campo, pelos ids do catálogo da ficha (`compartilhado/src/ficha.ts`), cada campo uma `Escolha`. Campo sem escolha = vazio. As escalas guardam uma das 5 posições escritas ("Mais reservado", D58).

```ts
interface Personagem {
  formato: 1;
  id: Id;
  campos: Record<IdDoCampoDaFicha, Escolha>;   // origem 'eu' (Eu defini) ou 'ia' (A IA decidiu, até eu revisar)
  relacoes: { id: Id; personagemId?: Id; nome: string; tipo: string; frase: string }[];
  inspiradoEmMim: boolean;                     // a IA nunca inventa nada sobre ele (D59)
  jeitoDeCriar: 'eu_preencho' | 'com_ajuda' | 'ia_cria';
  ideia?: string;                              // a ideia do "Com ajuda da IA"
  resumo?: string;                             // uma linha, minha ou da IA (marco 2.2, D65)
  exemplosDeFala?: { id: Id; situacao: string; texto: string }[];  // até 8 (marco 2.2, D63)
  criadoEm: DataHora;
  alteradoEm: DataHora;
  copia?: { historiaId: Id; copiadoEm: DataHora };          // só na cópia
  nestaHistoria?: {                                          // só na cópia (01_produto, 4.5)
    estadoEmocional: string; oQueSabe: string; oQueEsconde: string; oQueMudou: string;
  };
}
```

Catálogo da ficha (01_produto, 4.3), por parte: **Básico** (nome, apelidos, idade, gênero, de onde é, onde mora, ocupação, papel), **Aparência** (descrição física, jeito de se vestir, estilo ou estética, detalhes marcantes), **Personalidade** (traços, cinco escalas, contradições, defeitos, qualidades, manias), **Voz** (jeito de falar, sotaque, expressões típicas), **Interior** (passado, desejos, medos, inseguranças, segredos, objetivos próprios), **Gostos e rotina** (música, hobbies, lugares, hábitos) e **Afeto** (carinho, ciúme, briga, pazes). Relações ficam à parte, e os exemplos de fala também (`exemplosDeFala`, D63).

---

## 6. Bíblia e mapa (Etapas 2 e 3)

### 6.1 `biblia.json`

A bíblia é **estruturada** (seções com itens), não um texto corrido. Só assim cada item pode ter origem, trava e versão.

```ts
interface Biblia {
  formato: 1;
  versao: number;
  geradaEm: DataHora;
  aprovadaEm?: DataHora;
  secoes: SecaoDaBiblia[];
  resumoParaPedidos?: string;            // versão condensada, gerada ao aprovar (ver 04_ia, seção 10)
}

interface SecaoDaBiblia {
  id: 'identidade' | 'premissa' | 'sinopse' | 'personagens' | 'dinamica' | 'mundo'
    | 'linha_do_tempo' | 'conflitos' | 'segredos' | 'arcos' | 'estilo' | 'liberdade';
  titulo: string;
  itens: ItemDaBiblia[];
}

interface ItemDaBiblia {
  id: Id;
  texto: string;                         // Markdown curto (1 a 3 parágrafos)
  origem: Origem;
  travado: boolean;                      // a IA nunca muda; "refazer seção" preserva
  oculto?: boolean;                      // modo surpresa: escondido de mim até ser revelado
  revelarNoCapitulo?: number;
  personagemId?: Id;
}
```

No conto único a bíblia é curta: identidade, premissa, personagens, dinâmica, estilo.

### 6.2 `mapa.json`

```ts
interface MapaDeCapitulos {
  formato: 1;
  versao: number;
  geradaEm?: DataHora;
  alteradaEm?: DataHora;
  motivo?: 'gerado' | 'capitulo_refeito' | 'editado' | 'reordenado' | 'juntado' | 'dividido' | 'restaurado'
    | 'total_mudado' | 'serie_criada';
  capitulos: CapituloPlanejado[];
  // O aviso do que mudou na última troca do número de capítulos (marco 3.7)
  mudancaDeTotal?: {
    de: number; para: number;
    replanejados: number[]; novos: number[]; removidos: number[];
    versaoAnterior: number;              // para o "Desfazer"
  };
}

interface CapituloPlanejado {
  numero: number;
  tituloProvisorio: string;
  objetivo: string;
  cenasPrincipais: string[];
  avancoEmocional: string;
  conflito: string;
  final: { tipo: 'gancho' | 'decisao' | 'calmo' | 'revelacao'; descricao: string };
  tamanho?: Tamanho;                     // se diferente do padrão da história
  acontecimentos: Id[];                  // acontecimentos da rodada 5 que caem aqui
  situacao: 'planejado' | 'escrito' | 'revisado';
  travado: boolean;
}
```

---

## 7. Continuidade (Etapa 3)

### 7.1 Registro por capítulo: `continuidade/07.json`

Segue o modelo da seção 11 do guia.

```ts
interface RegistroDeContinuidade {
  formato: 1;
  capitulo: number;
  geradoEm: DataHora;
  corrigidoPorMim: boolean;
  periodo: string;                       // "sábado, 14 de março, manhã"
  resumoFactual: string;                 // o que aconteceu, sem interpretação
  resumoCurto: string;                   // 1 ou 2 frases, para a linha do tempo
  personagens: {
    nome: string;
    estadoEmocional: string;
    sabeAgora: string[];
    esconde: string[];
    mudou?: string;
  }[];
  relacoes: {
    entre: [string, string];
    proximidade: 1 | 2 | 3 | 4 | 5;
    confianca: 1 | 2 | 3 | 4 | 5;
    tensao: 1 | 2 | 3 | 4 | 5;
    nota: string;                        // "ela está magoada, mas foi ao cemitério"
  }[];
  revelado: { fato: string; para: string[] }[];          // para "leitor" ou nomes
  escondido: {
    fato: string;
    quemSabe: string[];
    quemSuspeita: string[];
    quemAcreditaErrado: { quem: string; acredita: string }[];
  }[];
  pendencias: { id: Id; descricao: string; estado: 'aberta' | 'resolvida'; desde: number }[];
  fatosFixos: {
    id: Id;
    fato: string;                        // "Caio ficou com o copo vazio de Isadora"
    tipo: 'objeto' | 'ferimento' | 'promessa' | 'mensagem' | 'horario' | 'lugar' | 'outro';
  }[];
  proximoPasso: string;
}
```

### 7.2 Estado da história (calculado)

O **estado atual** não é um arquivo editado. Ele é **calculado** juntando os registros em ordem:

- estado emocional e conhecimento de cada personagem: o do registro mais recente;
- relações: a última avaliação de cada par, mais o histórico capítulo a capítulo (para o gráfico);
- pendências: abertas menos resolvidas;
- fatos fixos: todos, de todos os capítulos, mais os que eu acrescentar à mão (`continuidade/fatos-manuais.json`).

Vantagens: corrigir um registro (10.3 do produto) corrige o estado automaticamente. Se um capítulo for reescrito, o app refaz o registro dele e avisa que os registros seguintes podem precisar de revisão.

---

## 8. Trabalhos e uso

```ts
interface Trabalho {
  formato: 1;
  id: Id;
  receita: Receita;                      // 'gerar_capitulo', 'mudar_algo', ... (04_ia, seção 8)
  faixa: 'longa' | 'rapida';
  historiaId?: Id;
  capitulo?: number;
  parametros: Record<string, unknown>;
  estado: 'na_fila' | 'rodando' | 'pausado' | 'aguardando_decisao' | 'concluido'
        | 'falhou' | 'cancelado' | 'interrompido';
  criadoEm: DataHora;
  iniciadoEm?: DataHora;
  terminadoEm?: DataHora;
  passos: Passo[];
  decisao?: { motivo: 'cota' | 'erro'; opcoes: string[]; ate?: DataHora };
  erro?: { codigo: string; mensagem: string };
  agendadoPara?: DataHora;               // "esperar a cota e continuar sozinho"
}

interface Passo {
  numero: number;
  rotulo: string;                        // "Cena 3 de 8"
  tarefa: TarefaDeIA;
  estado: 'pendente' | 'rodando' | 'concluido' | 'falhou';
  modelo?: IdDoModelo;
  inicio?: DataHora;
  fim?: DataHora;
  palavras?: number;
  tokens?: { entrada: number; saida: number; cacheLido: number };
}
```

`registros/uso-2026-12.jsonl`, uma linha por chamada:

```json
{"em":"2026-12-14T23:10:05-03:00","tarefa":"escrever_cena","historia":"k7f3q2ma","provedor":"claude","modelo":"claude-sonnet-5-5","segundos":31.2,"tokens":{"entrada":18210,"saida":1620,"cacheLido":15400},"resultado":"ok","cota":{"cincoHoras":0.34,"semana":0.12}}
```

---

## 9. Contagem de palavras

- **Palavra:** sequência de letras ou números, incluindo acentos. Palavras com hífen ou apóstrofo contam como uma (`guarda-chuva`, `d'água`). Expressão: `/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu`.
- **Caracteres:** contados com espaços, como no teste do capítulo gigante. O título não entra na contagem.
- O travessão, as marcas de cena e a pontuação não contam como palavra.

---

## 10. Lixeira, cópias de segurança e restauração

**Lixeira**
- Excluir uma história, capítulo, personagem ou regra move o item para `lixeira/` com um `origem.json`.
- A tela mostra um aviso com **Desfazer** por 10 segundos e a lixeira fica em Configurações › Dados.
- **Esvaziar a lixeira** é a única exclusão definitiva e pede confirmação, dizendo o que vai ser apagado.

**Cópias de segurança**
- **Automática:** uma por dia, ao abrir o app, em `backups/AAAA-MM-DD.zip`, guardando as **10 mais recentes**. Ficam de fora `backups/`, `registros/` e `trabalhos/` concluídos.
- **Manual:** "Fazer cópia agora" (marco 1.7, refaz a cópia do dia). "Salvar cópia em..." (um pendrive, por exemplo) é da Etapa 4.
- **Restaurar (Etapa 4):** escolhe um `.zip`. O app primeiro faz uma cópia do estado atual e só depois restaura.

---

## 11. Migrações de formato

- Cada tipo de arquivo tem uma lista de migrações (`v1 → v2`, `v2 → v3`).
- Na inicialização, o servidor confere o `formato` de cada arquivo lido. Se for antigo: **cópia de segurança completa antes**, migração, gravação e registro no log.
- Ao ler um arquivo de formato **mais novo** que o app (por exemplo, depois de restaurar uma cópia feita numa versão futura), o app não grava nada e avisa.
- Toda migração tem teste com um arquivo de exemplo do formato antigo.
