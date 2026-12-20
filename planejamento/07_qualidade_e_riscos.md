# 07. Qualidade, decisões e riscos

> Responde: como o app é testado, quando algo está pronto, por que cada decisão importante foi tomada, o que pode dar errado e o que ainda depende de mim.

---

## 1. Estratégia de testes

| Camada | Ferramenta | O que cobre |
|---|---|---|
| **Lógica** | Vitest | Armazém (gravação segura, travas, migrações), contagem de palavras, pós-processamento, leitores das saídas das IAs (com as saídas reais), montador de pedidos e orçamento, cálculo do estado da continuidade, Raio-x, leitura da cota, catálogo de campos → esquemas JSON |
| **Servidor** | Vitest + Fastify `inject` | Cada rota, com uma pasta de dados temporária; segurança (chave, `Host`, `Origin`); fila de trabalhos com o provedor falso (pausar, cancelar, duas faixas, recuperação depois de desligar) |
| **Componentes** | Vitest + Testing Library | Os estados de cada componente: vazio, carregando, erro e cheio; teclado nos componentes interativos |
| **Fluxos completos** | Playwright com o Edge | Primeira execução; novo conto → escrever → mudar algo → desfazer → exportar; personagens dos três jeitos e o mesmo em duas histórias; cota acabou → trocar de IA; fechar no meio → continuar. Tudo com o provedor falso |
| **Contraste** | Teste próprio | Todas as combinações de texto e fundo dos tokens, nos dois temas, acima de 4,5 |
| **IA de verdade** | À mão, por marco | As verificações listadas em cada marco do roteiro, anotadas em [08_testes_realizados.md](08_testes_realizados.md) |

**Regras**
- Nenhum teste automático chama a IA de verdade. Os testes rodam sem internet e sem gastar cota.
- **Saídas reais como referência:** os leitores do `claude` e do `agy` são testados com as gravações de [amostras/saidas_dos_programas/](amostras/saidas_dos_programas/). Depois de uma atualização dos programas, `npm run amostras` grava de novo, e os testes mostram se algo mudou.
- **Pedidos de referência:** o pedido montado de cada tarefa fica salvo como referência no teste. Uma mudança sem querer no texto enviado à IA aparece na hora.
- Erros simulados pelo provedor falso (`#erro:cota`, `#erro:corte`, `#erro:tempo`, `#erro:login`, `#erro:formato`, `#lento`) cobrem as telas de erro.

---

## 2. Definição de pronto

Um marco só está **pronto** quando:

- [ ] Todos os itens "Pronto quando" do [roteiro](06_roteiro.md) foram conferidos.
- [ ] `npm run verificar` passa (tipos, lint, estilo e todos os testes).
- [ ] Nenhuma cor fora dos tokens e nenhum texto de tela fora de `textos/pt-BR.ts`.
- [ ] Telas novas passaram pela checagem de design ([05_interface.md](05_interface.md), seção 14).
- [ ] Os documentos do planejamento foram atualizados se algo mudou durante a construção. **Os documentos são a fonte da verdade**: código e documento não podem discordar.
- [ ] Commit feito e a situação atualizada no roteiro.

---

## 3. Registro de decisões

