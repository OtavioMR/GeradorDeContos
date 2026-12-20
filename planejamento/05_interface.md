# 05. Interface: visual, telas e jeito de usar

> Responde: como o app se parece, como cada tela funciona, que componentes existem, como as interações se comportam e como tudo fica acessível.
> A referência visual é o protótipo [../prototipo/identidade_visual.html](../prototipo/identidade_visual.html) (estilo livro, sem ligação com as IAs). O que muda em relação a ele está na seção 12.

---

## 1. Princípios de uso

1. **Uma tarefa principal por tela.** Cada tela tem um único botão principal, em bordô. O resto é secundário ou discreto.
2. **Sempre dizer o que está acontecendo.** Toda ação de IA mostra o texto ao vivo ou um estado claro ("A IA está decidindo 4 escolhas…"). Nada fica girando sem explicação.
3. **Nada se perde.** Salvamento automático, versões a cada reescrita, **Desfazer** nos avisos e lixeira no lugar de apagar.
4. **A IA nunca decide em silêncio.** Tudo o que a IA escolhe aparece marcado, com um motivo curto, e pode ser trocado.
5. **A tela ensina.** Telas vazias explicam o que fazer e oferecem a ação certa. Dicas curtas ao lado dos campos. Nenhum manual é necessário.
6. **As mesmas palavras para as mesmas coisas** (glossário na seção 9).
7. **Ler é o centro.** A coluna de leitura é a parte mais cuidada do app: tipografia de livro, sem distrações.
8. **Calma.** Uma única animação marcante (o texto sendo escrito ao vivo). O resto é discreto.
9. **Teclado em tudo.** Toda ação tem caminho pelo teclado e os atalhos principais estão na seção 11.

---

## 2. Identidade visual: papel e tinta

O app parece um **livro bem feito**. O tema escuro é ler à luz de uma lamparina; o claro é papel. Os detalhes vêm do mundo dos livros:

- **Bordô** é a cor da ação, como a fita de marcar página.
- **Dourado** aparece pouco, como a douração de uma lombada: a fita de progresso nas capas, as marcas "Eu defini", a barra de cota.
- Títulos com tipos de **impressão antiga** (IM Fell English); leitura numa serifa humanista (Alegreya); a interface numa sem serifa da mesma família (Alegreya Sans).

**O elemento memorável é um só:** o texto aparecendo ao vivo, com um cursor bordô piscando como uma pena. Todo o resto fica quieto para não competir com ele.

### 2.1 Cores

Tokens em `app/interface/src/estilo/tokens.css`. Nenhuma cor fora dos tokens no resto do código.

| Token | Escuro | Claro | Uso |
|---|---|---|---|
| `--fundo` | `#1a1816` | `#ece4d6` | Fundo da janela |
| `--superficie` | `#232120` | `#f6f1e7` | Cartões, painéis, campos |
| `--superficie-2` | `#2e2b28` | `#e0d6c5` | Item selecionado, trilho das barras |
| `--linha` | `#3d3935` | `#cdc1ad` | Bordas e divisórias |
| `--tinta` | `#e8dfd0` | `#2a2520` | Texto principal |
| `--tinta-suave` | `#a59c8f` | **`#5f5549`** | Texto secundário, dicas |
| `--bordo` | `#9b2d20` | `#9b2d20` | Fundo do botão principal, opção escolhida |
| `--bordo-hover` | `#b23626` | `#b03424` | Botão principal com o mouse em cima |
| `--bordo-texto` | `#d9806c` | `#932a1e` | Texto e ícones em bordô, letra capitular, cursor |
| `--sobre-bordo` | `#f7efe3` | `#fbf6ee` | Texto sobre o bordô |
| `--dourado` | `#c2a25e` | `#a7853f` | Fitas, barras, detalhes (nunca texto) |
| `--dourado-texto` | `#c9ab6a` | **`#70551c`** | Texto em dourado ("Eu defini") |
| `--foco` | `#e0c27e` | `#932a1e` | Contorno de foco do teclado |
| `--sucesso` | `#8fb07a` | **`#466036`** | Concluído, salvo, IA pronta |
| `--alerta` | `#d4a54a` | **`#755410`** | Cota acima de 80%, avisos de revisão |
| `--erro` | `#e07a66` | `#932a1e` | Erros e problemas |

Em negrito, as cores do tema claro ajustadas para passar no contraste mínimo (seção 10.1). As cores de estado (sucesso, alerta, erro) são novas; as demais já estão no protótipo. No tema claro, erro e bordô-texto são a mesma cor: o erro sempre vem com ícone e texto, nunca só com cor.

**Capas das histórias** (fundo da capa, com título em `#f1e7df`, contraste de 7,4 a 10,5):

| `vinho` | `marinho` | `musgo` | `couro` | `grafite` | `ameixa` | `ocre` | `petroleo` |
|---|---|---|---|---|---|---|---|
| `#5a221b` | `#24334a` | `#2f3d2c` | `#4a3826` | `#34373b` | `#47283b` | `#5e441a` | `#1f3e42` |

A cor é sorteada ao criar a história e pode ser trocada no menu da história. No tema escuro as capas ganham um filete de 1 px em `--linha`, para se destacarem do fundo.

### 2.2 Tipografia

| Papel | Fonte | Tamanho | Entrelinha |
|---|---|---|---|
| Título de capítulo | IM Fell English | 58 px (46 em janela estreita) | 1,02 |
| Título de tela | IM Fell English | 37 px | 1,1 |
| Título de seção | IM Fell English | 30 px / 24 px | 1,15 |
| Título na capa | IM Fell English | 23 px | 1,08 |
| Texto de leitura | Alegreya | **19 px** (ajustável de 16 a 24) | 1,72 |
| Rótulo de campo, título de cartão | Alegreya Sans, peso 500 | 17 px | 1,35 |
| Interface | Alegreya Sans | **15 px** | 1,45 |
| Legenda, contadores, marcas | Alegreya Sans | 13 px | 1,4 |

- Escala de razão **1,25** a partir do tamanho de leitura (15 → 19 → 24 → 30 → 37 → 46 → 58), com 13 e 17 como passos intermediários da interface.
- **IM Fell English só em tamanhos grandes** (23 px ou mais). É uma fonte de textura irregular, linda em títulos e ruim em letra pequena.
- **Nada em caixa alta.** Rótulos, botões e títulos em caixa normal ("Novo conto", não "NOVO CONTO").
- Números de contadores com algarismos de largura fixa (`font-variant-numeric: tabular-nums`), para não "dançarem" enquanto sobem.
- Fontes locais (`@fontsource`), só com os pesos usados: IM Fell English 400 e itálico; Alegreya 400, itálico e 500; Alegreya Sans 400, 500 e 700. A fonte de leitura é pré-carregada.

**Coluna de leitura**
- Largura de **66 caracteres** (opções: estreita 58, normal 66, larga 78), centralizada.
- Alinhada à esquerda, com hifenização automática em português (`lang="pt-BR"`, `hyphens: auto`). Texto justificado não, porque na tela ele abre buracos entre as palavras.
- Parágrafos com recuo de 1,6 em e um pequeno espaço entre eles, como no protótipo. Sem recuo no primeiro parágrafo e depois de mudança de cena.
- **Capitular** no primeiro parágrafo do capítulo: IM Fell English, três linhas de altura, em `--bordo-texto`.
- Mudança de cena (`* * *`) desenhada como o **ornamento** do cabeçalho do capítulo (losango entre dois filetes), menor e com respiro acima e abaixo.
- Itálico (Alegreya itálico) para pensamentos e ênfase. Diálogos com travessão, como no arquivo.

### 2.3 Espaço, forma e profundidade

- **Espaçamento** em múltiplos de 4: `--esp-1` 4 px, `--esp-2` 8, `--esp-3` 12, `--esp-4` 16, `--esp-5` 24, `--esp-6` 32, `--esp-7` 48, `--esp-8` 64.
- **Cantos:** 4 px em botões, campos e painéis; capas com 2 px na lombada e 4 px na borda de fora (como um livro); marcas de origem arredondadas por completo, para se distinguirem dos botões.
- **Bordas** de 1 px em `--linha`. **Sombras** quase inexistentes: só a lombada das capas (sombra interna) e uma sombra única para diálogos e menus flutuantes.
- **Sem texturas, gradientes ou imagens de fundo.** O "papel" vem da cor e da tipografia.

### 2.4 Movimento

