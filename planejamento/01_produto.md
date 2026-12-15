# 01. Produto: o que o app faz

> **O que é este documento:** descreve **o que** o app faz, tela por tela, e como eu quero usar. O **como** está nos outros documentos desta pasta.
>
> - [../guia_de_preferencias_para_fics.md](../guia_de_preferencias_para_fics.md): o meu gosto narrativo. É a base de tudo que o app gera.
> - [02_arquitetura.md](02_arquitetura.md) e [03_dados.md](03_dados.md): como o app funciona por dentro e como guarda as histórias.
> - [04_ia.md](04_ia.md): como o app conversa com o Claude e o Gemini.
> - [05_interface.md](05_interface.md): visual, telas e jeito de usar.
> - [06_roteiro.md](06_roteiro.md): em que ordem tudo vai ser construído. **Em caso de dúvida sobre a etapa de um recurso, o roteiro manda.**
>
> Revisado em 13/12/2026, depois do planejamento técnico. As mudanças em relação à primeira versão estão marcadas com **(novo)**.

---

## 1. Visão geral

Um app pessoal, só para mim, no meu PC, para criar **contos e séries** com IA do jeito que eu gosto.

Eu decido o que importa (personagens, romance, conflitos, tamanho) em telas com botões e opções. O app monta tudo e pede o texto para uma IA que eu já tenho (Claude ou Gemini), usando o meu plano. Não uso chave de API e não pago por capítulo.

### 1.1 Princípios

1. **O meu gosto vem sempre junto.** O guia de preferências acompanha toda geração, sem eu precisar colar nada.
2. **A IA é parceira criativa, não formulário.** Toda pergunta tem **"Decide por mim"**. Quando eu mando decidir, ela decide e mostra o que escolheu.
3. **Poucas perguntas, e nunca repetidas.** O que já foi respondido fica guardado.
4. **Cenas completas, não resumos.** Capítulos longos, com diálogo, gestos e consequências, como o guia pede.
5. **Eu tenho a palavra final.** Tudo que a IA cria pode ser revisado, editado, refeito ou travado.
6. **A história não se perde.** O app registra o que aconteceu para manter a continuidade em séries longas.
7. **Nada se perde.** **(novo)** Tudo é salvo sozinho, sem botão de salvar. Cada reescrita guarda a versão anterior. Excluir manda para a lixeira, com **Desfazer**.
8. **Fácil de entender.** **(novo)** Cada tela tem uma tarefa principal, explica o que fazer quando está vazia e usa sempre as mesmas palavras para as mesmas coisas.

### 1.2 Formato

App de PC para uso pessoal. **(novo)** Abre por um atalho na área de trabalho, numa janela própria (o Edge em modo app, sem barra de endereço), e parece um programa. A IA trabalha **por trás, escondida**: não aparece terminal, só a tela do app. Visual no **estilo livro**, com tema escuro (padrão) e claro. Detalhes em [02_arquitetura.md](02_arquitetura.md) e [05_interface.md](05_interface.md).

---

## 2. Mapa do app

| Área | Para que serve | Etapa |
|---|---|---|
| **Biblioteca** | Minhas histórias salvas. É a tela inicial | 1 |
| **Personagens** | Galeria para criar, editar e reusar personagens | 2 |
| **Nova história** | Passo a passo para planejar um conto (Etapa 1; rodadas completas na Etapa 2) ou uma série (Etapa 3) | 1 a 3 |
| **Bíblia** | Documento de referência de cada história | 2 |
| **Mapa de capítulos** | O que acontece em cada capítulo | 3 |
| **Escrita e leitura** | Gerar, ler, ajustar e reescrever os capítulos | 1 |
| **Continuidade** | O que já aconteceu e o estado atual de cada relação | 3 |
| **Meu gosto** | O guia de preferências e as regras pessoais | 1 |
| **Configurações** | IAs, aparência, dados e lixeira | 1 |

**Primeira vez que abro o app (novo):** uma tela de boas-vindas confere se o Claude e o Antigravity estão instalados e com login, copia o guia de preferências para dentro do app, deixa eu escolher o tema e mostra o aviso de privacidade. Depois disso, cai na Biblioteca vazia, que convida a começar um conto.

---

## 3. Biblioteca (tela inicial)

- Cartões das histórias com: título, tipo (conto ou série), gênero, situação e progresso.
  - Situações: **Planejando**, **Bíblia pronta**, **Escrevendo (7 de 20)**, **Pausada**, **Concluída**.