| # | Decisão | Alternativas consideradas | Por quê |
|---|---|---|---|
| D1 | **App web local** (Node + React) numa **janela do Edge em modo app** | Electron; Tauri; programa Windows nativo; site comum no navegador | Parece programa sem o peso do Electron (~150 MB). Tauri exige Rust, que não está instalado. O Edge já vem no Windows 11. Escolha minha na entrevista |
| D2 | **Lançador `.exe` em C#**, compilado com o `csc.exe` do próprio Windows | `.vbs`; `.bat`; atalho direto para o Node | O VBScript está sendo removido do Windows. O `.bat` abre janela de terminal. O `.exe` não abre nada e pode mostrar mensagens de erro claras |
| D3 | **Arquivos JSON e Markdown**, sem banco de dados | SQLite | Legível sem o app, cópia de segurança simples, sem bibliotecas nativas para compilar |
| D4 | **Dados reais fora do repositório** (`Documentos\Histórias - Gerador de Contos`) e desenvolvimento em `.dados-dev` | Pasta `dados/` dentro do projeto | Nenhum comando de desenvolvimento consegue apagar as minhas histórias |
| D5 | **Claude com `-p --safe-mode`**, sem ferramentas, instruções de sistema por arquivo; **nunca `--bare`** | `--bare`; instruções na linha de comando | `--bare` só aceita chave de API. A linha de comando do Windows tem limite de ~32 mil caracteres e o guia tem 30 mil |
| D6 | **`agy` pela entrada do programa** (`stream-json`), com `-p=` por último, apagando só as próprias conversas | Pedido como argumento | Testado: 44 mil caracteres chegaram inteiros. As conversas que eu tenho no Antigravity não são tocadas |
| D7 | **Escrita cena por cena** nos tamanhos normal, longo e gigante | Capítulo inteiro numa resposta | Controle de tamanho, progresso real, salvamento a cada cena e retomada exata. Funcionou no teste do capítulo gigante |
| D8 | **Uma escrita longa por vez**, com uma faixa à parte para tarefas rápidas | Tudo em paralelo; tudo em fila única | Não gasta cota em paralelo e ainda permite usar **Sugerir** enquanto um capítulo é escrito |
| D9 | **SSE** para o texto ao vivo | WebSocket | Mais simples, reconecta sozinho, e a conversa é quase toda do servidor para a tela |
| D10 | **Bíblia estruturada** (seções e itens em JSON) + `biblia.md` gerado para leitura | Bíblia em texto corrido | Só com itens separados dá para ter origem, trava e "refazer seção" preservando o travado |
| D11 | **Continuidade em registros por capítulo** + estado calculado | Um documento único atualizado pela IA | Corrigir um registro corrige o estado; nada se perde por reescrita da IA; o pedido fica do mesmo tamanho em séries longas |
| D12 | **Estilo livro** (papel e tinta), tema escuro como padrão | Gótico elegante com fundo vinho | Escolha minha depois de ver o protótipo |
| D13 | **Etapa 1 = conto único completo**, com personagens simples antes da galeria | Começar pela galeria e pela bíblia | Já dá para usar de verdade no fim da primeira etapa |
| D14 | **Fontes e bibliotecas dentro do app**, sem nada da internet além das IAs | Google Fonts e CDNs | Funciona sem internet, abre mais rápido e não vaza nada |
| D15 | **Sem chave de API**, com a checagem `apiKeySource` a cada chamada | — | Regra do planejamento: o uso precisa sair do plano, não ser cobrado à parte |
| D16 | **Desfazer e lixeira** no lugar de pedidos de confirmação | "Tem certeza?" em tudo | Menos interrupção e mais segurança de verdade |
| D17 | **Nomes do domínio em português, sem acento**, no código | Inglês | O código conversa com estes documentos |
| D18 | **Versão publicada separada do desenvolvimento** (`npm run publicar`) | Usar direto a pasta de desenvolvimento | Um desenvolvimento pela metade nunca quebra o app do dia a dia |
| D19 | **Perfil próprio do Edge** para a janela do app | Perfil normal do Edge | As extensões do meu Edge não rodam dentro do app, e as permissões (notificações) ficam separadas |
| D20 | **Claude pelo Antigravity como reserva** quando a cota do plano Pro acaba | Só Gemini como reserva | Mesma família de modelo, então o estilo muda pouco no meio de um capítulo; a cota é separada |
| D21 | **Chave de segurança na URL só nos canais de eventos** (SSE); nas demais rotas, no cabeçalho `X-Chave`. A chave é trocada por `***` no log | Cookie; chave na URL em tudo; WebSocket | O `EventSource` do navegador não aceita cabeçalhos. A chave é por execução e o `Host` e o `Origin` também são conferidos |
| D22 | **Tema escrito na página pelo servidor**, e o `tema-inicial.js` (arquivo à parte) só resolve "Seguir o Windows" | Script dentro do HTML; guardar o tema no `localStorage` | A CSP só aceita `script-src 'self'`, então não pode haver script dentro do HTML. Sem piscada ao abrir |
| D23 | **No desenvolvimento, a pasta de histórias real é recusada** (`GC_DADOS` apontando para ela faz o servidor não ligar) | Confiar só na regra do CLAUDE.md | A regra vira código: nenhum comando de desenvolvimento consegue tocar nas minhas histórias |
| D24 | **O servidor só cria `config.json` na primeira mudança**, e "primeira execução" é a pasta de dados não existir | Criar `config.json` ao ligar | Dá para saber que é a primeira execução sem um arquivo-marcador, e ligar o servidor não grava nada |
| D25 | **ESLint 9** (não 10) e **TypeScript 6** | ESLint 10 | O plugin de acessibilidade (jsx-a11y) ainda não aceita o ESLint 10. Subir quando aceitar |
| D26 | **`agy` roda numa pasta vazia nova a cada chamada**, apagada no fim; se sobrar arquivo, o app registra um aviso | Confiar no `--sandbox` | Testado em 15/12/2026: com `-p --sandbox` o `agy` **usa ferramentas sem pedir permissão** (criou arquivos dentro e **fora** da pasta e rodou um comando). O `--sandbox` não protege. Ver 08, seção 7 |
| D27 | **`allowed_warning` do `claude` não é cota esgotada**; só status que não começa com `allowed` é | Tratar qualquer aviso como esgotada | O aviso chega antes de acabar, e parar o trabalho ali desperdiçaria cota que ainda existe |
| D28 | **`--json-schema` sem a chave `$schema`** (`esquemaParaIA`) | Mandar o esquema do zod como sai | O `claude` recusa o esquema com `$schema` e sai com erro 1 |
| D29 | **Trabalhos concluídos ficam 30 dias** na pasta `trabalhos/`; os modelos `.hbs` precisam ser copiados pelo `npm run publicar` (marco 1.7) | Apagar ao concluir | Dá para ver o histórico da Atividade e o texto de cada passo; o `.hbs` não é compilado junto com o TypeScript |
| D30 | **O fim das boas-vindas fica em `config.json`** (`boasVindasConcluidaEm`), gravado só por `POST /api/boas-vindas/concluir`; o `PATCH /api/config` não aceita o campo | Arquivo-marcador; usar "a pasta não existia" (D24) | D24 só vale na primeira ligação do servidor: se eu fechar o app no meio das boas-vindas, a pasta já existe e elas não voltariam. Assim voltam até eu terminar |
| D31 | **O passo Privacidade vale como o aviso das duas IAs** (`avisoDePrivacidadeVisto` do `claude` e do `agy` é gravado ao concluir) | Mostrar o aviso de novo no primeiro uso de cada IA | Já li o mesmo aviso nas boas-vindas; mostrar de novo seria interromper à toa. O texto continua em Configurações › Sobre (marco 1.7) |
| D32 | **Regra rápida apagada vai para `lixeira/regras/<id>.json`** e **Desfazer** a traz de volta | Apagar do `regras.json` de vez | Regra do projeto: nada se apaga de verdade. A tela de Lixeira (marco 1.7) passa a listar também estas |
| D33 | **O guia é gravado com a versão que a tela leu** (um resumo do texto); outra janela que mudou o guia faz o servidor responder `409 CONFLITO` e a tela avisa, sem perder o que está escrito | Gravar por cima do que estiver | É o mesmo cuidado de duas janelas descrito em 02_arquitetura.md, seção 6 |
| D34 | **As regras de sugestão inicial só entram uma vez**, ao concluir as boas-vindas, e só se `regras.json` ainda não existe | Recriar as que faltam a cada abertura | Se eu apagar uma, ela não pode voltar sozinha |
| D35 | **No passo a passo, o final começa "Em aberto"** e os outros campos começam "A IA decide" | Todo campo começar "A IA decide" (05, 6.3) | O próprio desenho do passo 3 e do Resumo mostra o final em aberto, e o campo diz "pode ficar em aberto e ser decidido depois". Quem quer a IA decidindo clica na marca. Dá a ação **Deixar em aberto** só ao campo que permite |
| D36 | **A estimativa de tempo e cota usa a tabela de 04_ia.md (11.1)** por enquanto; o recálculo com o histórico de uso entra no marco 1.5 | Recalcular já | Ainda não há cenas escritas para medir (a escrita é o marco 1.5). A função `estimarEscrita` já é o único lugar a mudar |
| D37 | **A história nasce na primeira mudança do passo a passo**, não ao abrir "Novo conto"; o endereço ganha o id (`/nova/conto/:id`) sem recarregar a tela. A pasta da história **não é renomeada** quando o título muda (a renomeação chega com o menu da história, marco 1.7) | Criar ao abrir; renomear a pasta a cada título | Abrir e sair não deixa rascunho vazio. O nome da pasta é só para quem olha os arquivos: o app acha a história pelo id no fim do nome |
| D38 | **Escolher uma sugestão ("Usar esta") vale como "Eu defini"** | Marcar como "A IA decidiu" | Fui eu que escolhi entre as opções; só **Decide por mim** e o Resumo marcam "A IA decidiu" |
| D39 | **O texto de um passo estruturado é o próprio JSON da resposta**, igual nos dois programas; a tela lê dali e confere com o zod | Ler o campo estruturado do programa | O `claude` e o `agy` devolvem a resposta de jeitos diferentes; guardar o JSON no passo dá um só caminho, e o texto fica salvo como os outros |
| D40 | **Uma pergunta com menos de 3 opções (ex.: tempo verbal) recebe só as que existem** em **Sugerir** | Pedir 3 mesmo assim | A IA teria de repetir ou inventar uma opção fora do catálogo |
| D41 | **`npm run e2e`: Playwright com o Edge do Windows** (`channel: msedge`, sem baixar navegador), servidor próprio com pasta de dados temporária e IA de teste; a pasta temporária é apagada ao fim ou na próxima execução | Chromium baixado pelo Playwright; usar os dados de desenvolvimento | O Edge já está no computador e é o que o app usa; pasta temporária garante que nenhum fluxo toque nas minhas histórias nem na `.dados-dev` |
| D42 | **O conto tem um capítulo só** (pedidos para capítulo 2 ou maior devolvem 404) | Permitir criar capítulos extras num conto | Um conto é por definição de capítulo único; múltiplos capítulos ficam para as séries (Etapa 3) |
| D43 | **Cancelar pergunta na própria barra se guarda o texto antes de chamar o servidor** (`guardarTexto: true/false`) | Cancelar direto ou abrir diálogo modal | Evita perda acidental e mantém a decisão no lugar onde o usuário clicou, sem interromper a leitura com modal |
| D44 | **O título do conto vem do plano de cenas quando está vazio** (`PlanoDeCenas.titulo`) | Deixar sem título ou fazer chamada extra só para título | A IA já gera o plano antes da escrita; aproveitar o título dali evita uma chamada extra de cota |
| D45 | **"Acrescentar uma cena" usa uma cena sintética sem alterar o plano salvo** | Regenerar o plano de cenas inteiro | Mais rápido, gasta menos cota e preserva intacto o plano aprovado para o capítulo |
| D46 | **O recálculo automático de tempo e cota pelo histórico de uso (D36) fica adiado** | Implementar já no marco 1.5 | Ainda não há histórico suficiente de uso real; a tabela inicial de `tamanhos.ts` atende bem até haver dados reais |
| D47 | **A tabela de estimativas passa a usar as medições de 16/12/2026**: normal ~3 min e 4%, longo ~5 min e 7%, gigante ~8 min e 12% | Manter a tabela inicial | O gigante real levou 7 min 41 s e 12% da janela, bem acima do previsto; o longo foi interpolado e o curto continua sem medição |
| D48 | **"Mudar algo" e os ajustes só gravam o capítulo quando terminam**; cancelar descarta a mudança sem perguntar | Gravar cena a cena | Assim o capítulo nunca fica metade mudado |
| D49 | **Copiar e exportar (.md e .txt) são feitos na própria janela** | Rota de exportação no servidor | O texto já está na tela; a exportação completa (Word, PDF) é do marco 4.5 |
| D50 | **O Índice do leitor fica para o marco 3.3** | Gaveta já no conto | Um conto tem um capítulo só |
| D51 | **O lançador só aproveita um servidor que se diga publicado** (`publicado: true` em `/api/saude`) | Aceitar qualquer servidor do app | Um `npm run dev` ligado usa a porta 4317 e os dados de teste; o atalho abriria o app errado |
| D52 | **"Fazer cópia agora" já entra no marco 1.7**; restaurar continua na Etapa 4 | Só a cópia automática | Custa pouco e a aba Dados já lista as cópias |
| D53 | **Mudar a pasta das histórias fica para depois** | Botão no marco 1.7 | Exige mover dados e reiniciar o servidor; por ora vale editar o `publicado\local.json` |
| D54 | **A pasta da história só é renomeada por "Renomear"** (`POST .../renomear`), sem escrita em andamento; arquivar e cor da capa vão no `PATCH` | Renomear a cada mudança de título | O salvamento automático do planejamento mudaria a pasta a cada pausa na digitação |
| D55 | **A cópia de um personagem numa história usa o mesmo id da galeria** (`elenco/<id>.json`); uma história tem no máximo uma cópia de cada um. *Decidida sem consulta (marco 2.1).* | Id novo para cada cópia, com `deId` | Mais simples para listar "aparece em", evitar cópia repetida e ligar as relações entre fichas |
| D56 | **Na ficha, campo vazio não tem marca**; o que a IA preencheu fica **A IA decidiu** até eu mudar o campo, usar uma sugestão ou clicar na marca (vira **Eu defini**); há **Marcar tudo como revisado**. Sem **Tanto faz** e **Em aberto** na ficha. *Decidida sem consulta (marco 2.1).* | As cinco marcas do planejamento | Ficha não é decisão de planejamento: vazio só quer dizer "ainda não escrito" |
| D57 | **Sugerir e Decide por mim da ficha reaproveitam `sugerir_opcoes` e `decidir_por_mim`**, com o personagem no lugar da história; a ficha atual vai na camada 4. *Decidida sem consulta (marco 2.1).* | Tarefas novas só para a ficha | Mesmo comportamento e mesmos esquemas montados de um catálogo; menos modelos de pedido |
| D58 | **As escalas da personalidade guardam uma de 5 posições escritas** ("Muito reservado", "Mais reservado", "No meio"…). *Decidida sem consulta (marco 2.1).* | Número de 1 a 5 | A IA e o pedido leem sem precisar de legenda |
| D59 | **Personagem inspirado em mim não tem botões de IA** (Sugerir, Decide por mim) e só nasce por **Eu preencho**; o servidor recusa essas tarefas para ele. *Decidida sem consulta (marco 2.1).* | Deixar a IA sugerir com aviso | 01_produto, 4.4: a IA nunca inventa detalhes da minha vida |
| D60 | **No marco 2.1, o personagem entra numa história por "Usar numa história" (ficha) ou "Adicionar da galeria" (visão geral)**; o elenco só entra nos pedidos de escrita no marco 2.2 (fichas resumidas). *Decidida sem consulta (marco 2.1).* | Esperar o passo a passo completo (2.3) | O critério de pronto pede usar o mesmo personagem em duas histórias já neste marco |
| D61 | **Relações sem IA**: nome, tipo (lista curta) e uma frase. *Decidida sem consulta (marco 2.1).* | Sugerir relações | Relação depende de outros personagens; pouco ganho agora |
| D62 | **"Com ajuda da IA" e "A IA cria" só gravam o personagem quando a ficha chega**; excluir da galeria e tirar da história vão para a lixeira com **Desfazer**. *Decidida sem consulta (marco 2.1).* | Criar a ficha vazia antes e preencher depois | Cancelar ou falhar não deixa ficha vazia na galeria |
| D63 | **Exemplos de fala são uma lista na ficha (até 8)**, cada um com a situação e o texto; vêm do **Testar a voz** (**Guardar como exemplo de fala**) ou são escritos à mão, e podem ser editados e tirados. A cópia de uma história leva os exemplos e muda sozinha. *Decidida sem consulta (marco 2.2).* | Só as falas do teste, sem editar; sem limite | Às vezes a fala boa precisa de um ajuste; o limite segura o tamanho da ficha resumida nos pedidos |
| D64 | **`testar_voz` é uma tarefa estruturada** (três falas num JSON fixo: irritado, com carinho, com ciúme), do grupo Escrita na faixa rápida; **Testar de novo** manda as falas anteriores para não repetir. Como na D59, **Testar a voz** e **Resumir com a IA** não existem para o personagem inspirado em mim, e o servidor recusa. *Decidida sem consulta (marco 2.2).* | Prosa solta separada por linhas | O JSON garante as três falas, cada uma no seu lugar, sem depender de como a IA separa o texto |
| D65 | **O resumo de uma linha é um campo da ficha**, que eu escrevo ou peço com **Resumir com a IA** (`resumir_personagem`); a ficha feita pela IA (`criar_personagem`) já vem com o resumo, sem chamada a mais. **Não há chamada automática ao salvar a ficha.** Sem resumo, a galeria mostra a ocupação ou o estilo. *Decidida sem consulta (marco 2.2).* | Resumir sozinho a cada salvamento (04_ia, seção 8) | O salvamento é automático, a cada pausa na digitação: cada pausa gastaria uma chamada de cota |
| D66 | **Fichas resumidas: o elenco da história vai na camada 4 de todas as tarefas da história** (escrita, plano, mudar algo e as rápidas), cada personagem com nome, resumo, os campos de `CAMPOS_DA_FICHA_RESUMIDA` (sem marca de origem por campo), relações, **Nesta história** e todos os exemplos de fala. A ficha inteira só vai quando a tarefa é sobre o próprio personagem, e aí ele sai das resumidas. *Decidida sem consulta (marco 2.2).* | A ficha inteira de todos; marca de origem em cada campo | Cabe no teto de 4 mil tokens da camada com um elenco de 5 a 6 personagens; o orçamento corta o resto |
| D67 | **O conto tem dois ritmos e um passo a passo só**: **Completo** (padrão) passa por Premissa → Conceito → Elenco → Dinâmica → Tom → Acontecimentos → Final → Tamanho e IA → Resumo; **Rápido** só por Premissa → Tamanho e IA → Resumo, com "A IA cria os personagens" ligado. A escolha fica no passo Premissa e pode mudar a qualquer hora. A premissa abre a rodada Conceito como um passo próprio. Rascunhos da Etapa 1 abrem no Completo (passo `escolhas` vira `conceito`, `personagens` vira `elenco`). *Decidida sem consulta (marco 2.3).* | Uma tela separada para escolher o ritmo antes da premissa; o Rápido sem o passo Tamanho | Um passo a menos; o Completo contém todas as perguntas antigas, então nada se perde |
| D68 | **Perguntas novas das rodadas**: Dinâmica ganha como se conhecem (texto), quem demonstra interesse primeiro, primeira demonstração, carinho, insegurança, brigas e reconciliações (escolha múltipla); o "tipo de conflito" da Etapa 1 faz o papel do "principal obstáculo". Tom são 7 escalas de 5 pontos (**Quase nada, Pouco, Na medida, Bastante, Muito**) com uma frase em cada ponta. No Rápido e no Resumo, **todas** as perguntas do conto que ficaram em "A IA decide" são decididas de uma vez. *Decidida sem consulta (marco 2.3).* | Escalas de número; decidir só as do conto básico | Posições escritas, como na ficha (D58), leem bem no pedido e na tela |
| D69 | **Acontecimentos do conto: momento Começo, Meio ou Fim** (o capítulo específico fica para a série). **Sugerir acontecimentos** (`sugerir_acontecimentos`, planejamento, faixa rápida) traz 3 com o motivo; **Aceitar** grava com a marca **Eu defini**, como "Usar esta" (D38); **Sugerir outros** manda os já vistos para não repetir. Os acontecimentos vão no pedido como obrigatórios, perto do momento indicado. *Decidida sem consulta (marco 2.3).* | Aceitar como "A IA decidiu" | Eu escolhi aceitar; a marca "A IA decidiu" fica para o que a IA resolve sem mim |
| D70 | **Rodada Elenco**: **Escolher da galeria** (faz a cópia na história, como "Adicionar da galeria"), **Criar personagem novo** (o diálogo da galeria, que ao criar já põe o personagem na história e não sai do passo a passo), os personagens simples de nome e descrição (continuam valendo) e **A IA cria os coadjuvantes que faltarem**, que segue sendo um pedido para a escrita, sem chamada de IA no planejamento. *Decidida sem consulta (marco 2.3).* | Um botão que já cria fichas completas dos coadjuvantes com a IA | Fichas inteiras de quem talvez nem apareça gastam cota; dá para criar à mão com "Criar personagem novo" |
| D71 | **`condensar_biblia` ao aprovar**: aprovar a bíblia marca `aprovadaEm` na versão atual e na cópia `biblia.versoes/vNNN.json`, atualiza `historia.biblia` (e `situacao: 'biblia_pronta'` se estava `planejando`) e dispara em segundo plano `condensar_biblia` (grupo `leves`, faixa `rapida`). Na camada 5 (`<biblia>`), a escrita usa sempre a versão aprovada (`versaoAprovada`): texto completo até 8.000 tokens, ou `resumoParaPedidos` se passar do teto (omitindo sempre itens ocultos). *Autorizada pelo usuário (marco 2.4).* | Condensar só quando passar de 8.000 tokens | Segue direto `04_ia.md` §8 e garante o resumo pronto usando pouca cota (Haiku) |
| D72 | **Versões da bíblia e edição à mão**: `gerar_biblia`, `refazer_secao_biblia` e restaurar versão sempre criam nova versão (`versao + 1`). Edições à mão (texto, origem, adicionar ou remover item) criam nova versão apenas na primeira mudança após aprovação, ação de IA/restauração ou 30 min sem editar — preservando a versão aprovada intacta. **Travar/destravar** grava direto na versão atual sem incrementar a versão nem invalidar a aprovação. *Autorizada pelo usuário (marco 2.4).* | Nova versão a cada tecla; travar invalidar a aprovação | Mesmo cuidado dos capítulos: não cria lixo de versões e mantém a aprovação intacta até mudar o conteúdo |
| D73 | **Seções da bíblia (conto vs. série)**: no conto (`tipo: 'conto'`), `gerar_biblia` gera as 5 seções curtas (`identidade`, `premissa`, `personagens`, `dinamica`, `estilo`, conforme `03_dados.md` §6.1). Na série (`tipo: 'serie'`), gera as 12 seções completas. O esquema, o domínio e a tela já suportam todas as 12. *Autorizada pelo usuário (marco 2.4).* | Gerar sempre as 12 seções | Mais enxuto, rápido e econômico para contos, já pronto para as séries da Etapa 3 |
| D74 | **Mini bíblia no passo a passo (ambos os ritmos, geração sob clique e opção de pular)**: o passo `'biblia'` (**Mini bíblia**) entra no fim dos dois ritmos (`Completo`: 10 passos; `Rápido`: 4 passos). A geração só começa ao clicar em **Gerar mini bíblia** (com seletor de IA), evitando gastar cota ao navegar pelos passos. No Resumo, **Mini bíblia** é a ação principal, mas **Ver o plano de cenas antes** e **Escrever o conto** continuam disponíveis para quem quiser pular. Na Mini bíblia, o botão principal do rodapé é **Aprovar e escrever** quando ainda há versão pendente, ou **Escrever o conto** quando já aprovada. *Decidida sem consulta (marco 2.5).* | Gerar só ao entrar; tirar o botão de pular no Resumo; deixar só no Completo | Evita gasto surpresa de cota (Sonnet/Opus), mantém `01_produto.md` ("aprovar ou pular") e permite escolher o modelo antes de gerar |
| D75 | **`Bíblia pronta` antes de limpar o rascunho do passo a passo**: ao aprovar a mini bíblia no passo a passo e voltar à Biblioteca, `rascunhoDoPassoAPasso` permanece em `'biblia'` (só é limpo quando a escrita começa) para que abrir a história pela capa retome na Mini bíblia; `situacaoDe` prioriza `situacao === 'biblia_pronta'` para exibir "Bíblia pronta" na estante. *Decidida sem consulta (marco 2.5).* | Limpar `rascunhoDoPassoAPasso` ao aprovar a bíblia | Impede perder a tela da Mini bíblia ao voltar pela Biblioteca e mantém o rótulo certo na estante |
| D76 | **`tamanhoPorCapitulo` em `historia.serie` (limites de 2 a 100 capítulos)**: exceções de tamanho ficam em `serie.tamanhoPorCapitulo` indexadas pelo número do capítulo em string (`"5": { tipo: 'gigante' }`). `tamanhoDoCapitulo(historia, n)` consulta o mapa e cai no `historia.tamanho` padrão. Ao reduzir `capitulosPlanejados`, exceções com número maior que o novo total são descartadas tanto na interface quanto no servidor. *Decidida sem consulta (marco 3.1).* | Lista fixa de capítulos com tamanho desde o planejamento | Evita duplicar o tamanho padrão em 10–30 capítulos e mantém os dados enxutos antes do mapa existir |
| D77 | **Ordem dos passos da Nova série**: o passo `'formato'` entra logo depois de `'premissa'` nos dois ritmos (`Completo`: 10 passos; `Rápido`: 4 passos) e substitui o passo `'tamanho'` (que fica dentro de `'formato'`, junto com o número de capítulos, exceções por capítulo e seletor de IA de escrita). `PASSOS_DO_NOVO_CONTO` permanece inalterado; `PASSOS_DO_PLANEJAMENTO` inclui `'formato'`. *Decidida sem consulta (marco 3.1).* | Manter `'tamanho'` separado no fim ou pôr `'formato'` antes de `'premissa'` | `sugerir_numero_de_capitulos` precisa da premissa preenchida, e concentrar formato + tamanho + IA evita repetir pergunta |
| D78 | **Bíblia da série aprova e leva à Visão geral**: enquanto o Mapa de capítulos não entra (marco 3.2), o botão principal do passo `'biblia'` na Nova série é **Aprovar bíblia** (ou **Abrir a história** se já aprovada), que aprova as 12 seções e abre `/historia/:id`, sem exibir os botões de escrita direta de conto no Resumo nem na Bíblia. *Decidida sem consulta (marco 3.1).* | Escrever o capítulo 1 direto sem mapa | Séries passam primeiro pela bíblia completa e pelo mapa (marco 3.2) |

