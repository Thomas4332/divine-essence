# Painel da loja

`gestao-divine.html` (com `css/painel.css`, `js/painel.js` e `js/divine-supabase.js`) cadastra peças, estoque e pedidos no Supabase.

- A página é pública, mas os dados não: quem não está em `divine_admins` não lê nem altera nada. As permissões ficam nas regras do banco (RLS), não na tela.
- A entrada pede senha e código de aplicativo autenticador.
- O estoque fica em tabela privada (`divine_estoque`). Nunca o inclua em `divine_catalogo.dados`, que visitantes conseguem ler.
- A chave em `js/divine-supabase.js` é a pública (`sb_publishable_`). Nunca coloque aqui a chave secreta.
- A vitrine lê as peças marcadas como "Mostrar no site" (`publicado`): salvar no painel muda o site na hora. Peça nova entra no começo da lista.
- Preço e tamanhos exibidos no site continuam em `data/produtos.json`, ligados pelo `id`. O estoque do painel não aparece no site.
- Se o banco não responder em 5 segundos, ou não houver nenhuma peça publicada, o site usa `data/produtos.json`. Nesse caso, peças ocultas no painel podem reaparecer enquanto durar a falha: para retirar uma peça de vez, tire-a também do arquivo.
- Fora do `sitemap.xml` e com `noindex`. Não crie link para ele na vitrine.
