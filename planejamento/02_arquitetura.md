# 02. Arquitetura: como o app funciona por dentro

> Responde: quais peças existem, como elas conversam, como o app abre e fecha, como as gerações rodam e como tudo fica seguro.
> Os dados estão em [03_dados.md](03_dados.md), a integração com as IAs em [04_ia.md](04_ia.md) e a interface em [05_interface.md](05_interface.md).

---

## 1. Visão geral

O app tem três peças que rodam no PC e dois programas de IA que ele chama:

```
 ┌───────────────────────┐
 │ Atalho na área de      │  clique
 │ trabalho / menu Iniciar│────────┐
 └───────────────────────┘        ▼
                     ┌──────────────────────────┐
                     │ LANÇADOR  (Gerador de     │  .exe minúsculo, sem janela
                     │ Contos.exe)               │
                     └───────┬──────────┬────────┘
             liga, se preciso│          │ abre a janela
                             ▼          ▼
 ┌──────────────────────────────┐   ┌───────────────────────────────┐
 │ SERVIDOR LOCAL (Node)        │◄──┤ JANELA (Edge em modo app)     │
 │ 127.0.0.1:4317               │──►│ a interface em React          │
 │                              │   └───────────────────────────────┘
 │  rotas da API  ── eventos ao vivo (SSE)
 │  domínio: histórias, bíblia, capítulos, continuidade, personagens
 │  armazém: lê e grava a pasta de dados
 │  fila de trabalhos: gerações, uma longa por vez
 │  pedidos: monta o texto enviado à IA
 │  provedores de IA ─────────┬─────────────┬──────────────┐
 └────────────────────────────┼─────────────┼──────────────┼┘
                              ▼             ▼              ▼
                        claude.exe      agy.exe     provedor falso
                       (plano Pro)   (Antigravity)  (só em testes)
```

Princípios que guiam a arquitetura:

1. **A história mora no PC, não na IA.** Cada chamada à IA é independente e leva tudo o que ela precisa saber. Por isso dá para trocar de IA a qualquer momento.
2. **O servidor é o único que escreve nos arquivos.** A interface só pede. Assim não há dois lugares mexendo nos mesmos dados.
3. **Gerações sobrevivem à janela.** Fechar a janela não interrompe nada. O texto vai sendo salvo enquanto chega.
4. **Nada depende de internet**, exceto as próprias IAs. Fontes, ícones e bibliotecas ficam dentro do app.
5. **Uso diário e desenvolvimento separados.** O app que eu uso roda de uma cópia publicada, com a minha pasta de histórias real. O desenvolvimento usa outra cópia e uma pasta de dados de teste.

---

## 2. Tecnologias

| Parte | Escolha | Por quê |
|---|---|---|
| Linguagem | **TypeScript** (modo estrito) em tudo | Um só idioma de programação no app inteiro. Os tipos pegam erros antes de rodar |
| Ambiente | **Node.js 24** (já instalado) | Roda o servidor e as ferramentas de construção |
| Servidor | **Fastify** | Leve, rápido, com bom suporte a validação |
| Validação | **zod** | Confere tudo o que entra: pedidos da interface, arquivos lidos do disco, respostas das IAs |
| Modelos de pedido | **Handlebars** (`.hbs`) | Texto dos pedidos em arquivos separados, fáceis de ajustar sem mexer no código |
| Interface | **React 19 + Vite** | Padrão maduro, rápido para desenvolver |
| Rotas da interface | **React Router** | Cada tela tem endereço próprio (voltar, recarregar e "continuar de onde parei" funcionam) |
| Dados na interface | **TanStack Query** | Cache, recarregamento e sincronização com os eventos ao vivo |
| Componentes acessíveis | **Radix UI** (sem estilo) | Diálogos, menus, abas, dicas e avisos com teclado e leitor de tela corretos |
| Estilo | **CSS Modules + variáveis CSS** (tokens) | Visual próprio, sem kit pronto. Ver [05_interface.md](05_interface.md) |
| Editor de texto | **TipTap** | Leitura e edição do capítulo. Na Etapa 4, também o menu de seleção ("reescrever este trecho") |
| Ícones | **Lucide** | Traço fino, combina com o estilo livro |
| Fontes | **@fontsource**: IM Fell English, Alegreya, Alegreya Sans | Ficam dentro do app e funcionam sem internet |
| Testes | **Vitest**, **Testing Library**, **Playwright** (usando o Edge já instalado) | Testes de lógica, de componentes e de fluxos completos |
| Empacotamento do servidor | **esbuild** | Gera um arquivo único. O app publicado não precisa de `node_modules` |
| Lançador | **C#**, compilado com o `csc.exe` que já vem no Windows | Gera um `.exe` sem janela de terminal. Ver seção 4.1 |

