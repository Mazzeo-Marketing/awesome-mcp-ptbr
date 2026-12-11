#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// FORCE_COLOR com NO_COLOR faz o Node emitir um aviso em stderr e antecipar o cabeçalho.
delete process.env.FORCE_COLOR;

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

const REQUIRED_FIELDS = [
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

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REGISTRO_RE = /^(?:io\.github\.[A-Za-z0-9-]+|[a-z0-9-]+(?:\.[a-z0-9-]+)+)\/[A-Za-z0-9._-]+$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const HEADER_REF_RE = /\$(?:\{[A-Za-z_]\w*\}|[A-Za-z_]\w*)/;
const RETRY_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const BLOG_ORIGIN = "https://blog.mazyos.com.br";
const URL_DEADLINE_MS = 300000;

const errors = [];
const blogUrls = new Set();

function show(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function fichaPrefix(srv) {
  const id = srv && typeof srv.id === "string" ? srv.id : "sem-id";
  const nome = srv && typeof srv.nome === "string" ? srv.nome : "sem-nome";
  return `Servidor '${id}' (${nome})`;
}

function escRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, (c) => "\\" + c);
}

function readRequired(rel) {
  try {
    return readFileSync(join(ROOT, rel), "utf8");
  } catch (err) {
    errors.push(`${rel}: falha de leitura (${err.code})`);
    return null;
  }
}

function isIsoDate(value) {
  if (typeof value !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return new Date(Date.UTC(y, mo - 1, d)).toISOString().slice(0, 10) === value;
}

function isHttpsUrl(value) {
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function scanSecrets(label, text) {
  if (typeof text !== "string") return;
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(text)) errors.push(`${label}: possível segredo (${name})`);
  }
}

function collectLinks(text) {
  if (typeof text !== "string") return;
  for (const m of text.matchAll(/https:\/\/blog\.mazyos\.com\.br[^\s)"'`<>]*/g)) {
    blogUrls.add(m[0].replace(/[.,;:]+$/, ""));
  }
}

function envAssignmentOk(token) {
  const m = /^([A-Za-z_]\w*)=(.*)$/.exec(token);
  if (!m) return false;
  return m[2] === `$${m[1]}` || m[2] === `\${${m[1]}}`;
}

function hasHttpTransport(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "--transport=http") return true;
    if (tokens[i] === "--transport" && tokens[i + 1] === "http") return true;
  }
  return false;
}

function tokenizeCommand(cmd) {
  const tokens = [];
  let cur = "";
  let quote = null;
  let hasToken = false;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      if (c === quote) quote = null;
      else {
        cur += c;
        hasToken = true;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      hasToken = true;
      continue;
    }
    if (c === " " || c === "\t") {
      if (hasToken) {
        tokens.push(cur);
        cur = "";
        hasToken = false;
      }
      continue;
    }
    if (c === ";" || c === "&" || c === "|" || c === "<" || c === ">") {
      return { error: "operador" };
    }
    cur += c;
    hasToken = true;
  }
  if (quote) return { error: "aspas" };
  if (hasToken) tokens.push(cur);
  return { tokens };
}

