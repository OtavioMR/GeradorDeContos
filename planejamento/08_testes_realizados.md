# 08. Testes realizados

> Responde: o que já foi testado de verdade com o `claude` e o `agy`, os comandos que funcionaram, os erros que ensinaram algo e onde estão as saídas guardadas.
> Testes feitos em **13/12/2026**. Novos testes das sessões de desenvolvimento entram aqui, com data.

---

## 1. Ambiente

| Programa | Versão | Onde está |
|---|---|---|
| `claude` (Claude Code) | 2.1.346 | `%USERPROFILE%\.local\bin\claude.exe` |
| `agy` (Antigravity) | 1.5.30 | `%LOCALAPPDATA%\agy\bin\agy.exe` |
| Node.js / npm | 24.21.0 / 11.19.0 | no PATH |
| git | 2.56.0 | no PATH |
| Compilador C# | o do .NET Framework 4 | `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe` |
| Edge | o do Windows 11 | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |
| Rust | não instalado | — |

Configuração do Claude: sem `CLAUDE.md` global e sem hooks em `~/.claude/settings.json`. Mesmo assim, o app usa `--safe-mode` para não depender disso.

---

## 2. Qualidade e tempo

### 2.1 Mesma abertura nas duas IAs

Pedido: abertura de um romance gótico, cerca de 900 palavras.

| | Claude Sonnet | Gemini 4 Carbon (médio) |
|---|---|---|
| Tempo | 24 segundos | 3 minutos |
| Texto | [claude_sonnet_abertura.md](amostras/textos/claude_sonnet_abertura.md) | [gemini_carbon_abertura.md](amostras/textos/gemini_carbon_abertura.md) |

Um teste só de cada; os tempos podem variar.

### 2.2 Capítulo gigante (Claude Sonnet)

Feito com um mapa de 6 cenas e depois uma cena por vez. Cada pedido levava o guia, o capítulo 1, o mapa e o que já estava escrito. Texto: [claude_sonnet_capitulo_gigante.md](amostras/textos/claude_sonnet_capitulo_gigante.md).

| Medida | Resultado |
|---|---|
| Tamanho | 43.663 caracteres (cerca de 8.000 palavras) |
| Tempo | cerca de 4 minutos |
| Cota do plano Pro | janela de 5 horas de 6% para 13%; semanal em 24% |
| Qualidade | A história avança de cena em cena, com consequências, sem recomeçar nem recapitular |
| Falhas | **Erro de continuidade com os copos de café:** ele guarda "o copo vazio", mas quem tinha esvaziado e ficado com o copo era ela. Alguns **vícios de escrita repetidos** |
| Ajuste | Para chegar aos 50 mil caracteres: 8 cenas, com controle de tamanho por cena (adotado em [04_ia.md](04_ia.md), seção 11) |

Este capítulo é o caso de teste do Raio-x e da revisão (marco 3.6): os dois precisam achar as repetições e o erro dos copos.

---

## 3. Viabilidade técnica

