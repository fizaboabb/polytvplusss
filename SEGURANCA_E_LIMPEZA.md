# Poly TV+ — revisão de segurança e limpeza (v17)

## Alterações feitas nesta versão
- Atualizei o cache do Service Worker para `poly-tv-shell-v17`, para que os arquivos revistos sejam baixados em vez de reutilizar a versão anterior.
- Reforcei a política de conteúdo (CSP) no HTML: removi `images.unsplash.com` da lista de imagens permitidas porque não é usado no projeto; mantive TMDB, YouTube e o player externo que o site utiliza.
- Acrescentei uma Permissions Policy para negar acesso a câmera, microfone, localização, pagamento e USB ao documento principal.
- Adicionei sandbox ao iframe do player principal, restringindo navegação/pop-ups e mantendo scripts, formulário e apresentação necessários como tentativa de preservar compatibilidade.
- Removi duas constantes de imagem que não eram utilizadas.
- Mantive o design, a API TMDB, as funcionalidades e as chaves de armazenamento local existentes.

## Limitações e riscos que permanecem
- **É um site estático:** não há servidor próprio, autenticação, banco de dados ou camada de backend neste pacote. Portanto, alterações no front-end não podem proteger uma conta de servidor inexistente nem impedir inspeção do código pelo visitante.
- **Chave TMDB:** a chave é armazenada no `localStorage` e enviada nas requisições ao TMDB. Qualquer pessoa que use o navegador ou inspecione o código/rede pode vê-la. A chave v3 não deve ser tratada como segredo de servidor. Se houver uso indevido, revogue/substitua a chave no TMDB.
- **Dados locais:** nome, foto, histórico, lista, progresso e avaliações são armazenados localmente no navegador; não são criptografados. Quem tiver acesso ao dispositivo/perfil do navegador poderá acessá-los. Limpar os dados do site apaga esses registros.
- **Player externo:** `myembed.biz` é um serviço de terceiro. O sandbox reduz alguns privilégios do iframe, mas não torna o conteúdo externo confiável, não impede rastreamento dentro do provedor e pode afetar funcionalidades do player. O fornecedor pode receber IP, navegador e informações de conexão quando o vídeo é aberto.
- **Headers de servidor:** a CSP em meta tag é uma camada de defesa, mas algumas proteções (por exemplo `frame-ancestors`, HSTS, `X-Content-Type-Options`, `Cross-Origin-Opener-Policy`) precisam ser configuradas como cabeçalhos HTTP no serviço de hospedagem. Não é possível garantir essas proteções apenas com os arquivos deste ZIP.
- **CSS inline:** a CSP ainda permite estilos inline por compatibilidade com estilos presentes no HTML e com o comportamento existente. Não habilitei `unsafe-inline` para scripts.

## Cabeçalhos recomendados para a hospedagem (configurar no servidor, não neste HTML)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (somente depois de confirmar HTTPS e todos os subdomínios)
- `frame-ancestors 'none'` como parte da CSP HTTP, se não houver necessidade de incorporar o site em outro domínio.

## Validação realizada
- Verificação de sintaxe JavaScript com `node --check`.
- Inspeção de arquivos, CSP, iframe, chamadas de armazenamento, montagem de HTML e URLs de requisição.
- Não foi possível realizar teste funcional completo no navegador nem validar o serviço de streaming em rede neste ambiente; confira a reprodução de filmes/séries após instalar, pois o sandbox pode afetar um fornecedor externo.


### Compatibilidade do player (ajuste solicitado)
- Removi o atributo `sandbox` dos iframes do player principal e do trailer para compatibilidade com os provedores de vídeo. Isso reduz o isolamento aplicado a esses conteúdos externos; mantenha a cautela com provedores de terceiros.


## Recomendador personalizado (v18)

- Nova seção **Recomendados para você** na Home.
- Considera avaliações pessoais (prioriza avaliações altas e penaliza baixas), títulos na lista, histórico recente e Continuar Assistindo.
- Obtém gêneros de títulos-semente e recomendações relacionadas via TMDB; usa tendências como fallback.
- Exclui títulos já salvos e itens em Continuar Assistindo para reduzir repetição.
- Processa o perfil no navegador e não envia dados pessoais de perfil para um servidor próprio; as consultas TMDB são públicas e feitas diretamente pelo navegador.
- Atualiza as sugestões após alterações em avaliações, lista, histórico e progresso.
\n\nAtualização v30: inclusão de ícones PNG de 192 e 512 pixels no manifesto para melhorar a elegibilidade de instalação PWA.\n

Atualização v31: o código de instalação PWA e o registro do service worker foram movidos para scripts externos, compatíveis com a política CSP (script-src self).
