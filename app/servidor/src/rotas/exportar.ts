import type { FastifyInstance } from 'fastify';
import { PedidoDeExportar, type FormatoDeExportacao } from '@gc/compartilhado';
import { ErroHistoriaNaoEncontrada } from '../dominio/historias.ts';
import { ErroHttp } from '../erros.ts';
import {
  ErroDeExportacao,
  montarDocumento,
  nomeDoArquivoExportado,
} from '../exportacao/documento.ts';
import { gerarDocx } from '../exportacao/docx.ts';
import { gerarEpub } from '../exportacao/epub.ts';
import { gerarPdf } from '../exportacao/pdf.ts';
import { gerarTexto } from '../exportacao/texto.ts';
import type { Contexto } from '../servidor.ts';

const TIPOS: Record<FormatoDeExportacao, string> = {
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  epub: 'application/epub+zip',
};

/** `POST /api/exportar`: gera o arquivo na hora e devolve; nada é gravado em disco. */
export function rotasDeExportar(app: FastifyInstance, contexto: Contexto): void {
  app.post('/api/exportar', async (requisicao, resposta) => {
    const pedido = PedidoDeExportar.safeParse(requisicao.body);
    if (!pedido.success) {
      throw new ErroHttp(400, 'PEDIDO_INVALIDO', 'Pedido de exportação inválido.');
    }
    const { formato } = pedido.data;
    try {
      const documento = await montarDocumento(contexto.caminhos, pedido.data);
      const conteudo =
        formato === 'docx'
          ? gerarDocx(documento)
          : formato === 'epub'
            ? gerarEpub(documento)
            : formato === 'pdf'
              ? await gerarPdf(documento)
              : gerarTexto(documento, formato === 'md');
      const nome = nomeDoArquivoExportado(documento, formato);
      return resposta
        .header('content-type', TIPOS[formato])
        .header(
          'content-disposition',
          `attachment; filename="exportado.${formato}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
        )
        .send(conteudo);
    } catch (erro) {
      if (erro instanceof ErroHistoriaNaoEncontrada) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', erro.message);
      }
      if (erro instanceof ErroDeExportacao) {
        throw new ErroHttp(
          erro.codigo === 'SEM_BIBLIA' ? 404 : 409,
          'ESTADO_INVALIDO',
          erro.message,
        );
      }
      throw erro;
    }
  });
}