| Teste | Resultado | Detalhe |
|---|---|---|
| Claude mostrando o texto enquanto escreve | ✅ | `--output-format stream-json --include-partial-messages --verbose`; trechos em `text_delta` |
| Trocar as instruções do Claude pelas de escritor | ✅ | `--system-prompt` substitui as instruções padrão. O app usa `--system-prompt-file` |
| Claude com `--safe-mode` mantendo o login do plano | ✅ | Evento `init` com `apiKeySource: "none"` e lista de ferramentas vazia |
| Claude com resposta em formato fixo | ✅ | `--json-schema` devolveu `structured_output` com 3 títulos, em 1,3 s (Haiku) |
| Cota do Claude sem a tela interativa | ✅ | Evento `rate_limit_event` em toda chamada: uso da janela de 5 horas (0,27 a 0,30 durante os testes) e da semana, com horário de renovação |
| Cache do Claude | ✅ | O começo do pedido fica em cache por 1 hora (`ephemeral_1h_input_tokens`) |
| Gemini mostrando o texto enquanto escreve | ✅ | `--output-format stream-json`; trechos em `step_update.text_delta` |
| **Pedido grande no `agy`** (era o maior risco) | ✅ | 44 mil caracteres pela entrada do programa chegaram inteiros (21.908 tokens), em 11 s. Fim do limite de ~32 mil da linha de comando |
| `agy` com resposta em formato fixo | ✅ | `--json-schema` funcionou |
| Cota do Antigravity | ✅ | `agy usage`: Gemini e "Claude and GPT", janela de 5 horas e semana, com renovação |
| Modelos do Antigravity | ✅ | `agy models`: Gemini 4 Neon, Carbon e Hydrogen; Claude Sonnet 5.5 e Opus 5.5 (low, medium, high); orquestradores |
| Peso extra do `agy` | ⚠️ | Um pedido de duas frases usou 11.108 tokens de entrada: são as instruções próprias do `agy` |
| Tempo limite do `agy` | ✅ | `--print-timeout` é 0 por padrão (espera o fim). O app controla o tempo por conta própria |
| Conversas do `agy` | ⚠️ | O `agy` guarda cada conversa no PC. O app apaga só as que criar (`agy conversations clean <id> --yes`) |
| Lançador e janela | ✅ | `csc.exe`, `msedge.exe` e o WebView2 presentes |

---

## 4. Comandos que funcionaram

**Claude** (pedido pela entrada do programa):

```
claude -p --safe-mode --model sonnet --tools "" --strict-mcp-config
       --disable-slash-commands --no-session-persistence --permission-prompts none
       --output-format stream-json --include-partial-messages --verbose
       --system-prompt-file <arquivo> [--json-schema '<esquema>']
```

**Antigravity** (pedido pela entrada do programa, uma linha de JSON):

```
agy --model gemini-4-carbon-medium --sandbox --disable-slash-commands
    --output-format stream-json --input-format stream-json [--json-schema '<esquema>'] -p=
```

Linha de entrada: `{"event":"user","message":{"role":"user","content":"<pedido>"}}`

**Cuidados aprendidos**

| Erro visto | Causa | Solução |
|---|---|---|
| O `agy` tratou `--model` como se fosse o pedido | `-p` lê o argumento seguinte | `-p=` sempre **por último** e com `=` |
| O `agy` reclamou de falta do campo `event` | Formato errado da linha de entrada | Usar `{"event":"user","message":{...}}` |
| Pedido longo como argumento poderia passar do limite | Windows limita a linha de comando a ~32 mil caracteres | Pedido sempre pela entrada do programa; no Claude, as instruções por arquivo |
| `--bare` não usa o login do plano | Esse modo só aceita chave de API | Nunca usar `--bare`; usar `--safe-mode` |

**Comandos antigos**, do primeiro teste, substituídos pelos de cima: `claude -p --model sonnet --tools "" --strict-mcp-config --no-session-persistence` e `agy -p "<pedido>" --model gemini-4-carbon-medium --sandbox --print-timeout 5m`.

---

## 5. Conversas de teste no Antigravity

Os testes deixaram estas conversas guardadas pelo `agy` (as minhas outras conversas não fazem parte da lista e não devem ser apagadas):

| Id | Hora (13/12) | O que foi |
|---|---|---|
| `c29ccf3d-a355-4c96-827a-9bdc65819253` | 22:21 | Teste de qualidade do Gemini (abertura) |
| `27abfeea-38bc-473b-ae52-53a1e513b41f` | 22:47 | Tentativa com erro de formato |
| `8bdc113c-4d5c-4ed0-9c5e-deb0702e2e75` | 22:47 | Tentativa com erro de formato |
| `09dab64e-9a19-4c79-884d-71774ae92e15` | 22:47 | Tentativa com erro de formato |
| `ecdcfcbc-4cf1-49db-9ffd-31536c6b6aad` | 22:47 | Tentativa com erro de formato |
| `fc87a7d5-c1d2-4538-8f77-6bdc1d131466` | 22:48 | Pedido de 44 mil caracteres |
| `c45613b9-f3f9-4044-8980-9316689afdbe` | 23:03 | Teste de `--json-schema` |
| `dd812543-8349-4724-b0dd-e889840de1d3` | 23:07 | Gravação da amostra `agy_texto_ao_vivo.jsonl` |

