# Segurança

- Site estático: sem servidor, banco de dados, login ou pagamento.
- A política de conteúdo permite scripts, imagens e conexões do próprio site. Os estilos de fonte carregam somente dos hosts do Google Fonts já utilizados.
- As páginas bloqueiam atributos HTML com JavaScript ou CSS, objetos, quadros incorporados, workers, manifestos, alteração do endereço-base e envio nativo de formulários. Vídeos locais são liberados só na página inicial e nas fichas. A seleção continua no navegador e guarda apenas identificador, tamanho e quantidade; Direct e WhatsApp só abrem quando a pessoa usa os botões.
- O catálogo é lido sem credenciais e sem seguir redirecionamentos. A política de referência evita repassar o endereço da página ao sair do site.
- A política em meta tag não controla sites que tentam incorporar a vitrine. Para proteção contra enquadramento por terceiros, é necessário um cabeçalho HTTP `Content-Security-Policy: frame-ancestors ...` em hospedagem que permita configurá-lo.
- Dados do catálogo e da sacola entram na página só por `textContent`/`setAttribute`, nunca por `innerHTML`.
- Links externos com `rel="noopener noreferrer"`.
- Nenhum segredo neste repositório. Não adicione chaves, tokens ou dados de clientes.

Encontrou um problema? Fale com a equipe pelo Direct do [Instagram](https://www.instagram.com/divineessence.moda/), sem publicar detalhes em issues abertas.
