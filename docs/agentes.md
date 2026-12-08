# Como Claude Code e Codex trabalham juntos

Todos seguem `AGENTS.md`. Cada um tem um papel para não pisarem no mesmo arquivo ao mesmo tempo.

| Agente | Papel | Branch | Pode alterar arquivos? |
|---|---|---|---|
| **Claude Code** | Coordena: planeja, implementa, integra os branches e prepara o merge | `claude/<tarefa>` | Sim |
| **Codex** (GPT) | Revisa o código de cada branch antes do merge e roda os testes de navegador quando o sandbox permite. Também faz implementações pedidas a ele | `codex/<tarefa>` | Só quando a tarefa pedir. A revisão é só leitura |
| **Thomás** | Decide, aprova o merge e o push (que publica o site) | `main` | — |

## Fluxo de uma mudança

1. **Thomás** pede a mudança (para o Claude ou direto a um agente).
2. **Quem implementa** cria o branch, faz a mudança e testa como diz `AGENTS.md`.
3. **Codex revisa** o branch (só leitura) e aponta problemas por gravidade.
4. **Codex testa** o resultado no navegador local com `tests/navegador.html` e confere textos, SEO, acessibilidade, links e catálogo. Se o sandbox impedir a execução dos testes, o **Claude Code** os roda.
5. **Claude** integra as correções e resume para o Thomás.
6. **Thomás aprova**; o merge no `main` e o push publicam o site.

## Comandos

Rode dentro de `~/Documents/divine-essence`.

**Codex — revisão só leitura** (não altera nada):

```sh
/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex exec -s read-only \
  "Revise as mudanças do branch atual em relação ao main (git diff main...HEAD) seguindo AGENTS.md. Liste problemas por gravidade com arquivo e linha. Não altere arquivos."
```

**Codex — implementar uma tarefa** (num branch próprio, com sandbox de escrita na pasta do projeto):

```sh
git switch -c codex/minha-tarefa
/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex exec -s workspace-write "<descreva a tarefa>"
```

**Testes de navegador**. Sirva o site conforme `AGENTS.md` e siga as instruções no topo de `tests/navegador.html`.

**Claude Code**: abra `claude` nesta pasta; ele lê `CLAUDE.md` → `AGENTS.md`.

## Regras de convivência

- Um agente por branch; não editem o mesmo branch ao mesmo tempo.
- Nenhum agente faz push, deploy, merge no `main` ou muda configurações do GitHub.
- Skills e plugins novos só depois de o Thomás aprovar (veja `docs/skills-recomendadas.md`).