Para apagar uma: `agy conversations clean <id> --yes`.

---

## 6. Amostras guardadas

| Arquivo | O que é | Uso |
|---|---|---|
| [textos/claude_sonnet_abertura.md](amostras/textos/claude_sonnet_abertura.md) | Abertura escrita pelo Claude Sonnet | Texto do provedor falso; comparação |
| [textos/gemini_carbon_abertura.md](amostras/textos/gemini_carbon_abertura.md) | A mesma abertura pelo Gemini Carbon | Texto do provedor falso; comparação |
| [textos/claude_sonnet_capitulo_gigante.md](amostras/textos/claude_sonnet_capitulo_gigante.md) | Capítulo gigante, cena por cena | Provedor falso; caso de teste do Raio-x e da revisão |
| [saidas_dos_programas/claude_texto_ao_vivo.jsonl](amostras/saidas_dos_programas/claude_texto_ao_vivo.jsonl) | Saída real do Claude escrevendo (42 eventos, com `rate_limit_event`) | Testes do leitor do Claude |
| [saidas_dos_programas/claude_resposta_estruturada.jsonl](amostras/saidas_dos_programas/claude_resposta_estruturada.jsonl) | Saída real com `--json-schema` | Testes das tarefas estruturadas |
| [saidas_dos_programas/agy_texto_ao_vivo.jsonl](amostras/saidas_dos_programas/agy_texto_ao_vivo.jsonl) | Saída real do `agy` escrevendo (15 eventos) | Testes do leitor do `agy` |
| [saidas_dos_programas/agy_usage.txt](amostras/saidas_dos_programas/agy_usage.txt) | Saída do `agy usage` | Testes da leitura da cota |
| [saidas_dos_programas/agy_models.txt](amostras/saidas_dos_programas/agy_models.txt) | Saída do `agy models` | Testes do catálogo |

---

## 7. Marco 1.2 (15/12/2026)

Versões: `claude` 2.1.348, `agy` 1.5.31. Quase tudo gastou cota mínima (pedidos de poucas palavras, Haiku e Gemini Neon/Carbon).

| Verificação | Resultado |
|---|---|
| **Testar IAs** (tela Configurações › IAs) | Claude Haiku em 1,8 s, `apiKeySource: "none"` (acesso pelo plano). Gemini Carbon em 8,7 s. As cotas apareceram. A conversa do `agy` foi apagada (0 conversas do dia em `agy conversations list`) |
| `npm run amostras` | Gravou de novo as saídas do `claude` (texto e estruturada) e do `agy` (texto, estruturada, `usage`, `models`); nova amostra `agy_resposta_estruturada.jsonl`. O `rate_limit_event` ganhou o campo `usageScopes` (ignorado sem problema) |
| Item 6: `agy` e ferramentas em pedido de texto | Nos pedidos de texto só apareceram os passos `user_input`, `agent_response` e `finish`: nenhuma ferramenta |
| Item 7: 150 mil caracteres pela entrada do `claude` | Passou: 150.044 caracteres, 66.585 tokens de entrada, os dois códigos do começo e do fim foram repetidos, 2,7 s |
| Item 8: esquema grande (~2,2 mil caracteres) | Passou no Claude Haiku (19 s) e no Gemini Neon baixo (21 s), **depois de tirar a chave `$schema`** (o `claude` recusa com ela; D28) |
| Item 9: `agy --mode plan` | Sem efeito: o programa avisa "--mode plan has no effect while slash command expansion is disabled". Não serve de proteção |
| **Item 10: permissão no `agy`** | **Achado de segurança.** Com `-p --sandbox` o `agy` **não pede permissão**: `write_file` criou um arquivo na pasta e outro **fora** dela, e `run_command` executou `echo ola > comando.txt`. O `--sandbox` não impede nada disso. Mitigação adotada (D26): pasta vazia nova por chamada, apagada no fim, com aviso se sobrar arquivo. Os pedidos de texto não pedem ferramentas, mas a proteção real depende do modelo obedecer. Para endurecer mais, investigar regras de `permissions` no `settings.json` do `agy` |
| Item 2: agente personalizado (`--agent`) | **Pendente.** `agy agent` não lista nenhum; a personalização é por arquivos `agents.json` (global ou da pasta). Não testado |
| Item 1: mensagem de cota esgotada | **Pendente**, só dá para anotar quando a cota acabar de verdade |

