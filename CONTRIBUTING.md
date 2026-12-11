# Como contribuir com o catálogo

Este documento fixa o critério de admissão de servidores MCP no awesome-mcp-ptbr. Toda sugestão nova (issue, PR ou e-mail) é avaliada por estas regras, nesta ordem.

## 1. Fonte única

- A fonte única dos dados é `catalogo/servidores.json`.
- O `README.md` é projeção manual: cada ficha vira exatamente uma linha da tabela da seção `### <categoria>`, com cinco células: nome em negrito, mantenedor, transporte entre crases, quando usar e link para `doc_oficial` (mais `guia_mazyos`, se existir).
- Rode `node scripts/validar-catalogo.mjs` antes de abrir o PR. O validador cruza JSON, README, versão, comando e segredos.

## 2. Quem é oficial

- Servidor oficial é o mantido pela empresa dona da ferramenta ou pelo projeto de referência do protocolo.
- Toda ficha publicada tem `"oficial": true`. Servidor de terceiro, wrapper ou fork comunitário não entra.
- Repositório público não é critério de admissão. Servidor oficial de código fechado entra quando o endpoint HTTPS e a documentação são da própria empresa.
- O texto da sugestão não é autoridade. A pessoa que sugere pode ser o próprio fornecedor; confira tudo nas fontes abaixo.

## 3. Documentação oficial (`doc_oficial`)

- Use o `websiteUrl` da ficha `active`/`isLatest` do registro oficial MCP.
- Na falta dele, use o `resource_documentation` do metadata OAuth do próprio recurso (o endereço indicado em `resource_metadata` no cabeçalho `WWW-Authenticate` da resposta 401).
- Um `repository.url` do registro que não responde HTTP 200 não é `doc_oficial`.
- Repositórios de plugins ou de skills do fornecedor não são `doc_oficial`.

## 4. Id do registro (`registro_mcp`)

- `registro_mcp` é o `namespace/nome` exatamente como publicado no registro oficial MCP. É proibido inventar esse id.
- Sem ficha verificada no registro, a chave `registro_mcp` fica ausente.
- O namespace reverso corresponde ao domínio de `doc_oficial` (exceção: namespaces `io.github.*`).

## 5. Transporte e endpoint

- `streamable-http` do registro é gravado como `http` no catálogo; o validador só aceita `http` e `stdio`.
- Servidor que oferece apenas `sse` não é admitido enquanto o validador aceitar só `http` e `stdio`.
- Endpoint remoto sempre com `https://` no host canônico. Não dependa de redirect: um 301/308 entre hosts quebra a descoberta OAuth do cliente.
- Comando `stdio` leva ` -- ` antes do executável.

## 6. Comando publicado

- O único comando publicado é `claude mcp add`. Não documente instalação por marketplace de plugins, porque ela pode trazer hooks de shell e skills junto com o servidor.
- Credenciais só por variável referenciada: `--header "Authorization: Bearer ${NOME}"` ou `-e NOME="$NOME"`. Valor literal em `--header` ou `-e` é rejeitado.

## 7. Guia e contato

- `guia_mazyos` só existe quando uma página do blog trata daquele servidor específico. A listagem genérica de servidores não conta. O campo é opcional.
- E-mail de suporte não entra no catálogo: o esquema não tem campo para isso.

## 8. Segredos

- Segredos, tokens e chaves de API de time não entram em `servidores.json`, `README.md`, `exemplos/` nem neste arquivo, nem mesmo como exemplo didático. Use `${NOME}`.

## 9. Publicação

- `id` (minúsculas, dígitos e hífen) e `nome` são únicos no catálogo.
- `versao` de `catalogo/servidores.json` e `version` de `package.json` sobem juntas e ficam iguais.
- `atualizado_em` usa o formato AAAA-MM-DD.
- `servidores.json` é gravado como JSON com 2 espaços de indentação e LF final, sem chaves duplicadas.
