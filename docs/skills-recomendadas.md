# Skills recomendadas para o site

Pesquisa feita no GitHub em 08/12/2026. **Nada foi instalado.** Instale só as que o Thomás aprovar, e leia o `SKILL.md` antes.

Critérios: autor conhecido, mantido em 2026, licença clara, poucos ou nenhum script executável, e útil para um site estático sem build.

## Já instaladas e úteis neste projeto

| Skill | Onde | Para quê |
|---|---|---|
| `impeccable` | Codex | Revisão de design, acessibilidade e acabamento visual |
| `design-taste-frontend` | Codex | Evitar visual genérico de "site feito por IA" |
| `gstack-review`, `gstack-qa`, `gstack-careful` | Claude e Codex | Revisão de diff, QA local e proteção contra comandos destrutivos |
| `seo-audit`, `website-design`, `frontend-design` | Claude (plugins) | Auditoria de SEO, revisão de página e design |

## Recomendadas para instalar

| Prioridade | Skill | Repositório | Para quê | Risco |
|---|---|---|---|---|
| 1 | `seo` | [addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) (MIT, ~3,2 mil ★) | SEO técnico: títulos, metadados, dados estruturados | Baixo: só instruções, sem scripts |
| 1 | `accessibility` | idem | Acessibilidade (WCAG): contraste, teclado, leitores de tela | Baixo: sem scripts |
| 2 | `performance` | idem | Peso das páginas e das fotos, Core Web Vitals | Baixo: sem scripts |
| 2 | `web-design-guidelines` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (~35 mil ★, sem arquivo de licença) | Checklist de interface e UX | Baixo: sem scripts; confirmar a licença antes |
| 3 | `security-best-practices` | [openai/skills](https://github.com/openai/skills) (catálogo oficial do Codex) | Boas práticas de segurança web para o Codex | Baixo: sem scripts |

## Úteis depois, com cuidado

| Skill | Repositório | Por que esperar |
|---|---|---|
| `web-quality-audit` | addyosmani/web-quality-skills | Traz um script (`analyze.sh`); ler antes de rodar |
| `webapp-testing` | [anthropics/skills](https://github.com/anthropics/skills) | Testes automáticos de navegador; precisa de Python Playwright (não instalado) e roda 4 scripts |
| `playwright` | openai/skills | Precisa de Node/Playwright (não instalados) |
| Playwright MCP | [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) (Apache-2.0) | Controle de navegador para os agentes; precisa de Node |

## Evitar

- Repositórios com nomes no padrão `rNN-<autor>-claude-skills-seo` (ex.: `SheenEmpress/r14-borghei-claude-skills-seo`): contas aleatórias, sem licença, "derivados" de coleções famosas e com estrelas quase iguais. Padrão típico de repositórios clonados para espalhar código malicioso.
- Listas "awesome" (ex.: ComposioHQ/awesome-claude-skills) servem para descobrir, mas não são auditadas: confira cada skill no repositório de origem.

## Como instalar uma skill aprovada (só leitura de instruções)

Baixe só a pasta da skill, leia o `SKILL.md` e copie para:
- Claude Code: `~/.claude/skills/<nome>/`
- Codex: `~/.codex/skills/<nome>/`
- Hermes: `hermes skills` (veja `hermes skills --help`)
