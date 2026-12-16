# Cria os atalhos da área de trabalho e do menu Iniciar. Rodar no terminal do usuário, depois de
# `npm run publicar`: pastas criadas em %APPDATA% pelas ferramentas do Claude podem ficar invisíveis.
$ErrorActionPreference = 'Stop'
$publicado = Join-Path (Split-Path $PSScriptRoot -Parent) 'publicado'
$exe = Join-Path $publicado 'Gerador de Contos.exe'
if (-not (Test-Path $exe)) {
  Write-Error 'Publique o app antes: npm run publicar'
}
$shell = New-Object -ComObject WScript.Shell
foreach ($pasta in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $atalho = $shell.CreateShortcut((Join-Path $pasta 'Gerador de Contos.lnk'))
  $atalho.TargetPath = $exe
  $atalho.WorkingDirectory = $publicado
  $atalho.IconLocation = "$exe,0"
  $atalho.Save()
  Write-Output "Atalho criado em $pasta"
}
