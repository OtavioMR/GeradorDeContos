# 06. Roteiro: em que ordem construir

> Responde: o que construir em cada sessão de desenvolvimento, quando cada parte está pronta e como conduzir cada sessão.
> Regra de ouro: **cada marco termina com algo que dá para ver funcionando**, testado e salvo no git.

---

## 1. Situação

| Marco | Nome | Situação |
|---|---|---|
| 1.1 | Fundação | Pronto (15/12/2026) |
| 1.2 | IA e fila de trabalhos | Pronto com ressalvas (15/12/2026): faltam as verificações 1 e 2 de 04_ia §16; ver 08 |
| 1.3 | Meu gosto e primeira execução | Pronto (15/12/2026) |
| 1.4 | Novo conto: planejamento | Pronto (15/12/2026) |
| 1.5 | Escrita e leitura | Pronto (16/12/2026) |
| 1.6 | Ajustes e versões | Pronto (16/12/2026) |
| 1.7 | Biblioteca, dados e publicação (**v0.1**) | Publicado em 16/12/2026; faltam as verificações à mão |
| 2.1 | Galeria e ficha de personagens | Pronto (19/12/2026) |
| 2.2 | Voz dos personagens | Pronto (19/12/2026) |
| 2.3 | Planejamento completo por rodadas | Pronto (19/12/2026) |
| 2.4 | Bíblia | Pronto (19/12/2026) |
| 2.5 | Mini bíblia no conto (**v0.2**) | Pronto (19/12/2026); publicação (`npm run publicar`) não rodada nesta sessão |
| 3.1 | Nova série | Pronto (19/12/2026) |
| 3.2 | Mapa de capítulos | Pronto (19/12/2026) |
| 3.3 | Escrita em série | Pronto (19/12/2026) |
| 3.4 | Continuidade | Pronto (19/12/2026) |
| 3.5 | Painel da história | Pronto (19/12/2026) |
| 3.6 | Raio-x e revisão automática | Pronto (19/12/2026) |
| 3.7 | Mudanças de rumo (**v0.3**) | Pronto com ressalvas (20/12/2026): falta experimentar as duas tarefas novas com uma IA de verdade |
| 4.1 | Comparar versões | Pronto (20/12/2026) |
| 4.2 | Ajustes num trecho | Pronto com ressalvas (20/12/2026): falta experimentar `reescrever_trecho` com uma IA de verdade |
| 4.3 | Aprender com o uso | Pronto com ressalvas (20/12/2026): falta experimentar `generalizar_preferencia` com uma IA de verdade |
| 4.4 | Modo surpresa | Pronto com ressalvas (20/12/2026): falta experimentar `planejar_surpresas` com uma IA de verdade |
| 4.5 | Exportação completa | Pronto com ressalvas (20/12/2026): falta abrir o `.docx` e o `.epub` no Word e num leitor de e-book de verdade |
| 4.6 e 4.7 | Refinamentos (**v1.0**) | A fazer |

Situações possíveis: **A fazer**, **Em andamento**, **Pronto**, **Pronto com ressalvas** (com a ressalva escrita ao lado).

---

## 2. Dependências

```
1.1 ──► 1.2 ──┬──► 1.3 ──┐
              └──► 1.4 ──┴──► 1.5 ──► 1.6 ──► 1.7  (v0.1: dá para usar)
                                                │
             ┌──────────────────────────────────┘
             ▼
            2.1 ──► 2.2
             │
             └──► 2.3 ──► 2.4 ──► 2.5  (v0.2)
                           │
                           ▼
            3.1 ──► 3.2 ──► 3.3 ──► 3.4 ──► 3.5
                     │               └────► 3.6
                     └──────────────────────► 3.7  (v0.3)

Etapa 4: 4.1, 4.2, 4.5 e 4.6 podem entrar a qualquer momento depois da v0.1;
4.3 depois de 1.6; 4.4 depois de 2.4 e 3.2.
```

---

## 3. Etapa 1: o essencial (conto único completo)

Ao fim da Etapa 1 eu já uso o app de verdade: crio contos, leio, ajusto e exporto, numa janela própria aberta pelo atalho.

### 1.1 Fundação

**O que entra**
- Repositório git, `.gitignore` (`node_modules`, `.dados-dev`, `publicado`, registros), área de trabalho npm com `app/compartilhado`, `app/servidor` e `app/interface`.
- TypeScript estrito, ESLint, Prettier, Stylelint e Vitest. Scripts `dev`, `verificar` e `test`.
- `compartilhado`: esquemas zod dos tipos da Etapa 1 ([03_dados.md](03_dados.md)), `campos.ts` (campos do conto básico), `tamanhos.ts`, `modelos.ts`.
- `armazem`: gravação segura com novas tentativas, leitura validada, fila de escrita por arquivo, trava da pasta, pasta de dados por variável de ambiente (`GC_DADOS`), `.dados-dev` no desenvolvimento.
- Servidor: Fastify em `127.0.0.1`, porta de 4317 a 4327, chave de segurança, conferência de `Host` e `Origin`, CSP, `/api/saude`, `/api/eventos` (evento `ola` e presença), desligamento automático.
- Interface: Vite, React, rotas, tokens, temas, fontes locais, menu lateral, troca de tema e Biblioteca vazia.

**Pronto quando**
- [x] `npm run dev` abre o app com o menu lateral e a Biblioteca vazia, nos dois temas, sem piscada ao abrir.
- [x] `npm run verificar` passa.
- [x] Testes do armazém passam, inclusive gravação interrompida no meio (o arquivo antigo continua inteiro) e arquivo travado pelo Windows (tenta de novo).
- [x] Um pedido sem a chave, ou com `Origin` de outro site, é recusado (teste automático).
- [x] O teste de contraste dos tokens passa.

**Como ficou (marco 1.1):** o botão **Novo conto** da Biblioteca vazia e a busca `Ctrl K` ainda não existem; chegam com os marcos 1.4 e 1.7. O menu só tem **Biblioteca** e a troca de tema, porque o resto de etapas futuras não aparece. `/api/config` (GET e PATCH) já existe, porque a troca de tema precisa guardar a escolha.

### 1.2 IA e fila de trabalhos

**O que entra**
- `ia/processo.ts` (rodar os programas, ler a saída em UTF-8 sem quebrar acentos, limites de tempo, cancelar com `taskkill`).
- Leitores das saídas do `claude` e do `agy`, testados com as saídas reais de [amostras/saidas_dos_programas/](amostras/saidas_dos_programas/) (copiadas para os testes do servidor), e `npm run amostras` para gravá-las de novo.
- Provedores `claude`, `agy` e `falso`; diagnóstico; cota (`rate_limit_event` e `agy usage`); catálogo de modelos; limpeza das conversas do `agy`.
- `trabalhos`: fila com duas faixas, execução passo a passo, texto salvo a cada 2 segundos, pausar, cancelar, continuar, recuperação de trabalhos interrompidos e eventos ao vivo.
- `pedidos`: montador (camadas 1 a 4 e 8 a 10 de [04_ia.md](04_ia.md), seção 9), orçamento simples, modelos `.hbs`, pós-processamento.
- Telas: Configurações › IAs (programas, cotas, **Testar IAs**) e Atividade (versão simples).
- **Verificações de [04_ia.md](04_ia.md), seção 16**, itens 2, 6, 7, 8, 9 e 10 (as técnicas). O item 1 é anotado na primeira vez em que a cota acabar de verdade.

**Pronto quando**
- [x] Com o provedor falso, um trabalho de teste mostra texto ao vivo, sobrevive a desligar o servidor no meio (vira "interrompido" e **Continuar** funciona) e **Cancelar** encerra o programa.
- [x] Com o `claude` de verdade, **Testar IAs** passa, mostra a cota e confirma `apiKeySource: "none"`.
- [x] Com o `agy` de verdade, **Testar IAs** passa, mostra as cotas e a conversa criada é apagada depois.
- [x] Os leitores têm testes com as saídas reais, incluindo um evento desconhecido (ignorado sem erro) e um acento dividido entre dois pedaços.
- [x] O resultado das verificações está anotado em [08_testes_realizados.md](08_testes_realizados.md).

### 1.3 Meu gosto e primeira execução