---

## 4. Riscos

| # | Risco | Chance | Impacto | Como o plano lida |
|---|---|---|---|---|
| R1 | Uma atualização do `claude` ou do `agy` muda opções ou o formato da saída | Alta | Alto | Leitores tolerantes (eventos desconhecidos são ignorados); saídas reais nos testes; `npm run amostras`; **Testar IAs** avisa; cada programa isolado num arquivo |
| R2 | A cota acaba no meio de um capítulo | Alta | Médio | Texto salvo a cada 2 s; cartão de decisão; troca de IA; esperar e continuar sozinho; estimativa antes de começar |
| R3 | Vícios de escrita, repetições e capítulos mais curtos que o pedido | Alta | Médio | Cena por cena; controle de tamanho; regras iniciais contra vícios; pós-processamento; Raio-x; revisão |
| R4 | Erros de continuidade em séries longas | Média | Alto | Registros por capítulo; estado calculado; fatos fixos; revisão automática; correção manual dos registros |
| R5 | Perda de dados (queda de energia, erro no app) | Baixa | Muito alto | Gravação segura; versões; lixeira; cópia diária; dados fora do repositório; cópia antes de migrar |
| R6 | Antivírus, indexador ou OneDrive segurando arquivos | Média | Médio | Novas tentativas na gravação; aviso se a pasta de dados estiver sendo sincronizada |
| R7 | Um site aberto no navegador tentar usar o app | Baixa | Alto | Só `127.0.0.1`; chave por execução; conferência de `Host` e `Origin`; sem CORS |
| R8 | A IA tentar usar ferramentas ou mexer em arquivos | Baixa | Alto | Claude sem ferramentas; `agy` em `--sandbox`; pasta vazia; verificação no marco 1.2 |
| R9 | Mudança de modelo por trás dos apelidos (`sonnet` aponta para uma versão nova) e o estilo muda | Média | Baixo | O nome real do modelo fica em cada versão; Configurações › Avançado permite fixar a versão |
| R10 | O `agy` ser lento e pesado (~11 mil tokens extras por chamada) | Alta | Baixo | Claude como padrão; `agy` como reserva; verificar o Gemini Neon |
| R11 | Projeto grande demais e nunca terminar | Média | Alto | Etapas que já entregam algo usável; marcos pequenos com critério de pronto; publicação a cada etapa |
| R12 | Lentidão em séries com muitos capítulos | Baixa | Médio | Arquivos por capítulo; estado calculado com cache; pedidos com orçamento fixo |
| R13 | Uso fora das regras dos planos | Baixa | Alto | Só os programas oficiais com o meu login; uso pessoal; o app não é compartilhado; regras de conteúdo das IAs respeitadas |

