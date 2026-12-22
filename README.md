# Divine Essence — site

Site estático da [Divine Essence](https://www.instagram.com/divineessence.moda/), moda feminina. HTML, CSS e JavaScript puros, sem dependências e sem build.

## Rodar localmente

```sh
python3 -m http.server 8000
# abra http://localhost:8000
```

## Onde editar

| O quê | Arquivo |
|---|---|
| Peças do catálogo | Painel da loja (`docs/painel-divine.md`) |
| Preço e tamanhos confirmados | `data/produtos.json` |
| Instagram / Direct | `js/config.js` |
| Cores e fontes | `css/estilo.css` (bloco `:root`) |
| Textos das páginas | `index.html`, `colecao.html`, `produto.html` |

Campos de cada look: `id` (minúsculas e hífens), `nome`, `categoria`, `descricao`, `fotos` (códigos dos arquivos em `img/`), `post` (código da publicação no Instagram), `marca` (opcional) e `novidade`.

## Como funciona a compra

A sacola fica no navegador da cliente (`localStorage`). Ao finalizar, o resumo é copiado e o Direct do Instagram é aberto. Não há pagamento nem dados pessoais no site.

## Estado atual

Logo, fotos e looks vêm do Instagram da loja (via site anterior). Valores e estoque não são publicados: a cliente consulta pelo Direct.