**O que entra**
- Tela de boas-vindas (IAs, guia, aparência, privacidade).
- Meu gosto: editor do guia com índice das seções e salvamento automático; regras rápidas com as sugestões iniciais.
- Configurações › Aparência.
- O guia e as regras ativas entram no montador de pedidos.

**Pronto quando**
- [x] Com uma pasta de dados nova, o app abre nas boas-vindas e termina na Biblioteca.
- [x] Editar o guia salva sozinho e sobrevive a fechar e abrir o app.
- [x] Desativar uma regra tira ela do pedido (teste do montador).

**Como ficou (marco 1.3):**
- Nas boas-vindas, o botão **[Mudar]** da pasta de histórias e o **[Começar meu primeiro conto]** do fim ainda não existem: chegam com os marcos 1.7 (Configurações › Dados) e 1.4 (Novo conto). Por ora o fim só oferece **[Ir para a Biblioteca]**. O passo das IAs mostra a pasta, e **Testar IAs** é o mesmo teste de Configurações › IAs (gasta um pouco de cota, só quando eu clico).
- O menu ganhou **Meu gosto** (logo abaixo de Biblioteca). Em Configurações, **Aparência** é a primeira aba e a que abre por padrão.
- Configurações › Aparência já grava tema, tamanho da letra, largura e fonte; largura e fonte só passam a valer no texto de leitura com o marco 1.5 (por ora aparecem na prévia).
- Regra apagada vai para `lixeira/regras/` e tem **Desfazer** (D32); o guia é gravado com conferência de versão (D33). Decisões D30 a D34 em [07](07_qualidade_e_riscos.md).

### 1.4 Novo conto: planejamento

**O que entra**
- Passo a passo de 5 passos ([05_interface.md](05_interface.md), seção 6.3), com o `CampoDaHistoria` desenhado a partir do catálogo.
- Tarefas `ideias_de_premissa`, `sugerir_opcoes`, `decidir_por_mim` e `sugerir_titulos`, com esquemas JSON.
- **Decide o resto por mim**, rascunho do passo a passo, estimativa de tempo e cota.
- Playwright e `npm run e2e`, com o primeiro fluxo completo (planejar um conto com o provedor falso). Os marcos seguintes acrescentam os seus fluxos.
- Verificação 4 de [04_ia.md](04_ia.md), seção 16 (Haiku nas tarefas rápidas), anotada em [08_testes_realizados.md](08_testes_realizados.md).

**Pronto quando**
- [ ] Um conto é planejado do começo ao fim com o provedor falso e, uma vez, com o Claude de verdade (cada tarefa rápida usada pelo menos uma vez).
- [ ] As escolhas ficam salvas com a marca certa (Eu defini, A IA decide, A IA decidiu, Tanto faz, Em aberto).
- [ ] Fechar no meio e voltar retoma no mesmo passo.

**Como ficou (marco 1.4):**
- O passo a passo está em `/nova/conto` e `/nova/conto/:id`. A história só é criada na primeira mudança (D37) e o progresso salva sozinho a cada mudança (texto 800 ms depois de parar de digitar). A Biblioteca ganhou o botão **Novo conto** e uma lista simples dos planejamentos em andamento, com **Continuar o planejamento**; a estante completa continua sendo do marco 1.7.
- O Resumo termina em **Guardar e ir para a Biblioteca**. **Ver o plano de cenas antes** e **Escrever o conto** chegam com o marco 1.5, porque dependem da escrita. O planejamento fica guardado no passo Resumo.
- O final começa **Em aberto** (D35); **Usar esta** numa sugestão vale como **Eu defini** (D38); **Trocar**, no Resumo, leva de volta ao campo no passo Escolhas.
- Só os campos do conto básico entram (catálogo `campos.ts`). "A IA cria os personagens que faltarem" fica guardado (`iaCriaPersonagens`) e vai no pedido; quem cria os personagens é a escrita (marco 1.5).
- Estimativa de tempo e cota pela tabela de 04_ia (D36). O seletor de IA é o seletor do navegador, agrupado por programa.
- As quatro tarefas (`ideias_de_premissa`, `sugerir_opcoes`, `decidir_por_mim`, `sugerir_titulos`) têm modelo em `pedidos/modelos/` e esquema em `compartilhado/src/esquemas/saidasDasTarefas.ts`. Os esquemas de **Sugerir** e **Decide por mim** são montados a partir do catálogo, então a IA só pode devolver opções válidas.
- **Verificação com o Claude de verdade:** as cinco chamadas (cada tarefa uma vez, mais uma sugestão de campo de texto) foram feitas pelos mesmos pedidos que a tela faz, sem clicar na tela. Resultado e tempos em [08](08_testes_realizados.md), seção 8.
- `npm run e2e` roda no Edge, com servidor e pasta de dados temporários (D41). Decisões D35 a D41 em [07](07_qualidade_e_riscos.md).

### 1.5 Escrita e leitura

**O que entra**
- `plano_de_cenas`, `escrever_cena`, `escrever_capitulo_curto`, receita `gerar_capitulo` com controle de tamanho ([04_ia.md](04_ia.md), seção 11).
- Tela de escrita e leitura: estados antes, escrevendo, lendo e incompleto; `TextoAoVivo`; `Leitor` com capitular e ornamentos; barra de escrita; pausar; cancelar com "guardar o texto"; **Continuar**; cartão de decisão da cota; notificações; posição de leitura.
- Configurações › Escrita (tamanho padrão).
- Verificações 3 e 5 de [04_ia.md](04_ia.md), seção 16 (efeito do esforço; Gemini Neon x Carbon), anotadas em [08_testes_realizados.md](08_testes_realizados.md).

**Pronto quando**
- [x] Um conto **normal** escrito de verdade com o Claude Sonnet e lido no app.
- [x] Um conto **gigante** chega a pelo menos 8.000 palavras (o mínimo do tamanho).
- [x] Fechar a janela no meio da escrita e abrir de novo mostra o capítulo pronto e o aviso "Enquanto você estava fora".
- [x] O cartão da cota aparece e as quatro saídas funcionam (provedor falso com `#erro:cota`).
- [x] O pós-processamento tem testes com saídas reais e com as variações de travessão e de mudança de cena.

**Como ficou (marco 1.5):**
- Entraram `plano_de_cenas`, `escrever_cena`, `escrever_capitulo_curto`, a receita `gerar_capitulo` (servindo `gerar_capitulo` e `continuar_capitulo`, com `cenaExtra` para **Acrescentar uma cena**), as rotas de capítulos (`GET`, `plano`, `escrever`, `continuar`) e os ganchos `aoMudar` e evento `passo` na fila.
- Interface: componentes `Leitor`, `TextoAoVivo` e `BarraDeCenas`; tela `/historia/:id/capitulo/:n` nos estados antes, escrevendo, lendo e incompleto; `AntesDeEscrever`, `BarraDeEscrita` (com pergunta de guardar ao cancelar e cartão de decisão da cota), `AvisoDeSegundoPlano` ("Enquanto você estava fora"), Configurações › Escrita, botões **Ver o plano de cenas antes** e **Escrever o conto** no Resumo e link **Ler** na Biblioteca.
- Ficam para o marco 1.6: Refazer, Mudar algo, ajustes rápidos, editor, lista de versões, Copiar, Exportar, Índice e o botão "Aa" na barra do leitor (largura e fonte já valem pela configuração).
- Na checagem visual nos dois temas foram ajustados: capitular (`Leitor.module.css`), máscara superior da barra sticky ao rolar (`Capitulo.module.css`), texto desatualizado do Resumo, estado `aguardando_decisao` (sem cursor/texto residual), aviso de cota na IA de teste e artigo "da IA de teste". Ficam observados para acompanhamento: pequena duplicação inicial no fluxo `#lento` ao clicar em Continuar após cancelar/guardar e status "Escrevendo agora" na Biblioteca após parar/descartar.
- **Verificações com IA real:** Verificação 5 (Gemini Neon × Carbon) e o item 1 de `04_ia.md` §16 (mensagem real de cota esgotada do `claude`) registrados em [08](08_testes_realizados.md), seção 9. O conto normal (3.143 palavras), o gigante (8.950) e a Verificação 3 no Claude Sonnet foram feitos em 16/12/2026, depois da renovação da cota. Decisões D42 a D46 em [07](07_qualidade_e_riscos.md).