Outros achados: o `agy` tem `--effort none|low|medium|high|xhigh|max`; um status `allowed_warning` no `rate_limit_event` não significa cota esgotada (D27); saída com código diferente de zero e sem resultado vira o erro "O Claude/Antigravity parou com um erro: <última linha>".

---

## 8. Marco 1.4 (15/12/2026)

Versões: `claude` 2.1.348, `agy` 1.5.31. Servidor próprio com pasta de dados temporária, **com o guia de preferências copiado** (cada pedido leva ~14 mil tokens de entrada). Planejamento de um conto pelas quatro tarefas rápidas, com as IAs padrão: Sonnet (esforço alto) em `ideias_de_premissa` e `decidir_por_mim`; Haiku (esforço baixo) em `sugerir_opcoes` e `sugerir_titulos`.

| Tarefa | IA | Tempo | Saída (tokens) | Resultado |
|---|---|---|---|---|
| `ideias_de_premissa` | Claude Sonnet | 8,6 s | 737 | 3 ideias bem diferentes (romance gótico, drama familiar, romance dramático), com título, premissa em duas frases, gancho e gênero |
| `sugerir_opcoes` (lista: ritmo do romance) | Claude Haiku | 4,1 s | 468 | 3 opções do catálogo, cada uma com um motivo que cita a premissa |
| `sugerir_opcoes` (texto livre: onde e quando) | Claude Haiku | 7,8 s | 1.220 | 3 propostas boas, mas **longas demais** (um parágrafo cada). Modelo ajustado para "uma frase curta, até 25 palavras"; não testado de novo |
| `sugerir_titulos` | Claude Haiku | 2,5 s | 113 | 5 títulos curtos e variados, sem aspas |
| `decidir_por_mim` (7 campos de uma vez) | Claude Sonnet | 8,2 s | 871 | Todos os valores dentro do catálogo; gênero com duas opções ("Romance gótico, Slice of life"); cada justificativa liga a escolha à premissa |

**Verificação 4 (Haiku nas tarefas leves): passou.** As sugestões e os títulos ficaram bons e coerentes com a premissa, em 2,5 a 8 s. O tempo de uma sugestão de lista (4 s) é aceitável com o "A IA está pensando…" na tela. As cinco chamadas passaram no esquema JSON na primeira tentativa (nenhuma nova tentativa). A cota do Claude depois das chamadas: 76% na janela de 5 h e 20% na semana (inclui o meu uso anterior, então não dá para isolar o custo das cinco chamadas; foram ~75 mil tokens de entrada, quase tudo o guia).

**Fluxos automáticos (`npm run e2e`, IA de teste):** planejar um conto do começo ao fim com as cinco marcas de origem; fechar no meio e retomar no mesmo passo; "Decide o resto por mim"; cota esgotada no meio de uma sugestão (a tela explica e o trabalho é cancelado, sem ficar preso na fila).

---

## 9. Marco 1.5 (15/12/2026)

Dados em `.dados-dev`, com o guia de preferências real carregado (29.069 caracteres) e as 10 regras rápidas ativas.

### Item 1 de 04_ia §16: mensagem de cota esgotada no `claude`

Ao iniciar a Verificação 3 no Claude Sonnet, a cota de 5 horas do plano Pro acabou. Mensagem real recebida:

> `You've hit your 5-hour limit · resets 11:30pm (America/Sao_Paulo)`

O `LeitorDoClaude` classificou corretamente como `COTA_ESGOTADA`, com `renovaEm: "2026-12-16T02:30:00.000Z"` (23h30 BRT).

