// Lançador do Gerador de Contos (02_arquitetura.md, seção 4.1). Liga o servidor, se preciso, e
// abre a janela do app no Edge. Compilado com o csc.exe do Windows, que só aceita C# 5.
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

internal static class Lancador
{
    private const int PortaInicial = 4317;
    private const int EsperaEmMs = 15000;

    [STAThread]
    private static int Main(string[] argumentos)
    {
        // "--sem-janela": só liga o servidor (usado nos testes da publicação).
        bool semJanela = Array.IndexOf(argumentos, "--sem-janela") >= 0;
        string pasta = AppDomain.CurrentDomain.BaseDirectory;
        try
        {
            int porta = LerPorta(pasta);
            if (!Responde(porta)) porta = Ligar(pasta);
            if (!semJanela) AbrirJanela("http://127.0.0.1:" + porta + "/");
            return 0;
        }
        catch (Exception erro)
        {
            Registrar(pasta, erro.ToString());
            if (!semJanela)
            {
                MessageBox.Show(erro.Message, "Gerador de Contos", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            return 1;
        }
    }

    private static int LerPorta(string pasta)
    {
        string arquivo = Path.Combine(pasta, ".servidor.json");
        if (File.Exists(arquivo))
        {
            Match achado = Regex.Match(File.ReadAllText(arquivo), "\"porta\"\\s*:\\s*(\\d+)");
            if (achado.Success) return int.Parse(achado.Groups[1].Value);
        }
        return PortaInicial;
    }

    private static bool Responde(int porta)
    {
        try
        {
            HttpWebRequest pedido = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + porta + "/api/saude");
            pedido.Proxy = null;
            pedido.Timeout = 700;
            using (WebResponse resposta = pedido.GetResponse())
            using (StreamReader leitor = new StreamReader(resposta.GetResponseStream()))
            {
                string corpo = leitor.ReadToEnd();
                // Um "npm run dev" ligado não serve: usa a pasta de dados de teste.
                return corpo.Contains("gerador-de-contos") && corpo.Contains("\"publicado\":true");
            }
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static int Ligar(string pasta)
    {
        ProcessStartInfo inicio = new ProcessStartInfo("node", "\"" + Path.Combine(pasta, "servidor.mjs") + "\"");
        inicio.WorkingDirectory = pasta;
        inicio.UseShellExecute = false;
        inicio.CreateNoWindow = true;
        // O app usa o plano dos programas de IA, nunca uma chave de API.
        inicio.EnvironmentVariables.Remove("ANTHROPIC_API_KEY");

        Process servidor;
        try
        {
            servidor = Process.Start(inicio);
        }
        catch (System.ComponentModel.Win32Exception)
        {
            throw new Exception("Não encontrei o Node.js. Instale pelo site nodejs.org e tente de novo.");
        }

        Stopwatch relogio = Stopwatch.StartNew();
        while (relogio.ElapsedMilliseconds < EsperaEmMs)
        {
            int porta = LerPorta(pasta);
            if (Responde(porta)) return porta;
            if (servidor.HasExited) break;
            Thread.Sleep(100);
        }
        throw new Exception("O app não conseguiu ligar. Veja o arquivo erro.log em " + pasta);
    }

    private static void AbrirJanela(string endereco)
    {
        string[] bases = {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        };
        foreach (string raiz in bases)
        {
            string edge = Path.Combine(raiz, @"Microsoft\Edge\Application\msedge.exe");
            if (!File.Exists(edge)) continue;
            // Perfil próprio: a janela fica livre das extensões e guarda as permissões do app.
            string perfil = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                @"Gerador de Contos\edge");
            Process.Start(edge, "--app=" + endereco + " --user-data-dir=\"" + perfil +
                "\" --no-first-run --no-default-browser-check --window-size=1280,860");
            return;
        }
        Process.Start(endereco);
    }

    private static void Registrar(string pasta, string texto)
    {
        try
        {
            File.AppendAllText(Path.Combine(pasta, "erro.log"), DateTime.Now.ToString("s") + " " + texto + Environment.NewLine);
        }
        catch (Exception)
        {
            // Sem onde escrever: a caixa de mensagem já avisa.
        }
    }
}