### 1.6 Ajustes e versões

**O que entra**
- **Refazer** (com instrução e com plano novo), **Mudar algo** (`localizar_mudanca` + `reescrever_cena`), **Ajustes rápidos**.
- Modo de edição com salvamento automático e versão de segurança.
- Lista de versões com **Usar esta versão**; avaliação (gostei, não gostei, comentário); **Copiar**; exportar em `.md` e `.txt`.

**Pronto quando**
- [x] **Mudar algo** reescreve só as cenas afetadas (teste com o falso, conferindo que as outras ficaram idênticas, e uma vez com o Claude).
- [x] **Desfazer** depois de um ajuste volta exatamente ao texto anterior.
- [x] Edições à mão sobrevivem a fechar e abrir o app.

**Como ficou (marco 1.6):**
- Entraram `localizar_mudanca`, `reescrever_cena`, as receitas `refazer_capitulo`, `mudar_algo` e `ajuste_rapido`, e as rotas `refazer`, `mudar`, `texto`, `versoes` e `avaliacao` do capítulo.
- Tela: ações ao fim do capítulo, editor (TipTap, carregado só ao editar), `/historia/:id/capitulo/:n/versoes`, botões **Aa**, **Editar** (tecla `E`) e **Versões**. Copiar e exportar são feitos na própria janela, sem passar pelo servidor.
- O **Índice** (gaveta com os capítulos) fica para o marco 3.3, quando houver mais de um capítulo. O menu `⋯` do capítulo ainda não existe.
- Fluxo `e2e/ajustes.spec.ts`. Decisões D48 a D50 em [07](07_qualidade_e_riscos.md).

### 1.7 Biblioteca, dados e publicação (v0.1)

**O que entra**
- Biblioteca completa: estante com fitas de progresso, **Continuar de onde parei**, filtros, menu da história, renomear, cor da capa, duplicar, arquivar, lixeira com **Desfazer**.
- Visão geral da história; busca rápida (`Ctrl+K`).
- Cópia de segurança diária; Configurações › Dados (pasta, cópias, lixeira).
- Lançador C# (`app/lancador`), `npm run publicar`, `npm run atalhos`, ícone.
- Primeira publicação, com a pasta de dados real.

**Pronto quando**
- [ ] O atalho da área de trabalho abre o app em menos de 2 segundos. *(Numa publicação de teste, o servidor respondeu em 0,4 s; falta medir pelo atalho, com a janela.)*
- [ ] Um conto inteiro feito no app publicado, com a pasta de dados real, do planejamento à exportação.
- [x] Cópia de segurança diária criada; mover para a lixeira e restaurar funcionam.
- [ ] Checagem de design ([05_interface.md](05_interface.md), seção 14) feita em todas as telas da etapa. *(Telas novas vistas nos dois temas e a 640 px; faltam zoom de 200%, "reduzir movimento" e o fluxo só de teclado, olhados à mão.)*
- [x] Os fluxos completos de [07_qualidade_e_riscos.md](07_qualidade_e_riscos.md), seção 1, passam em `npm run e2e`. *("Cota acabou → trocar de IA" fica nos testes do servidor: nos fluxos, as outras IAs seriam as de verdade.)*
- [ ] Os fluxos principais funcionam com o Narrador do Windows.
- [ ] **Teste final da Etapa 1:** um conto normal com o Sonnet e outro com o Gemini, vendo o texto ao vivo; um **Mudar algo** num deles; fechar o app, abrir de novo e encontrar tudo salvo.

