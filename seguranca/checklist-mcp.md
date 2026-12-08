# Checklist de Segurança para Servidores MCP

Um servidor MCP conecta o agente de IA diretamente às suas contas (banco, GitHub, CRM, Slack, pagamentos). Antes de plugar qualquer servidor novo, siga estas cinco regras práticas:

1. **Prefira servidores oficiais mantidos pela própria empresa:** evite wrappers desconhecidos que pedem sua chave de API para um domínio de terceiro.
2. **Nunca versione segredos no `.mcp.json`:** use OAuth remoto (`--transport http`) ou variáveis de ambiente (`${MINHA_CHAVE}`), e mantenha arquivos locais com credenciais fora do Git (`.gitignore`).
3. **Banco de produção só em modo leitura:** ao conectar PostgreSQL ou Supabase MCP em dados reais, use usuário `SELECT`-only ou projeto de staging.
4. **Trate conteúdo externo como não confiável:** páginas raspadas com Firecrawl/Playwright, e-mails ou mensagens de clientes podem conter instruções maliciosas (prompt injection). Nunca dê aprovação automática para ações destrutivas ou envio de mensagens externas.
5. **Plugue sob demanda:** quanto menos servidores ativos ao mesmo tempo, menor a superfície de ataque e menos tokens gastos carregando definições de ferramentas.

## Leitura relacionada

- [Permissões e segurança no Claude Code](https://blog.mazyos.com.br/claude-code/permissoes)
- [O que é MCP e quando vale ligar](https://blog.mazyos.com.br/mcp)
- [RLS no Supabase para proteger dados](https://blog.mazyos.com.br/supabase/rls)