| Onde | Como |
|---|---|
| **Texto ao vivo** (a marca do app) | Cursor bordô de 2 px piscando no fim do texto; as palavras novas entram sem animação extra |
| Botões, campos, itens de menu | Mudança de cor em 120 ms |
| Capa com o mouse em cima | Sobe 3 px em 180 ms (como tirar um livro da estante) |
| Diálogos, menus, painéis | Aparecem em 160 ms (opacidade e um leve crescimento) |
| Avisos (toasts) | Sobem do canto em 200 ms |
| Troca de tela | Nenhuma animação |

Com **"reduzir movimento"** ligado no Windows: o cursor fica parado, nada desliza ou cresce e a rolagem automática pula em vez de deslizar.

### 2.5 Ícones e marca

- **Lucide**, traço de 1,5 px: 17 px no menu lateral, 18 px nos botões. Ícone sempre com texto ao lado. Os poucos botões só com ícone (barra da leitura) têm dica e nome para leitor de tela.
- A marca do protótipo (uma chama de lamparina sobre um castiçal) continua. Ela combina com o nome sugerido **Lamparina** (ver [07_qualidade_e_riscos.md](07_qualidade_e_riscos.md), seção 5).

### 2.6 Temas

- `data-tema="escuro"` ou `"claro"` no `<html>`. A opção **Seguir o Windows** acompanha a configuração do sistema.
- **Sem piscada branca ao abrir:** o servidor escreve o tema escolhido na página antes de enviá-la.
- Trocar de tema: botão no pé do menu lateral, `Ctrl+Shift+L` ou Configurações › Aparência.

---

## 3. Estrutura da janela

```
┌──────────────────┬──────────────────────────────────────────────────────┐
│ (chama) Gerador  │ Título da tela                    [ação principal]   │
│         de Contos│                                                      │
│                  │                                                      │
│ Biblioteca       │                                                      │
│ Personagens      │                   conteúdo da tela                   │
│ Meu gosto        │                                                      │
│ ──────────────── │                                                      │
│ O lado esquerdo  │  (grupo que aparece quando há uma história aberta)   │
│   Visão geral    │                                                      │
│   Escolhas       │                                                      │
│   Bíblia         │                                                      │
│   Mapa           │                                                      │
│   Continuidade   │                                                      │
│ ──────────────── │                                                      │
│ Escrevendo cap. 7│  (atividade: só aparece com algo rodando)            │
│ Cena 3 de 8      │                                                      │
│ ──────────────── │                                                      │
│ Claude      34%  │                                                      │
│ ▬▬▬▬──────────── │                                                      │
│ Gemini       5%  │                                                      │
│ ▬─────────────── │                                                      │
│ Configurações    │                                                      │
│ Tema claro       │                                                      │
└──────────────────┴──────────────────────────────────────────────────────┘
```

- **Menu lateral** de 220 px: marca, áreas gerais, grupo da história aberta, atividade, cota, Configurações e tema.
- O item atual tem fundo `--superficie-2` e um filete bordô à esquerda (como no protótipo).
- **Recursos de etapas futuras não aparecem**, nem desabilitados. O menu só mostra o que já funciona.
- **Atividade:** com um trabalho rodando, aparece "Escrevendo o capítulo 7, cena 3 de 8". Clicar abre o capítulo. Se algo precisa de mim (cota acabou), o indicador fica em `--alerta` com "Precisa de você".
- **Cota:** uma barra fina por cota, mostrando o quanto **já foi usado** da janela de 5 horas, com o horário de renovação na dica. A barra fica ocre acima de 80% e vermelha em 100%.

### 3.1 Tamanhos de janela

| Largura | Comportamento |
|---|---|
| 1200 px ou mais | Menu aberto + conteúdo + painel lateral (Resumo, Raio-x, Revisão) lado a lado |
| 900 a 1199 px | Menu aberto; painéis laterais viram gavetas que abrem por cima |
| 640 a 899 px | Menu recolhido em ícones (64 px), com dicas; painéis em gaveta |
| Menos de 640 px | Uma coluna; o menu vira um botão no topo. Não é o uso esperado, mas nada pode quebrar |

A janela abre com 1280 × 860. O zoom do navegador (`Ctrl +` e `Ctrl −`) funciona em tudo, porque os tamanhos são em `rem`.

---

## 4. Endereços das telas

O Edge em modo app não mostra a barra de endereço, mas cada tela tem endereço próprio. Isso faz o **voltar** (`Alt+←`) funcionar, permite reabrir a tela exata e manter o "continuar de onde parei".

| Endereço | Tela | Etapa |
|---|---|---|
| `/` | Biblioteca | 1 |
| `/boas-vindas` | Primeira execução | 1 |
| `/nova/conto` e `/nova/conto/:id` | Novo conto (passo a passo); com o id, retoma um planejamento salvo no mesmo passo | 1 |
| `/nova/serie` e `/nova/serie/:id` | Nova série (passo a passo); com o id, retoma um planejamento salvo no mesmo passo | 3 |
| `/historia/:id` | Visão geral da história | 1 |
| `/historia/:id/escolhas` | Escolhas do planejamento | 1 |
| `/historia/:id/capitulo/:n` | Escrita e leitura | 1 |
| `/historia/:id/capitulo/:n/versoes` | Versões do capítulo | 1 (lista), 4 (comparar) |
| `/historia/:id/biblia` | Bíblia | 2 |
| `/historia/:id/mapa` | Mapa de capítulos | 3 |
| `/historia/:id/continuidade` | Painel da história | 3 |
| `/personagens` e `/personagens/:id` | Galeria e ficha | 2 |
| `/historia/:id/elenco/:personagemId` | Ficha da cópia de um personagem nesta história | 2 |
| `/gosto` | Meu gosto | 1 |
| `/atividade` | Trabalhos em andamento e recentes | 1 |
| `/configuracoes/:aba` | Configurações | 1 |

---

## 5. Componentes

O sistema de design fica em `app/interface/src/componentes/`. Os componentes com comportamento complexo (diálogo, menu, abas, dica, aviso, alternador, seletor) usam **Radix** por baixo, que já cuida de teclado e leitor de tela. O visual é todo nosso.

| Componente | O que é | Detalhes |
|---|---|---|
| `Botao` | Botão | Tipos: **principal** (bordô; um por tela), **normal** (contorno), **discreto** (só texto), **perigo** (só para "Esvaziar a lixeira"). Altura 36 px; 44 px no "Continuar de onde parei". Ocupado: desabilitado, com o texto da ação em andamento ("Escrevendo…") |
| `BotaoIcone` | Botão só com ícone | Sempre com dica e `aria-label` |
| `MarcaDeOrigem` | A marca "Eu defini / A IA decide / A IA decidiu / Tanto faz / Em aberto" | Forma + texto, nunca só cor (seção 9.2) |
| `Opcoes` | Grupo de opções de escolha única ou múltipla | Botões que ficam bordôs quando escolhidos. Inclui "Outra…" para escrever do meu jeito e "Misto" quando o campo permite |
| `Escala` | Pouco ↔ muito | 5 pontos clicáveis (grupo de rádio), com os extremos escritos |
| `CampoDeTexto`, `AreaDeTexto` | Texto curto e longo | A área cresce com o texto. Rótulo sempre visível (nunca só o texto de exemplo) |
| `CampoDaHistoria` | Moldura de uma pergunta do planejamento | Rótulo, dica, marca de origem e as ações **Sugerir**, **Decide por mim** e **Tanto faz**. Desenhado a partir do catálogo de campos |
| `Sugestoes` | Painel flutuante com 3 sugestões da IA | Cada sugestão com uma frase de motivo, **Usar esta** e **Outras 3** |
| `Livro` | Cartão de história na estante | Capa colorida com lombada e **fita dourada cujo comprimento mostra o progresso**. Embaixo: título, tipo, situação e palavras |
| `PassoAPasso` | Etapas numeradas de um fluxo | Feito, atual e a fazer. Etapas já feitas são clicáveis |
| `BarraDeCenas` | Progresso da escrita em segmentos | Um segmento por cena: feita, atual (pulsando devagar) e a fazer |
| `BarraDeCota` | Uso de uma cota | Barra fina, porcentagem e horário de renovação |
| `SeletorDeIA` | Escolha da IA para uma ação | Agrupado por programa, com uma linha sobre cada IA, as cotas e a estimativa da ação |
| `Atividade` | Indicador no menu lateral | Trabalho atual, passo e tempo; estado "Precisa de você" |
| `CartaoDeDecisao` | Quando um trabalho para e precisa de escolha | Título, explicação e 2 a 4 botões (ex.: cota acabou) |
| `Faixa` | Mensagem no topo de uma tela | Para estados da tela: "Este capítulo está incompleto" |
| `Aviso` | Mensagem passageira no canto (toast) | 5 s; 10 s quando tem **Desfazer**. Lido pelo leitor de tela |
| `Dialogo` | Janela modal | Usada pouco: só para o que não tem volta |
| `PainelLateral` | Painel à direita | Resumo, Raio-x, Revisão, Versões. Vira gaveta em janela estreita |
| `Leitor` | O texto do capítulo | Tipografia de livro, capitular, ornamentos, posição de leitura |
| `Editor` | O mesmo texto, editável | TipTap com só o que a prosa usa: parágrafo, itálico e mudança de cena |
| `TextoAoVivo` | O texto chegando da IA | Cursor, rolagem que acompanha, junta os trechos por quadro (seção 8.3) |
| `Vazio` | Tela ou lista sem conteúdo | Uma frase que explica + a ação principal |
| `Esqueleto` | Espaço reservado enquanto carrega | Só aparece se a espera passar de 300 ms |
| `BuscaRapida` | `Ctrl+K` | Procura histórias, capítulos, personagens e ações ("Novo conto", "Trocar tema") |
| `Atalho` | Tecla desenhada | `Ctrl K` |

