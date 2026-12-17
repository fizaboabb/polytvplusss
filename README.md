# Poly TV+

Site estático preparado para publicação no **GitHub Pages**.

## Publicar

1. Crie um repositório no GitHub.
2. Envie todos os arquivos e pastas desta pasta para a raiz do repositório (não envie a pasta ZIP).
3. No GitHub, abra **Settings → Pages**.
4. Em **Build and deployment**, selecione **Deploy from a branch**.
5. Escolha a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
6. Aguarde a publicação e abra o endereço informado pelo GitHub.

## Chave da API TMDB

Na primeira utilização, o site solicita uma chave da API do TMDB. Informe sua própria chave válida. Ela fica armazenada no `localStorage` do navegador.

Atenção: como o site é estático, a chave usada no navegador pode ser vista por quem inspecionar a página/requisições. Não coloque senhas ou tokens privados neste projeto.

## Observações

- O projeto usa caminhos relativos, adequados tanto para `usuario.github.io` quanto para `usuario.github.io/nome-do-repositorio/`.
- GitHub Pages hospeda os arquivos do site, mas não fornece backend.
- Catálogo e buscas dependem da API do TMDB; players e conteúdos de terceiros dependem dos respectivos provedores.
- O Service Worker/PWA funciona em HTTPS, como no GitHub Pages. O modo offline não disponibiliza catálogo, API ou vídeos que não estejam em cache.