### Verificação 5 de 04_ia §16: Gemini Neon × Carbon

Mesma cena (cena 1 de 3, alvo 900 palavras, ~19 mil tokens de entrada com o guia), rodada pelo provedor `agy` com limpeza automática das conversas criadas (nenhum arquivo sobrou na pasta temporária).

| Modelo real | Tempo | Palavras | Caracteres | Tokens (entrada / saída) | Observações |
|---|---|---|---|---|---|
| `gemini-4-neon-medium` | 43,0 s | 1.035 | 5.911 | 19.037 / 3.643 | Rápido e direto; prosa natural em PT-BR, manteve a meta de palavras |
| `gemini-4-carbon-medium` | 280,5 s | 924 | 5.290 | 19.021 / 30.785 | 6,5× mais lento e 8,5× mais tokens de saída (raciocínio); boa prosa, mas bem pesado para cena a cena |

Cota do `agy` (as duas chamadas juntas): `gemini_cinco_horas` passou de **18%** para **26%** (+8 pp) e `gemini_semana` passou de **33%** para **35%** (+2 pp).

### Contos de verdade com o Claude Sonnet (16/12/2026)

Feitos depois da renovação da cota, pelo servidor de desenvolvimento (`claude` 2.1.348, esforço padrão, guia e regras carregados).

| Conto | Cenas | Palavras | Caracteres | Tempo total | Cota da janela de 5 h |
|---|---|---|---|---|---|
| Normal, "O homem na janela" | 3 | 3.143 | 17.232 | 2 min 30 s | 2% → 6% (+4 pp) |
| Gigante, "O registro da água" | 8 | 8.950 | 48.909 | 7 min 41 s | 6% → 18% (+12 pp) |

Os dois terminaram na primeira tentativa, dentro da faixa do tamanho. O normal foi aberto na tela de leitura do app. O plano de cenas levou de 48 a 56 s; cada cena, de 27 a 71 s. O gigante gastou mais tempo e cota que a estimativa da época (4 a 5 min, 7 a 8%), e a tabela de [04_ia.md](04_ia.md) §11.1 foi atualizada com estas medições (D47).

### Verificação 3 de 04_ia §16: esforço no Sonnet

A mesma cena (cena 1 de "O homem na janela", pedido idêntico, ~16 mil tokens de entrada).

| Esforço | Tempo | Palavras | Saída (tokens) | Observações |
|---|---|---|---|---|
| padrão | 26 s | 1.006 | 2.366 | Boa; mais explicativa sobre a rotina da personagem |
| médio | 25 s | 1.081 | 3.254 | Boa; detalhes mais concretos |
| alto | 41 s | 1.098 | 5.403 | A melhor das três: mais ação e detalhe, menos explicação; 1,6× o tempo e 2,3× os tokens de saída do padrão |

As três seguiram o plano. Cota: de 18% a 21% na janela de 5 h com as três juntas. É uma amostra só: o padrão da escrita continua `padrao`.

### Fluxos automáticos (`npm run e2e`, IA de teste)

Os 4 fluxos de `e2e/escrita.spec.ts` passaram no Edge: escrever do Resumo até a leitura com capítulo salvo e link **Ler** na Biblioteca; **Ver o plano de cenas antes** editando uma cena e aprovando; cartão de decisão da cota (`#erro:cota`) e **Parar aqui**; fechar a janela no meio e reabrir vendo o capítulo pronto e o aviso "Enquanto você estava fora".

---

## 10. Ainda a verificar

Faltam o item 2 (agente personalizado no `agy`) e o endurecimento do `agy` (seção 7). Os itens 1 (mensagem de cota esgotada do `claude`), 3 (esforço no Sonnet) e 5 (Gemini Neon × Carbon) foram feitos no marco 1.5 (seção 9); o item 4 foi feito no marco 1.4 (seção 8). A lista está em [04_ia.md](04_ia.md), seção 16.

---

## Marco 1.6: "Mudar algo" com o Claude Sonnet (16/12/2026)