**Como ficou (marco 1.7):**
- Entraram a estante (capas, fita, filtros, menu da história, **Continuar de onde parei**), a visão geral em `/historia/:id`, a busca rápida (`Ctrl+K`, `Ctrl+N`, `Ctrl+,`), Configurações › **Dados** e **Sobre**, a lixeira de histórias, a cópia diária em `.zip` (feita pelo próprio app, sem biblioteca) e **Começar meu primeiro conto** nas boas-vindas. Versão 0.1.0.
- Publicação: `app/lancador` (C#), `npm run publicar` e `npm run atalhos`. Para experimentar sem tocar em `publicado/`: `npm run publicar -- --destino <pasta>`, com um `local.json` apontando para uma pasta de teste **antes** de abrir o `.exe`.
- A busca acha histórias, "Ler" e ações; como o conto tem um capítulo só, não há lista de capítulos separada.
- Ficam para depois: **[Mudar]** a pasta das histórias, restaurar cópia (Etapa 4) e a aba **Avançado**.
- Decisões D51 a D54 em [07](07_qualidade_e_riscos.md).

---

## 4. Etapa 2: personagens e planejamento

| Marco | O que entra | Pronto quando |
|---|---|---|
| **2.1 Galeria e ficha** | Personagens com a ficha completa ([01_produto.md](01_produto.md), seção 4), três jeitos de criar, **Sugerir** e **Decide por mim** em cada campo, protagonista inspirado em mim, cópia para a história | Criar um personagem de cada jeito; usar o mesmo personagem em duas histórias e mudar um sem afetar o outro |
| **2.2 Voz** | **Testar a voz**, exemplos de fala na ficha, resumo de uma linha, fichas resumidas nos pedidos | As três falas aparecem; os exemplos guardados vão no pedido (teste do montador) |
| **2.3 Planejamento completo** | Rodadas 1 a 6, ritmo Rápido ou Completo, acontecimentos com sugestões, elenco da galeria no conto | Um conto planejado pelas seis rodadas, no ritmo Completo; o resumo separa o que eu defini do que a IA decidiu |
| **2.4 Bíblia** | `gerar_biblia`, tela da bíblia, origem, travar, editar, refazer seção, aprovar, versões, `biblia.md`, `condensar_biblia`, bíblia nos pedidos | Refazer uma seção preserva os itens travados; a escrita usa a versão aprovada; `biblia.md` abre fora do app |
| **2.5 Mini bíblia no conto** (v0.2) | Mini bíblia no passo a passo do conto; publicação | Um conto feito com personagens da galeria e mini bíblia aprovada |

**Como ficou (marco 2.1):**
- **Pronto quando:** [x] criar um personagem de cada jeito (com a IA de teste no `npm run e2e` e com o Claude Sonnet de verdade nos dois jeitos com IA, ver [08](08_testes_realizados.md)); [x] usar o mesmo personagem em duas histórias e mudar uma cópia sem afetar a outra nem a galeria (teste do servidor e fluxo `e2e/personagens.spec.ts`).
- Dados: `personagens/<id>.json` e a cópia em `historias/<pasta>/elenco/<id>.json`, com o mesmo id ([03_dados.md](03_dados.md), seção 5.4). Catálogo da ficha em `compartilhado/src/ficha.ts` (todas as partes de 01_produto, 4.3, menos os exemplos de fala, que são do 2.2), com cinco escalas guardadas como posições escritas.
- Servidor: rotas de `/api/personagens` e `/api/historias/:id/elenco` ([02_arquitetura.md](02_arquitetura.md), seção 6), lixeira de personagens com **Desfazer**, tarefa `criar_personagem` (modelo e esquema montado do catálogo da ficha) e **Sugerir**/**Decide por mim** da ficha pelas tarefas que já existiam, com a ficha na camada 4 do pedido.
- Interface: menu **Personagens**; galeria em `/personagens` (cartões de catálogo, selo com iniciais, filtros por papel); **Novo personagem** com os três jeitos e **Inspirado em mim**; ficha em `/personagens/:id` e a da cópia em `/historia/:id/elenco/:personagemId` (com **Nesta história**), com índice das partes, salvamento automático, componente `Escala`, relações, **Usar numa história**, **Tirar da história** e **Marcar tudo como revisado**; seção **Elenco** na visão geral da história com **Adicionar da galeria**; personagens e "Novo personagem" na busca rápida.
- Ficam para depois: o elenco nos pedidos de escrita, o resumo de uma linha e os exemplos de fala (marco 2.2); escolher da galeria dentro do passo a passo do conto (2.3); destaque da parte atual no índice da ficha; voltar uma escala para vazio depois de escolhida.
- Pendência à mão: a checagem de design da seção 14 de 05_interface com zoom de 200%, "reduzir movimento", só teclado e o Narrador do Windows nas telas novas. Telas vistas no app nos dois temas.
- Decisões D55 a D62 em [07](07_qualidade_e_riscos.md), todas tomadas sem consulta.

**Como ficou (marco 2.2):**
- **Pronto quando:** [x] as três falas aparecem (IA de teste no fluxo `e2e/voz.spec.ts` e o Claude Sonnet de verdade na tela, ver [08](08_testes_realizados.md)); [x] os exemplos guardados vão no pedido (teste do montador em `servidor/src/pedidos/fichaResumida.test.ts`: o pedido de `escrever_cena` leva os exemplos de fala do elenco dentro de `<historia>`).
- Dados: `Personagem.resumo` e `Personagem.exemplosDeFala` (até 8, situação + texto, D63), que a cópia de uma história leva junto ([03_dados.md](03_dados.md), seção 5.4).
- IA: tarefas `testar_voz` (três falas num JSON fixo, D64) e `resumir_personagem`; `criar_personagem` já devolve o resumo (D65). As duas novas são recusadas para o personagem inspirado em mim. **Fichas resumidas** (D66): `formatarFichaResumida` e `camadaDaHistoria` em `servidor/src/pedidos/`; o elenco entra na camada 4 da escrita, do plano, do "Mudar algo" e das tarefas rápidas de uma história; a ficha completa (`formatarFicha`) ganhou resumo, exemplos, **Nesta história** e o aviso do inspirado em mim.
- Interface: na ficha, **Resumo de uma linha** com **Resumir com a IA**; na parte Voz, **Exemplos de fala** (escrever, editar, tirar) e **Testar a voz**, com o painel das três falas, **Guardar como exemplo de fala**, **Testar de novo** e **Fechar** (`telas/personagens/Voz.tsx`). A galeria mostra o resumo.
- Ficam para depois: resumo automático ao salvar (descartado por gastar cota, D65); escolher da galeria no passo a passo do conto (2.3); "A IA cria" sem ideia levar os resumos dos personagens existentes para variar o perfil (ver 08, marco 2.1).
- Pendência à mão: a checagem de design da seção 14 de 05_interface (zoom de 200%, "reduzir movimento", só teclado, Narrador) no bloco de voz e no resumo. Telas vistas no app nos dois temas.
- Decisões D63 a D66 em [07](07_qualidade_e_riscos.md), todas tomadas sem consulta.

**Como ficou (marco 2.3):**
- **Pronto quando:** [x] um conto planejado pelas seis rodadas, no ritmo Completo (IA de teste no fluxo `e2e/planejamento-completo.spec.ts` e o Claude Sonnet de verdade na tela, com **Sugerir acontecimentos** e o **Decide por mim** de 21 perguntas no Resumo, ver [08](08_testes_realizados.md)); [x] o resumo separa o que eu defini (premissa, elenco da galeria, personagens simples, acontecimentos e as respostas marcadas por mim) do que a IA decidiu (cada resposta com o motivo e **Trocar**).
- Passo a passo: no passo Premissa, **Como você quer planejar?** com **Completo** (padrão: Premissa → Conceito → Elenco → Dinâmica → Tom → Acontecimentos → Final → Tamanho e IA → Resumo) ou **Rápido** (Premissa → Tamanho e IA → Resumo, com "A IA cria os personagens" ligado). **Decide o resto por mim** continua no topo. Rascunhos da Etapa 1 abrem no Completo (D67).
- Catálogo: perguntas novas na Dinâmica e sete escalas no Tom, com as posições de `ESCALA_DO_TOM` (D68); `camposDoConto()` e `camposDaRodada()` em `compartilhado/src/campos.ts`. O `CampoDaHistoria` desenha escalas com o componente `Escala`.
- Elenco: **Escolher da galeria** (cópia na história), **Criar personagem novo** (o diálogo da galeria, que põe o personagem na história e não sai do passo a passo), personagens simples e **A IA cria os coadjuvantes que faltarem** (D70).
- Acontecimentos: lista com descrição e momento (Começo, Meio, Fim); **Sugerir acontecimentos** (`sugerir_acontecimentos`, 3 com o motivo) com **Aceitar**, **Descartar** e **Sugerir outros** (D69). Eles vão no pedido como obrigatórios, e o `plano_de_cenas` precisa encaixá-los.
- Pedido: a camada 4 leva todas as rodadas (Escolhas, Dinâmica do casal, Tom) e os grandes acontecimentos.
- Ficam para depois: a **Mini bíblia** depois do Resumo (2.4 e 2.5); o modo surpresa (4.4); o momento por capítulo (séries, 3.x); agrupar o Resumo por rodada, que ficou uma lista longa com 20 e tantas respostas da IA.
- Pendência à mão: a checagem de design da seção 14 de 05_interface (zoom de 200%, "reduzir movimento", só teclado, Narrador) nos passos novos. Telas vistas no app nos dois temas.
- Decisões D67 a D70 em [07](07_qualidade_e_riscos.md), todas tomadas sem consulta.

**Como ficou (marco 2.4):**
- **Pronto quando:** [x] refazer uma seção preserva os itens travados (garantido no código por `aplicarSecaoRefeita`, testado no servidor, no fluxo `e2e/biblia.spec.ts` e com o Claude Sonnet em `jrcrrzo4`); [x] a escrita usa a versão aprovada (`lerBibliaAprovada` + `camadaDaBiblia` na camada 5 `<biblia>` de `gerarCapitulo.ts`, `mudarAlgo.ts` e `tarefaRapida.ts`, testado em `pedidos/biblia.test.ts`); [x] o `biblia.md` abre fora do app (gerado em toda gravação com Markdown limpo, conferido nos testes, no E2E e em `.dados-dev/historias/conto-novo--jrcrrzo4/biblia.md`).
- Dados: `app/compartilhado/src/esquemas/biblia.ts` (`Biblia`, `SecaoDaBiblia`, `ItemDaBiblia`, `IDS_SECOES_DA_BIBLIA`, `IDS_SECOES_DO_CONTO`); `biblia.json`, `biblia.md` e `biblia.versoes/vNNN.json` em `app/servidor/src/dominio/biblia.ts`. No conto entram as 5 seções curtas; o esquema já aceita as 12 da série (D73).
- IA: tarefas `gerar_biblia`, `refazer_secao_biblia` e `condensar_biblia` com receitas próprias (`trabalhos/receitas/biblia.ts`) e modelos em `pedidos/modelos/`. Aprovar dispara `condensar_biblia` em segundo plano na faixa rápida (D71). Edição manual usa versionamento de sessão e travar/destravar não invalida a aprovação (D72).
- Rotas: `app/servidor/src/rotas/biblia.ts` (`GET/PUT /api/historias/:id/biblia`, `POST/PATCH/DELETE .../itens`, `POST .../aprovar`, `POST .../gerar`, `POST .../secoes/:secao/refazer`, `GET .../versoes`, `GET .../versoes/:v`, `POST .../versoes/:v/restaurar`).
- Interface: tela `/historia/:id/biblia` (`telas/biblia/Biblia.tsx` e `Biblia.module.css`) com estado vazio, geração/refação em andamento, índice das seções, edição com salvamento automático e `409`, `MarcaDeOrigem`, **Travar/Destravar**, **Adicionar/Remover** (com Desfazer), **Refazer seção** com instrução, faixa de aviso quando muda após aprovação e diálogo **Versões** com **Usar esta versão**. Seção **Bíblia** na Visão geral da história (`VisaoGeral.tsx`).
- Decisões D71 a D73 em [07](07_qualidade_e_riscos.md), todas tomadas sem consulta (conforme autorização do usuário).

**Como ficou (marco 2.5):**
- **Pronto quando:** [x] um conto feito com personagens da galeria e mini bíblia aprovada (fluxo completo no Edge com a IA de teste em `e2e/planejamento-mini-biblia.spec.ts` e testes unitários em `NovoConto.test.tsx`, `Rodadas.test.tsx` e `planejamento.test.ts`; chamadas reais das tarefas de bíblia e planejamento já validadas nos marcos 2.3 e 2.4).
- Passos do Novo conto: `'biblia'` (**Mini bíblia**) entrou no fim de `PASSOS_DO_NOVO_CONTO` (10 passos no Completo) e de `PASSOS_DO_RITMO.rapido` (4 passos no Rápido).
- Interface: `PainelDaBiblia` extraído de `telas/biblia/Biblia.tsx` para reutilização em `PassoBiblia.tsx` dentro de `/nova/conto/:id` (com geração sob clique, edição, trava, refação de seção, histórico de versões e **Aprovar e escrever** / **Escrever o conto**). `PassoResumo.tsx` ganhou **Mini bíblia** como ação principal, mantendo **Ver o plano de cenas antes** e **Escrever o conto** para quem quiser pular (D74). `situacao.ts` mostra **Bíblia pronta** quando aprovada mesmo mantendo o rascunho em `'biblia'` (D75).
- Versão e publicação: `VERSAO_DO_APP` atualizada para `0.2.0`. O comando `npm run publicar` não foi rodado nesta sessão por orientação explícita do usuário.
- Pendência à mão: a checagem de design da seção 14 de 05_interface (zoom de 200%, "reduzir movimento", só teclado, Narrador) no passo Mini bíblia e a publicação da v0.2 (`npm run publicar` quando o usuário pedir). Telas vistas no app nos dois temas (claro e escuro).
- Decisões D74 e D75 em [07](07_qualidade_e_riscos.md), tomadas sem consulta (conforme autorização do usuário).

---

## 5. Etapa 3: séries

| Marco | O que entra | Pronto quando |
|---|---|---|
| **3.1 Nova série** | Passo a passo da série (passo Formato + as rodadas da Etapa 2), tamanho por capítulo, `sugerir_numero_de_capitulos` | Criar uma série de 10 capítulos com um capítulo gigante no meio |
| **3.2 Mapa** | `mapa_de_capitulos`, tela do mapa, editar, reordenar (também pelo teclado), juntar, dividir, refazer um capítulo, linha do tempo | Reordenar e dividir mantém os acontecimentos nos capítulos certos |
| **3.3 Escrita em série** | **Próximo capítulo**, final do capítulo anterior no pedido, tamanho por capítulo, índice | Três capítulos seguidos sem recapitular nem contradizer o anterior |
| **3.4 Continuidade** | `registrar_continuidade`, estado calculado, registros editáveis, fatos manuais, continuidade no pedido, orçamento completo | Corrigir um registro muda o estado e o pedido seguinte; uma série de teste com 30 capítulos (falso) mantém o pedido abaixo de ~45 mil tokens |
| **3.5 Painel da história** | Relações, quem sabe o quê, pontas soltas, fatos fixos | O painel mostra a evolução de uma relação em três capítulos reais |
| **3.6 Raio-x e revisão** | Raio-x local, `revisar_capitulo`, **Aplicar** e **Ignorar** | O Raio-x acha as repetições do capítulo gigante de teste; a revisão acha o erro dos copos de café ([08_testes_realizados.md](08_testes_realizados.md)) |
| **3.7 Mudanças de rumo** (v0.3) | Mudar o número de capítulos, `replanejar_restante`, transformar conto em série; publicação | Ir de 10 para 12 capítulos no meio altera só os não escritos |

**Como ficou (marco 3.1):**
- **Pronto quando:** [x] criar uma série de 10 capítulos com um capítulo gigante no meio (fluxo completo no Edge com a IA de teste em `e2e/nova-serie.spec.ts`, incluindo **A IA sugere**, exceção do capítulo 5 gigante, acontecimento no capítulo 5, geração e aprovação da bíblia de 12 seções e conferência de persistência após recarregar).
- Compartilhado: `PASSOS_DO_PLANEJAMENTO`, `PASSOS_DA_SERIE`, `passosDoPlanejamento`, `ConfigDaSerie` (2 a 100 capítulos + `tamanhoPorCapitulo`), `tamanhoDoCapitulo`, tarefa `sugerir_numero_de_capitulos` e esquema `NumeroDeCapitulosSugerido` (testes em `app/compartilhado/src/serie.test.ts`).
- Servidor: `criarHistoria` aceita `tipo: 'serie'` e `capitulosPlanejados`; `mudarHistoria` limpa exceções acima do total ao reduzir capítulos; `simplificarTitulo` usa `'serie-nova'` quando vazio; `formatarHistoria` leva o formato da série e os tamanhos diferentes por capítulo na camada 4; modelo `sugerir_numero_de_capitulos.hbs` e preparo em `tarefasEstruturadas.ts`.
- Interface: rotas `/nova/serie` e `/nova/serie/:id` reutilizando `NovoConto` (`tipo="serie"`), novo `PassoFormato.tsx` (atalhos 6/10/20/30, campo numérico 2–100, **A IA sugere**, tamanho padrão, exceções por capítulo e seletor de IA), acontecimentos com **Capítulo específico**, Resumo e Bíblia (12 seções) adaptados para série, botão **Nova série** na Biblioteca e na Busca rápida, progresso e título de série em `situacao.ts`, `Capa.tsx` e `VisaoGeral.tsx`.
- Decisões D76 a D78 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.2):**
- **Pronto quando:** [x] reordenar e dividir mantém os acontecimentos nos capítulos certos (garantido no código em `reconciliarAcontecimentosDoMapa`, `reordenarMapa`, `juntarCapitulosDoMapa`, `dividirCapituloDoMapa`, `aplicarCapituloRefeito` e `sincronizarHistoriaComMapa`, testado em `app/servidor/src/dominio/mapa.test.ts`, `app/servidor/src/rotas/mapa.test.ts`, `app/interface/src/telas/mapa/Mapa.test.tsx` e no fluxo completo no Edge `e2e/mapa.spec.ts`).
- Compartilhado: `app/compartilhado/src/esquemas/mapa.ts` (`MapaDeCapitulos`, `CapituloPlanejado`, `MotivoDaVersaoDoMapa`, `ResumoDeVersaoDoMapa`), tarefas e receitas `mapa_de_capitulos` (faixa longa) e `replanejar_capitulo` (faixa rápida), `CapituloPlanejadoDaIA` e `esquemaDoMapa`, além dos contratos de API do mapa (`RespostaDoMapa`, `MudancaDeCapituloDoMapa`, pedidos de reordenar/juntar/dividir/refazer).
- Servidor: `app/servidor/src/dominio/mapa.ts` (`mapa.json` e `mapa.versoes/vNNN.json`), modelos `mapa_de_capitulos.hbs` e `replanejar_capitulo.hbs`, receitas em `app/servidor/src/trabalhos/receitas/mapa.ts` e rotas em `app/servidor/src/rotas/mapa.ts`.
- Interface: tela `/historia/:id/mapa` (`Mapa.tsx`, `LinhaDoTempo.tsx`, `CartaoDeCapitulo.tsx`, `DialogoDividir.tsx`, `Mapa.module.css`) com estado vazio, linha do tempo horizontal com losangos dourados nos grandes acontecimentos (e alocação rápida de acontecimentos soltos), cartões editáveis com salvamento automático e `409 CONFLITO`, reordenação por arrastar e pelo teclado (setas na alça e **Mover para cima/baixo** no menu `⋯`), juntar, dividir com escolha de parte para cada acontecimento, refazer um capítulo (`replanejar_capitulo`), travas e histórico de versões com **Usar esta versão** / **Desfazer**. Ligado em `VisaoGeral.tsx`, `PassoBiblia.tsx` (agora aprova a bíblia da série e abre o mapa) e `BuscaRapida.tsx`.
- Decisões D79 a D82 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.3):**
- **Pronto quando:** [x] três capítulos seguidos sem recapitular nem contradizer o anterior (camada 7 `<capitulo_anterior>` com até 1.500 palavras preservando fronteira de parágrafo, contexto do capítulo do mapa em `plano_de_cenas` e instruções explícitas para não recapitular nem contradizer nos modelos `.hbs`; testado em `app/servidor/src/pedidos/capitulo.test.ts`, `app/servidor/src/rotas/serieEscrita.test.ts`, `app/interface/src/telas/capitulo/Capitulo.test.tsx` e no fluxo completo no Edge `e2e/escrita-serie.spec.ts` com a IA de teste).
- Servidor: `extrairFinalDoCapituloAnterior`, `formatarCapituloAnterior`, `camadaDoCapituloAnterior` e `formatarCapituloDoMapa` em `app/servidor/src/pedidos/capitulo.ts`; modelos `plano_de_cenas.hbs`, `escrever_cena.hbs` e `escrever_capitulo_curto.hbs` atualizados; `marcarCapituloNoMapa` e `atualizarTamanhoNoMapa` em `dominio/mapa.ts` (sem incrementar a versão do mapa); `recalcularProgressoDaHistoria` em `dominio/capitulos.ts`; `gerarCapitulo.ts` e `mudarAlgo.ts` com camada 7 e recálculo de progresso; `rotas/capitulos.ts` aceitando `1..capitulosPlanejados` em séries e respeitando `tamanhoDoCapitulo` sem sobrescrever `historia.tamanho`.
- Interface: `useCapitulos` em `dados/capitulos.ts`; gaveta lateral `IndiceDeCapitulos.tsx` (atalho `←`/`→` entre capítulos e `Escape` para fechar); botão principal **Próximo capítulo** em `AcoesDaLeitura.tsx` nas séries (exceto no último capítulo); resumo do mapa, tamanho por capítulo e aviso gentil de capítulo anterior não escrito em `AntesDeEscrever.tsx`; `key={numero}` e link para a história em `Capitulo.tsx`; lista de capítulos planejados/escritos e ação principal dinâmica em `VisaoGeral.tsx`; contagem `X de Y capítulos` em `situacao.ts`; atalhos **Escrever**/**Ler** em `CartaoDeCapitulo.tsx` e `Mapa.tsx`.
- Decisões D83 a D85 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.4):**
- **Pronto quando:** [x] corrigir um registro muda o estado e o pedido seguinte (`calcularEstadoDaHistoria`, `salvarRegistroEditado`, `formatarContinuidadeParaPedido` e `camadaDaContinuidade`, testados em `app/servidor/src/dominio/continuidade.test.ts`, `app/servidor/src/pedidos/continuidade.test.ts`, `app/servidor/src/rotas/continuidade.test.ts`, `app/interface/src/telas/continuidade/Continuidade.test.tsx` e no fluxo no Edge `e2e/continuidade.spec.ts`); [x] uma série de teste com 30 capítulos (falso) mantém o pedido abaixo de ~45 mil tokens (testado em `app/servidor/src/pedidos/continuidade.test.ts`, com compactação progressiva de `<continuidade>` e resumo das cenas antigas em `texto_ja_escrito`).
- Compartilhado: `app/compartilhado/src/esquemas/continuidade.ts` (`RegistroDeContinuidade`, `FatoFixoManual`, `ArquivoDeFatosManuais`, `EstadoDaHistoria`), `registrar_continuidade` em `TarefaDeIA`/`Receita`/`TAREFAS`, `RegistroDeContinuidadeDaIA` em `saidasDasTarefas.ts` (com `z.array(Texto).length(2)` sem `z.tuple`), e contratos de API em `api.ts`.
- Servidor: `app/servidor/src/dominio/continuidade.ts` (`continuidade/NN.json`, `continuidade/fatos-manuais.json`, `calcularEstadoDaHistoria`, marcação de registros posteriores como desatualizados e limpeza), `app/servidor/src/pedidos/continuidade.ts` (camada 6 `<continuidade>` com estado atual + 2 últimos registros + linha do tempo), `resumirCenasAntigas` e cortes de segurança em `app/servidor/src/pedidos/orcamento.ts`, modelo `registrar_continuidade.hbs` e instruções `temContinuidade` nos modelos de escrita/planejamento, receita avulsa `trabalhos/receitas/continuidade.ts`, integração em `gerarCapitulo.ts`/`mudarAlgo.ts`/`rotas/capitulos.ts`, e rotas em `app/servidor/src/rotas/continuidade.ts`.
- Interface: `dados/continuidade.ts`, tela `/historia/:id/continuidade` (`Continuidade.tsx` e `Continuidade.module.css`) com abas **Registros** (editáveis, marca "Corrigido por você", **Refazer registro**, aviso de registros posteriores desatualizados), **Fatos fixos** (manuais e vindos dos capítulos) e **Estado atual**, filtros de `registrar_continuidade` em `dados/capitulos.ts` e `BarraDeEscrita.tsx`, e seção **Continuidade** em `VisaoGeral.tsx`.
- Decisões D86 a D89 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.5):**
- **Pronto quando:** [x] o painel mostra a evolução de uma relação em três capítulos reais (validado na série real `c64prup2` "A Chave da Varanda" em `.dados-dev/`, com 3 capítulos curtos escritos pelo Claude Sonnet: `Isadora e Caio` evoluiu de proximidade `2/5`, confiança `1/5`, tensão `4/5` no cap. 1 para `3/5, 2/5, 3/5` no cap. 2 e `4/5, 4/5, 2/5` no cap. 3, exibindo `Próximos e confiantes`, gráfico de 3 capítulos, matriz completa de `Quem sabe o quê`, `Pontas soltas` e `Fatos fixos`; registrado em [08](08_testes_realizados.md)).
- Interface: `/historia/:id/continuidade` ganhou as 5 abas completas de [05_interface.md](05_interface.md) §7.5 (`Relações`, `Quem sabe o quê`, `Pontas soltas`, `Fatos fixos`, `Registros`) e barra de resumo no topo (`Até o capítulo N`, `Período atual`, `Próximo passo`); `GraficoDeRelacao.tsx` (SVG próprio sem dependência externa, linhas e marcadores distintos por métrica usando apenas tokens de `tokens.css`, inspeção por capítulo, estado atual calculado e tabela alternável), `PainelRelacoes.tsx` (com filtro por personagem), `PainelQuemSabe.tsx` (tabela 4 estados: `Sabe`, `Suspeita`, `Acredita errado` com crença, `Não sabe` + cartões de situação dos personagens com lista recolhível de saberes), `PainelPontasSoltas.tsx` (filtros `Abertas`/`Resolvidas`/`Todas` e atalho **Ver capítulo N** para `Registros`), filtro por tipo em **Fatos fixos**, e links em `VisaoGeral.tsx`, `BuscaRapida.tsx` e `IndiceDeCapitulos.tsx`.
- Testes: `app/interface/src/telas/continuidade/Continuidade.test.tsx` (estados vazio, erro e cheio com 3 capítulos, inspeção do gráfico, matriz 4 estados, pontas soltas, fatos fixos e edição de registro) e `e2e/continuidade.spec.ts` no Edge.
- Decisões D90 e D91 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.6):**
- **Pronto quando:** [x] o Raio-x acha as repetições do capítulo gigante de teste (testado em `app/servidor/src/analise/raioX.test.ts`, no fluxo no Edge `e2e/revisao.spec.ts` e na história `zijhm80k` em `.dados-dev/`: achou `"com o copo vazio"` 3×, gestos `canto da boca`, `piscar`, `sobrancelhas`, `franzir a testa`, palavras em excesso `olhou`/`copo`/`guarda-chuva`, vício `"não era X, era Y"` e ritmo das 6 cenas); [x] a revisão acha o erro dos copos de café (validado com o Claude Sonnet `claude-sonnet-5-5` em 36,6 s sobre o capítulo gigante real em `zijhm80k`: apontou `"Caio enfiou o copo vazio dentro do outro, abriu o guarda-chuva"` com gravidade alta e `aplicavel: true`, mais um segundo erro real de continuidade; registrado em [08](08_testes_realizados.md)).
- Compartilhado: tipos/esquemas do Raio-x e da revisão (`AvisoDeRevisao`, `RevisaoDoCapitulo`, `ResultadoDoRaioX`) em `app/compartilhado/src/esquemas/capitulo.ts`; `revisar_capitulo` em `TarefaDeIA`, `Receita`, `TAREFAS` (grupo `revisao`, faixa `longa`, estruturada) e `RevisaoDaIA` em `saidasDasTarefas.ts`; contratos `AvisoDeRevisaoComStatus`, `RespostaDeRaioX`, `PedidoDeRevisarCapitulo`, `PedidoDeAplicarRevisao`, `RespostaDeAplicarRevisao` e `RespostaDeIgnorarAviso` em `api.ts`.
- Servidor: `app/servidor/src/analise/raioX.ts` (`analisarRaioX`, `contarOcorrenciasExatas`, `substituirTrechosUnicos`, `formatarRaioXParaPedido`); modelo `pedidos/modelos/revisar_capitulo.hbs`; receita avulsa `trabalhos/receitas/revisao.ts` e passo opcional em `gerarCapitulo.ts` (guiado por `config.escrita.revisaoAutomatica`, sem bloquear o estado `'pronto'`); funções `enriquecerAvisosDeRevisao`, `gravarRevisaoDaIA` (preservando ignorados por assinatura), `ignorarAvisoDeRevisao` e `aplicarAvisosDeRevisao` (uma versão nova `revisao_aplicada`) em `dominio/capitulos.ts`; rotas `GET .../raio-x`, `POST .../revisar`, `POST .../revisao/aplicar` e `POST .../revisao/:avisoId/ignorar` em `rotas/capitulos.ts`.
- Interface: painel lateral `PainelDeRevisao.tsx` (abas **Raio-x** e **Revisão**, filtros `Abertos`/`Ignorados`/`Aplicados`, seletor de IA, **Revisar com a IA**, **Aplicar**, **Aplicar todos**, **Ignorar**, clique para rolar até a ocorrência); marcações `<mark>` no `Leitor.tsx` (`repeticao`, `vicio`, `nome`, `aviso` e foco); botão **Raio-x e revisão (N)** em `Capitulo.tsx` (mantendo a leitura ativa durante `revisar_capitulo` e com **Desfazer** via `FaixaDeVersaoNova` após `revisao_aplicada`); alternador **Revisão automática** em Configurações › Escrita (`AbaDeEscrita.tsx`).
- Testes: `app/servidor/src/analise/raioX.test.ts`, `app/servidor/src/rotas/revisao.test.ts`, `app/interface/src/telas/capitulo/PainelDeRevisao.test.tsx`, `app/servidor/src/rotas/capitulos.test.ts` (atualizado para o passo `revisar_capitulo` quando `revisaoAutomatica` está ligada) e `e2e/revisao.spec.ts`.
- Decisões D92 a D95 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta (conforme autorização do usuário).