function checkCommand(srv) {
  const cmd = srv.comando_claude_code;
  if (typeof cmd !== "string") return;
  const p = fichaPrefix(srv);
  if (!cmd.startsWith("claude mcp add ")) {
    errors.push(`${p}: comando_claude_code precisa começar com 'claude mcp add '`);
  }
  if (/plugin marketplace|marketplace add/i.test(cmd)) {
    errors.push(`${p}: comando_claude_code rejeita plugin marketplace e marketplace add`);
  }
  if (/[`\n\r]|\$\(/.test(cmd)) {
    errors.push(`${p}: comando_claude_code contém substituição de comando ou quebra de linha`);
  }
  const tok = tokenizeCommand(cmd);
  if (tok.error === "aspas") {
    errors.push(`${p}: comando_claude_code com aspas desbalanceadas`);
    return;
  }
  if (tok.error === "operador") {
    errors.push(`${p}: comando_claude_code contém encadeamento ou redirecionamento (; & | < >)`);
    return;
  }
  const tokens = tok.tokens;
  const sep = tokens.indexOf("--");
  const options = sep === -1 ? tokens : tokens.slice(0, sep);
  if (srv.transporte === "http") {
    if (!hasHttpTransport(options)) {
      errors.push(`${p}: comando_claude_code http exige --transport http nas opções`);
    }
    if (!cmd.includes("https://")) {
      errors.push(`${p}: comando_claude_code http exige https://`);
    }
    if (cmd.includes("http://")) {
      errors.push(`${p}: comando_claude_code http rejeita http://`);
    }
  } else if (srv.transporte === "stdio") {
    if (sep === -1 || !cmd.includes(" -- ")) {
      errors.push(`${p}: comando_claude_code stdio exige separador ' -- '`);
    }
    if (hasHttpTransport(tokens)) {
      errors.push(`${p}: comando_claude_code stdio rejeita --transport http`);
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "--header" || t === "-H") {
      const next = tokens[i + 1];
      if (next === undefined || !HEADER_REF_RE.test(next)) {
        errors.push(`${p}: comando_claude_code ${t} precisa referenciar variável ($NOME ou \${NOME})`);
      }
      if (next !== undefined) i++;
      continue;
    }
    if (t.startsWith("--header=")) {
      if (!HEADER_REF_RE.test(t.slice("--header=".length))) {
        errors.push(`${p}: comando_claude_code --header= precisa referenciar variável ($NOME ou \${NOME})`);
      }
      continue;
    }
    if (t === "-e" || t === "--env") {
      const next = tokens[i + 1];
      if (next === undefined || !envAssignmentOk(next)) {
        errors.push(`${p}: comando_claude_code ${t} precisa ser NOME=$NOME ou NOME=\${NOME}`);
      }
      if (next !== undefined) i++;
      continue;
    }
    if (t.startsWith("--env=")) {
      if (!envAssignmentOk(t.slice("--env=".length))) {
        errors.push(`${p}: comando_claude_code --env= precisa ser NOME=$NOME ou NOME=\${NOME}`);
      }
    }
  }
}

function checkRegistro(srv) {
  if (!srv || typeof srv !== "object" || !Object.hasOwn(srv, "registro_mcp")) return;
  const p = fichaPrefix(srv);
  const reg = srv.registro_mcp;
  if (typeof reg !== "string" || !REGISTRO_RE.test(reg)) {
    errors.push(`${p}: registro_mcp '${show(reg)}' inválido`);
    return;
  }
  const namespace = reg.slice(0, reg.indexOf("/"));
  if (namespace.startsWith("io.github.")) return;
  const domain = namespace.split(".").reverse().join(".");
  let host = "";
  if (typeof srv.doc_oficial === "string") {
    try {
      host = new URL(srv.doc_oficial).hostname;
    } catch {
      host = "";
    }
  }
  if (!(host === domain || host.endsWith("." + domain))) {
    errors.push(`${p}: registro_mcp '${reg}' não corresponde ao host '${host}' (domínio ${domain})`);
  }
}

function parseReadme(text) {
  const lines = text.split(/\r?\n/);
  const headings = [];
  const rows = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence) {
      if (line.startsWith(fence)) fence = null;
      continue;
    }
    if (line.startsWith("```") || line.startsWith("~~~")) {
      fence = line.startsWith("~~~") ? "~~~" : "```";
      continue;
    }
    const heading = /^(#{1,6}) (.+)$/.exec(line);
    if (heading) {
      headings.push({ level: heading[1].length, text: heading[2].trim(), lineNo: i + 1 });
      continue;
    }
    const row = /^\| \*\*(.+?)\*\* \|/.exec(line);
    if (row) rows.push({ nome: row[1], line, lineNo: i + 1 });
  }
  return { headings, rows };
}

