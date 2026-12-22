# Segurança

- Site estático, sem pagamento. A vitrine lê do Supabase as peças publicadas, sem login, e `conta.html` usa o Supabase Auth, ambos com chave pública; a sessão fica em memória e nada dela é gravado no navegador.
- O projeto Supabase também guarda o catálogo e os pedidos do painel. O isolamento depende das regras RLS ligadas a `divine_admins`: refaça o teste com uma conta comum sempre que criar tabela, função ou bucket.
- `conta.html` desliga o acesso quando está enquadrada por outro site.
- A política de conteúdo permite scripts do próprio site, e imagens e conexões do site e do projeto Supabase da loja. Os estilos de fonte carregam somente dos hosts do Google Fonts já utilizados.
- As páginas bloqueiam atributos HTML com JavaScript ou CSS, objetos, quadros incorporados, workers, manifestos, alteração do endereço-base e envio nativo de formulários. Vídeos locais são liberados só na página inicial e nas fichas. A seleção continua no navegador e guarda apenas identificador, tamanho e quantidade; Direct e WhatsApp só abrem quando a pessoa usa os botões.
- O catálogo é lido sem credenciais e sem seguir redirecionamentos. A política de referência evita repassar o endereço da página ao sair do site.
- A política em meta tag não controla sites que tentam incorporar a vitrine. Para proteção contra enquadramento por terceiros, é necessário um cabeçalho HTTP `Content-Security-Policy: frame-ancestors ...` em hospedagem que permita configurá-lo.
- Dados do catálogo e da sacola entram na página só por `textContent`/`setAttribute`, nunca por `innerHTML`.
- Links externos com `rel="noopener noreferrer"`.
- Nenhum segredo neste repositório. Não adicione chaves, tokens ou dados de clientes.

Encontrou um problema? Fale com a equipe pelo Direct do [Instagram](https://www.instagram.com/divineessence.moda/), sem publicar detalhes em issues abertas.