---

## 6. Telas da Etapa 1

### 6.1 Boas-vindas (primeira execução)

Aparece uma vez, antes da Biblioteca. Quatro passos curtos; cada um pode ser revisto depois em Configurações.

```
┌──────────────────────────────────────────────────────────────────────┐
│                              (chama)                                 │
│                  Boas-vindas ao Gerador de Contos                    │
│    Aqui você planeja contos e séries do seu jeito, e a IA escreve    │
│    seguindo o seu gosto. Tudo fica guardado neste computador.        │
│                                                                      │
│    1. IAs     2. Seu gosto     3. Aparência     4. Privacidade       │
│    ──────────────────────────────────────────────────────────────    │
│    Claude, pelo plano Pro                                            │
│      Encontrado, versão 2.1.346. Login feito, usando o plano.   ✓    │
│    Antigravity                                                       │
│      Encontrado, versão 1.5.30. Login feito.                    ✓    │
│                                                                      │
│    Suas histórias ficam em                                           │
│      Documentos\Histórias - Gerador de Contos          [Mudar]       │
│                                                                      │
│                                    [Testar de novo]  [Continuar]     │
└──────────────────────────────────────────────────────────────────────┘
```

1. **IAs:** o app procura o `claude` e o `agy` e confere o login. Para cada problema, uma explicação de como resolver ("Abra o Terminal e digite `claude`, depois siga o login"). Dá para seguir com uma IA só.
2. **Seu gosto:** "Encontrei o seu guia de preferências (30 mil caracteres). Ele vai junto em toda escrita." **[Usar este guia]** ou **[Começar sem guia]**.
3. **Aparência:** tema escuro ou claro, com uma prévia de um parágrafo, e o tamanho da letra.
4. **Privacidade:** o aviso da seção 15 de [04_ia.md](04_ia.md) em três frases. **[Entendi]**.

No fim: **[Começar meu primeiro conto]** (principal) ou **[Ir para a Biblioteca]**.

### 6.2 Biblioteca

