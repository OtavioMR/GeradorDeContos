# Regras para as sessões de desenvolvimento

Projeto: **Gerador de Contos**, app pessoal de escrita de contos e séries com IA. Comece pelo [LEIA-ME.md](LEIA-ME.md) e pelo [roteiro](planejamento/06_roteiro.md).

## Conversa

- Fale em **português do Brasil**, com linguagem simples e direta. Explique termos técnicos na primeira vez que aparecerem.
- Antes de decidir algo que o planejamento não cobre, pergunte. Decisões novas vão para o registro de decisões em [planejamento/07_qualidade_e_riscos.md](planejamento/07_qualidade_e_riscos.md).

## Como trabalhar

- **Um marco por sessão**, na ordem do roteiro. Cada marco termina com algo funcionando, testado e com commit.
- **Os documentos de `planejamento/` são a fonte da verdade.** Se o código precisar ser diferente, atualize o documento na mesma mudança.
- Ao fechar um marco: `npm run verificar` passando, a lista "Pronto quando" conferida, a tabela de situação do roteiro atualizada, commit `marco 1.x: <resumo>` e `git push` para o `origin` (GitHub), sem pedir de novo.
- Commits em português. O `git push` do fim de cada marco é autorizado; fora isso, nada de enviar para fora sem eu pedir. Nunca `push --force`.

## IA: regras que não podem ser quebradas

- **Nunca** definir, ler ou pedir `ANTHROPIC_API_KEY`. O servidor apaga essa variável do ambiente dos programas de IA.
- **Nunca** usar `claude --bare`: esse modo só aceita chave de API. Use `--safe-mode` e os demais argumentos de [planejamento/04_ia.md](planejamento/04_ia.md), seção 3.
- Nunca ler, copiar ou guardar credenciais dos programas `claude` e `agy`.
- Os programas de IA rodam sempre com `shell: false`, numa pasta vazia, sem ferramentas (`--tools ""`) ou em `--sandbox` (`agy`).
- No `agy`, apagar **só** as conversas que o app criou, pelo id. As outras conversas do Antigravity são minhas e não podem ser tocadas.
- **Testes automáticos nunca chamam a IA de verdade.** No desenvolvimento, use o **provedor falso**. Chamadas reais só nas verificações listadas no marco, gastando o mínimo de cota, e anotadas em [planejamento/08_testes_realizados.md](planejamento/08_testes_realizados.md).

## Dados

- No desenvolvimento, use **só** a pasta `.dados-dev/` (variável `GC_DADOS`). **Nunca** leia nem grave na pasta de histórias real (`Documentos\Histórias - Gerador de Contos\`) sem eu pedir.
- Nada de apagar de verdade: lixeira, versões e cópias de segurança existem para isso.
- O app publicado (`publicado/`) só muda com `npm run publicar`, quando eu pedir ou no fim de uma etapa.

## Código

- TypeScript estrito. Termos do domínio em português, sem acento (`historia`, `capitulo`, `gerarCapitulo`).
- Tipos e esquemas zod em `app/compartilhado`. Todo dado lido do disco ou recebido de uma IA passa pelo zod.
- Na interface: cores só pelos tokens de `estilo/tokens.css`; textos só em `textos/pt-BR.ts`; visual e telas conforme [planejamento/05_interface.md](planejamento/05_interface.md); o protótipo em `prototipo/` é a referência visual.
- Use as skills de front-end instaladas ao construir telas, e a de visualização de dados para gráficos.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` | Desenvolver (servidor + interface, dados de teste) |
| `npm run verificar` | Tipos, lint e testes. Precisa passar antes de cada commit de marco |
| `npm test` | Só os testes |
| `npm run e2e` | Fluxos completos no Edge, com o provedor falso |
| `npm run publicar` | Gerar a versão de uso diário em `publicado/` |
| `npm run atalhos` | Criar os atalhos (rodar no terminal do usuário) |
| `npm run amostras` | Regravar as saídas reais das IAs usadas nos testes (gasta um pouco de cota) |

`dev`, `verificar` e `test` passam a existir no marco 1.1; `amostras` no 1.2; `e2e` no 1.4; `publicar` e `atalhos` no 1.7.