Não usar: banco de dados (SQLite etc.), Electron, Tailwind, nem bibliotecas nativas que precisem de compilação.

---

## 3. Organização do projeto

```
GeradorDeContos/                       repositório git (só local)
├─ CLAUDE.md                           instruções para as sessões de desenvolvimento
├─ LEIA-ME.md                          por onde começar
├─ guia_de_preferencias_para_fics.md   o meu gosto (é copiado para os dados na 1ª execução)
├─ planejamento/                       estes documentos
├─ prototipo/                          protótipo visual (referência)
├─ package.json                        área de trabalho npm + scripts
├─ app/
│  ├─ compartilhado/                   usado pelo servidor e pela interface
│  │  └─ src/
│  │     ├─ esquemas/                  esquemas zod = tipos de todos os dados
│  │     ├─ campos.ts                  catálogo das perguntas do planejamento
│  │     ├─ tamanhos.ts                curto, normal, longo, gigante
│  │     ├─ modelos.ts                 catálogo das opções de IA
│  │     └─ api.ts                     tipos de cada rota (pedido e resposta)
│  ├─ servidor/
│  │  └─ src/
│  │     ├─ principal.ts               inicialização e desligamento
│  │     ├─ armazem/                   arquivos, gravação segura, migrações, travas
│  │     ├─ dominio/                   historias, capitulos, biblia, mapa,
│  │     │                             continuidade, personagens, gosto, lixeira
│  │     ├─ ia/                        provedor.ts, claude.ts, agy.ts, falso.ts,
│  │     │                             processo.ts, cota.ts, catalogo.ts,
│  │     │                             posprocessamento.ts
│  │     ├─ pedidos/                   montador.ts, orcamento.ts,
│  │     │  └─ modelos/                um .hbs por tarefa de IA
│  │     ├─ trabalhos/                 fila.ts, executor.ts, eventos.ts
│  │     │  └─ receitas/               gerarCapitulo.ts, mudarAlgo.ts, ...
│  │     ├─ analise/                   contagem.ts, raioX.ts (sem IA)
│  │     ├─ exportacao/                md, txt, docx, pdf, epub
│  │     ├─ backup/
│  │     ├─ registros/                 log do servidor e registro de uso
│  │     └─ rotas/                     uma pasta por recurso da API
│  ├─ interface/
│  │  └─ src/
│  │     ├─ principal.tsx
│  │     ├─ rotas.tsx
│  │     ├─ estilo/                    tokens.css, temas.css, base.css, tipografia.css
│  │     ├─ componentes/               o sistema de design (ver 05_interface)
│  │     ├─ telas/                     uma pasta por tela
│  │     ├─ dados/                     cliente da API, consultas, eventos ao vivo
│  │     ├─ textos/pt-BR.ts            todos os textos da interface
│  │     └─ utilidades/
│  └─ lancador/
│     ├─ lancador.cs
│     ├─ icone.ico
│     └─ compilar.ps1
├─ testes/                             testes de fluxo completo (Playwright)
├─ .dados-dev/                         dados de TESTE (fora do git)
└─ publicado/                          a versão em uso (fora do git)
   ├─ Gerador de Contos.exe
   ├─ servidor.mjs
   ├─ interface/                       arquivos estáticos
   ├─ guia-inicial.md                  cópia do guia, usada na primeira execução
   ├─ local.json                       onde fica a pasta de dados real
   └─ .servidor.json                   porta do servidor ligado
```

**Nomes no código:** termos do domínio em português, sem acento (`historia`, `capitulo`, `biblia`, `gerarCapitulo`), para o código conversar com estes documentos. Termos técnicos seguem o costume (`useQuery`, `props`, `schema`).