**Como ficou (marco 3.7):**
- **Pronto quando:** [x] ir de 10 para 12 capítulos no meio altera só os não escritos (`servidor/src/rotas/rumo.test.ts` compara byte a byte os capítulos escritos e travados; fluxo no Edge `e2e/rumo.spec.ts` com a IA de teste).
- **Mudar o número de capítulos:** botão no Mapa, com a prévia do que fica, é replanejado, entra e sai; tarefa `replanejar_restante`; aviso do que mudou e **Desfazer**.
- **Conto vira série:** seção **Continuar como série** na Visão geral de um conto pronto; tarefa `transformar_em_serie` (bíblia de 12 seções + mapa) seguida do registro de continuidade do capítulo 1.
- Ressalva: as duas tarefas novas não foram chamadas numa IA de verdade (o marco não pede, para poupar cota). Vale conferir no primeiro uso real.
- Decisões D96 a D98 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta.

---

## 6. Etapa 4: refinamentos (v1.0)

| Marco | O que entra |
|---|---|
| **4.1 Comparar versões** (pronto) | Lado a lado, parágrafo por parágrafo |
| **4.2 Ajustes num trecho** (pronto) | Menu de seleção: reescrever, alongar, encurtar, mudar o tom, mudar uma fala |
| **4.3 Aprender com o uso** (pronto) | "Guardar como preferência?", avaliações em Meu gosto, avaliações nos pedidos (opcional) |
| **4.4 Modo surpresa** (pronto) | Acontecimentos ocultos planejados pela IA |
| **4.5 Exportação completa** (pronto) | Documento do Word, PDF e e-book, com a tipografia do app |
| **4.6 Dados completos** | Cópia manual, salvar em outro lugar, restaurar; tela de uso (tempo e cota por mês) |
| **4.7 Polimento** | Desempenho com séries longas, acessibilidade final, revisão de todos os textos; publicação v1.0 |