- Botão grande **Continuar de onde parei**, que abre a última história no ponto exato.
- Botões **Novo conto** e **Nova série** (a série chega na Etapa 3).
- Busca e filtros: gênero, situação, personagem.
- Em cada história: abrir, renomear, duplicar (para testar outro rumo), arquivar, excluir e exportar. **(novo)** Excluir manda para a lixeira e mostra **Desfazer**, em vez de pedir confirmação.
- **(novo)** Busca rápida com `Ctrl+K`, de qualquer tela.
- Contadores: palavras escritas, número de capítulos, data da última edição.

---

## 4. Personagens

### 4.1 Galeria

- Todos os personagens que eu já criei, com nome, idade, um resumo de uma linha e as histórias em que aparecem.
- Filtros: protagonista, interesse romântico, família, coadjuvante, antagonista.
- Reusar um personagem em outra história cria uma **cópia para aquela história**. Assim, o que ele vive numa fic não altera as outras.

### 4.2 Três jeitos de criar

1. **Eu preencho:** ficha completa, campo por campo.
2. **Com ajuda da IA:** eu dou uma ideia ("gótica, nordestina, irônica e muito apegada") e a IA preenche o resto. Eu reviso.
3. **A IA cria:** para coadjuvantes, ou quando eu quiser me surpreender.

Em qualquer campo há um botão **Sugerir**, que dá 3 opções para eu escolher, e o **Decide por mim**. **(novo)** Campos preenchidos pela IA ficam marcados até eu revisar.

### 4.3 Ficha do personagem

**Básico**
- Nome, apelidos, idade, gênero, de onde é, onde mora, ocupação.
- Papel na história: protagonista, interesse romântico, família, amigo, rival, antagonista, coadjuvante.

**Aparência**
- Descrição física, jeito de se vestir, estilo ou estética (gótica, por exemplo), detalhes marcantes (um objeto, uma cicatriz, um acessório).

**Personalidade**
- Traços escolhidos numa lista ou escritos livremente.
- Escalas simples, como:
  - reservado ↔ expansivo
  - frio por fora ↔ caloroso por fora
  - orgulhoso ↔ humilde
  - independente ↔ apegado
  - calmo ↔ explosivo
- **Contradições:** campo próprio para o que o personagem é em público e em particular (o guia pede personagens contraditórios).
- Defeitos, qualidades, manias.

**Voz**
- Jeito de falar: formal, informal, irônico, seco, carinhoso.
- Sotaque ou regionalismo, com o aviso de tratar com respeito e moderação.
- Expressões típicas.
- Botão **Testar a voz:** a IA escreve três falas curtas do personagem em situações diferentes (irritado, com carinho, com ciúme) para eu ver se combina.
- **(novo)** As falas de que eu gostar podem virar **exemplos de fala** na ficha. Eles vão junto nos pedidos e ajudam a IA a manter a voz do personagem.

**Interior**
- Passado relevante, desejos, medos, inseguranças, segredos (o que esconde e de quem), objetivos próprios que não dependem do protagonista.

**Gostos e rotina**
- Música, hobbies, lugares que frequenta, hábitos do dia a dia.

**Afeto**
- Como demonstra carinho, como reage a ciúme, como briga, como faz as pazes.

**Relações**
- Ligações com outros personagens: tipo de relação e uma frase sobre como ela está.

### 4.4 Protagonista inspirado em mim

- Opção de criar um protagonista "eu", só com as características que eu mesmo colocar.
- A IA nunca inventa detalhes da minha vida real.

### 4.5 Estado do personagem dentro da história

Em cada história, a ficha ganha uma parte que muda com os capítulos: como ele está emocionalmente, o que já sabe, o que esconde e o que mudou desde o começo.

---

## 5. Nova história (passo a passo)

### 5.1 Primeira escolha: o formato

**Tipo**
- **Conto único:** um capítulo só, com planejamento curto.
- **Série:** vários capítulos.

**Quantos capítulos** (só na série)
- Atalhos: 6, 10, 20, 30.
- Número personalizado.
- **A IA sugere** o número ideal para a premissa.
- O número pode mudar depois (ver seção 7.3).

**Tamanho de cada capítulo**

| Opção | Tamanho aproximado |
|---|---|
| Curto | 1.500 a 2.000 palavras |
| Normal | 2.500 a 4.000 palavras (padrão do guia) |
| Longo | 5.000 a 6.000 palavras |
| Gigante | 8.000 a 10.000 palavras (uns 50 mil caracteres) |
| Personalizado | eu digo o tamanho ou o número de cenas |