**A pasta de dados real fica fora do projeto:** `Documentos\Histórias - Gerador de Contos\`. Assim nenhum comando de desenvolvimento (como limpar a pasta do projeto) consegue apagar as minhas histórias.

---

## 4. Ciclo de vida

### 4.1 Lançador

Um programa C# de cerca de 150 linhas, compilado com o compilador que já vem no Windows (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`) com `/target:winexe`. Por isso não abre nenhuma janela de terminal. Também não usa VBScript, que a Microsoft está tirando do Windows.

Passo a passo ao clicar no atalho:

1. Lê `publicado\.servidor.json` (porta atual), ou usa 4317.
2. Pergunta `GET /api/saude`. Se responder `{"app":"gerador-de-contos","publicado":true}` (um `npm run dev` não conta, D51), o servidor já está ligado: vai para o passo 5.
3. Liga o servidor: `node publicado\servidor.mjs`, escondido (`CreateNoWindow`), com a saída indo para o log.
4. Espera até 15 segundos pela resposta do `/api/saude`.
5. Abre a janela: `msedge.exe --app=http://127.0.0.1:4317/ --user-data-dir="%LOCALAPPDATA%\Gerador de Contos\edge" --no-first-run --no-default-browser-check --window-size=1280,860`. O **perfil próprio** deixa a janela livre das extensões do meu Edge e guarda as permissões do app (notificações) à parte. Se não achar o Edge, abre no navegador padrão.
6. Se algo falhar, mostra uma caixa de mensagem clara: "Não encontrei o Node.js. Instale pelo site nodejs.org e tente de novo." Os detalhes ficam no log.

Observação: o compilador do Windows aceita C# 5, então o código não pode usar recursos novos da linguagem, como `$"texto {variavel}"`.

O script `npm run atalhos` cria o atalho na área de trabalho e no menu Iniciar, com ícone.

> Na sessão de desenvolvimento, o atalho do menu Iniciar deve ser criado pelo **terminal do próprio usuário** (painel Terminal do app do Claude). Pastas criadas dentro de `%APPDATA%` pelas ferramentas internas do Claude podem ficar invisíveis fora dele.

### 4.2 Servidor: inicialização

1. Lê `local.json` para saber a pasta de dados. Se a pasta não existir, cria e marca **primeira execução**.
2. Cria a **trava**: um arquivo `.trava` com o número do processo. Se outro servidor vivo já usa a mesma pasta, encerra.
3. **Migrações:** se algum arquivo estiver num formato antigo, faz uma cópia de segurança e atualiza.
4. **Cópia de segurança diária:** se a última tiver mais de 24 horas.
5. **Trabalhos interrompidos:** os que estavam "rodando" passam para "interrompido", com o texto parcial preservado.
6. Detecta `claude` e `agy` em segundo plano (versão, login), sem atrasar a abertura.
7. Abre a porta em `127.0.0.1`, tentando de 4317 a 4327, e grava a porta em `.servidor.json`, na pasta do app (é onde o lançador procura).
8. Pronto: serve a interface e a API.

Meta: janela utilizável em **menos de 2 segundos** depois do clique.

### 4.3 Presença e desligamento automático

- Toda janela aberta mantém uma conexão de eventos com o servidor (`/api/eventos`). É assim que o servidor sabe que há alguém usando.
- Sem nenhuma janela e sem geração rodando, o servidor espera **5 minutos** e se desliga sozinho, gravando tudo antes.
- Com geração rodando, ele espera ela terminar e depois conta os 5 minutos.
- Várias janelas podem ficar abertas ao mesmo tempo e continuam sincronizadas, porque recebem os mesmos eventos (seção 7).

### 4.4 Avisos do sistema

- Quando um trabalho termina e a janela não está em foco: notificação do navegador ("Capítulo 7 pronto"), se eu tiver permitido, e o título da janela muda para "✓ Capítulo pronto".
- Se a janela estiver fechada, o resultado aparece ao abrir: "Enquanto você estava fora: capítulo 7 ficou pronto."

---

## 5. Módulos do servidor