function checkFichaReadme(srv, headings, rows) {
  if (typeof srv.categoria !== "string" || typeof srv.nome !== "string") return;
  const p = fichaPrefix(srv);
  const re = new RegExp("^" + escRe(srv.categoria) + "(?: \\(.+\\))?$");
  const hs = headings.filter((h) => h.level === 3 && re.test(h.text));
  if (hs.length !== 1) {
    errors.push(`${p}: categoria '${srv.categoria}' não tem exatamente um heading de nível 3 no README.md`);
  }
  const rs = rows.filter((r) => r.nome === srv.nome);
  if (rs.length !== 1) {
    errors.push(`${p}: README.md não contém exatamente uma linha '| **${srv.nome}** |' (encontradas ${rs.length})`);
    return;
  }
  if (hs.length !== 1) return;
  const row = rs[0];
  const heading = hs[0];
  const next = headings.find((h) => h.lineNo > heading.lineNo && h.level <= 3);
  if (row.lineNo <= heading.lineNo || (next && row.lineNo >= next.lineNo)) {
    errors.push(`${p}: linha '| **${srv.nome}** |' fora da seção '${srv.categoria}' no README.md`);
    return;
  }
  const cells = row.line.split(" | ");
  if (cells.length !== 5) {
    errors.push(`${p}: linha do README.md não tem 5 células`);
    return;
  }
  if (cells[1] !== srv.mantenedor) {
    errors.push(`${p}: mantenedor no README.md é '${cells[1]}' e na ficha é '${show(srv.mantenedor)}'`);
  }
  const transportCell = "`" + srv.transporte + "`";
  if (cells[2] !== transportCell) {
    errors.push(`${p}: transporte no README.md é '${cells[2]}' e na ficha é '${transportCell}'`);
  }
  if (typeof srv.doc_oficial === "string" && !cells[4].includes("](" + srv.doc_oficial + ")")) {
    errors.push(`${p}: doc_oficial ausente na célula de documentação do README.md`);
  }
  if (Object.hasOwn(srv, "guia_mazyos") && typeof srv.guia_mazyos === "string" && !cells[4].includes("](" + srv.guia_mazyos + ")")) {
    errors.push(`${p}: guia_mazyos ausente na célula de documentação do README.md`);
  }
}

function checkFicha(srv, seenIds, seenNomes) {
  if (!srv || typeof srv !== "object" || Array.isArray(srv)) {
    errors.push("Servidor 'sem-id' (sem-nome): ficha inválida");
    return;
  }
  const p = fichaPrefix(srv);
  for (const field of REQUIRED_FIELDS) {
    const value = srv[field];
    if (typeof value !== "string" || value.trim().length < 2) {
      errors.push(`${p}: campo obrigatório '${field}' ausente ou inválido`);
    }
  }
  if (!(srv.oficial === true)) {
    errors.push(`${p}: campo 'oficial' precisa ser true`);
  }
  if (!["http", "stdio"].includes(srv.transporte)) {
    errors.push(`${p}: transporte inválido '${show(srv.transporte)}' (use http ou stdio)`);
  }
  if (typeof srv.id === "string") {
    if (!ID_RE.test(srv.id)) {
      errors.push(`${p}: id '${srv.id}' fora do padrão ^[a-z0-9]+(-[a-z0-9]+)*$`);
    }
    if (seenIds.has(srv.id)) errors.push(`${p}: id duplicado '${srv.id}'`);
    seenIds.add(srv.id);
  }
  if (typeof srv.nome === "string") {
    if (seenNomes.has(srv.nome)) errors.push(`${p}: nome duplicado '${srv.nome}'`);
    seenNomes.add(srv.nome);
  }
  if (!isHttpsUrl(srv.doc_oficial)) {
    errors.push(`${p}: doc_oficial precisa ser uma URL https://`);
  }
  if (Object.hasOwn(srv, "guia_mazyos")) {
    if (typeof srv.guia_mazyos !== "string" || !srv.guia_mazyos.startsWith("https://blog.mazyos.com.br/")) {
      errors.push(`${p}: guia_mazyos fora do domínio canônico`);
    } else {
      blogUrls.add(srv.guia_mazyos);
    }
  }
  checkRegistro(srv);
  checkCommand(srv);
}

function retryAfterMs(headers) {
  const raw = headers && typeof headers.get === "function" ? headers.get("retry-after") : null;
  if (raw == null || raw === "") return null;
  const text = String(raw).trim();
  if (/^\d+$/.test(text)) return Math.min(Number(text) * 1000, 5000);
  const when = Date.parse(text);
  if (Number.isNaN(when)) return null;
  return Math.min(Math.max(0, when - Date.now()), 5000);
}

function deadlineMessage(cause, url) {
  const extra = cause ? ` (${cause})` : "";
  return `Prazo global de 300 s esgotado antes de validar${extra}: ${url}`;
}