O tamanho escolhido vale para a história toda, mas cada capítulo pode ter um tamanho diferente (um capítulo de transição mais curto, um clímax gigante).

### 5.2 Dois ritmos de planejamento

- **Rápido:** eu escrevo a premissa, escolho formato e tamanho, e a IA decide todo o resto. Vou direto para a bíblia.
- **Completo:** planejamento por rodadas, como eu gosto de fazer.

Posso começar no completo e, a qualquer momento, clicar em **Decide o resto por mim**.

### 5.3 Rodadas do planejamento completo

Cada rodada tem poucas perguntas sobre um mesmo tema. Toda pergunta tem **Decide por mim** e **Tanto faz**, e aceita uma resposta escrita do meu jeito. As opções incluem **Misto**, porque o guia pede para não simplificar sentimentos ambivalentes.

**(novo)** O que cada um significa:
- **Decide por mim:** a IA escolhe agora e mostra a escolha com um motivo curto. Posso trocar.
- **Tanto faz:** fica livre. A IA decide caso a caso, durante a escrita, conforme a cena pedir.
- **Deixar em aberto** (em perguntas como o final): decidir mais tarde. O app me lembra antes de chegar a hora.

Todo campo começa como **A IA decide**. Escolher uma opção troca a marca para **Eu defini**.

**Rodada 1: Conceito**
- Premissa: escrita por mim, ou **Me dá ideias** (a IA sugere 3 premissas a partir do meu gosto).
- Gênero e subgêneros: romance, drama familiar, romance gótico, suspense, slice of life, fantasia...
- Atmosfera: melancólica, aconchegante, sombria, leve, tensa...
- Onde e quando: cidade, época, ambientes principais.
- Ponto de vista: primeira pessoa, terceira pessoa próxima de um personagem, alternando entre personagens.
- Tempo verbal: passado ou presente.

**Rodada 2: Elenco**
- Escolher personagens da galeria ou criar novos ali mesmo.
- Pedir à IA para criar coadjuvantes que faltam (amigos, família, rival).

**Rodada 3: Dinâmica central**
Opções inspiradas nas escolhas que eu já fiz antes (guia, seção 9.4):
- Como se conhecem.
- Quem demonstra interesse primeiro.
- Como é a primeira demonstração: involuntária, direta, disfarçada.
- Ritmo do relacionamento: slow burn, rápido, complicado, vai e volta.
- Principal obstáculo: insegurança, orgulho, preconceito, distância, família, passado.
- Carinho: contido, equilibrado, bem apegado (clingy).
- Ciúme: nenhum, contido, explosivo, misto.
- Insegurança: pouca, muita, mista.
- Brigas: frias, explosivas, silenciosas, variadas.
- Reconciliações: rápidas, lentas, com gesto, com conversa longa.

**Rodada 4: Tom**
Escalas de pouco a muito para: romance, drama, humor, suspense, melancolia, realismo e intensidade emocional.

**Rodada 5: Grandes acontecimentos**
- Eu adiciono os acontecimentos que quero, com o momento aproximado: começo, meio ou fim, ou um capítulo específico. Por exemplo: "uma crise de abandono perto do meio", "um acidente de moto num dia comum".
- **Sugerir acontecimentos:** a IA propõe crises, revelações, afastamentos e reencontros que nascem dos personagens. Eu aceito ou descarto cada um.
- **Modo surpresa** (opcional): a IA planeja reviravoltas que ficam escondidas de mim até aparecerem no texto.

**Rodada 6: Final**
- Feliz, agridoce, aberto, trágico, ou a IA decide.
- Posso deixar em aberto e decidir no meio da história.

### 5.4 Resumo antes da bíblia

No fim, o app mostra um resumo de todas as escolhas, separando **o que eu decidi** do **que a IA decidiu**. Posso mudar qualquer item antes de gerar a bíblia.

---

## 6. Bíblia da história

Gerada pela IA a partir das rodadas. Na série é completa; no conto único, uma versão curta.

### 6.1 Seções