| Módulo | Responsabilidade |
|---|---|
| `armazem` | Caminhos, leitura com validação, **gravação segura** (arquivo temporário e troca, com novas tentativas se o Windows estiver segurando o arquivo), fila de escrita por arquivo, migrações, travas |
| `dominio/historias` | Criar, listar, renomear, duplicar, arquivar, mandar para a lixeira, situação e progresso |
| `dominio/escolhas` | Ler e gravar as escolhas do planejamento, com origem de cada uma |
| `dominio/biblia` | Bíblia estruturada, versões, travas, aprovação, geração do `biblia.md` de leitura |
| `dominio/mapa` | Mapa de capítulos: editar, reordenar, juntar, dividir, replanejar |
| `dominio/capitulos` | Texto atual, versões, edição à mão, restaurar, avaliação, marcador de leitura |
| `dominio/continuidade` | Registros por capítulo e cálculo do estado atual da história |
| `dominio/personagens` | Galeria, cópia para uma história, estado do personagem na história |
| `dominio/gosto` | Guia, regras rápidas, avaliações |
| `dominio/lixeira` | Mover, restaurar, esvaziar |
| `ia` | Provedores, catálogo de modelos, cota, diagnóstico. Ver [04_ia.md](04_ia.md) |
| `pedidos` | Montar o texto de cada tarefa de IA dentro do orçamento de tamanho |
| `trabalhos` | Fila, execução passo a passo, eventos ao vivo, pausa, cancelamento, recuperação |
| `analise` | Contagem de palavras e o **Raio-x do texto** (repetições, vícios, nomes suspeitos), sem IA |
| `exportacao` | Gerar `.md`, `.txt`, `.docx`, `.pdf` e `.epub` |
| `backup` | Cópia diária, cópia manual, restaurar |
| `registros` | Log do servidor e registro de uso das IAs (tokens, tempo, cota) |

---

## 6. API

Toda a comunicação é HTTP com JSON em `http://127.0.0.1:<porta>/api/...`. Os pedidos e as respostas são validados com os esquemas de `compartilhado`.

**Formato de erro, sempre o mesmo:**
```json
{ "erro": { "codigo": "COTA_ESGOTADA", "mensagem": "A cota do Claude acabou. Renova às 18h40.",
            "acoes": ["trocar_ia", "esperar"] } }
```

**Gravações concorrentes:** quem grava um texto (capítulo, guia, bíblia) envia a versão em que se baseou. Se o arquivo mudou nesse meio-tempo, por exemplo em outra janela, a resposta é `409` com o código `CONFLITO`, e a tela oferece recarregar.

### 6.1 Rotas

