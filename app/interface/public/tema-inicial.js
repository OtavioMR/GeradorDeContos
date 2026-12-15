// Roda antes de a página aparecer. O servidor já escreve o tema escolhido na página; este arquivo
// só resolve a opção "Seguir o Windows". Fica num arquivo à parte porque a política de segurança
// da página não aceita script escrito dentro do HTML.
(function () {
  var meta = document.querySelector('meta[name="gc-tema"]');
  if (meta && meta.getAttribute('content') === 'sistema') {
    var escuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
  }
})();
