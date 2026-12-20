# Gerador de Contos

App pessoal para criar **contos e séries** com IA, do jeito descrito no [guia de preferências](guia_de_preferencias_para_fics.md). Eu escolho o que importa em telas com botões; o app monta os pedidos e chama o Claude ou o Gemini que já estão instalados no PC, usando o meu plano, sem chave de API.

Nome provisório. Sugestões em [planejamento/07_qualidade_e_riscos.md](planejamento/07_qualidade_e_riscos.md), seção 5.

## Situação

**15/12/2026: marco 1.1 (Fundação) pronto.** O app já abre com o menu lateral e a Biblioteca vazia, nos dois temas.
**15/12/2026: marco 1.2 (IA e fila de trabalhos) pronto com ressalvas**: leitores e provedores do `claude` e do `agy`, fila de trabalhos, telas Atividade e Configurações › IAs. Ressalvas e achado de segurança do `agy` em [08_testes_realizados.md](planejamento/08_testes_realizados.md), seção 7.
**15/12/2026: marco 1.3 (Meu gosto e primeira execução) pronto.**
**15/12/2026: marco 1.4 (Novo conto: planejamento) pronto.** O passo a passo de 5 passos planeja um conto com as IAs rápidas (ideias, sugestões, títulos, "Decide por mim"), salva sozinho e retoma no mesmo passo. Os fluxos completos rodam com `npm run e2e` (no Edge, com a IA de teste).
**16/12/2026: marcos 1.5, 1.6 e 1.7 (v0.1) e a v0.1 publicada.** Faltam os atalhos (`npm run atalhos`, no seu terminal) e as verificações à mão do [roteiro](planejamento/06_roteiro.md), seção 1.7.
**19/12/2026: marco 2.1 (Galeria e ficha de personagens) pronto.** Menu **Personagens**: criar personagens de três jeitos (eu preencho, com ajuda da IA, a IA cria), ficha completa com **Sugerir** e **Decide por mim** em cada campo, protagonista inspirado em mim e cópia do personagem para cada história. Ainda não está na versão publicada.
**19/12/2026: marco 2.2 (Voz dos personagens) pronto.** Na ficha: **Testar a voz** (três falas: irritado, com carinho, com ciúme), **Guardar como exemplo de fala**, resumo de uma linha com **Resumir com a IA**. Os personagens de uma história agora vão nos pedidos de escrita, em fichas resumidas com os exemplos de fala. Ainda não está na versão publicada.
**19/12/2026: marco 2.3 (Planejamento completo) pronto.** O **Novo conto** ganhou dois ritmos: **Completo**, com as seis rodadas (conceito, elenco com personagens da galeria, dinâmica, tom em escalas, grandes acontecimentos com **Sugerir acontecimentos**, final), e **Rápido** (premissa e tamanho; a IA decide o resto). O resumo separa o que você definiu do que a IA decidiu. Ainda não está na versão publicada.
**19/12/2026: marco 2.4 (Bíblia) pronto.** Tela `/historia/:id/biblia` com bíblia estruturada (5 seções no conto, suporte a 12 na série), **Gerar bíblia**, edição com salvamento automático, **Travar/Destravar**, **Refazer seção** preservando itens travados no código, **Aprovar** com `condensar_biblia` em segundo plano, histórico de **Versões**, `biblia.md` legível fora do app e camada `<biblia>` usando sempre a versão aprovada nos pedidos de escrita. Ainda não está na versão publicada.
**19/12/2026: marco 2.5 (Mini bíblia no conto — v0.2) pronto.** O passo **Mini bíblia** entrou no fim do **Novo conto** nos dois ritmos (Completo e Rápido), reutilizando o painel da bíblia com geração sob clique, edição, travas, refação de seção e **Aprovar e escrever**. Versão `0.2.0` (ainda não publicada em `publicado/`).
**19/12/2026: marco 3.1 (Nova série) pronto.** Botão **Nova série** na Biblioteca e na Busca rápida (`/nova/serie` e `/nova/serie/:id`), passo **Formato** (atalhos 6/10/20/30, número personalizado, **A IA sugere**, tamanho padrão e exceções por capítulo), acontecimentos por capítulo específico, Resumo e Bíblia completa (12 seções). Ainda não está na versão publicada.
**19/12/2026: marco 3.2 (Mapa de capítulos) pronto.** Tela `/historia/:id/mapa` com `mapa_de_capitulos`, linha do tempo horizontal com grandes acontecimentos, edição com salvamento automático, reordenar (arrastar e teclado), juntar, dividir escolhendo onde fica cada acontecimento, refazer um capítulo (`replanejar_capitulo`), travas e histórico de versões com **Desfazer**. Ainda não está na versão publicada.
**19/12/2026: marco 3.3 (Escrita em série) pronto.** Botão **Próximo capítulo** nas séries, gaveta lateral **Índice** (com atalhos `←`/`→`), camada `<capitulo_anterior>` (últimas ~1.500 palavras) e contexto do mapa nos pedidos de escrita, tamanho individual por capítulo sem alterar o padrão da série, progresso somado de todos os capítulos e integração com a Visão geral e o Mapa. Ainda não está na versão publicada.
**19/12/2026: marco 3.4 (Continuidade) pronto.** `registrar_continuidade` automático nas séries, estado calculado puro (`calcularEstadoDaHistoria`), registros editáveis com selo "Corrigido por você" e aviso de desatualizados, fatos fixos manuais (`continuidade/fatos-manuais.json`), camada 6 `<continuidade>` e orçamento completo (~45 mil tokens, testado com série de 30 capítulos). Ainda não está na versão publicada.
**19/12/2026: marco 3.5 (Painel da história) pronto.** Tela `/historia/:id/continuidade` completa com as 5 abas (**Relações** com gráfico de evolução por par, **Quem sabe o quê** com matriz de 4 estados e situação dos personagens, **Pontas soltas**, **Fatos fixos** e **Registros**), validada com 3 capítulos reais escritos pelo Claude Sonnet. Ainda não está na versão publicada.
**19/12/2026: marco 3.6 (Raio-x e revisão automática) pronto.** Painel lateral **Raio-x e revisão** na tela de leitura com análise local instantânea (ritmo, frases repetidas, gestos, vícios das regras ativas, nomes suspeitos e palavras em excesso), `revisar_capitulo` automático (com alternador em Configurações › Escrita) e sob demanda, **Aplicar** (único ou em lote numa só versão) e **Ignorar** persistido, validado com o Claude Sonnet achando o erro dos copos de café no capítulo gigante de teste. Ainda não está na versão publicada.
**20/12/2026: marco 4.1 (Comparar versões) pronto.** Na tela **Versões**, **Comparar com a atual** mostra duas versões lado a lado, parágrafo por parágrafo, com o que saiu e o que entrou destacados; dá para trocar qualquer um dos lados e ficar com a versão que preferir.