| Recurso | Rotas | Etapa |
|---|---|---|
| Saúde | `GET /api/saude` (sem chave; usada pelo lançador) | 1 |
| Eventos | `GET /api/eventos` (SSE: presença e avisos gerais) | 1 |
| Configuração | `GET/PATCH /api/config` | 1 |
| Primeira execução | `GET /api/boas-vindas`, `POST /api/boas-vindas/concluir` com `{ usarGuia }` (copia o guia, traz as regras sugeridas e grava `boasVindasConcluidaEm`) | 1 |
| Meu gosto | `GET/PUT /api/gosto/guia` (o `PUT` leva a `versao` lida; `409` se outra janela mudou), `GET/POST/PATCH/DELETE /api/gosto/regras[/:id]`, `POST /api/gosto/regras/:id/restaurar` (Desfazer) | 1 |
| Histórias | `GET/POST /api/historias`, `GET/PATCH /api/historias/:id` (também arquiva e troca a cor), `POST .../renomear`, `.../duplicar`, `.../lixeira` | 1 |
| Escolhas | `GET/PATCH /api/historias/:id/escolhas` | 1 |
| Plano de cenas | `GET/PUT /api/historias/:id/capitulos/:n/plano` | 1 |
| Capítulos | `GET /api/historias/:id/capitulos`, `GET/PUT .../capitulos/:n` (texto), `PATCH .../capitulos/:n` (título, avaliação, marcador) | 1 |
| Versões | `GET .../capitulos/:n/versoes`, `GET .../versoes/:v`, `POST .../versoes/:v/restaurar` | 1 (restaurar), 4 (comparar) |
| Tarefas de IA | `POST /api/tarefas` com `{ tarefa, historiaId?, capitulo?, parametros }` → `{ trabalhoId }` | 1 |
| Trabalhos | `GET /api/trabalhos`, `GET /api/trabalhos/:id`, `GET /api/trabalhos/:id/eventos` (SSE), `POST .../pausar`, `.../continuar`, `.../cancelar`, `.../decidir` | 1 |
| IAs | `GET /api/ia` (programas, modelos, cota), `POST /api/ia/testar`, `POST /api/ia/cota/atualizar` | 1 |
| Análise e revisão | `GET .../capitulos/:n/raio-x`, `POST .../capitulos/:n/revisar`, `POST .../capitulos/:n/revisao/aplicar`, `POST .../capitulos/:n/revisao/:avisoId/ignorar` | 3 |
| Exportar | `POST /api/exportar` com `{ historiaId, capitulos?, biblia?, formato }` (`docx`, `pdf`, `epub`, `md`, `txt`); devolve o arquivo, sem gravar nada (D113 a D115). Os botões rápidos de `.md` e `.txt` de um capítulo continuam na janela (D49) | 4 (feito no 4.5) |
| Dados e lixeira | `GET /api/dados` (pasta, cópias, lixeira), `POST /api/dados/copias`, `POST /api/dados/abrir`, `POST /api/lixeira/:id/restaurar`, `DELETE /api/lixeira` (esvaziar) | 1 |
| Restaurar cópia | `POST /api/backups/:nome/restaurar` | 4 |
| Personagens | `GET/POST /api/personagens`, `GET/PATCH/DELETE /api/personagens/:id` (DELETE = para a lixeira), `GET/POST /api/historias/:id/elenco`, `GET/PATCH/DELETE /api/historias/:id/elenco/:personagemId` (a cópia de uma história; DELETE = tirar da história, para a lixeira) | 2 |
| Bíblia | `GET/PUT /api/historias/:id/biblia`, `PATCH .../biblia/itens/:item` (texto, trava), `POST .../biblia/aprovar`, `GET .../biblia/versoes` | 2 |
| Mapa | `GET/PUT /api/historias/:id/mapa`, `PATCH .../mapa/capitulos/:numero`, `POST .../mapa/gerar`, `.../mapa/capitulos/:numero/refazer`, `.../mapa/reordenar`, `.../juntar`, `.../dividir`, `GET .../mapa/versoes[/:v]`, `POST .../mapa/versoes/:v/restaurar`, `POST .../mapa/total`, `POST /api/historias/:id/transformar-em-serie` | 3 |
| Continuidade | `GET /api/historias/:id/continuidade`, `GET/PUT .../continuidade/:n`, `POST .../continuidade/:n/gerar`, `POST .../continuidade/desatualizados/confirmar`, `POST/PATCH/DELETE .../continuidade/fatos-manuais[/:fatoId]`, `GET .../continuidade/estado` | 3 |
| Uso | `GET /api/uso?de=&ate=` | 4 |

**Por que uma rota só para tarefas de IA:** toda ação de IA (gerar, mudar algo, sugerir, decidir por mim...) vira um **trabalho** na fila, com o mesmo acompanhamento ao vivo, a mesma pausa e o mesmo cancelamento. A lista de tarefas está em [04_ia.md](04_ia.md), seção 8.

---

## 7. Eventos ao vivo (SSE)

Usamos **SSE** (uma conexão que o servidor mantém aberta e por onde envia avisos) em vez de WebSocket. É mais simples, reconecta sozinho e basta, porque a conversa é quase toda do servidor para a tela.

**Canal geral** `/api/eventos` (um por janela):

| Evento | Quando | Efeito na tela |
|---|---|---|
| `ola` | ao conectar | recebe a versão do app e o estado da fila |
| `dados-alterados` `{tipo, id}` | qualquer gravação | a tela recarrega só aquele dado |
| `trabalho-atualizado` `{id, estado, passo, rotulo}` | mudança de estado | indicador de atividade no menu lateral |
| `trabalho-concluido` `{id, resumo}` | fim | aviso e notificação |
| `cota-atualizada` `{provedor, janelas}` | depois de cada chamada ou consulta | barras de cota |
| `ia-diagnostico` `{provedor, ok, problema?}` | detecção ao ligar | aviso se faltar programa ou login |

**Canal de um trabalho** `/api/trabalhos/:id/eventos`:

| Evento | Conteúdo |
|---|---|
| `retrato` | estado completo e todo o texto já recebido (enviado ao conectar ou reconectar) |
| `passo` | início de um passo: "Cena 3 de 8", IA e modelo |
| `trecho` | pedaço de texto novo |
| `pensando` | a IA está raciocinando (mostra "Planejando a cena…", sem o conteúdo) |
| `passo-concluido` | palavras do passo, tokens, tempo |
| `decisao-necessaria` | ex.: cota acabou, com as opções |
| `fim` / `erro` | resultado final |