Seguindo o guia (seção 6):
1. Título e identidade: gênero, tom, atmosfera, temas.
2. Premissa.
3. Sinopse longa.
4. Personagens: ficha resumida e arco de cada um.
5. Dinâmica dos relacionamentos.
6. Mundo e ambientação: lugares recorrentes, rotina, época.
7. Linha do tempo: datas, idades, passagem de tempo.
8. Conflitos: internos, externos, românticos, familiares.
9. Segredos e revelações: quem sabe o quê e quando é revelado.
10. Arcos: começo, viradas e fim previsto.
11. Regras de estilo da história.
12. Liberdade criativa: o que a IA pode inventar sozinha e o que não pode mudar.

### 6.2 Marcação de origem

Cada item mostra de onde veio, com as mesmas marcas do planejamento:
- **Eu defini**
- **A IA decidiu**
- **Em aberto**

### 6.3 O que posso fazer

- Editar qualquer trecho à mão.
- Pedir à IA para refazer uma seção, com ou sem instrução ("deixa ele mais ciumento").
- **Travar** itens que não podem mudar nunca.
- **Aprovar** a bíblia. Depois disso, a escrita usa sempre a versão aprovada.
- Ver o histórico de versões da bíblia.

---

## 7. Mapa de capítulos (séries)

### 7.1 O que mostra

Uma lista com um cartão por capítulo:
- Número e título provisório.
- Objetivo do capítulo.
- Cenas principais.
- Avanço emocional (o que muda entre os personagens).
- Conflito do capítulo.
- Como termina: gancho, decisão, momento calmo (sem gancho artificial em todos).
- Tamanho planejado.
- Situação: planejado, escrito, revisado.

### 7.2 O que posso fazer

- Editar, reordenar, juntar ou dividir capítulos.
- Refazer o planejamento de um capítulo só.
- Ver a história em uma linha do tempo, com os grandes acontecimentos marcados.

### 7.3 Mudar o número de capítulos no meio

- Aumentar (de 20 para 25) ou diminuir.
- O app replaneja **só os capítulos ainda não escritos** e avisa o que mudou.

---

## 8. Escrita e leitura

### 8.1 Antes de gerar

- Ver o planejamento do capítulo e ajustar se quiser.
- Campo opcional **Neste capítulo eu quero...** para pedidos pontuais ("quero uma cena dela chorando sozinha").
- Escolher a IA (ver seção 11) e o tamanho, se for diferente do padrão.

### 8.2 Durante a geração

- O texto aparece na tela conforme é escrito.
- Progresso visível: "Cena 3 de 6", tempo decorrido.
- Botões **Pausar** e **Cancelar**.
- Posso fechar a tela e continuar usando o app; aviso quando terminar. **(novo)** Se a janela estiver em segundo plano, aparece uma notificação do Windows (se eu permitir). Se o app estiver fechado, a geração continua e o resultado me espera quando eu abrir.

### 8.3 Revisão automática

Depois de gerar, a IA relê o capítulo e aponta:
- Erros de continuidade (um objeto que muda de mão, um nome trocado, uma data errada).
- Contradições com a bíblia ou com capítulos anteriores.
- Repetições de frases e de emoções.

Cada aviso vem com uma sugestão de correção que eu aceito ou ignoro.

**(novo) Raio-x do texto:** antes da revisão da IA, o próprio app analisa o capítulo, na hora e sem gastar cota: palavras e frases repetidas demais, vícios de escrita da minha lista de regras, nomes que parecem erro de digitação, proporção de diálogo e tamanho das cenas. Os pontos aparecem marcados no texto.

### 8.4 Leitura

- Modo leitura confortável: tema escuro, tamanho de letra ajustável, sem distrações.
- Índice dos capítulos.
- Marcar onde parei.
- Contagem de palavras do capítulo e da história.

### 8.5 Ajustes no capítulo

**No capítulo inteiro**
- **Refazer** do zero (com ou sem instrução).
- **Mudar algo:** pedido livre ("ela devia estar mais magoada", "menos descrição de roupa").
- Ajustes rápidos com um clique: mais diálogo, mais emoção, mais romance, mais tensão, mais leve, mais longo, mais curto.

**Num trecho**
- Selecionar um parágrafo ou uma cena e pedir: reescrever, alongar, encurtar, mudar o tom, mudar uma fala.
- Editar à mão, como num editor de texto.

**Versões**
- Toda reescrita guarda a versão anterior.
- Comparar versões lado a lado e escolher qual fica.

### 8.6 Avançar

- **Próximo capítulo:** gera o seguinte, já com a continuidade atualizada.
- **Continuar:** se um capítulo ficou incompleto, retoma do ponto exato, sem recapitular.