**Como ficou (marco 4.1):**
- **Pronto quando:** [x] comparação funcionando e testada (`utilidades/compararTextos.test.ts` e o fluxo no Edge em `e2e/ajustes.spec.ts`, com a IA de teste); telas conferidas nos dois temas e em janela estreita.
- Na tela **Versões**, cada versão que não é a atual ganhou **Comparar com a atual**; a comparação (`?de=1&para=3`, sobrevive a recarregar) tem um seletor de versão em cada lado, resumo ("1 parágrafo mudou · 1 entrou"), **Usar a versão N** em cada coluna e **Fechar a comparação**. Em janela estreita as colunas empilham, com o nome da versão sobre cada parágrafo.
- Os parágrafos são alinhados por semelhança; nos pares parecidos só as palavras que saíram (riscadas, fundo bordô leve) e as que entraram (sublinhadas, fundo dourado leve) são destacadas. Para leitor de tela, `<del>`/`<ins>` com "removido:" e "acrescentado:".
- Sem rota nova no servidor: usa `GET .../versoes/:v` e `POST .../versoes/:v/usar`. Código em `telas/capitulo/CompararVersoes.tsx` (carregado só quando abre) e `utilidades/compararTextos.ts`; tokens novos `--saiu-fundo` e `--entrou-fundo`, com teste de contraste.
- Decisão D99 em [07](07_qualidade_e_riscos.md).