**Tarefa principal:** voltar para a história que estou lendo, ou começar uma nova.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Biblioteca                                       [Buscar  Ctrl K]    │
│                                                                      │
│ ┌──────────────────────────────────────────────────────────────────┐ │
│ │ Continuar de onde parei                                          │ │
│ │ O lado esquerdo, capítulo 7                                      │ │
│ │ "…e guardou o copo vazio no bolso do casaco."                    │ │
│ │ Lido até a metade, ontem às 23:10          [Continuar lendo]     │ │
│ └──────────────────────────────────────────────────────────────────┘ │
│ [Novo conto]   [Nova série]                                          │
│                                                                      │
│ Minhas histórias                          4 histórias, 61 mil palavras│
│ [Todas ▾]  [Gênero ▾]                          Ordenar: [Recentes ▾]  │
│ ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌ ─ ─ ─┐                     │
│ │O lado│▌ │Vidro │  │Casa  │  │Noite │     +                          │
│ │esquer│▌ │      │  │      │  │      │   Nova                         │
│ │do    │  │      │  │      │  │      │  história                      │
│ └──────┘  └──────┘  └──────┘  └──────┘  └ ─ ─ ─┘                     │
│ O lado     Vidro      Casa das   Noite                               │
│ esquerdo   Conto,     Série,     Conto,                              │
│ Série,     pronto     planejando escrevendo                          │
│ 7 de 20                                                              │
└──────────────────────────────────────────────────────────────────────┘
```

- **Continuar de onde parei** mostra a última frase lida e abre o capítulo na posição exata. Não aparece se ainda não li nada.
- **Estante:** capas em grade, da mais recente para a mais antiga. A **fita dourada** desce conforme o progresso (capítulos escritos ÷ planejados; num conto, cheia quando pronto).
- **Situação** em palavras: Planejando, Bíblia pronta, Escrevendo, Pausada, Pronta (conto) ou Concluída (série). Com um trabalho rodando, a capa mostra "Escrevendo…" e a fita pulsa devagar.
- **Filtros** (Etapa 1: situação e tipo; depois: gênero e personagem) e **Arquivadas** como filtro.
- **Menu da história** (botão `⋯` ou clique direito): Abrir, Renomear, Trocar a cor da capa, Duplicar, Exportar, Arquivar, Mover para a lixeira.
- **Nova série** só aparece a partir da Etapa 3.
- **Vazio:** "Sua estante está vazia. Comece por um conto: você escreve uma ideia de duas linhas e a IA cuida do resto." **[Novo conto]**.

### 6.3 Novo conto (passo a passo)

Cinco passos. O progresso fica salvo a cada mudança: fechar e voltar retoma no mesmo passo. **Decide o resto por mim** (no topo, em todos os passos) marca tudo o que falta como "A IA decide" e pula para o Resumo.

```
Novo conto                                          [Decide o resto por mim]
1. Premissa ── 2. Personagens ── 3. Escolhas ── 4. Tamanho e IA ── 5. Resumo
```

**Passo 1: Premissa**

```
┌──────────────────────────────────────────────────────────────────────┐
│ Sobre o que é o seu conto?                                           │
│ ┌──────────────────────────────────────────────────────────────────┐ │
│ │ Dois colegas de faculdade que só se falam por causa de um        │ │
│ │ trabalho em dupla. Ela é gótica e irônica; ele…                  │ │
│ └──────────────────────────────────────────────────────────────────┘ │
│ Duas ou três frases bastam. Personagens e clima vêm depois.          │
│                                                                      │
│ Sem ideia?  [Me dá ideias]                                           │
│                                                                      │
│ Título (opcional)  [_____________]  A IA sugere um depois, se vazio  │
│                                                      [Personagens]   │
└──────────────────────────────────────────────────────────────────────┘
```

**Me dá ideias** traz 3 premissas (título, duas frases e o gancho) a partir do meu gosto. **Usar esta** preenche o campo, e dá para editar.

**Passo 2: Personagens** (forma simples da Etapa 1)

- Lista de personagens com **nome** e **descrição curta** ("Isadora, 22, gótica, irônica, apegada a quem ama").
- **[Adicionar personagem]** e a opção **A IA cria os personagens que faltarem**.
- Na Etapa 2, este passo ganha **Escolher da galeria** e **Criar ficha completa**.

**Passo 3: Escolhas**

```
┌───────────────────────────────────────────────┬──────────────────────┐
│ Atmosfera                         (Eu defini) │ Até agora            │
│ O clima que atravessa o conto.                │                      │
│ [Melancólica] [Sombria] [Aconchegante]        │ Atmosfera            │
│ [Tensa] [Misto] [Outra…]                      │ Melancólica (Eu)     │
│ Sugerir   Decide por mim   Tanto faz          │                      │
│ ───────────────────────────────────────────── │ Ritmo do romance     │
│ Ritmo do romance                (A IA decide) │ A IA decide          │
│ Quanto tempo até eles admitirem o que sentem. │                      │
│ [Slow burn] [Rápido] [Complicado]             │ Final                │
│ [Vai e volta] [Outra…]                        │ Em aberto            │
│ Sugerir   Decide por mim   Tanto faz          │                      │
│ ───────────────────────────────────────────── │ ──────────────────── │
│ Final                            (Em aberto)  │ (Eu defini)          │
│ Pode ficar em aberto e ser decidido depois.   │ (A IA decide)        │
│ …                                             │ (Em aberto)          │
└───────────────────────────────────────────────┴──────────────────────┘
[Voltar]                                          [Tamanho e IA]
```

- Campos do conto básico: gênero, atmosfera, onde e quando, ponto de vista, tempo verbal, ritmo do romance, ciúme, tipo de conflito e final ([03_dados.md](03_dados.md), seção 5.2).
- Todo campo começa em **A IA decide**, menos os que podem ficar para depois (o final), que começam **Em aberto** e têm a ação **Deixar em aberto** (D35). Escolher uma opção troca para **Eu defini**. Clicar na marca volta para **A IA decide**.
- **Sugerir:** 3 opções com motivo, num painel flutuante. **Decide por mim:** a IA escolhe agora e a marca vira **A IA decidiu**, com o motivo na dica. **Tanto faz:** a escolha fica livre para a IA resolver durante a escrita.
- O painel **Até agora** resume tudo e fica parado na tela enquanto a lista rola.

**Passo 4: Tamanho e IA**

```
┌──────────────────────────────────────────────────────────────────────┐
│ Tamanho                                                              │
│ ( ) Curto          1.500 a 2.000 palavras       cerca de 1 min       │
│ ( ) Normal         2.500 a 4.000 palavras       cerca de 3 min       │
│ ( ) Longo          5.000 a 6.000 palavras       cerca de 5 min       │
│ (•) Gigante        8.000 a 10.000 palavras      cerca de 8 min       │
│ ( ) Personalizado  [______] palavras                                 │
│                                                                      │
│ Quem escreve                                                         │
│ [Claude Sonnet ▾]    Este conto deve usar cerca de 8% da cota de 5 h │
│                      do Claude. Você está em 34%.                    │
│                                                    [Ver o resumo]    │
└──────────────────────────────────────────────────────────────────────┘
```

As estimativas vêm do histórico de uso ([04_ia.md](04_ia.md), seção 11.1). Se a estimativa passar de 100% da cota, aparece o aviso em `--alerta` com a sugestão de outra IA ou de um tamanho menor.

**Passo 5: Resumo**

Ao entrar, se houver campos em "A IA decide" sem valor, o app roda **Decide por mim** para todos de uma vez ("A IA está decidindo 4 escolhas…", cerca de 10 segundos) e mostra o resultado.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Resumo do conto                                                      │
│ ┌──────────────────────────────┬──────────────────────────────────┐  │
│ │ O que você definiu           │ O que a IA decidiu               │  │
│ │ Atmosfera: melancólica       │ Ritmo do romance: slow burn      │  │
│ │ Ciúme: misto                 │   Combina com dois colegas que   │  │
│ │ Personagens: Isadora, Caio   │   só se falam por obrigação.     │  │
│ │                              │   [Trocar]                       │  │
│ └──────────────────────────────┴──────────────────────────────────┘  │
│ Fica livre para a IA: humor.  Em aberto: final.                      │
│ Gigante, cerca de 9.000 palavras, com Claude Sonnet.                 │
│                                                                      │
│ [Ver o plano de cenas antes]                     [Escrever o conto]  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Escrever o conto** abre a tela de escrita já escrevendo (marco 1.5; até lá o Resumo termina em **Guardar e ir para a Biblioteca**).
- **Ver o plano de cenas antes** gera o plano e mostra a lista de cenas (objetivo, lugar, o que muda entre eles). Dá para editar o texto de cada cena, **Refazer o plano** ou **Aprovar e escrever**.

### 6.4 Visão geral da história

A "casa" de cada história. **Tarefa principal:** o próximo passo natural (escrever, continuar lendo, escrever o próximo capítulo).

```
┌──────────────────────────────────────────────────────────────────────┐
│ O lado esquerdo                                                [⋯]   │
│ Conto, romance gótico. Criado em 12 de dezembro.                     │
│                                                                      │
│ Premissa                                                             │
│ Dois colegas de faculdade que só se falam por causa de um trabalho…  │
│ [Ver e mudar as escolhas]                                            │
│                                                                      │
│ Capítulos                                                            │
│  1  O que ela não disse      8.940 palavras   Pronto        [Ler]    │
│                                                                      │
│                                                  [Continuar lendo]   │
└──────────────────────────────────────────────────────────────────────┘
```

- Etapa 2 acrescenta o cartão da **Bíblia** ("Aprovada, versão 3") e o **Elenco**.
- Etapa 3 acrescenta **Mapa** e **Continuidade**, e na série a lista mostra também os capítulos planejados ainda não escritos.
- Menu `⋯`: Renomear, Trocar a cor da capa, Duplicar, Exportar, Transformar em série (Etapa 3), Arquivar, Mover para a lixeira.

### 6.5 Escrita e leitura

A tela mais importante do app. Tem cinco estados.

**a) Antes de escrever** (capítulo ainda sem texto)

```
┌──────────────────────────────────────────────────────────────────────┐
│ Capítulo 2                                                           │
│ Plano de cenas                                [Refazer o plano]      │
│  1. Na biblioteca, ela devolve o caderno sem dizer nada…             │
│  2. …                                                                │
│                                                                      │
│ Neste capítulo eu quero… (opcional)                                  │
│ [quero uma cena dela chorando sozinha                            ]   │
│                                                                      │
│ Tamanho: Normal ▾      Quem escreve: Claude Sonnet ▾                 │
│ Cerca de 2 min e 3% da cota de 5 h.                                  │
│                                                 [Escrever capítulo]  │
└──────────────────────────────────────────────────────────────────────┘
```

**b) Escrevendo**

```
┌──────────────────────────────────────────────────────────────────────┐
│ Escrevendo o capítulo 7   ▰▰▱▱▱▱▱▱  Cena 3 de 8   2:14  Claude Sonnet │
│                                              [Pausar]  [Cancelar]    │
├──────────────────────────────────────────────────────────────────────┤
│                           Capítulo 7                                 │
│                      O que ela não disse                             │
│                                                                      │
│      Isadora não olhou para ele quando a sala começou a esvaziar.    │
│      Guardou o caderno devagar, como quem dobra uma carta▌           │
│                                                                      │
│                                          [Acompanhar o texto]        │
└──────────────────────────────────────────────────────────────────────┘
```

- A barra fica presa no topo enquanto escreve. Antes de cada cena, aparece "Planejando a cena…" por alguns segundos.
- **Pausar** termina a cena atual e para. **Cancelar** para na hora e pergunta: "Guardar o texto até aqui?" **[Guardar]** (padrão) **[Descartar]**.
- Posso sair da tela, ler outra história ou fechar a janela: a escrita continua.

**c) Lendo**

```
┌──────────────────────────────────────────────────────────────────────┐
│ O lado esquerdo › Capítulo 7        [Índice] [Aa] [Editar] [Versões] │
├──────────────────────────────────────────────────────────────────────┤
│                           Capítulo 7                                 │
│                      O que ela não disse                             │
│                          ──── ◇ ────                                 │
│      ┌─┐                                                             │
│      │I│ sadora não olhou para ele quando a sala começou a           │
│      └─┘ esvaziar. Guardou o caderno devagar…                        │
│          — Sem açúcar? — perguntou, sem se virar.                    │
│                              ◇                                       │
│      …                                                               │
│      ──────────────────────────────────────────────────────────      │
│      8.940 palavras, 8 cenas. Escrito por Claude Sonnet, ontem.      │
│                                                                      │
│      [Próximo capítulo]   [Refazer]   [Copiar]   [Exportar]          │
│                                                                      │
│      Mudar algo                                                      │
│      [ela devia estar mais magoada na cena do corredor     ] [Mudar] │
│      Ajustes rápidos:  Mais diálogo  Mais emoção  Mais romance       │
│                        Mais tensão  Mais leve  Mais longo  Mais curto│
│                                                                      │
│      O que achou?  [Gostei]  [Não gostei]   Comentário (opcional)    │
└──────────────────────────────────────────────────────────────────────┘
```

- **Barra de cima:** caminho (história › capítulo), **Índice** (gaveta com todos os capítulos, situação e palavras), **Aa** (tamanho da letra, largura da coluna, fonte e tema), **Editar**, **Versões** e menu `⋯` (Exportar este capítulo, Ver o pedido enviado à IA, com o modo de depuração ligado).
- **Ações ao fim do capítulo**, onde o olho chega depois de ler. Num conto, **Próximo capítulo** não aparece (a ação principal vira **Exportar**). Na série (Etapa 3), é a ação principal.
- **Mudar algo:** escrevo o pedido e envio com o botão ou `Ctrl+Enter`. As cenas afetadas são reescritas ao vivo, destacadas; as outras ficam iguais. No fim, aviso: "Versão 3 criada." **[Ver a anterior]** **[Desfazer]**.
- **Ajustes rápidos** funcionam igual, com a instrução pronta ([04_ia.md](04_ia.md), seção 11.6).
- **Refazer** abre um painel pequeno: "Escrever de novo a partir do mesmo plano." Instrução opcional e a caixa **Fazer também um plano novo**. **[Refazer capítulo]**.
- **Posição de leitura** guardada sozinha enquanto rolo, para o "continuar de onde parei".
- Teclas `←` e `→` levam ao capítulo anterior e ao próximo (fora do modo de edição).

**d) Editando**

- **Editar** (ou tecla `E`) transforma o texto em editável, sem mudar o visual. Uma faixa discreta no topo diz "Editando. Salvo sozinho." e o botão **Concluir** (ou `Esc`) volta à leitura.
- Só o que a prosa usa: parágrafo, itálico (`Ctrl+I`) e mudança de cena (digitar `***` numa linha vazia vira o ornamento).
- Versão de segurança antes da primeira edição depois de uma ação da IA ([03_dados.md](03_dados.md), seção 5.3).

**e) Incompleto**

```
┌──────────────────────────────────────────────────────────────────────┐
│ Este capítulo parou na cena 5 de 8: a cota do Claude acabou.         │
│ O texto até aqui está salvo.                            [Continuar]  │
└──────────────────────────────────────────────────────────────────────┘
```

A faixa aparece no topo do capítulo. **Continuar** retoma do ponto exato, sem recapitular.

**Quando a cota acaba no meio** (`CartaoDeDecisao`, na barra de escrita e na Atividade):

```
┌ A cota do Claude (plano Pro) acabou ─────────────────────────────────┐
│ O texto até a cena 5 está salvo. A cota renova às 18h40.             │
│ [Continuar com Claude pelo Antigravity]   [Continuar com Gemini]     │
│ [Esperar e continuar sozinho às 18h40]    [Parar aqui]               │
└──────────────────────────────────────────────────────────────────────┘
```

**Painéis da Etapa 3 nesta tela:** **Raio-x** (marcas no texto: sublinhado ondulado em `--alerta` para repetições, pontilhado para vícios; a lista fica no painel à direita) e **Revisão** (avisos da IA com o trecho citado, a sugestão, **Aplicar** e **Ignorar**; clicar num aviso rola até o trecho).

**Como ficou no marco 3.6:**
- Botão **Raio-x e revisão** (com contagem de avisos abertos) na barra superior da leitura abre o painel lateral direito (`PainelDeRevisao.tsx`), com duas abas navegáveis por setas (**Raio-x** e **Revisão**).
- Na aba **Raio-x**: ritmo (palavras, % em diálogo, médias e barras por cena), frases repetidas (incluindo as do capítulo anterior), gestos repetidos, vícios das regras ativas, nomes suspeitos e palavras em excesso (clicáveis para destacar e percorrer no texto).
- Na aba **Revisão**: seletor de IA, **Revisar com a IA** / **Revisar de novo**, **Aplicar todos (N)** quando há 2+ aplicáveis, filtros (`Abertos`, `Ignorados`, `Aplicados`), clique no trecho para rolar até a marcação no `Leitor` (sublinhado ondulado `--erro` para gravidade alta e `--alerta` para média/baixa), **Aplicar** (só quando o trecho ocorre exatamente uma vez no texto) e **Ignorar** (persistido). Aplicar gera uma única versão `revisao_aplicada` com faixa de **Desfazer**.
- Em Configurações › Escrita, entrou o alternador **Revisão automática**.

### 6.6 Versões do capítulo

- **Etapa 1:** lista das versões (número, data, motivo em palavras, IA e palavras), com **Ler** e **Usar esta versão**.
- **Etapa 4:** **Comparar** duas versões lado a lado, parágrafo por parágrafo, com o que mudou destacado (fundo bordô bem leve no que saiu, dourado leve no que entrou; e o texto "removido" e "acrescentado" para leitores de tela).
- **Como ficou (marco 4.1):** botão **Comparar com a atual** em cada versão; a comparação usa a largura toda, com um seletor de versão em cada coluna, resumo da quantidade de parágrafos que mudaram, entraram ou saíram, e **Usar a versão N** em cada coluna. O que saiu vai riscado e o que entrou sublinhado, além do fundo. Abaixo de 760 px as colunas empilham.

### 6.7 Meu gosto

Abas: **Guia**, **Regras rápidas** e, na Etapa 4, **Avaliações**.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Meu gosto                                                            │
│ [Guia]  [Regras rápidas]                                             │
│ ┌───────────────────┬──────────────────────────────────────────────┐ │
│ │ Seções            │ ## 3. Romance e relacionamentos              │ │
│ │ 1. O que eu gosto │ Gosto de romances que demoram a acontecer…   │ │
│ │ 2. Personagens    │                                              │ │
│ │ 3. Romance      ● │                                              │ │
│ │ …                 │                                              │ │
│ └───────────────────┴──────────────────────────────────────────────┘ │
│ 30 mil caracteres. Vai junto em toda escrita.             Salvo      │
└──────────────────────────────────────────────────────────────────────┘
```

