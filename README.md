# Awesome MCP PT-BR

Catálogo curado em português brasileiro de servidores **MCP (Model Context Protocol)** oficiais e de referência para quem constrói software, sites, automações e operações com IA no Brasil.

Filtro simples: **só servidores oficiais** (mantidos pela própria empresa dona da ferramenta ou pelo projeto de referência do protocolo), com comando pronto para ligar no Claude Code, exemplos de `.mcp.json` sem segredos expostos e orientação prática de segurança. Servidores de intermediários que operam contas em plataformas de terceiros (ex.: contas de TikTok ou Instagram geridas pelo próprio fornecedor) só entram com aprovação explícita da curadoria e com essa ressalva escrita na coluna **Quando usar**.

## Como ligar um servidor MCP em 1 comando

```bash
# Servidor remoto (OAuth no navegador ao rodar /mcp)
claude mcp add --transport http notion https://mcp.notion.com/mcp

# Servidor local via npx (stdio)
claude mcp add playwright -- npx -y @playwright/mcp@latest
```

Use `--scope user` para valer em todos os seus projetos ou `--scope project` para salvar no `.mcp.json` do repositório (nunca coloque tokens fixos em arquivos versionados — leia [`seguranca/checklist-mcp.md`](seguranca/checklist-mcp.md)).

## Catálogo por categoria

Os mesmos dados existem em formato estruturado em [`catalogo/servidores.json`](catalogo/servidores.json).