**Como ficou (marco 4.2):**
- **Pronto quando:** [x] ajuste num trecho gerando versão nova com **Desfazer** (`servidor/src/rotas/trecho.test.ts` com IA de prosa fixa, `servidor/src/analise/trecho.test.ts`, `interface/src/telas/capitulo/MenuDeSelecao.test.tsx` e o fluxo no Edge `e2e/trecho.spec.ts` com a IA de teste); telas conferidas nos dois temas.
- **Menu de seleção:** ao selecionar texto no capítulo pronto aparece uma barrinha flutuante com **Reescrever**, **Alongar**, **Encurtar**, **Mudar o tom** e **Mudar esta fala**. Os dois últimos perguntam antes (o tom tem sugestões prontas: mais sombrio, mais leve, mais tenso, mais terno, mais seco). `Esc` fecha; `Alt+T` leva o foco ao menu para quem seleciona pelo teclado. A dica do menu diz qual IA será usada (a de escrita da história).
- **Servidor:** `POST /api/historias/:id/capitulos/:n/trecho` (`PedidoDeTrecho`: `trecho` como aparece na tela, `acao`, `instrucao`, `modelo`). `analise/trecho.ts` (`localizarTrecho`) acha o trecho no arquivo ignorando os `*` do itálico e juntando espaços; recusa se não achar, se aparecer mais de uma vez ou se atravessar uma mudança de cena (422), se passar de 1.500 palavras (400) ou se faltar a instrução de tom/fala. Receita `reescrever_trecho` (`trabalhos/receitas/trecho.ts`), tarefa `reescrever_trecho` (grupo Escrita, faixa rápida, prosa) e modelo `reescrever_trecho.hbs`, com 1.200 caracteres antes e 600 depois só para a IA encaixar o texto. O trecho novo entra no lugar do original numa versão `trecho_reescrito`; se o capítulo mudou entre o pedido e a resposta, nada é aplicado.
- **Interface:** `telas/capitulo/MenuDeSelecao.tsx`; o `Leitor` marca o corpo com `data-corpo-do-capitulo`; enquanto o trabalho roda aparece "Reescrevendo o trecho…" (leitura e Raio-x continuam; editar fica desligado), uma falha vira faixa com **Descartar**, e o resultado usa a faixa **Versão N criada** com **Ver a anterior** e **Desfazer**.
- Ressalva: a tarefa nova não foi chamada numa IA de verdade (o marco não pede, para poupar cota). Vale conferir no primeiro uso real.
- Decisões D100 a D102 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta.