Os trechos chegam muitas vezes por segundo. A tela junta tudo o que chegou e atualiza uma vez por quadro de animação, para não pesar.

---

## 8. Fila de trabalhos

### 8.1 Conceitos

- **Trabalho:** uma ação pedida por mim ("gerar o capítulo 7").
- **Receita:** a sequência de passos de cada tipo de trabalho. Exemplo, *gerar capítulo*: plano de cenas (se não houver) → cena 1 → … → cena N → registro de continuidade → revisão.
- **Passo:** uma chamada a uma IA.

### 8.2 Duas faixas

| Faixa | Para quê | Simultâneos |
|---|---|---|
| **Longa** | escrever, reescrever, bíblia, mapa, revisão | 1 |
| **Rápida** | sugerir, decidir por mim, ideias, títulos, testar a voz | 1 |

Assim eu posso pedir **Sugerir** num campo enquanto um capítulo gigante está sendo escrito. No máximo dois programas de IA rodam ao mesmo tempo, para não gastar cota em paralelo à toa.

### 8.3 Estados

```
na_fila ──► rodando ──► concluido
              │  ▲
     pausar   │  │ continuar
              ▼  │
            pausado
              │
rodando ──► aguardando_decisao  (ex.: cota acabou: trocar de IA, esperar ou cancelar)
rodando ──► falhou | cancelado
(ao ligar o servidor) rodando ──► interrompido ──► continuar
```

- **Pausar:** termina o passo atual e para antes do próximo.
- **Cancelar:** encerra o programa na hora (`taskkill /T /F`) e pergunta se quero guardar o texto até ali (o padrão é guardar). Guardado, o capítulo fica **incompleto** e pode ser continuado depois.
- **Continuar:** recomeça do primeiro passo não concluído. Um passo pela metade é retomado a partir do texto parcial, com a tarefa *continuar*.
- **Esperar a cota:** o trabalho fica agendado para quando a cota renovar e continua sozinho.

### 8.4 Persistência

- O trabalho é gravado em `trabalhos/<id>/trabalho.json` a cada mudança de estado.
- O texto de cada passo é gravado em `trabalhos/<id>/passo-NN.md` **a cada 2 segundos** enquanto chega. Se o PC desligar, perde no máximo 2 segundos.
- Só quando o trabalho termina o resultado vai para o lugar definitivo (uma nova versão do capítulo, por exemplo). Por isso um erro no meio nunca estraga o texto que já existia.
- Trabalhos concluídos ficam guardados por 30 dias para consulta e depois são apagados.

---

## 9. Segurança local

| Ameaça | Proteção |
|---|---|
| Alguém da rede acessar o app | O servidor escuta **só em 127.0.0.1** |
| Um site aberto no navegador mandar comandos ao app (e gastar a minha cota) | **Chave aleatória** criada a cada vez que o servidor liga, colocada na página do app (em um `<meta>`) e exigida em todo pedido, no cabeçalho `X-Chave`. Só os canais de eventos (SSE) levam a chave na URL (`?chave=`), porque o `EventSource` do navegador não aceita cabeçalhos; o log do servidor troca a chave por `***`. Um site de fora não consegue ler essa chave. O servidor também confere os cabeçalhos `Host` e `Origin` e não responde a pedidos de outras origens (sem CORS). `/api/saude` é a única rota de API sem chave |
| Truque de endereço (DNS rebinding) | Recusa qualquer `Host` diferente de `127.0.0.1:<porta>` ou `localhost:<porta>` |
| Texto malicioso virar comando | Os programas de IA são chamados com lista de argumentos, **nunca por meio do terminal** (`shell: false`). O texto do pedido vai pela entrada do programa, nunca na linha de comando |
| A IA mexer nos meus arquivos | Claude sem ferramentas (`--tools ""`); `agy` em `--sandbox`. Os dois rodam numa pasta vazia (`.ia/`) |
| Uso cobrado como API | O servidor apaga `ANTHROPIC_API_KEY` do ambiente dos programas, confere se o Claude informa `apiKeySource: "none"` e **nunca** usa `--bare` (esse modo só aceita chave de API) |
| Página do app carregar algo de fora | Política de segurança de conteúdo (CSP) só com `'self'`. Fontes e ícones são locais |
| Extensões do meu navegador lerem a página do app | A janela usa um perfil próprio do Edge, sem extensões |
| Login das IAs | O app nunca lê, copia ou guarda credenciais. Quem cuida do login são os programas oficiais |