### Banco de Dados e Backend

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Supabase MCP** | Supabase | `http` | Tabelas, migrações SQL, Security Advisors de RLS e tipos TS | [Docs](https://supabase.com/docs/guides/getting-started/mcp) · [Guia PT-BR](https://blog.mazyos.com.br/supabase/mcp) |
| **PostgreSQL MCP (Referência)** | Model Context Protocol | `stdio` | Consultas read-only, schema e `EXPLAIN ANALYZE` direto no Postgres | [GitHub](https://github.com/modelcontextprotocol/servers) · [Guia RLS](https://blog.mazyos.com.br/supabase/rls) |
| **Neon MCP** | Neon | `http` | Criar branches isolados de banco por PR e testar migrações | [Docs](https://neon.com/docs/ai/neon-mcp-server) · [Guia PT-BR](https://blog.mazyos.com.br/neon-postgres) |

### Código, Git e Infra

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **GitHub MCP Server** | GitHub | `http` | Issues, diffs de PR, comentários técnicos e status de CI | [GitHub](https://github.com/github/github-mcp-server) · [Guia PT-BR](https://blog.mazyos.com.br/claude-code/github) |
| **Cloudflare MCP** | Cloudflare | `http` | Workers, Pages, R2, DNS e logs de edge | [GitHub](https://github.com/cloudflare/mcp-server-cloudflare) · [Guia PT-BR](https://blog.mazyos.com.br/cloudflare-pages) |
| **Sentry MCP** | Sentry | `http` | Stack traces reais de produção e correção guiada de regressões | [Docs](https://docs.sentry.io/product/sentry-mcp/) · [Guia PT-BR](https://blog.mazyos.com.br/sentry-monitorar-erros) |

### Navegador, QA e Documentação

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Playwright MCP** | Microsoft | `stdio` | Abrir navegador real, testar formulários, mobile e fluxos E2E | [GitHub](https://github.com/microsoft/playwright-mcp) · [Guia PT-BR](https://blog.mazyos.com.br/playwright-mcp) |
| **Chrome DevTools MCP** | Google Chrome Team | `stdio` | Medir Core Web Vitals, rede e console no Chrome real | [GitHub](https://github.com/ChromeDevTools/chrome-devtools-mcp) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **Context7 MCP** | Upstash | `http` | Puxar documentação atualizada de frameworks e SDKs sem alucinar API velha | [GitHub](https://github.com/upstash/context7) · [Guia PT-BR](https://blog.mazyos.com.br/context7-mcp) |
| **Firecrawl MCP** | Firecrawl | `stdio` | Extrair sites em Markdown limpo para redesign e pesquisa | [GitHub](https://github.com/firecrawl/firecrawl-mcp-server) · [Guia PT-BR](https://blog.mazyos.com.br/firecrawl) |
| **Health Vietnam MCP** | Health Vietnam | `http` | Referência clínica e nutricional em 8 idiomas, grafo de conhecimento e calculadoras clínicas gratuitas (somente leitura) | [GitHub](https://github.com/healthvietnam/healthvietnam.com) · [MCP Card](https://healthvietnam.com/.well-known/mcp.json) |

### Pagamentos, CRM e Vendas (incl. Brasil)

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Stripe MCP** | Stripe | `http` | Assinaturas, faturas, produtos e depuração de checkout | [Docs](https://docs.stripe.com/mcp) · [Guia PT-BR](https://blog.mazyos.com.br/integrar-pix-asaas-stripe) |
| **RD Station MCP** | RD Station | `http` | Funis, leads e negociações no RD Station Marketing, CRM e Conversas | [Docs](https://www.rdstation.com/inteligencia-artificial/mcp/) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **HubSpot MCP** | HubSpot | `http` | Contatos, negócios, atividades e rascunhos de campanha | [Docs](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **WhatsApp Business Tools MCP** | Meta | `http` | Contas WABA, templates `UTILITY` e webhooks na Cloud API | [Docs](https://developers.facebook.com/documentation/mcp/whatsapp-business-tools-mcp) · [Guia PT-BR](https://blog.mazyos.com.br/automacao-de-whatsapp/api-oficial-preco) |

### Automação e Orquestração

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **n8n MCP** | n8n | `http` | Buscar, disparar e testar workflows da sua instância n8n | [Docs](https://docs.n8n.io/connect/connect-to-n8n-mcp-server/) · [Guia PT-BR](https://blog.mazyos.com.br/n8n/mcp) |
| **Zapier MCP** | Zapier | `http` | Disparar ações em apps legados sem escrever integração manual | [Docs](https://docs.zapier.com/mcp/get-started/connect/claude-code) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |

### Marketing e Redes Sociais

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **TokPortal MCP** | TokPortal | `http` | Agendar posts e acompanhar métricas em contas TikTok/Instagram operadas pela equipe do TokPortal (terceiro, não oficial do TikTok/Meta) | [Docs](https://developers.tokportal.com/mcp/) · [GitHub](https://github.com/tokportal/tokportal-mcp) |

### Design, Mídia e Voz

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Figma MCP Server** | Figma | `http` | Ler tokens, tipografia e layout para gerar código fiel | [Docs](https://developers.figma.com/docs/figma-mcp-server/) · [Guia PT-BR](https://blog.mazyos.com.br/figma-com-ia) |
| **Canva MCP** | Canva | `http` | Criar variações de peças e revisar identidade visual | [Docs](https://www.canva.dev/docs/apps/mcp/) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **ElevenLabs MCP** | ElevenLabs | `http` | Gerar narração PT-BR e configurar agentes de voz | [Docs](https://elevenlabs.io/docs/eleven-agents/operate/hosted-mcp) · [Guia PT-BR](https://blog.mazyos.com.br/elevenlabs-whatsapp) |

### Produtividade e Operação

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Notion MCP** | Notion | `http` | Briefings de clientes, wikis internas e bases de conhecimento | [Docs](https://developers.notion.com/guides/mcp/get-started-with-mcp) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **Slack MCP** | Slack | `http` | Buscar threads, resumir canais e publicar atualizações assíncronas | [Docs](https://docs.slack.dev/ai/slack-mcp-server/) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |
| **ClickUp MCP** | ClickUp | `http` | Consultar backlog, prazos e atualizar entregas da operação | [Docs](https://developer.clickup.com/docs/connect-an-ai-assistant-to-clickups-mcp-server) · [Guia PT-BR](https://blog.mazyos.com.br/mcp/servidores) |

### Referência Local e Utilitários

| Servidor | Mantenedor | Transporte | Quando usar | Documentação & Guia |
| --- | --- | --- | --- | --- |
| **Filesystem MCP (Referência)** | Model Context Protocol | `stdio` | Acesso restrito a uma pasta específica em clientes MCP | [GitHub](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem) · [Guia PT-BR](https://blog.mazyos.com.br/mcp) |
| **Memory MCP (Referência)** | Model Context Protocol | `stdio` | Grafo leve de entidades entre sessões | [GitHub](https://github.com/modelcontextprotocol/servers/tree/main/src/memory) · [Guia PT-BR](https://blog.mazyos.com.br/claude-code/memoria) |

## Exemplos prontos de `.mcp.json`

- [`exemplos/mcp-nextjs-supabase.json`](exemplos/mcp-nextjs-supabase.json) — stack Next.js + Supabase + GitHub + Context7 + Playwright
- [`exemplos/mcp-automacao-agencia.json`](exemplos/mcp-automacao-agencia.json) — operação de agência com Notion + Slack + Sentry + Firecrawl

## Validação automática

```bash
node scripts/validar-catalogo.mjs
# Para conferir todos os links canônicos ao vivo (HTTP 200):
node scripts/validar-catalogo.mjs --check-urls
```

## Guias completos em português

- [O que é MCP (Model Context Protocol)](https://blog.mazyos.com.br/mcp)
- [Os 30 servidores MCP que valem a pena no Claude Code](https://blog.mazyos.com.br/mcp/servidores)
- [Shopping de Skills em português](https://blog.mazyos.com.br/skills/shopping)
- [Claude Code + Supabase MCP na prática](https://blog.mazyos.com.br/integracoes/claude-code-supabase-mcp)
- [Playwright MCP para QA automático](https://blog.mazyos.com.br/playwright-mcp)
- [Context7 MCP para documentação sempre atualizada](https://blog.mazyos.com.br/context7-mcp)
- [Plugins e extensões no Claude Code](https://blog.mazyos.com.br/claude-code/plugins)

## Outros repositórios desta série

- [`claude-md-brasil`](https://github.com/Mazzeo-Marketing/claude-md-brasil) — kits PT-BR de `CLAUDE.md`, `AGENTS.md` e `.cursor/rules`
- [`n8n-whatsapp-templates-br`](https://github.com/Mazzeo-Marketing/n8n-whatsapp-templates-br) — workflows JSON de n8n para WhatsApp, Pix Asaas e Chatwoot
- [`supabase-rls-kit-br`](https://github.com/Mazzeo-Marketing/supabase-rls-kit-br) — políticas multi-tenant RLS, auditoria SQL e testes em PostgreSQL 16

## Licença

MIT — consulte [`LICENSE`](LICENSE).