async function checkOneUrl(url, deadline) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return `URL inválida, não consultada: ${url}`;
  }
  if (parsed.origin !== BLOG_ORIGIN) {
    return `URL fora de https://blog.mazyos.com.br, não consultada: ${url}`;
  }
  let cause = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const remaining = deadline - performance.now();
    if (remaining < 1) return deadlineMessage(cause, url);
    const timeoutMs = Math.ceil(Math.min(10000, remaining));
    if (!(timeoutMs > 0)) return deadlineMessage(cause, url);
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      let res = await globalThis.fetch(url, { method: "HEAD", redirect: "manual", signal });
      await res.body?.cancel();
      if (res.status === 405) {
        res = await globalThis.fetch(url, { method: "GET", redirect: "manual", signal });
        await res.body?.cancel();
      }
      if (res.status === 200) return null;
      const retryable = RETRY_STATUSES.has(res.status);
      cause = `HTTP ${res.status}`;
      if (!retryable) return `URL retornou HTTP ${res.status} (esperado 200): ${url}`;
      if (attempt === 3) return `URL retornou HTTP ${res.status} após 3 tentativas (esperado 200): ${url}`;
      let wait = 200 * 2 ** (attempt - 1);
      if (res.status === 429) {
        const ra = retryAfterMs(res.headers);
        if (ra != null) wait = Math.max(wait, ra);
      }
      const left = deadline - performance.now();
      if (wait >= left) return deadlineMessage(cause, url);
      await new Promise((resolve) => setTimeout(resolve, wait));
    } catch (err) {
      const name = err && err.name ? err.name : "Error";
      const message = err && err.message ? err.message : String(err);
      cause = `${name}: ${message}`;
      const retryable = name === "TypeError" || name === "TimeoutError" || name === "AbortError";
      if (!retryable) return `Falha ao validar URL (${name}: ${message}): ${url}`;
      if (attempt === 3) return `Falha ao validar URL após 3 tentativas (${name}: ${message}): ${url}`;
      const wait = 200 * 2 ** (attempt - 1);
      const left = deadline - performance.now();
      if (wait >= left) return deadlineMessage(cause, url);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return `Falha ao validar URL (Error: tentativas esgotadas): ${url}`;
}

async function checkBlogUrls(urls) {
  const list = [...urls].sort();
  const results = new Array(list.length).fill(null);
  let next = 0;
  const deadline = performance.now() + URL_DEADLINE_MS;
  const workerCount = Math.min(4, list.length);
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= list.length) return;
      results[i] = await checkOneUrl(list[i], deadline);
    }
  }
  if (workerCount > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }
  return results.filter((msg) => msg);
}

function checkExamples() {
  const exemplosDir = join(ROOT, "exemplos");
  let files;
  try {
    files = readdirSync(exemplosDir);
  } catch (err) {
    errors.push(`exemplos/: falha de leitura (${err.code})`);
    return;
  }
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const rel = `exemplos/${file}`;
    let raw;
    try {
      raw = readFileSync(join(exemplosDir, file), "utf8");
    } catch (err) {
      errors.push(`${rel}: falha de leitura (${err.code})`);
      continue;
    }
    scanSecrets(rel, raw);
    try {
      const parsed = JSON.parse(raw);
      if (
        parsed === null ||
        typeof parsed !== "object" ||
        !parsed.mcpServers ||
        typeof parsed.mcpServers !== "object" ||
        Object.keys(parsed.mcpServers).length === 0
      ) {
        errors.push(`${rel}: mcpServers ausente ou vazio`);
      }
    } catch (err) {
      errors.push(`${rel}: JSON inválido (${err.message})`);
    }
  }
}