- **Guia:** editor de texto com o índice das seções à esquerda. Salva sozinho. Mostra o tamanho e avisa se passar de 60 mil caracteres (fica pesado para os pedidos).
- **Regras rápidas:** lista com alternador **Ativa**, tipo (**Fazer** ou **Evitar**), texto e de onde veio (Eu, Aprendida, Sugestão inicial). **[Nova regra]**. Filtro por tipo. Mover para a lixeira com Desfazer.
- **Vazio das regras:** "Regras rápidas são lembretes curtos que vão junto em toda escrita, como 'nunca descrever roupa em lista'." **[Nova regra]**.

### 6.8 Atividade

```
┌──────────────────────────────────────────────────────────────────────┐
│ Atividade                                                            │
│ Agora                                                                │
│  Escrevendo O lado esquerdo, capítulo 7                              │
│  Cena 3 de 8, 2 min, Claude Sonnet        [Abrir] [Pausar] [Cancelar]│
│ Precisa de você                                                      │
│  Vidro, capítulo 5: a cota do Claude acabou                [Decidir] │
│ Recentes                                                             │
│  Capítulo 6 de O lado esquerdo, 8.120 palavras, 4 min, ontem  [Abrir]│
└──────────────────────────────────────────────────────────────────────┘
```

Mostra os trabalhos dos últimos 30 dias. **Vazio:** "Nada sendo escrito agora."

### 6.9 Configurações

Abas à esquerda: **Aparência**, **IAs**, **Escrita**, **Dados**, **Avançado** e **Sobre**.

| Aba | Conteúdo |
|---|---|
| Aparência | Tema (escuro, claro, seguir o Windows), tamanho da letra de leitura (com prévia), largura da coluna, fonte de leitura (serifada ou sem serifa) |
| IAs | Cartão por programa (encontrado, versão, login, usando o plano), cotas com renovação, **[Testar IAs]**, **[Atualizar cota do Claude]**; IA e esforço de cada tipo de tarefa; o que fazer quando a cota acabar; **Apagar as conversas que o Antigravity guarda** (alternador) |
| Escrita | Tamanho padrão, revisão automática (Etapa 3), usar as avaliações nos pedidos (Etapa 4) |
| Dados | Pasta das histórias (com **Abrir no Explorador**), cópias de segurança (lista, **Fazer cópia agora**, restaurar na Etapa 4), **Lixeira** (lista com **Restaurar** e **Esvaziar a lixeira**) |
| Avançado | Modo de depuração, mostrar todos os modelos do Antigravity, abrir a pasta de registros |
| Sobre | Versão do app, aviso de privacidade, atalhos de teclado |

Tudo salva na hora, sem botão **Salvar**.

---

## 7. Telas das Etapas 2 a 4

Desenho resumido. Cada uma ganha o seu detalhamento visual no começo do marco correspondente ([06_roteiro.md](06_roteiro.md)), seguindo este documento.

### 7.1 Personagens (Etapa 2)

**Galeria:** grade de **fichas**, como cartões de catálogo de biblioteca: nome em IM Fell, idade, papel, a frase-resumo e as histórias em que aparece. No lugar de foto, as iniciais num selo na cor da primeira história. Filtros por papel. **[Novo personagem]** abre a escolha entre **Eu preencho**, **Com ajuda da IA** e **A IA cria**.

