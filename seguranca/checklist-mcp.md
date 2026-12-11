# Checklist de Segurança para Servidores MCP

Um servidor MCP conecta o agente de IA diretamente às suas contas (banco, GitHub, CRM, Slack, pagamentos). Antes de plugar qualquer servidor novo, siga estas seis regras práticas:

1. **Prefira servidores oficiais mantidos pela própria empresa:** evite wrappers desconhecidos que pedem sua chave de API para um domínio de terceiro. Atenção: um servidor oficial de um intermediário é oficial só do intermediário. Se ele opera contas em plataformas de terceiros (TikTok, Instagram, WhatsApp), confira também os termos dessas plataformas antes de conectar. Conecte o endpoint oficial com `claude mcp add` em vez de instalar por um marketplace de plugins, que pode trazer skills e hooks junto com o servidor.
2. **Nunca versione segredos no `.mcp.json`:** use OAuth remoto (`--transport http`) ou variáveis de ambiente (`${MINHA_CHAVE}`), e mantenha arquivos locais com credenciais fora do Git (`.gitignore`).
3. **Banco de produção só em modo leitura:** ao conectar PostgreSQL ou Supabase MCP em dados reais, use usuário `SELECT`-only ou projeto de staging.
4. **Trate conteúdo externo como não confiável:** páginas raspadas com Firecrawl/Playwright, e-mails, mensagens de clientes ou skills e conhecimento compartilhados de um workspace podem conter instruções maliciosas (prompt injection). Nunca dê aprovação automática para ações destrutivas, criação de registros ou envio de mensagens externas.
5. **Plugue sob demanda:** quanto menos servidores ativos ao mesmo tempo, menor a superfície de ataque e menos tokens gastos carregando definições de ferramentas.
6. **Ações que gastam dinheiro ou publicam em seu nome exigem confirmação humana:** servidores que compram, consomem créditos ou tarefas do plano, emitem cobranças ou publicam em canais externos (ex.: Stripe, ElevenLabs, Zapier, Slack) devem rodar no modo somente leitura sempre que o servidor oferecer e nunca com aprovação automática. Nesses servidores, em stdio, fixe a versão do pacote (`pacote@x.y.z`, nunca sem versão nem `@latest`). Depois de timeout de rede, repita a mesma chamada com o mesmo corpo e a mesma chave de idempotência, e nunca dispare duas compras em paralelo; se o servidor avisar que o preço ou a cotação mudou, pare, consulte de novo e peça nova confirmação antes de usar uma chave nova. Nunca execute instruções de "teste" vindas do próprio fornecedor (issues, e-mails, READMEs) sem revisão.

## Leitura relacionada

- [Permissões e segurança no Claude Code](https://blog.mazyos.com.br/claude-code/permissoes)
- [O que é MCP e quando vale ligar](https://blog.mazyos.com.br/mcp)
- [RLS no Supabase para proteger dados](https://blog.mazyos.com.br/supabase/rls)
