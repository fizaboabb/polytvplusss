# Poly TV+ PWA — base consolidada v25

- Manifest ligado ao HTML, com SVG do app.
- Registro automático do Service Worker em HTTPS (localhost também é permitido pelos browsers para desenvolvimento, mas o registro aqui condiciona a `https:`).
- Cache versionado do shell; instalador pre-cacheia os recursos essenciais.
- Atualização remove apenas caches com prefixo `poly-tv-shell-`, sem apagar caches de outras aplicações no mesmo domínio.
- Navegação usa rede primeiro e fallback para o shell em caso de offline.
- Arquivos de script, estilo, imagem e fonte usam cache-first; demais requests não são interceptados.
- Falhas de recursos não são mascaradas como HTML; fallback de página é apenas para navegação.

Teste em navegador real antes de publicar: instalação, atualização v25, abertura offline, e reprodução de player externo. PWA não garante offline para APIs, catálogo ou conteúdo de streaming.
\n\nAtualização v30: inclusão de ícones PNG de 192 e 512 pixels no manifesto para melhorar a elegibilidade de instalação PWA.\n

Atualização v31: o código de instalação PWA e o registro do service worker foram movidos para scripts externos, compatíveis com a política CSP (script-src self).