Conto de teste com três cenas curtas, pedido "na cena do corredor, ela devia estar mais magoada". O trabalho terminou em cerca de 10 s: a cena 2 (a do corredor) foi reescrita e as cenas 1 e 3 ficaram idênticas, caractere por caractere.

---

## Marco 2.1: personagens com o Claude de verdade (19/12/2026)

Servidor próprio com pasta de dados temporária e o guia copiado, pelos mesmos pedidos que a tela faz (`POST /api/tarefas`), sem clicar na tela. IAs padrão: Sonnet (esforço alto) em `criar_personagem`; Haiku em `sugerir_opcoes`.

| Chamada | IA | Tempo | Tokens (entrada / saída / cache lido) | Resultado |
|---|---|---|---|---|
| `criar_personagem`, "Com ajuda da IA" (ideia "gótica, nordestina, irônica e muito apegada") | Claude Sonnet | 33,6 s | 16.406 / 3.481 / 0 | Ficha completa com os 39 campos, todos dentro do esquema na primeira tentativa (listas e as 5 escalas com valores do catálogo). Segue a ideia de perto, com contradições e campos que se ligam (o passado explica os medos e as manias). Sotaque paraibano discreto, sem caricatura |
| `criar_personagem`, "A IA cria" (papel Coadjuvante, sem ideia) | Claude Sonnet | 24,3 s | 1.326 / 2.217 / 15.105 | Ficha completa e válida, papel respeitado. **Observação:** sem ideia, a IA seguiu o guia e criou alguém parecido com o primeiro (gótica nordestina que trabalha num sebo). Como a lista de nomes existentes só leva nomes, não evita perfis parecidos |
| `sugerir_opcoes` num campo da ficha (Medos, com o resto preenchido) | Claude Haiku | 5,6 s | 17.142 / 675 / 0 | 3 medos específicos, cada um ligado ao passado da ficha, com motivo |

Cota do Claude depois das três chamadas: 25% na janela de 5 h e 32% na semana (inclui o meu uso anterior).

**Para acompanhar:** "A IA cria" sem ideia tende a repetir o perfil do guia. Se incomodar no uso, mandar no pedido um resumo curto dos personagens já existentes (não só os nomes) e pedir variedade.

## Marco 2.2: voz com o Claude de verdade (19/12/2026)

Pelo servidor de desenvolvimento (`npm run dev`, dados de teste, guia carregado), clicando na própria tela, na ficha da Sabina (gótica, nordestina, irônica, com a ficha quase toda preenchida pela IA no marco 2.1). IAs padrão do grupo: Sonnet em `testar_voz` (Escrita), Haiku em `resumir_personagem` (Leves).

| Chamada | IA | Tempo | Tokens (entrada / saída / cache lido) | Resultado |
|---|---|---|---|---|
| `testar_voz` (Testar a voz) | Claude Sonnet | 5,1 s | 14.467 / 330 / 0 | As três falas aparecem no painel, cada uma com travessão e na voz da ficha (ironia, sebo, "café horrível da esquina", ciúme disfarçado de "só tô comentando"). Usou o nome de outro personagem da galeria que está nas relações dela. **Guardar como exemplo de fala** gravou a fala "Com carinho" na ficha |
| `resumir_personagem` (Resumir com a IA) | Claude Haiku | 2,3 s | 14.210 / 116 / 0 | Uma linha específica e fiel à ficha, mas com 26 palavras (o pedido diz até 20). Aparece na galeria |

Cota do Claude depois das duas chamadas: 49% na janela de 5 h e 35% na semana (inclui o meu uso anterior do dia).

**Para acompanhar:** o resumo passou um pouco das 20 palavras; se ficar comprido demais no cartão da galeria, apertar o pedido ou cortar na tela. A tela aceita até 300 caracteres.

## Marco 2.3: planejamento completo com o Claude de verdade (19/12/2026)

