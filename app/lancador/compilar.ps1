# Compila o lançador com o compilador de C# que vem no Windows.
param([Parameter(Mandatory = $true)][string]$Destino)
$ErrorActionPreference = 'Stop'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$saida = Join-Path $Destino 'Gerador de Contos.exe'
& $csc /nologo /target:winexe /codepage:65001 "/out:$saida" "/win32icon:$PSScriptRoot\icone.ico" `
  /reference:System.Windows.Forms.dll "$PSScriptRoot\lancador.cs"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