---

## 9. Conto único

Um caminho mais curto dentro do mesmo app:
1. Premissa (ou "me dá ideias").
2. Personagens (da galeria ou criados ali).
3. Algumas escolhas de tom e dinâmica, com **Decide por mim**.
4. Tamanho.
5. Mini bíblia e um plano de cenas, para eu aprovar ou pular.
6. Geração, leitura e os mesmos ajustes da seção 8.

**(novo) Na Etapa 1**, antes de existirem a galeria e a bíblia, os personagens são escritos de forma simples (nome e uma descrição curta, ou "a IA cria"), e o **resumo das escolhas** mais o **plano de cenas** fazem o papel da mini bíblia. A galeria e a mini bíblia entram na Etapa 2, sem mudar o jeito de usar.

Um conto pode virar série depois: o app aproveita o que foi escrito como capítulo 1 e planeja o resto.

---

## 10. Continuidade

### 10.1 Registro por capítulo

Atualizado sozinho depois de cada capítulo, no modelo do guia (seção 11):
- Capítulo e período da história.
- Resumo do que aconteceu, sem interpretação inventada.
- Estado emocional de cada personagem.
- Estado de cada relação: proximidade, confiança, tensão, mágoas.
- O que foi revelado, e para quem.
- O que continua escondido.
- Consequências pendentes.
- Detalhes que não podem ser contraditos: objetos, ferimentos, promessas, mensagens, horários.
- Próximo passo provável.

### 10.2 Painel da história

- **Relações:** um indicador simples de como cada relação está agora (próximos, tensos, afastados) e como mudou ao longo dos capítulos.
- **Quem sabe o quê:** o que cada personagem sabe e o que acredita (inclusive quando acredita errado).
- **Pontas soltas:** lista do que ainda precisa voltar na história.
- **Fatos fixos:** o que nunca pode mudar.

### 10.3 Controle

- Posso corrigir qualquer registro se a IA anotou errado.
- O registro corrigido vale para os próximos capítulos.

---

## 11. Seletor de IA

### 11.1 Opções

| IA | Programa e cota | Ponto forte |
|---|---|---|
| Claude Sonnet (padrão) | `claude`, plano Pro | Rápido e com boa escrita (testado) |
| Claude Haiku | `claude`, plano Pro | Leve, para tarefas simples. Qualidade de prosa ainda não testada |
| Claude Opus | `claude`, plano Pro | Mais caprichado, mas gasta mais cota |
| **(novo)** Claude Sonnet pelo Antigravity | `agy`, cota "Claude" do Antigravity | A mesma família do padrão, com **outra cota**. Boa reserva quando a do plano Pro acabar |
| Gemini (pelo Antigravity) | `agy`, cota "Gemini" do Antigravity | Cota separada. No teste foi bem mais lento |

A lista completa e como cada uma é chamada estão em [04_ia.md](04_ia.md).

### 11.2 Como funciona

- Uma IA padrão para o app e outra para cada história, se eu quiser.
- Posso trocar a IA a cada capítulo ou a cada ação, sem perder nada, porque a história fica salva no app e não na IA.
- Posso usar IAs diferentes para tarefas diferentes. Exemplo: uma mais leve para os registros de continuidade e outra para escrever os capítulos.
- Mostra quanto já usei da cota de cada plano (janela de 5 horas e semana) e quando renova. **(novo)** Testado: tanto o Claude quanto o Antigravity informam isso.
- Se a cota de uma acabar no meio, o app avisa, guarda o que já foi escrito e oferece continuar com outra IA ou **esperar a cota renovar e continuar sozinho**. **(novo)** Posso deixar configurado para trocar automaticamente.
- **(novo)** Antes de uma geração grande, mostra uma estimativa de tempo e de cota, com base no que já foi gasto antes.

---

## 12. Meu gosto

- O guia de preferências fica salvo aqui, e posso editá-lo dentro do app.
- **Regras rápidas:** lista curta de coisas sempre a fazer ou a evitar ("nunca descrever roupa em lista", "evitar o narrador explicar o sentimento").
- **Aprender com o uso:** quando eu pedir uma mudança num capítulo, o app pergunta se quero **guardar isso como preferência**. Se sim, vira uma regra rápida.
- **(novo)** O app já começa com algumas regras sugeridas contra vícios comuns de escrita de IA. Posso apagar ou desativar qualquer uma.
- **Avaliar capítulos:** gostei, não gostei e um comentário. Serve para eu lembrar do que funcionou e para ajustar o meu gosto.
- Regras específicas de uma história ficam na bíblia daquela história, não aqui.