**20/12/2026: marco 4.3 (Aprender com o uso) pronto.** Depois de um **Mudar algo**, o app propõe uma regra curta para você editar e **guardar como preferência** em Meu gosto; a nova aba **Avaliações** reúne os capítulos que você avaliou, e dá para mandar os seus comentários junto nos pedidos de escrita (desligado até você ligar).

**20/12/2026: marco 4.4 (Modo surpresa) pronto.** No passo **Acontecimentos** há o **Modo surpresa**: a IA planeja reviravoltas que ficam escondidas (você vê só "Uma surpresa planejada para o capítulo N"), entram no pedido apenas no capítulo delas, e a bíblia revela o que eram depois que o capítulo é escrito.

**20/12/2026: marco 4.2 (Ajustes num trecho) pronto.** Ao selecionar um trecho do capítulo, uma barrinha oferece **Reescrever**, **Alongar**, **Encurtar**, **Mudar o tom** e **Mudar esta fala**; o resultado entra como versão nova, com **Desfazer**.

**20/12/2026: marco 4.5 (Exportação completa) pronto.** O botão **Exportar…** (menu da história e fim do capítulo) abre um diálogo: escolha o que sair (a história toda, alguns capítulos ou só a bíblia) e o formato (Word, PDF, e-book, Markdown ou texto). Os arquivos usam as fontes do app. Ressalva: falta abrir o .docx e o .epub no Word e num leitor de e-book de verdade.