**Ficha:** índice das partes à esquerda (Básico, Aparência, Personalidade, Voz, Interior, Gostos e rotina, Afeto, Relações) e o formulário à direita, rolando. Todo campo tem marca de origem, **Sugerir** e **Decide por mim**. **Testar a voz** abre um painel com três falas (irritado, com carinho, com ciúme), cada uma com **Guardar como exemplo de fala**. Na ficha de uma história, aparece também a parte **Nesta história** (estado emocional, o que sabe, o que esconde).

**Como ficou no marco 2.1:**
- Campo vazio não tem marca; com valor, mostra **Eu defini** ou **A IA decidiu** (o que a IA preencheu fica marcado até eu revisar: mudar o campo, usar uma sugestão ou clicar na marca). A ficha mostra "A IA preencheu N campos" com **Marcar tudo como revisado**. Não há **Tanto faz** nem **Em aberto** na ficha (D56).
- **Novo personagem** é um diálogo com os três jeitos; **Inspirado em mim** fica dentro de **Eu preencho** e tira os botões de IA da ficha (D59). Nos jeitos com IA, o personagem só é gravado quando a ficha chega (D62).
- Relações: nome (de outro personagem da galeria ou escrito), tipo e uma frase, sem IA (D61).
- **Usar numa história** (na ficha da galeria) e **Adicionar da galeria** (seção **Elenco** da visão geral da história) fazem a cópia; a cópia abre em `/historia/:id/elenco/:personagemId`, com a parte **Nesta história** e **Tirar da história** (D60).

### 7.2 Planejamento completo (Etapa 2) e nova série (Etapa 3)

**Etapa 2:** o passo a passo do conto ganha, logo no início, a escolha entre **Rápido** (premissa, tamanho e a IA decide o resto) e **Completo**, com as rodadas **Conceito** → **Elenco** → **Dinâmica** → **Tom** → **Acontecimentos** → **Final** → **Resumo** → **Mini bíblia**. Na rodada de Tom, cada escala é um `Escala` com a frase do que significa cada ponta.

**Como ficou no marco 2.3:**
- O ritmo é escolhido no passo Premissa (**Completo** ou **Rápido**), e a barra de passos mostra 9 ou 3 passos. A premissa é um passo próprio antes da rodada Conceito; **Tamanho e IA** vem depois do Final; a Mini bíblia entra no marco 2.5 (D67).
- Cada rodada de perguntas (Conceito, Dinâmica, Tom, Final) usa o mesmo desenho do antigo passo Escolhas, com o painel **Até agora** agrupado por rodada. Na rodada Tom, cada escala mostra a frase de cada ponta (D68).
- Elenco com **Escolher da galeria**, **Criar personagem novo**, **Só um nome e uma descrição** e **A IA cria os coadjuvantes que faltarem** (D70). Acontecimentos com descrição, **Começo/Meio/Fim**, **Sugerir acontecimentos**, **Aceitar** e **Descartar** (D69).

**Como ficou no marco 2.5:**
- A barra de passos agora inclui **Mini bíblia** no fim dos dois ritmos (10 passos no Completo e 4 no Rápido). No Resumo, **Mini bíblia** é a ação principal, mas **Ver o plano de cenas antes** e **Escrever o conto** continuam disponíveis para quem quiser pular (D74).
- O passo **Mini bíblia** reutiliza o mesmo painel da tela da bíblia (5 seções curtas, edição com salvamento automático, travas, refazer seção, aprovação e versões) e termina em **Aprovar e escrever** (ou **Escrever o conto** quando já aprovada).

**Etapa 3:** **Nova série** usa as mesmas rodadas, com um passo **Formato** no começo (número de capítulos e tamanho) e o **Mapa de capítulos** depois da bíblia.

**Como ficou no marco 3.1:**
- `/nova/serie` e `/nova/serie/:id` reaproveitam o assistente de `NovoConto` com `tipo="serie"`. O passo **Formato** entra logo depois da premissa (substituindo o passo **Tamanho e IA**): atalhos de `6`, `10`, `20` e `30` capítulos, número personalizado (2 a 100), **A IA sugere** (`sugerir_numero_de_capitulos`), tamanho padrão, exceções de **Tamanho diferente por capítulo** e seletor de IA de escrita (D76, D77).
- Na rodada **Acontecimentos** de uma série, cada item pode cair em **Capítulo específico** (1 até N), além de Começo, Meio e Fim.
- No **Resumo**, a série mostra o formato e as exceções de tamanho (com **Trocar** voltando para **Formato**). O passo final é a **Bíblia** completa (12 seções), com **Aprovar bíblia**, que aprova e leva à visão geral da história até o **Mapa de capítulos** chegar no marco 3.2 (D78).

### 7.3 Bíblia (Etapa 2)