---

## 13. Exportar e guardar

- Exportar uma história, um capítulo ou a bíblia em texto, documento, PDF e e-book.
- Copiar o capítulo para colar em outro lugar.
- Cópia de segurança de tudo, e restaurar a partir dela.
- **(novo)** Cópia de segurança **automática** uma vez por dia, guardando as 10 mais recentes.
- **(novo)** Lixeira: excluir nunca apaga de vez. Só **Esvaziar a lixeira** apaga, e pede confirmação.
- Tudo fica guardado no meu PC, em arquivos que abrem sem o app (capítulos em texto, dados em JSON).

---

## 14. Configurações

- IA padrão e IA para cada tipo de tarefa (escrita, planejamento, tarefas leves, continuidade, revisão).
- **(novo)** O que fazer quando a cota acabar: perguntar, ou trocar sozinho para outra IA.
- **(novo)** **Testar IAs:** confere se os programas estão instalados, com login e usando o plano (e não chave de API).
- Tamanho padrão de capítulo.
- Aparência: tema escuro (padrão), tema claro ou seguir o Windows; fonte, tamanho da letra e largura da coluna de leitura.
- Revisão automática ligada ou desligada.
- Pasta onde as histórias ficam guardadas, cópias de segurança e lixeira.

---

## 15. Avisos que o app mostra

- **Cota:** capítulos gigantes e muitos capítulos seguidos gastam bastante.
- **Tempo:** um capítulo gigante pode levar alguns minutos.
- **Regras das IAs:** valem as mesmas regras de conteúdo do Claude e do Gemini. Conteúdo sexual explícito não é aceito.
- **Privacidade:** o texto é enviado para a Anthropic ou para o Google ao gerar. O aviso aparece na primeira vez que cada IA é usada. **(novo)** O app apaga as conversas que o Antigravity guarda no PC depois de cada geração (dá para desligar).
- **(novo) Estimativa:** antes de gerar, o tempo e a cota previstos, com base no histórico.

---

## 16. Exemplos de uso

### Série completa
1. Na Biblioteca, clico em **Nova série**.
2. Escolho 20 capítulos, tamanho normal.
3. Faço as rodadas, mandando a IA decidir o que não importa para mim.
4. Reviso a bíblia, travo o que é essencial e aprovo.
5. Ajusto o mapa de capítulos.
6. Gero o capítulo 1, leio, peço "mais tensão na cena do corredor".
7. Clico em **Próximo capítulo** e sigo assim.
8. No capítulo 12, decido esticar para 25. O app replaneja só o que falta.

### Conto rápido
1. Clico em **Novo conto**.
2. Escolho dois personagens da galeria e escrevo uma premissa de duas linhas.
3. Clico em **Decide o resto por mim**, tamanho gigante.
4. Leio, peço um final mais agridoce e exporto em PDF.

---

## 17. Prioridades

> A ordem detalhada, com marcos e critérios de pronto, está em [06_roteiro.md](06_roteiro.md). A lista abaixo é o resumo.

**Etapa 1: o essencial**
- Meu gosto (guia carregado).
- Conto único com escolhas básicas e **Decide por mim**.
- Seletor de IA.
- Gerar, ler, refazer e mudar algo.
- Biblioteca simples.

**Etapa 2: personagens e planejamento**
- Galeria e ficha completa de personagens, com **Testar a voz**.
- Rodadas do planejamento completo.
- Bíblia com marcação de origem, edição e travas.

**Etapa 3: séries**
- Número de capítulos, tamanho por capítulo, mapa de capítulos.
- Continuidade e painel da história.
- Revisão automática.
- Mudar o número de capítulos no meio.

**Etapa 4: refinamentos**
- Versões e comparação.
- Ajustes em trechos selecionados.
- Aprender com o uso e avaliações.
- Modo surpresa.
- Exportação em todos os formatos e cópia de segurança.

---

## 18. Ainda em aberto

- Nome do app. Sugestões em [07_qualidade_e_riscos.md](07_qualidade_e_riscos.md), seção 5.
- Qual IA escreve melhor para o meu gosto: decidir usando o app.

Decidido em 13/12/2026: janela própria pelo Edge (não um programa instalado); visual no estilo livro, com tema escuro como padrão.
