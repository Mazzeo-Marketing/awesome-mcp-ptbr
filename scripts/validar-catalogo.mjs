#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const CHECK_URLS = process.argv.includes("--check-urls");

const SECRET_PATTERNS = [
  { name: "Anthropic API Key", regex: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: "OpenAI API Key", regex: /sk-(?:proj-)?[A-Za-z0-9]{20,}/ },
  { name: "GitHub Token", regex: /gh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: "Supabase Secret Key", regex: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { name: "JWT real", regex: /eyJhbGciOi[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/ },
  { name: "IP privado hardcoded", regex: /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/ },
];

const errors = [];
const catalogoPath = join(ROOT, "catalogo/servidores.json");
const readme = readFileSync(join(ROOT, "README.md"), "utf8");
const checklist = readFileSync(join(ROOT, "seguranca/checklist-mcp.md"), "utf8");

let catalogo;
try {
  catalogo = JSON.parse(readFileSync(catalogoPath, "utf8"));
} catch (err) {
  console.error(`catalogo/servidores.json inválido: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(catalogo.servidores) || catalogo.servidores.length < 20) {
  errors.push(`Esperado ao menos 20 servidores em catalogo/servidores.json, encontrados ${catalogo.servidores?.length ?? 0}`);
}

const ids = new Set();
const blogUrls = new Set();
const requiredFields = [
  "id",
  "nome",
  "mantenedor",
  "categoria",
  "transporte",
  "comando_claude_code",
  "doc_oficial",
  "quando_usar",
  "escopo_seguranca",
];

for (const srv of catalogo.servidores ?? []) {
  for (const field of requiredFields) {
    if (!srv[field] || typeof srv[field] !== "string" || srv[field].trim().length < 2) {
      errors.push(`Servidor '${srv.id ?? "sem-id"}': campo obrigatório '${field}' ausente ou inválido`);
    }
  }
  if (typeof srv.oficial !== "boolean") {
    errors.push(`Servidor '${srv.id}': campo booleano 'oficial' obrigatório`);
  }
  if (!["http", "stdio"].includes(srv.transporte)) {
    errors.push(`Servidor '${srv.id}': transporte inválido '${srv.transporte}' (use http ou stdio)`);
  }
  if (ids.has(srv.id)) {
    errors.push(`ID duplicado no catálogo: ${srv.id}`);
  }
  ids.add(srv.id);

  if (!srv.doc_oficial?.startsWith("https://")) {
    errors.push(`Servidor '${srv.id}': doc_oficial precisa usar https://`);
  }
  if (srv.guia_mazyos) {
    if (!srv.guia_mazyos.startsWith("https://blog.mazyos.com.br/")) {
      errors.push(`Servidor '${srv.id}': guia_mazyos fora do domínio canônico`);
    } else {
      blogUrls.add(srv.guia_mazyos);
    }
  }
  if (!readme.includes(srv.nome)) {
    errors.push(`Servidor '${srv.nome}' presente no JSON mas ausente do README.md`);
  }
}

// Validate JSON examples
const exemplosDir = join(ROOT, "exemplos");
for (const file of readdirSync(exemplosDir).filter((f) => f.endsWith(".json"))) {
  const raw = readFileSync(join(exemplosDir, file), "utf8");
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(raw)) errors.push(`exemplos/${file}: possível segredo (${name})`);
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed.mcpServers || Object.keys(parsed.mcpServers).length === 0) {
      errors.push(`exemplos/${file}: mcpServers ausente ou vazio`);
    }
  } catch (err) {
    errors.push(`exemplos/${file}: JSON inválido (${err.message})`);
  }
}

for (const [label, text] of [
  ["README.md", readme],
  ["seguranca/checklist-mcp.md", checklist],
  ["catalogo/servidores.json", JSON.stringify(catalogo)],
]) {
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(text)) errors.push(`${label}: possível segredo (${name})`);
  }
  for (const m of text.matchAll(/https:\/\/blog\.mazyos\.com\.br[^\s)"'`<>]*/g)) {
    blogUrls.add(m[0].replace(/[.,;:]+$/, ""));
  }
}

if (blogUrls.size === 0) {
  errors.push("Nenhum link canônico blog.mazyos.com.br encontrado");
}

if (CHECK_URLS) {
  for (const url of [...blogUrls].sort()) {
    try {
      const res = await fetch(url, { method: "HEAD", redirect: "manual" });
      const status = res.status === 405 ? (await fetch(url, { redirect: "manual" })).status : res.status;
      if (status !== 200) {
        errors.push(`URL retornou HTTP ${status} (esperado 200): ${url}`);
      }
    } catch (err) {
      errors.push(`Falha ao validar URL ${url}: ${err.message}`);
    }
  }
}

if (errors.length > 0) {
  console.error("Falhas na validação de awesome-mcp-ptbr:");
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}

console.log(
  `OK: ${catalogo.servidores.length} servidores MCP validados e sincronizados com README.md, exemplos JSON limpos, 0 segredos e ${blogUrls.size} links blog.mazyos.com.br${CHECK_URLS ? " (todos HTTP 200)" : ""}.`
);