async function main() {
  const readmeText = readRequired("README.md");
  const checklistText = readRequired("seguranca/checklist-mcp.md");
  const pkgText = readRequired("package.json");
  const catText = readRequired("catalogo/servidores.json");

  let contribText = null;
  try {
    contribText = readFileSync(join(ROOT, "CONTRIBUTING.md"), "utf8");
  } catch (err) {
    if (err.code !== "ENOENT") errors.push(`CONTRIBUTING.md: falha de leitura (${err.code})`);
  }

  let pkg = null;
  if (pkgText !== null) {
    try {
      const parsed = JSON.parse(pkgText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) pkg = parsed;
      else errors.push("package.json: raiz não é objeto");
    } catch (err) {
      errors.push(`package.json: JSON inválido (${err.message})`);
    }
  }

  let catalogo = null;
  let catalogParsed;
  if (catText !== null) {
    try {
      catalogParsed = JSON.parse(catText);
    } catch (err) {
      errors.push(`catalogo/servidores.json: JSON inválido (${err.message})`);
    }
    if (catalogParsed !== undefined) {
      if (catText !== JSON.stringify(catalogParsed, null, 2) + "\n") {
        errors.push("catalogo/servidores.json: fora do formato canônico (JSON.stringify com indentação 2 e newline final)");
      }
      if (catalogParsed && typeof catalogParsed === "object" && !Array.isArray(catalogParsed)) {
        catalogo = catalogParsed;
      } else {
        errors.push("catalogo/servidores.json: raiz não é objeto");
      }
    }
  }

  if (catalogo && pkg) {
    const pv = pkg.version;
    const cv = catalogo.versao;
    const pkgOk = typeof pv === "string" && SEMVER_RE.test(pv);
    const catOk = typeof cv === "string" && SEMVER_RE.test(cv);
    if (!pkgOk) errors.push(`package.json: version '${show(pv)}' não é semver`);
    if (!catOk) errors.push(`catalogo/servidores.json: versao '${show(cv)}' não é semver`);
    if (pkgOk && catOk && pv !== cv) {
      errors.push(`package.json: version '${pv}' difere de catalogo/servidores.json versao '${cv}'`);
    }
    if (!isIsoDate(catalogo.atualizado_em)) {
      errors.push(`catalogo/servidores.json: atualizado_em '${show(catalogo.atualizado_em)}' inválido`);
    }
  }

  let servidores = [];
  if (catalogo) {
    servidores = Array.isArray(catalogo.servidores) ? catalogo.servidores : [];
    if (servidores.length < 20) {
      errors.push(`Esperado ao menos 20 servidores em catalogo/servidores.json, encontrados ${servidores.length}`);
    }
    const seenIds = new Set();
    const seenNomes = new Set();
    for (const srv of servidores) checkFicha(srv, seenIds, seenNomes);
    if (readmeText !== null) {
      const { headings, rows } = parseReadme(readmeText);
      for (const srv of servidores) {
        if (srv && typeof srv === "object" && !Array.isArray(srv)) checkFichaReadme(srv, headings, rows);
      }
      const nomes = new Set(servidores.filter((s) => s && typeof s.nome === "string").map((s) => s.nome));
      for (const row of rows) {
        if (!nomes.has(row.nome)) {
          errors.push(`README.md: linha '| **${row.nome}** |' (linha ${row.lineNo}) sem ficha correspondente em catalogo/servidores.json`);
        }
      }
    }
  }

  checkExamples();

  scanSecrets("README.md", readmeText);
  scanSecrets("seguranca/checklist-mcp.md", checklistText);
  scanSecrets("catalogo/servidores.json", catText);
  if (catalogParsed !== undefined) scanSecrets("catalogo/servidores.json (parseado)", JSON.stringify(catalogParsed));
  scanSecrets("package.json", pkgText);
  if (contribText !== null) scanSecrets("CONTRIBUTING.md", contribText);

  collectLinks(readmeText);
  collectLinks(checklistText);
  collectLinks(catText);
  if (contribText !== null) collectLinks(contribText);

  if (blogUrls.size === 0) {
    errors.push("Nenhum link canônico blog.mazyos.com.br encontrado");
  }

  if (CHECK_URLS) {
    if (typeof globalThis.fetch !== "function" || typeof AbortSignal?.timeout !== "function") {
      errors.push("Validação de URLs requer Node >= 18 (fetch e AbortSignal.timeout).");
    } else {
      const urlErrors = await checkBlogUrls(blogUrls);
      for (const msg of urlErrors) errors.push(msg);
    }
  }

  if (errors.length > 0) {
    console.error("Falhas na validação de awesome-mcp-ptbr:");
    for (const e of errors) console.error(` - ${e}`);
    process.exit(1);
  }

  const n = servidores.length;
  console.log(
    `OK: ${n} servidores MCP validados e sincronizados com README.md, exemplos JSON limpos, 0 segredos e ${blogUrls.size} links blog.mazyos.com.br${CHECK_URLS ? " (todos HTTP 200)" : ""}.`,
  );
}

main().catch((err) => {
  const name = err && err.name ? err.name : "Error";
  const message = err && err.message ? err.message : String(err);
  console.error("Falhas na validação de awesome-mcp-ptbr:");
  console.error(` - falha interna (${name}: ${message})`);
  process.exit(1);
});
