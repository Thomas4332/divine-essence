# Painel da loja

`gestao-divine.html` (com `css/painel.css`, `js/painel.js` e `js/divine-supabase.js`) cadastra peças, estoque e pedidos no Supabase.

- A página é pública, mas os dados não: quem não está em `divine_admins` não lê nem altera nada. As permissões ficam nas regras do banco (RLS), não na tela.
- A entrada pede senha e código de aplicativo autenticador.
- O estoque fica em tabela privada (`divine_estoque`). Nunca o inclua em `divine_catalogo.dados`, que visitantes conseguem ler.
- A chave em `js/divine-supabase.js` é a pública (`sb_publishable_`). Nunca coloque aqui a chave secreta.
- A vitrine lê `data/produtos.json`: salvar no painel ainda **não** muda o site.
- Fora do `sitemap.xml` e com `noindex`. Não crie link para ele na vitrine.
