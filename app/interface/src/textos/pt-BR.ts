/**
 * Todos os textos da interface ficam aqui, num lugar só, para manter as palavras iguais em todo
 * o app (05_interface.md, seção 9). Tom: direto, verbos simples, caixa normal, sem exclamações.
 * Use as palavras do glossário (seção 9.2).
 */
export const textos = {
  app: {
    nome: 'Gerador de Contos',
    linhasDoNome: ['Gerador', 'de Contos'],
  },
  menu: {
    rotulo: 'Menu principal',
    biblioteca: 'Biblioteca',
    abrir: 'Abrir o menu',
    fechar: 'Fechar o menu',
    pularParaOConteudo: 'Pular para o conteúdo',
  },
  tema: {
    paraOClaro: 'Tema claro',
    paraOEscuro: 'Tema escuro',
    trocarParaOClaro: 'Trocar para o tema claro',
    trocarParaOEscuro: 'Trocar para o tema escuro',
    atalho: 'Ctrl+Shift+L',
  },
  biblioteca: {
    titulo: 'Biblioteca',
    vazio:
      'Sua estante está vazia. Comece por um conto: você escreve uma ideia de duas linhas e a IA cuida do resto.',
  },
  naoEncontrada: {
    titulo: 'Esta tela não existe',
    explicacao: 'O endereço pode ter mudado ou estar errado.',
    voltar: 'Ir para a Biblioteca',
  },
  conexao: {
    perdida: 'Perdi a conexão com o app. Tentando de novo…',
    ajuda:
      'Se isto continuar, o app pode ter sido desligado. Abra o Gerador de Contos pelo atalho da área de trabalho.',
  },
  erros: {
    semConexao: 'Não consegui falar com o app. Verifique se ele ainda está aberto e tente de novo.',
    generico: 'Algo deu errado. Tente de novo.',
    naoSalvou: 'Não consegui salvar a mudança.',
  },
} as const;