**Como ficou (marco 4.3):**
- **Pronto quando:** [x] o marco funciona com o provedor falso (`servidor/src/rotas/preferencias.test.ts`, `interface/src/telas/capitulo/GuardarComoPreferencia.test.tsx`, a aba nova em `interface/src/telas/gosto/Gosto.test.tsx` e o fluxo no Edge `e2e/preferencias.spec.ts`); telas conferidas nos dois temas.
- **Guardar como preferência?** Depois de um **Mudar algo** livre (não nos ajustes rápidos nem nos ajustes de trecho), uma faixa no topo do capítulo mostra o que eu pedi e uma regra proposta pela IA (tarefa `generalizar_preferencia`, grupo Leves, faixa rápida, sem a história no pedido: a regra tem de valer para qualquer uma), com **Tipo** (Fazer/Evitar) e o texto editáveis, **Guardar** e **Agora não**. Guardar cria uma regra `aprendida` em Meu gosto, com `historiaDeOrigem`, e avisa com **Ver**. A resposta fica registrada por trabalho (`localStorage`), então a pergunta não volta ao recarregar. Se a IA falha: **Tentar de novo** ou **Agora não**.
- **Meu gosto › Avaliações:** terceira aba, com as avaliações de todas as histórias (`GET /api/gosto/avaliacoes`: nota, comentário, data, link para o capítulo), resumo ("N capítulos avaliados: X gostei, Y não gostei"), filtro por nota e o alternador **Usar meus comentários nos pedidos à IA**. Quem avalia continua sendo o fim de cada capítulo.
- **Avaliações nos pedidos (opcional):** com `escrita.usarAvaliacoesNosPedidos` ligado (começa desligado; também em Configurações › Escrita), os 8 comentários mais recentes (até 240 caracteres cada, só os que têm comentário) vão no fim da camada de regras dos pedidos de escrita do capítulo, do plano de cenas, do Mudar algo e dos ajustes de trecho (`dominio/avaliacoes.ts`, `avaliacoes` em `montarPedido`).
- Ressalva: `generalizar_preferencia` não foi chamada numa IA de verdade (o marco não pede, para poupar cota). Vale conferir no primeiro uso real.
- Decisões D103 a D107 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta.

**Como ficou (marco 4.4):**
- **Pronto quando:** [x] o marco funciona com o provedor falso (`servidor/src/rotas/surpresas.test.ts`, `interface/src/telas/novoConto/ModoSurpresa.test.tsx` e o fluxo no Edge `e2e/surpresa.spec.ts`); telas conferidas nos dois temas.
- **Planejar:** no passo **Acontecimentos** (Rodada 5) há uma seção **Modo surpresa** com **Planejar surpresas**. A tarefa `planejar_surpresas` (grupo Planejamento, faixa rápida) recebe a premissa, o elenco, as escolhas, o número de capítulos e o que já está planejado, e devolve 1 a 3 reviravoltas (`SurpresasPlanejadas`: descrição, capítulo e momento). O app guarda cada uma como `Acontecimento` com `oculto: true` e `origem: 'ia'`; a tela mostra só "Uma surpresa planejada para o capítulo N" (no conto, "para o começo/meio/fim do conto"), com **Tirar**. O Resumo só conta quantas são.
- **Na escrita:** a surpresa de um capítulo só vai no pedido do plano de cenas e da escrita dele (`surpresasDoCapitulo`, camada `surpresas` nos modelos `plano_de_cenas`, `escrever_cena` e `escrever_capitulo_curto`); nunca na camada da história, na bíblia, no mapa nem nos outros capítulos. O plano de cenas é instruído a não contar o conteúdo nos objetivos.
- **Na bíblia:** seção **Surpresas** com "Uma surpresa planejada para o capítulo N" até o capítulo ser escrito; depois, o conteúdo e "Revelada no capítulo N".
- Ressalva: `planejar_surpresas` não foi chamada numa IA de verdade (o marco não pede, para poupar cota), e não dá para garantir que a IA nunca deixe escapar a surpresa no plano de cenas. Vale conferir no primeiro uso real.
- Decisões D108 a D112 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta.

**Como ficou (marco 4.5):**
- **Pronto quando:** [x] exportações geradas e conferidas sem IA (`servidor/src/rotas/exportar.test.ts`: zips e XML bem formados, `mimetype` do e-book guardado primeiro, PDF aberto de volta com o `pdf-lib`; fluxo no Edge `e2e/exportacao.spec.ts`); o PDF foi aberto no Edge e olhado página a página; telas conferidas nos dois temas.
- **Rota:** `POST /api/exportar` com `{ historiaId, capitulos?, biblia?, formato }` devolve o arquivo na hora (nada é gravado em disco). Sem `capitulos`, vão todos os que têm texto; `capitulos: []` com `biblia: true` exporta só a bíblia (os itens ocultos do modo surpresa não vão, como no `biblia.md`). Formatos: `docx`, `pdf`, `epub`, `md`, `txt`. Código em `servidor/src/exportacao/` (`documento.ts` lê o disco e separa em partes e blocos; um gerador por formato).
- **Tipografia do app:** títulos em IM Fell English, texto em Alegreya, notas e subtítulos em Alegreya Sans. No **PDF** (A5, texto justificado, número de página no pé, capa) e no **e-book** (um arquivo por capítulo, índice, CSS) as fontes vão dentro do arquivo; no **Word** (A4, estilos de título, capa sem número) o documento aponta para as fontes e o Word usa a Georgia se elas não estiverem instaladas. As fontes ficam em `servidor/src/exportacao/fontes/` e `npm run publicar` copia a pasta.
- **Interface:** o diálogo **Exportar** (`telas/historia/DialogoDeExportar.tsx`) tem o que exportar (a história inteira ou o conto, alguns capítulos com lista, só a bíblia; "incluir a bíblia no fim"), o formato e a dica do formato. Abre pelo menu `⋯` da história (**Exportar…**) e, no fim do capítulo, por **Exportar › Word, PDF, e-book…** (já com aquele capítulo marcado); os botões rápidos de `.md` e `.txt` do capítulo continuam.
- Ressalva: o Word e um leitor de e-book não estão instalados aqui; os arquivos foram conferidos pela estrutura (XML, zip, ordem dos elementos do formato) e o PDF visualmente, mas nunca abertos no Word nem num leitor de EPUB.
- Aproveitei para consertar uma corrida em `e2e/revisao.spec.ts`: o capítulo fica "pronto" antes de o trabalho acabar, e o teste mexia no texto cedo demais (falhava quase sempre, 409). Agora espera o trabalho concluir.
- Decisões D113 a D115 em [07](07_qualidade_e_riscos.md), todas decididas sem consulta.

---

## 7. Como conduzir cada sessão

1. **Começo:** ler o [CLAUDE.md](../CLAUDE.md), este roteiro e as seções dos documentos que o marco usa. Conferir a situação na tabela da seção 1.
2. **Plano do marco:** dividir em passos pequenos. Se algo no planejamento estiver ambíguo, perguntar antes de decidir.
3. **Construir com testes**, usando o provedor falso. A IA de verdade só nas verificações do marco, para gastar pouca cota.
4. **Conferir:** `npm run verificar`, a lista "Pronto quando" e, se houver tela nova, a checagem de design.
5. **Mostrar:** abrir o app no navegador do Claude e mostrar as telas novas, nos dois temas.
6. **Fechar:** commit com a mensagem `marco 1.x: <resumo>`, atualizar a tabela da seção 1 e registrar decisões novas em [07_qualidade_e_riscos.md](07_qualidade_e_riscos.md).
7. **Publicar** (`npm run publicar`) só no fim de cada etapa, ou quando eu pedir.

Tamanho: **um marco por sessão**. Os marcos 1.2 e 1.5 são maiores e podem precisar de duas.

### 7.1 Primeira sessão (antes do marco 1.1)

- [ ] `git init` e primeiro commit só com o planejamento.
- [ ] Conferir as versões: Node 24, npm 11, `claude` e `agy` (se mudaram, rodar `Testar IAs` assim que existir e regravar as amostras).
- [ ] Criar `.dados-dev/` e conferir que está no `.gitignore`.
- [ ] Ler [01_produto.md](01_produto.md) a [05_interface.md](05_interface.md) inteiros.
