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
| Peças do catálogo | `data/produtos.json` |
| Instagram / Direct | `js/config.js` |
| Cores e fontes | `css/estilo.css` (bloco `:root`) |
| Textos das páginas | `index.html`, `colecao.html`, `produto.html` |

Campos de cada peça: `id` (minúsculas e hífens), `nome`, `categoria`, `descricao`, `tamanhos`, `cor`, `tom` (duas cores hex do degradê provisório) e `novidade`.

## Como funciona a compra

A sacola fica no navegador da cliente (`localStorage`). Ao finalizar, o resumo é copiado e o Direct do Instagram é aberto. Não há pagamento nem dados pessoais no site.

## Estado atual

Prévia: identidade visual, fotos e peças são provisórias até chegarem os materiais oficiais do Instagram da marca.
