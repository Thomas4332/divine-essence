# Segurança

- Site estático: sem servidor, banco de dados, login ou pagamento.
- Content-Security-Policy restrita em todas as páginas (só scripts do próprio site; fontes do Google Fonts).
- Dados do catálogo e da sacola entram na página só por `textContent`/`setAttribute`, nunca por `innerHTML`.
- Links externos com `rel="noopener noreferrer"`.
- Nenhum segredo neste repositório. Não adicione chaves, tokens ou dados de clientes.

Encontrou um problema? Fale com a equipe pelo Direct do [Instagram](https://www.instagram.com/divineessence.moda/), sem publicar detalhes em issues abertas.