Pelo servidor de desenvolvimento (`npm run dev`, dados de teste, guia carregado), clicando na própria tela: um conto novo no ritmo **Completo** ("Uma restauradora de livros e um carteiro aposentado trocam bilhetes escondidos num romance antigo"), com a Sabina da galeria no elenco e o Romance da rodada Tom em "Bastante". As outras perguntas ficaram em "A IA decide" e o final em aberto. IA padrão do grupo Planejamento: Sonnet.

| Chamada | IA | Tempo | Tokens (entrada / saída / cache lido) | Resultado |
|---|---|---|---|---|
| `sugerir_acontecimentos` (Sugerir acontecimentos) | Claude Sonnet | 13,9 s | 15.005 / 1.445 / 0 | Três acontecimentos (começo, meio, fim) que nascem da ficha da Sabina: o medo de que alguém suma sem avisar, como o pai, virou "o esconderijo do livro amanhece vazio" no meio. Aceitei um e descartei outro |
| `decidir_por_mim` (ao entrar no Resumo, 21 perguntas de todas as rodadas) | Claude Sonnet | 42,9 s | 19.497 / 5.493 / 0 | Todas as 21 respostas válidas e coerentes entre si e com o acontecimento aceito (slow burn, insegurança "muita", brigas silenciosas, Recife de hoje), cada uma com o motivo. O Resumo mostra em "O que você definiu" a premissa, a Sabina, o acontecimento (no meio) e o Romance; o resto em "O que a IA decidiu", com **Trocar** |

**Para acompanhar:** decidir as 21 perguntas de uma vez leva uns 40 segundos no Sonnet com esforço alto (cinco vezes o "cerca de 10 segundos" da tela). Se incomodar, passar o `decidir_por_mim` do Resumo para o Haiku ou baixar o esforço só nessa tarefa.

## Marco 2.4: bíblia com o Claude de verdade (19/12/2026)

Pelo servidor real usando `.dados-dev/`, na história `jrcrrzo4` planejada no marco 2.3 (com guia carregado e ficha da Sabina no elenco). Também valida o item 8 de `04_ia.md` §16 (esquema grande no `--json-schema`).

| Chamada | IA | Tempo | Resultado |
|---|---|---|---|
| `gerar_biblia` (5 seções do conto) | Claude Sonnet | 52,4 s | Concluído na primeira tentativa: `identidade(4)`, `premissa(4)`, `personagens(4)`, `dinamica(4)`, `estilo(3)`. O esquema estruturado com chaves fixas por seção passou no `--json-schema` |
| `refazer_secao_biblia` (seção `dinamica`, com 1 item travado `p8j1o5s4` e instrução "Deixe o ciúme mais contido e silencioso.") | Claude Sonnet | 16,1 s | Concluído: o item travado permaneceu idêntico (`travado: true`, mesmo texto e id), e a seção terminou com 4 itens |
| `condensar_biblia` (disparado ao aprovar a versão 2) | Claude Haiku | 11,1 s | Concluído: versão aprovada `2`, `resumoParaPedidos` com 5.517 caracteres |

O arquivo `.dados-dev/historias/conto-novo--jrcrrzo4/biblia.md` foi gerado com 9.209 caracteres, com cabeçalho de versão/aprovação e seções em Markdown legível fora do app.

---

## Marco 3.5: Painel da história com 3 capítulos reais (19/12/2026)

Série de teste criada em `.dados-dev/` (`c64prup2`, "A Chave da Varanda", 3 capítulos curtos, total de 4.043 palavras), escrita em sequência com o Claude Sonnet (`claude-sonnet-5-5`), gerando `plano_de_cenas`, `escrever_capitulo_curto` e `registrar_continuidade` em cada capítulo. Cota do Claude na janela de 5 h passou de 84% para 91%; semanal manteve-se em 40%.

| Capítulo | Palavras | Tempo (`plano` / `escrita` / `continuidade`) | Registro e evolução de `Isadora e Caio` |
|---|---|---|---|
| 1 | 1.385 | 29,4 s / 36,0 s / 30,5 s | Proximidade `2/5`, Confiança `1/5`, Tensão `4/5` (desconfiança inicial na chegada) |
| 2 | 1.320 | 30,7 s / 32,6 s / 30,2 s | Proximidade `3/5`, Confiança `2/5`, Tensão `3/5` (acham a chave e o envelope) |
| 3 | 1.338 | 44,6 s / 34,5 s / 50,9 s | Proximidade `4/5`, Confiança `4/5`, Tensão `2/5` (`Próximos e confiantes`, verdade dita) |