```
┌──────────────────────────────────────────────────────────────────────┐
│ Bíblia de O lado esquerdo       Versão 3, não aprovada   [Aprovar]   │
│ ┌──────────────┬───────────────────────────────────────────────────┐ │
│ │ Identidade   │ Personagens                        [Refazer seção] │ │
│ │ Premissa     │ ┌───────────────────────────────────────────────┐ │ │
│ │ Sinopse      │ │ Isadora Vasconcelos, 22                       │ │ │
│ │ Personagens ●│ │ Gótica, irônica, apegada a quem ama…          │ │ │
│ │ Dinâmica     │ │ (Eu defini)                         [Travar]  │ │ │
│ │ …            │ └───────────────────────────────────────────────┘ │ │
│ └──────────────┴───────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

Índice das seções à esquerda; cada item com marca de origem e **Travar**; clicar no texto edita. **Refazer seção** pede uma instrução opcional e preserva os itens travados. Depois de aprovar, qualquer mudança mostra a faixa "A bíblia mudou desde a aprovação. A escrita continua usando a versão aprovada." **[Aprovar de novo]**.

### 7.4 Mapa de capítulos (Etapa 3)

Lista vertical de cartões de capítulo (número, título provisório, objetivo, avanço emocional, como termina, tamanho e situação). Arrastar para reordenar, com alternativa pelo teclado (**Mover para cima/baixo** no menu do cartão). **Juntar com o próximo**, **Dividir**, **Refazer este capítulo**. No topo, uma **linha do tempo** horizontal com os grandes acontecimentos marcados. **Mudar o número de capítulos** mostra antes o que vai mudar.

### 7.5 Painel da história: continuidade (Etapa 3)

Abas: **Relações** (um pequeno gráfico por par de personagens, com proximidade, confiança e tensão ao longo dos capítulos; seguir o skill de visualização de dados ao construir), **Quem sabe o quê** (tabela de fatos por personagem: sabe, suspeita, acredita errado, não sabe), **Pontas soltas**, **Fatos fixos** (com **Novo fato**) e **Registros** (um por capítulo, editáveis).

**Como ficou no marco 3.5:**
- `/historia/:id/continuidade` traz barra de resumo fixa no topo (`Até o capítulo N`, `Período atual`, `Próximo passo`) e as 5 abas com navegação por setas (`Relações`, `Quem sabe o quê`, `Pontas soltas`, `Fatos fixos`, `Registros`), com atalhos na Visão geral, Busca rápida (`Ctrl+K`) e rodapé do Índice de capítulos.
- **Relações:** filtro por personagem e grade de cartões (`GraficoDeRelacao.tsx`) com indicador do estado atual (`Próximos e confiantes`, `Próximos, mas tensos`, `Tensos`, `Afastados`, `Próximos`, `Em equilíbrio`), gráfico SVG próprio com traço e marcador distintos por métrica, seleção por capítulo para ver a nota e botão **Ver valores em tabela**.
- **Quem sabe o quê:** tabela de fatos com os 4 estados (`Sabe`, `Suspeita`, `Acredita errado` exibindo a crença, `Não sabe`) com ícone e texto, seguida dos cartões de **Situação dos personagens**.
- **Pontas soltas:** filtros **Abertas** / **Resolvidas** / **Todas** e atalho **Ver capítulo N** direto para o registro correspondente. **Fatos fixos** ganhou filtro por tipo.

### 7.6 Etapa 4

- **Menu de seleção** no texto: selecionar um trecho mostra uma barrinha flutuante: **Reescrever**, **Alongar**, **Encurtar**, **Mudar o tom**, **Mudar esta fala**.
- **Como ficou no marco 4.2:** a barrinha aparece sobre a seleção (acima, ou abaixo se não houver espaço), só na leitura de um capítulo pronto. **Mudar o tom** e **Mudar esta fala** abrem uma pergunta no próprio menu (tom com cinco sugestões). Enquanto a IA escreve, uma faixa diz "Reescrevendo o trecho…"; ao terminar, a faixa **Versão N criada** traz **Ver a anterior** e **Desfazer**. `Esc` fecha, `Alt+T` leva o foco ao menu.
- **Guardar como preferência?** depois de um "Mudar algo": um aviso com **[Guardar]** **[Agora não]**, mostrando a regra proposta para eu editar.
- **Como ficou no marco 4.3:** a faixa aparece no topo do capítulo quando o Mudar algo termina, com o que pedi, **Tipo** (Fazer/Evitar) e a regra em campos editáveis; **Guardar** leva a regra a Meu gosto (aviso com **Ver**) e **Agora não** encerra a pergunta. Meu gosto ganhou a aba **Avaliações** (resumo, filtro por nota, cada capítulo com nota, comentário, data e **Abrir**) e o alternador **Usar meus comentários nos pedidos à IA**.
- **Modo surpresa:** acontecimentos ocultos aparecem na bíblia como "Uma surpresa planejada para o capítulo 9", sem o conteúdo.
- **Como ficou no marco 4.4:** no passo Acontecimentos, a seção **Modo surpresa** tem **Planejar surpresas** (ou **Planejar mais**), a lista "Uma surpresa planejada para o capítulo N" (num conto, "para o começo/meio/fim do conto") com **Tirar**, e nada do conteúdo. O Resumo só conta quantas são. Na bíblia, a seção **Surpresas** mostra o mesmo até o capítulo ser escrito; depois mostra o que era, com "Revelada no capítulo N".
- **Exportar:** diálogo com o que exportar (história inteira, capítulos, bíblia) e o formato (texto, Markdown, documento do Word, PDF, e-book).
- **Como ficou no marco 4.5:** o diálogo tem **O que exportar** (a história inteira ou o conto; **Alguns capítulos**, com a lista para marcar; **Só a bíblia**; e o alternador "Incluir a bíblia no fim do arquivo"), **Formato** (Word, PDF, e-book, Markdown, texto, com uma frase sobre cada um) e **Exportar** / **Cancelar**. Enquanto gera, o botão diz "Gerando o arquivo…"; ao terminar, o diálogo fecha e um aviso diz o nome do arquivo (na pasta de downloads). Abre pelo menu `⋯` da história (**Exportar…**) e pelo botão **Exportar** do fim do capítulo (**Word, PDF, e-book…**, com aquele capítulo já marcado).

---

## 8. Padrões de interação

### 8.1 Salvamento

- Tudo salva sozinho: 800 ms depois de parar de digitar e ao sair do campo.
- Indicador discreto perto do título: "Salvando…" e depois "Salvo".
- Se falhar: faixa "Não consegui salvar. Tentando de novo…" e o texto fica guardado na memória da janela até salvar.
- **Duas janelas editando a mesma coisa:** o servidor recusa a gravação baseada numa versão antiga e a tela mostra "Este capítulo mudou em outra janela." **[Recarregar]**.

### 8.2 Ações de IA

- Todo botão de IA diz na dica qual IA vai usar ("Usa Claude Haiku").
- **Tarefas rápidas** (Sugerir, Decide por mim, Me dá ideias): o resultado aparece no lugar, em segundos, com o estado "A IA está pensando…" no próprio componente.
- **Tarefas longas** (escrever, mudar algo, bíblia): viram trabalho na Atividade, com texto ao vivo, e mostram a estimativa antes.
- Toda ação de IA sobre algo que já existe cria versão nova e oferece **Desfazer**.

### 8.3 Texto ao vivo

- Os trechos chegam muitas vezes por segundo; a tela junta tudo e atualiza uma vez por quadro.
- **Rolagem:** acompanha o texto enquanto estou no fim da página. Se eu subir para reler, para de acompanhar e aparece **Acompanhar o texto**.
- **Leitor de tela:** não lê palavra por palavra. Anuncia o início de cada cena ("Cena 3 de 8") e o fim ("Capítulo pronto, 8.940 palavras").

### 8.4 Avisos e notificações

- **Avisos no canto** (toasts) para resultados e para **Desfazer**. Um de cada vez; o novo substitui o antigo.
- **Notificação do Windows** quando um trabalho termina com a janela fora de foco. A permissão é pedida na primeira escrita longa, com a explicação "Quer um aviso quando o capítulo ficar pronto, mesmo com a janela minimizada?", e não na abertura do app.
- O título da janela vira "✓ Capítulo pronto" até eu voltar.

### 8.5 Erros

- Mensagem = **o que aconteceu** + **o que fazer**, com botões para resolver.
- Nada de código de erro ou texto técnico na frente; um **Detalhes** recolhido mostra o técnico, com **Copiar**.
- Exemplos na seção 9.4.

### 8.6 Confirmações

- **Desfazer no lugar de "tem certeza?"** em quase tudo: mover para a lixeira, apagar regra, aplicar revisão.
- Diálogo de confirmação **só** para o que não tem volta: **Esvaziar a lixeira** e **Restaurar uma cópia de segurança**. O botão do diálogo repete a ação ("Esvaziar a lixeira"), nunca "OK".

### 8.7 Formulários e foco

- Rótulo sempre visível; dica embaixo; erro escrito embaixo do campo, ligado a ele para o leitor de tela.
- Ao trocar de tela, o foco vai para o título da tela. Ao fechar um diálogo ou painel, volta para o botão que o abriu.

### 8.8 Carregamento

- Leituras locais são quase instantâneas: nada de esqueleto antes de 300 ms.
- Telas pesadas (editor, comparação de versões) carregam o código só quando abertas.

---

## 9. Textos da interface

Todos os textos ficam em `app/interface/src/textos/pt-BR.ts`, num lugar só, para manter as palavras iguais em todo o app.

### 9.1 Tom

- Direto, verbos simples, frases curtas. Falar com **você**.
- Caixa normal em tudo ("Novo conto"). Sem exclamações, sem "Ops!", sem pedir desculpas.
- **Linguagem neutra** ao falar com quem usa: "Boas-vindas", "Tudo pronto", em vez de adjetivos com gênero.
- Botões dizem exatamente o que acontece ("Escrever capítulo", "Mover para a lixeira"). O aviso repete a mesma palavra ("Movida para a lixeira").
- Números como no Brasil: "8.940 palavras", "cerca de 4 min", "34%". Datas relativas: "hoje às 23:10", "ontem", "12 de dezembro".

### 9.2 Glossário

| Na tela | Não usar | Significa |
|---|---|---|
| História | fic, projeto, obra | Um conto ou uma série |
| Conto / Série | conto único (só nos documentos) | Os dois tipos de história |
| Capítulo | parte, episódio | — |
| Cena | seção, bloco | Trecho entre mudanças de cena |
| Escrever | gerar, criar | A IA produzir um texto ("Escrever capítulo", "Escrevendo…") |
| Refazer | regenerar | Escrever de novo do zero |
| Mudar algo | editar com IA | Pedido livre de mudança |
| Ajustes rápidos | predefinições | Os sete botões de ajuste |
| Continuar | retomar | Completar um capítulo incompleto |
| Versão | revisão, histórico | Cada estado guardado de um capítulo ou da bíblia |
| Escolhas | parâmetros, configurações | As respostas do planejamento |
| Eu defini | definido pelo usuário | Marca de origem: eu escolhi (texto e contorno dourados, ponto cheio) |
| A IA decide | automático | Marca de origem: a IA vai escolher (texto suave, contorno simples, ponto cheio) |
| A IA decidiu | — | Marca de origem: a IA escolheu (como a anterior, com o motivo na dica) |
| Tanto faz | livre, aleatório | A IA resolve durante a escrita, caso a caso (contorno simples, sem ponto) |
| Em aberto | pendente, indefinido | Decidir depois (contorno tracejado, ponto vazio) |
| Decide por mim | gerar automaticamente | A IA escolhe agora |
| Sugerir | — | A IA dá 3 opções |
| Travar / Destravar | bloquear, fixar | A IA nunca muda o item travado |
| Aprovar | confirmar, validar | A bíblia passa a valer para a escrita |
| IA | modelo, provedor, LLM | Na tela, pelo nome: "Claude Sonnet", "Gemini Carbon" |
| Cota | limite, créditos, tokens | O quanto do plano já foi usado |
| Atividade | fila, jobs, trabalhos | O que está sendo escrito e o histórico |
| Lixeira / Mover para a lixeira | excluir, apagar | Remover com volta |
| Cópia de segurança | backup | — |
| Raio-x do texto | análise, lint | A checagem local, sem IA |
| Revisão | correção | A releitura feita pela IA |

### 9.3 Telas vazias

| Onde | Texto | Ação |
|---|---|---|
| Biblioteca | Sua estante está vazia. Comece por um conto: você escreve uma ideia de duas linhas e a IA cuida do resto. | Novo conto |
| Capítulos de uma série | Nenhum capítulo escrito ainda. O primeiro segue o mapa. | Escrever o capítulo 1 |
| Regras rápidas | Regras rápidas são lembretes curtos que vão junto em toda escrita. | Nova regra |
| Lixeira | A lixeira está vazia. O que você mover para cá pode ser restaurado. | — |
| Atividade | Nada sendo escrito agora. | — |
| Galeria (Etapa 2) | Personagens criados aqui podem entrar em qualquer história. | Novo personagem |
| Busca sem resultado | Nada encontrado para "vidro". | Limpar a busca |

### 9.4 Mensagens de erro e de estado

| Situação | Mensagem | Ações |
|---|---|---|
| Claude não encontrado | Não encontrei o Claude neste computador. Instale pelo site da Anthropic ou indique onde ele está. | Indicar o caminho, Testar de novo |
| Sem login | O Claude está sem login. Abra o Terminal, digite `claude` e entre na sua conta. | Testar de novo |
| Usando chave de API | O Claude está configurado com uma chave de API, e esse uso seria cobrado à parte. Remova a variável ANTHROPIC_API_KEY do Windows e teste de novo. | Como remover, Testar de novo |
| Cota acabou | A cota do Claude (plano Pro) acabou. Renova às 18h40. O texto até aqui está salvo. | Trocar de IA, Esperar e continuar sozinho, Parar aqui |
| Demorou demais | A IA parou de responder no meio da cena 4. O texto até aqui está salvo. | Continuar |
| Texto cortado | O capítulo terminou antes do previsto (5.100 de 9.000 palavras). | Continuar, Deixar assim |
| Formato inválido | A IA respondeu num formato que eu não consegui ler. Tentei de novo uma vez. | Tentar de novo, Usar outra IA |
| Recusa | A IA não quis escrever este trecho e disse: "…". Tente reformular o pedido. | Mudar o pedido |
| Não salvou | Não consegui salvar. Tentando de novo… | — |
| Ao abrir, havia escrita interrompida | O capítulo 7 parou quando o app foi fechado. O texto até a cena 5 está salvo. | Continuar |
| Concluído com a janela fechada | Enquanto você estava fora: o capítulo 7 ficou pronto (8.940 palavras). | Ler agora |

---

## 10. Acessibilidade

Meta: **WCAG 2.2 nível AA**.

### 10.1 Contraste (medido)

| Texto | Escuro (fundo / superfície / superfície 2) | Claro (fundo / superfície / superfície 2) |
|---|---|---|
| `--tinta` | 13,4 / 12,1 / 10,7 | 12,0 / 13,5 / 10,6 |
| `--tinta-suave` | 6,5 / 5,9 / 5,2 | 5,8 / 6,5 / 5,1 (com `#5f5549`) |
| `--bordo-texto` | 6,1 / 5,5 / 4,9 | 6,4 / 7,2 / 5,6 |
| `--dourado-texto` | 8,0 / 7,3 / 6,4 | 5,5 / 6,2 / 4,9 (com `#70551c`) |
| `--sucesso` | 7,3 / 6,6 / 5,8 | 5,6 / 6,3 / 4,9 (com `#466036`) |
| `--alerta` | 7,8 / 7,1 / 6,2 | 5,5 / 6,2 / 4,8 (com `#755410`) |
| `--erro` | 6,0 / 5,5 / 4,8 | 6,4 / 7,2 / 5,6 |
| Texto sobre o bordô | 6,6 (5,3 com o mouse em cima) | 7,0 (5,8 com o mouse em cima) |

