/* Poly TV+ PWA installation handler. External script: compatible with CSP script-src 'self'. */
(() => {
  const button = document.getElementById('installAppBtn');
  if (!button) return;
  let deferredPrompt = null;
  const isInstalled = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const hideIfInstalled = () => { if (isInstalled()) button.hidden = true; };
  hideIfInstalled();
  if (window.matchMedia) {
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    standaloneQuery.addEventListener?.('change', hideIfInstalled);
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); deferredPrompt = event; button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (isInstalled()) { button.hidden = true; return; }
    if (deferredPrompt) {
      const promptEvent = deferredPrompt; deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const result = await promptEvent.userChoice;
        if (result?.outcome === 'accepted') button.hidden = true;
      } catch (error) { console.error('Erro no prompt de instalação PWA:', error); }
      return;
    }
    const ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod/i.test(ua) && !window.MSStream) {
      alert('Para instalar o Poly TV+, abra Compartilhar no Safari e selecione “Adicionar à Tela de Início”.');
    } else if (/android/i.test(ua)) {
      alert('O navegador ainda não liberou a instalação automática. No Chrome, abra o menu ⋮ e procure “Instalar aplicativo” ou “Adicionar à tela inicial”. Verifique também se o Poly TV+ está aberto por HTTPS.');
    } else {
      alert('O navegador ainda não liberou a instalação automática. No Chrome/Edge, abra o menu do navegador e procure “Instalar Poly TV+”. A instalação automática requer HTTPS e que o navegador reconheça o site como instalável.');
    }
  });
  window.addEventListener('appinstalled', () => { button.hidden = true; deferredPrompt = null; });
})();
// Register the service worker from this external script, permitted by the site's CSP.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registration failed:', err)));
}