---

## 5. Nome do app

O nome fica num lugar só do código (`textos/pt-BR.ts` e o lançador), então trocar depois é fácil. Até a escolha, fica **Gerador de Contos**.

| Nome | Ideia |
|---|---|
| **Lamparina** (recomendado) | A luz pequena de quem escreve e lê de madrugada. Combina com a marca do protótipo (uma chama) e com o tema escuro |
| **Penumbra** | Meia-luz: o clima das histórias e o tema escuro |
| **Tinteiro** | Onde a pena molha antes de escrever. Direto e literário |
| **Folhetim** | Histórias publicadas em capítulos, como as séries do app |
| **Vigília** | Ficar acordado lendo "só mais um capítulo" |

---

## 6. O que ainda depende de mim

| Pendência | Quando decidir | Sugestão |
|---|---|---|
| Nome do app | Até o marco 1.7 (atalho e ícone) | Lamparina |
| Onde guardar as histórias | Boas-vindas, na primeira execução | `Documentos\Histórias - Gerador de Contos` |
| IA do planejamento: Sonnet ou Opus | Depois de usar a Etapa 2 | Sonnet; Opus só para a bíblia, se a qualidade compensar a cota |
| Troca automática quando a cota acabar | Configurações, quando quiser | Começar com "perguntar" |
| Apagar as conversas de teste do `agy` criadas no planejamento | Quando quiser | Apagar (lista em [08_testes_realizados.md](08_testes_realizados.md), seção 5) |
| Qual IA escreve melhor para o meu gosto | Usando o app | — |