Para ver o app agora, no terminal, na pasta do projeto: `npm run dev` e abrir <http://127.0.0.1:5173/>. Os dados de teste ficam em `.dados-dev/`. Para conferir tudo: `npm run verificar`; para os fluxos completos no Edge: `npm run e2e`.

## Documentos

| Documento | Responde |
|---|---|
| [guia_de_preferencias_para_fics.md](guia_de_preferencias_para_fics.md) | Qual é o meu gosto. Vai junto em toda escrita |
| [planejamento/01_produto.md](planejamento/01_produto.md) | O que o app faz, tela por tela |
| [planejamento/02_arquitetura.md](planejamento/02_arquitetura.md) | Como o app funciona por dentro: peças, ciclo de vida, API, fila, segurança |
| [planejamento/03_dados.md](planejamento/03_dados.md) | Como as histórias ficam guardadas: pastas, formatos, versões, cópias |
| [planejamento/04_ia.md](planejamento/04_ia.md) | Como o app conversa com o Claude e o Gemini e monta os pedidos |
| [planejamento/05_interface.md](planejamento/05_interface.md) | Visual, telas, componentes, textos, acessibilidade e atalhos |
| [planejamento/06_roteiro.md](planejamento/06_roteiro.md) | Em que ordem construir, com marcos e critérios de pronto |
| [planejamento/07_qualidade_e_riscos.md](planejamento/07_qualidade_e_riscos.md) | Testes, decisões tomadas, riscos e o que ainda depende de mim |
| [planejamento/08_testes_realizados.md](planejamento/08_testes_realizados.md) | O que já foi testado com as IAs e os comandos que funcionaram |
| [prototipo/identidade_visual.html](prototipo/identidade_visual.html) | Protótipo do visual (abre no navegador; não está ligado às IAs) |
| [CLAUDE.md](CLAUDE.md) | Regras para as sessões de desenvolvimento |

**Por onde começar a ler:** este arquivo, depois o 01 (o quê), o 05 (como parece) e o 06 (em que ordem). O resto é consulta.

## Resumo de como funciona

```
Atalho na área de trabalho
  └─ lançador (.exe pequeno, sem janela)
       ├─ liga o servidor local (Node), se ainda não estiver ligado
       └─ abre a janela do app (Edge em modo app) em http://127.0.0.1:4317

Janela (React)  ◄── texto ao vivo ──  Servidor local (Node + TypeScript)
                ──── pedidos ──────►   ├─ guarda tudo em arquivos (JSON e Markdown)
                                       ├─ monta os pedidos: guia + história + bíblia + continuidade
                                       ├─ fila de trabalhos: escreve cena por cena
                                       └─ chama, escondidos: claude.exe (plano Pro) ou agy.exe (Antigravity)
```

- As histórias ficam em `Documentos\Histórias - Gerador de Contos\`, fora desta pasta.
- Visual no estilo livro (papel e tinta), com tema escuro (padrão) e claro.

## Glossário rápido

| Termo | Significa |
|---|---|
| Bíblia | Documento de referência de uma história: personagens, mundo, conflitos, segredos, estilo |
| Mapa de capítulos | O que acontece em cada capítulo de uma série |
| Registro de continuidade | O que aconteceu num capítulo e o que cada personagem sabe depois dele |
| Escolhas | As respostas do planejamento, cada uma com a origem: eu defini, a IA decidiu, em aberto ou tanto faz |
| Cota | Quanto do plano (Claude Pro ou Antigravity) já foi usado na janela de 5 horas e na semana |
| Provedor falso | Uma IA de mentira, usada no desenvolvimento para testar sem gastar cota |
| Marco | Um pedaço do roteiro que termina com algo funcionando |