---

## 10. Registros (logs) e diagnóstico

- `registros/servidor-AAAA-MM-DD.log`: início, erros, trabalhos e chamadas às IAs (sem o texto). Guarda 14 dias.
- `registros/uso-AAAA-MM.jsonl`: uma linha por chamada (tarefa, IA, modelo, tempo, tokens, cota antes e depois). É a base das **estimativas** ("este capítulo deve levar uns 4 minutos e 7% da cota") e do histórico de uso.
- **Modo de depuração** (Configurações › Avançado): grava também o pedido completo e a resposta bruta em `registros/pedidos/`. Fica desligado por padrão, por privacidade e espaço.
- Configurações › IAs › **Testar IAs**: mostra programa encontrado, versão, login, origem do login (plano e não chave de API) e um teste rápido opcional com tempo de resposta.

---

## 11. Desenvolvimento e uso diário

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor (recarrega sozinho) usando `.dados-dev/` + interface pelo Vite. Abre no navegador do Claude |
| `npm run verificar` | Checagem de tipos, lint e todos os testes. Precisa passar antes de qualquer publicação |
| `npm test` | Só os testes |
| `npm run e2e` | Fluxos completos no Edge, com o provedor falso |
| `npm run publicar` | `verificar` → constrói a interface → empacota o servidor → compila o lançador → copia tudo para `publicado/`, junto com o guia de preferências (`guia-inicial.md`) |
| `npm run atalhos` | Cria os atalhos da área de trabalho e do menu Iniciar |
| `npm run amostras` | Grava de novo as saídas reais do `claude` e do `agy`, usadas nos testes (gasta um pouco de cota). Usar depois de atualizações dos programas |

**Variáveis de ambiente do servidor** (usadas por `npm run dev` e pelos testes; o app publicado não precisa de nenhuma):

| Variável | Para quê |
|---|---|
| `GC_DADOS` | Pasta de dados. Sem ela: `.dados-dev` no desenvolvimento; no app publicado, `local.json` ou `Documentos\Histórias - Gerador de Contos`. No desenvolvimento, apontar para a pasta real é recusado |
| `GC_PORTA` | Porta fixa (padrão: a primeira livre de 4317 a 4327) |
| `GC_CHAVE` | Chave de segurança fixa. `npm run dev` cria uma por execução e passa para o servidor e para o Vite, que a escreve na página |
| `GC_INTERFACE` | Pasta da interface construída, para o servidor servir (no publicado é `interface/`, ao lado do servidor) |
| `GC_PASTA_DO_APP` | Onde ficam `.servidor.json` e `local.json` (padrão: a pasta de onde o servidor foi ligado) |
| `GC_DESLIGAMENTO_AUTOMATICO=0` | Desliga o desligamento sem janelas (o `npm run dev` usa) |
| `GC_DESLIGAR_APOS_MS` | Troca os 5 minutos de espera por outro tempo (só para testes) |

- O app em uso **só muda quando eu publico**. Um desenvolvimento pela metade não quebra o app do dia a dia.
- O número da versão do app (0.1, 0.2...) aparece em Configurações › Sobre. Cada publicação vira um ponto marcado no git (`v0.1`).
- Em desenvolvimento, o **provedor falso** fica disponível no seletor de IA, para testar tudo sem gastar cota.

---

## 12. Metas de desempenho

| Métrica | Meta |
|---|---|
| Do clique no atalho até a janela utilizável | < 2 s (servidor já ligado: < 1 s) |
| Abrir a Biblioteca com 100 histórias | < 300 ms |
| Abrir um capítulo gigante (9 mil palavras) | < 300 ms |
| Primeiro texto aparecendo depois de clicar em Gerar | o tempo da IA (+ < 200 ms do app) |
| Memória do servidor | < 150 MB |
| Gravação de cada pedaço do texto ao vivo | a cada 2 s, sem travar a tela |