**Conferência visual no Edge (`.dados-dev/`, temas escuro e claro, 1280×860, 900×800 e 640×430):**
- **Relações:** exibiu 5 pares (`Isadora e Caio` em 3 capítulos, `Isadora e Tia Marta` nos caps. 1 e 3, mais 3 pares de 1 capítulo), com gráfico de linhas distintas, inspeção por capítulo e bom contraste nos dois temas.
- **Quem sabe o quê:** exibiu 11 segredos consolidados nas 4 colunas (`Isadora`, `Caio`, `Tia Marta`, `Renato`), incluindo `Acredita errado` ("Acredita: O diário ainda está desaparecido e a chave da varanda se perdeu há anos.") e atualização de `Sabe` após revelações, além dos cartões de situação dos 4 personagens.
- **Pontas soltas e Fatos fixos:** 2 pontas abertas e 7 resolvidas ao longo dos 3 capítulos; 36 fatos fixos extraídos dos capítulos. A inspeção visual levou ao ajuste de alinhamento do botão **Ver capítulo** em textos longos e ao recolhimento da lista `O que sabe` acima de 5 itens nos cartões de personagens.

---

## Marco 3.6: Raio-x e revisão automática no capítulo gigante (19/12/2026)

Validação feita em `.dados-dev/` (`zijhm80k`, "Teste Raio-x e Revisão (Gigante)") usando o texto real de [claude_sonnet_capitulo_gigante.md](amostras/textos/claude_sonnet_capitulo_gigante.md) (7.802 palavras, 6 cenas) e o próprio código do app (`montarPedidoDeRevisao` + `ProvedorClaude`, modelo `claude-sonnet-5-5`, esforço médio, sem chave de API).

| Etapa | Resultado |
|---|---|
| **Raio-x local** (sem IA) | Achou `"com o copo vazio"` (3×), gestos repetidos (`canto da boca` 3×, `piscar` 3×, `sobrancelhas` 2×, `franzir a testa` 2×), palavras em excesso (ex.: `olhou`, `copo`, `guarda-chuva`, sem incluir `Caio`/`Isadora`), vício `"não era X, era Y"` e ritmo completo (52% diálogo, 9,5 palavras/frase, 22,4 palavras/parágrafo, 6 cenas entre 1.182 e 1.418 palavras). |
| **`revisar_capitulo` (real)** | **36,6 s**, `34.936` tokens de entrada / `4.947` de saída (`cacheLido: 0`). Cota do Claude mantida em **91%** (5 h) e **40%** (semanal). Devolveu **2 avisos**, ambos com citação exata única (`ocorrencias: 1`, `aplicavel: true`): **(1) Alta — continuidade:** `"Caio enfiou o copo vazio dentro do outro, abriu o guarda-chuva"` (apontou que Isadora havia ficado com o copo vazio e Caio não havia esvaziado o dele); **(2) Baixa — continuidade:** `"de mãos nos bolsos, o caderno frio contra a barriga"` (apontou que Caio segurava o guarda-chuva aberto e o caderno aberto na mão). |

**Conferência visual no Edge (`.dados-dev/`, temas escuro e claro, 1280×860 e 640×800):**
- Painel **Raio-x e revisão** ao lado da leitura com excelente legibilidade nos dois temas, barras douradas por cena, sublinhado ondulado `--alerta` em `"com o copo vazio"` e `--erro` + foco `--foco` no trecho dos copos de café, além de alternador **Revisão automática** em Configurações › Escrita.
- Ajuste fino pós-inspeção: adicionado `padding: 0 2px`, `border-radius: 3px` e `box-decoration-break: clone` em `.marcacao[data-foco='true']` para dar respiro ao contorno quando um aviso quebra de linha.