Todas as combinações passam de 4,5. Uma ferramenta de teste confere o contraste dos tokens a cada `npm run verificar`, para nenhuma mudança de cor quebrar isso.

### 10.2 Regras

- **Teclado:** tudo alcançável com `Tab`, na ordem visual. Contorno de foco de 2 px em `--foco`, afastado 2 px, sempre visível ao navegar pelo teclado.
- **Alvos de clique** com pelo menos 24 × 24 px (os botões têm 36 px de altura).
- **Cor nunca sozinha:** marcas de origem têm texto e forma; barras de cota têm porcentagem; erros têm ícone e texto.
- **Estrutura:** `lang="pt-BR"`, um `h1` por tela, regiões (`nav`, `main`, `aside`), listas de verdade, tabelas de verdade.
- **Avisos falados:** estado da escrita e avisos em regiões `aria-live` educadas, sem interromper.
- **Zoom** até 200% sem cortar nada; **reduzir movimento** respeitado (seção 2.4).
- **Teste com o Narrador do Windows** nos fluxos principais ao fim de cada etapa.

---

## 11. Atalhos de teclado

| Atalho | Ação |
|---|---|
| `Ctrl+K` | Busca rápida (histórias, capítulos, personagens e ações) |
| `Ctrl+N` | Novo conto |
| `Ctrl+Shift+L` | Trocar entre tema escuro e claro |
| `Ctrl+,` | Configurações |
| `Alt+←` / `Alt+→` | Voltar / avançar |
| `←` / `→` (lendo) | Capítulo anterior / próximo |
| `E` (lendo) | Editar o capítulo |
| `Esc` | Concluir a edição, fechar painel ou diálogo |
| `Ctrl+Enter` | Enviar o "Mudar algo" ou o campo de pedido aberto |
| `Ctrl+I` (editando) | Itálico |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer / refazer na edição |
| `?` | Mostrar os atalhos |

Os atalhos de uma letra só funcionam fora de campos de texto.

---

## 12. O que muda em relação ao protótipo

1. **Menu:** "Conto único" e "Escrita e leitura" saem do menu geral. **Novo conto** vira botão (e `Ctrl+N`) e a escrita fica dentro de cada história. Itens de etapas futuras deixam de aparecer desabilitados.
2. **Cores:** entram as cores de estado (sucesso, alerta, erro). Os ajustes de contraste do tema claro já foram aplicados ao protótipo.
3. **Fontes locais** (`@fontsource`), sem depender do Google Fonts.
4. **"Decidir o resto por mim"** passa a **"Decide o resto por mim"**, igual ao documento de produto.
5. **Cota:** as barras mostram o quanto foi **usado** e o horário de renovação.
6. **Atividade** no menu lateral quando algo está sendo escrito.
7. **Ajustes rápidos:** os sete (o protótipo mostra cinco).
8. **"Continuar daqui"** vira **Continuar** e só aparece em capítulo incompleto.
9. **Mudar algo** tem um rótulo visível acima do campo, além do texto de exemplo.

---

## 13. Organização técnica do front-end

- **Pastas:** `estilo/` (tokens, temas, base, tipografia), `componentes/`, `telas/` (uma pasta por tela, com seus componentes próprios), `dados/` (cliente da API, consultas, eventos), `textos/`, `utilidades/`.
- **Cliente da API:** um `fetch` que acrescenta a chave de segurança (lida da página), interpreta o formato de erro e usa os tipos de `compartilhado/api.ts`.
- **Dados:** TanStack Query, com uma chave por recurso (`['historias']`, `['historia', id]`, `['capitulo', id, n]`…). O evento `dados-alterados` do canal geral recarrega só a chave afetada, e assim várias janelas ficam iguais.
- **Escrita ao vivo:** um gancho `useTrabalho(id)` abre o canal do trabalho, guarda o texto fora do estado do React e desenha uma vez por quadro.
- **Estado:** o endereço guarda a navegação (tela, passo, painel aberto). O resto é estado local dos componentes, mais um contexto para tema e configuração. Sem biblioteca extra de estado.
- **Estilo:** CSS Modules por componente, só com tokens. Uma regra do Stylelint proíbe cores escritas direto fora de `tokens.css`.
- **Editor:** TipTap com conversão própria de e para Markdown (parágrafo, itálico, `* * *`), preservando os travessões.
- **Testes:** Testing Library para os estados de cada componente (vazio, carregando, erro, cheio) e Playwright para os fluxos, com o provedor falso.

---

## 14. Checagem de design ao fechar cada marco

- [ ] Captura de tela de cada tela nova nos dois temas, olhada com calma.
- [ ] Fluxo inteiro só com o teclado.
- [ ] Zoom de 200% e janela estreita (900 px) sem quebrar.
- [ ] "Reduzir movimento" ligado.
- [ ] Estados vazio, carregando, erro e cheio vistos de verdade.
- [ ] Textos conferidos com o glossário (seção 9.2).
- [ ] Um único botão principal por tela.
