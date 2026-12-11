#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from "node:fs";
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
  { name: "Chave sk_ hexadecimal", regex: /(?<![A-Za-z0-9])sk_[A-Fa-f0-9]{32,}/ },
  { name: "Stripe Secret/Restricted Key", regex: /(?<![A-Za-z0-9])[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/ },
  { name: "Stripe Webhook Secret", regex: /(?<![A-Za-z0-9])whsec_[A-Za-z0-9+/]{24,}/ },
];

const EXTENSO = ['zero','uma','duas','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze'];

const ALLOWED_KEYS = [
  "id",
  "nome",
  "mantenedor",
  "oficial",
  "categoria",
  "transporte",
  "comando_claude_code",
  "doc_oficial",
  "guia_mazyos",
  "quando_usar",
  "escopo_seguranca",
];

const REQUIRED_STRING_FIELDS = [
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

const TOP_KEYS = ["versao", "idioma", "atualizado_em", "servidores"];

const errors = [];
const blogUrls = new Set();
const byName = new Map();
const vistosId = new Set();
const jsonNames = [];
const categorias = [];
const categoriasVistas = new Set();

function comoTexto(valor) {
  if (typeof valor === "string") return valor;
  if (valor === undefined) return "undefined";
  if (valor === null) return "null";
  try {
    return String(valor);
  } catch {
    return "";
  }
}

function lerTexto(rel) {
  const caminho = join(ROOT, rel);
  if (!existsSync(caminho)) {
    errors.push(`Arquivo ausente: ${rel}`);
    return null;
  }
  try {
    return readFileSync(caminho, "utf8");
  } catch {
    errors.push(`Arquivo ilegível: ${rel}`);
    return null;
  }
}

function varrerSegredos(label, text) {
  if (typeof text !== "string") return;
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(text)) errors.push(`${label}: possível segredo (${name})`);
  }
}

function coletarBlog(text) {
  if (typeof text !== "string") return;
  for (const m of text.matchAll(/https:\/\/blog\.mazyos\.com\.br[^\s)"'`<>]*/g)) {
    if (typeof m[0] === "string") blogUrls.add(m[0].replace(/[.,;:]+$/, ""));
  }
}

function semCR(linha) {
  return typeof linha === "string" && linha.endsWith("\r") ? linha.slice(0, -1) : linha;
}

function atualizadoEmValido(d) {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!Number.isFinite(t)) return false;
  const dt = new Date(t);
  return dt.getUTCFullYear() === Number(d.slice(0, 4))
    && dt.getUTCMonth() + 1 === Number(d.slice(5, 7))
    && dt.getUTCDate() === Number(d.slice(8, 10));
}

function titleMatches(titulo, cat) {
  if (typeof titulo !== "string" || typeof cat !== "string") return false;
  if (titulo === cat) return true;
  if (!titulo.startsWith(`${cat} (`)) return false;
  return /^\([^()]+\)$/.test(titulo.slice(cat.length + 1));
}

function validarComando(id, transporte, cmd) {
  if (!cmd.startsWith("claude mcp add ")) {
    errors.push(`Servidor '${id}': comando_claude_code precisa começar com 'claude mcp add '`);
  }
  if (
    cmd.includes("--header")
    || cmd.includes("X-API-Key")
    || cmd.includes("Bearer")
    || cmd.includes("Authorization:")
  ) {
    errors.push(`Servidor '${id}': comando_claude_code não pode carregar header/credencial`);
  }
  const atribuicao = /^([A-Za-z_][A-Za-z0-9_]*)=(?:"\$\1"|\$\{\1\})$/;
  for (const match of cmd.matchAll(/(?:^|\s)-e\s+(\S+)/g)) {
    const token = match[1];
    if (typeof token !== "string" || !atribuicao.test(token)) {
      errors.push(`Servidor '${id}': comando_claude_code '-e X' precisa referenciar variável de ambiente ("$NOME" ou \${NOME}) e nunca valor literal`);
    }
  }
  if (transporte === "http") {
    if (!cmd.includes("--transport http ")) {
      errors.push(`Servidor '${id}': comando_claude_code transporte http exige '--transport http '`);
    }
    if (/(?:^|\s)-e(?:\s|$)/.test(cmd)) {
      errors.push(`Servidor '${id}': comando_claude_code transporte http não pode conter '-e'`);
    }
  } else if (transporte === "stdio") {
    if (!cmd.includes(" -- ")) {
      errors.push(`Servidor '${id}': comando_claude_code transporte stdio exige ' -- '`);
    }
    if (cmd.includes("--transport")) {
      errors.push(`Servidor '${id}': comando_claude_code transporte stdio não pode conter '--transport'`);
    }
  }
}

function validarServidor(srv, index) {
  if (srv === null || typeof srv !== "object" || Array.isArray(srv)) {
    errors.push(`Servidor na posição ${index}: entrada precisa ser objeto`);
    return;
  }
  const id = typeof srv.id === "string" ? srv.id : "sem-id";
  for (const field of REQUIRED_STRING_FIELDS) {
    const valor = srv[field];
    if (typeof valor !== "string" || valor.trim().length < 2) {
      errors.push(`Servidor '${id}': campo obrigatório '${field}' ausente ou inválido`);
    }
  }
  if (srv.oficial !== true) {
    errors.push(`Servidor '${id}': o catálogo aceita só servidores oficiais (README.md: filtro 'só servidores oficiais'); 'oficial' precisa ser true`);
  }
  if (srv.transporte !== "http" && srv.transporte !== "stdio") {
    errors.push(`Servidor '${id}': transporte inválido '${comoTexto(srv.transporte)}' (use http ou stdio)`);
  }
  for (const k of Object.keys(srv)) {
    if (!ALLOWED_KEYS.includes(k)) {
      errors.push(`Servidor '${id}': chave não permitida '${k}'`);
    }
  }
  if (typeof srv.id === "string") {
    if (vistosId.has(srv.id)) errors.push(`ID duplicado no catálogo: ${srv.id}`);
    vistosId.add(srv.id);
  }
  if (typeof srv.nome === "string") {
    if (byName.has(srv.nome)) errors.push(`Nome duplicado no catálogo: ${srv.nome}`);
    else byName.set(srv.nome, srv);
    jsonNames.push(srv.nome);
  }
  if (typeof srv.categoria === "string" && !categoriasVistas.has(srv.categoria)) {
    categoriasVistas.add(srv.categoria);
    categorias.push(srv.categoria);
  }
  if (typeof srv.doc_oficial !== "string" || !srv.doc_oficial.startsWith("https://")) {
    errors.push(`Servidor '${id}': doc_oficial precisa usar https://`);
  }
  if (srv.guia_mazyos !== undefined && srv.guia_mazyos !== "") {
    if (typeof srv.guia_mazyos !== "string" || !srv.guia_mazyos.startsWith("https://blog.mazyos.com.br/")) {
      errors.push(`Servidor '${id}': guia_mazyos fora do domínio canônico`);
    } else {
      blogUrls.add(srv.guia_mazyos);
    }
  }
  if (typeof srv.comando_claude_code === "string") {
    validarComando(id, srv.transporte, srv.comando_claude_code);
  }
}

function parseCatalogSections(readme) {
  const linhas = String(readme).split("\n").map(semCR);
  let inicio = -1;
  for (let i = 0; i < linhas.length; i += 1) {
    if (linhas[i] === "## Catálogo por categoria") {
      inicio = i;
      break;
    }
  }
  if (inicio === -1) {
    errors.push("README.md: seção '## Catálogo por categoria' não encontrada");
    return null;
  }
  const secoes = [];
  const titulosVistos = new Set();
  let atual = null;
  for (let i = inicio + 1; i < linhas.length; i += 1) {
    const lineNo = i + 1;
    const line = linhas[i];
    if (typeof line !== "string") continue;
    if (/^## (?!#)/.test(line)) break;
    if (line.startsWith("### ")) {
      const title = line.slice(4);
      if (titulosVistos.has(title)) errors.push(`seção '### ${title}' duplicada`);
      titulosVistos.add(title);
      atual = { title, rows: [] };
      secoes.push(atual);
      continue;
    }
    if (line.startsWith("| **")) {
      if (!atual) {
        errors.push(`README.md:${lineNo}: linha de servidor fora de uma seção '### '`);
        continue;
      }
      const encontrado = line.match(/^\| \*\*(.+?)\*\* \| (.+?) \| `([^`]+)` \| (.+?) \| (.+) \|$/);
      if (!encontrado) {
        errors.push(`README.md:${lineNo}: formato de linha inválido`);
        continue;
      }
      atual.rows.push({
        nome: encontrado[1],
        mantenedor: encontrado[2],
        transporte: encontrado[3],
        docs: encontrado[5],
        lineNo,
      });
    }
  }
  for (const secao of secoes) {
    if (secao.rows.length === 0) errors.push(`seção vazia '### ${secao.title}'`);
  }
  return secoes;
}

function sincronizarReadme(secoes) {
  const categoriaParaSecao = new Map();
  for (const cat of categorias) {
    const casadas = secoes.filter((secao) => titleMatches(secao.title, cat));
    if (casadas.length === 0) {
      errors.push(`categoria '${cat}' sem seção '### ' correspondente`);
    } else if (casadas.length > 1) {
      errors.push(`categoria '${cat}' ambígua: casa com ${casadas.length} seções '### '`);
    } else {
      categoriaParaSecao.set(cat, casadas[0]);
    }
  }

  const readmeNames = [];
  const nomesVistos = new Set();
  for (const secao of secoes) {
    for (const row of secao.rows) {
      readmeNames.push(row.nome);
      if (nomesVistos.has(row.nome)) {
        errors.push(`linha '${row.nome}' repetida no README.md`);
        continue;
      }
      nomesVistos.add(row.nome);
      const srv = byName.get(row.nome);
      if (!srv) {
        errors.push(`linha '${row.nome}' na seção '${secao.title}' sem entrada correspondente em catalogo/servidores.json`);
        continue;
      }
      if (!titleMatches(secao.title, srv.categoria)) {
        errors.push(`linha '${row.nome}' na seção '${secao.title}' fora da categoria do JSON ('${comoTexto(srv.categoria)}')`);
      }
    }
  }

  for (const [nome, srv] of byName) {
    if (typeof srv.categoria !== "string") continue;
    const secao = categoriaParaSecao.get(srv.categoria);
    if (!secao) continue;
    const linha = secao.rows.find((row) => row.nome === nome);
    const id = typeof srv.id === "string" ? srv.id : "sem-id";
    if (!linha) {
      errors.push(`Servidor '${nome}' ausente da tabela da seção '${secao.title}'`);
      continue;
    }
    if (linha.mantenedor !== srv.mantenedor) {
      errors.push(`Servidor '${nome}': mantenedor '${linha.mantenedor}' diverge do JSON`);
    }
    if (linha.transporte !== srv.transporte) {
      errors.push(`Servidor '${nome}': transporte '${linha.transporte}' diverge do JSON`);
    }
    if (typeof srv.doc_oficial !== "string" || !linha.docs.includes(`(${srv.doc_oficial})`)) {
      errors.push(`Servidor '${nome}': coluna de documentação não aponta para doc_oficial de '${id}'`);
    }
    if (typeof srv.guia_mazyos === "string" && srv.guia_mazyos !== "" && !linha.docs.includes(`(${srv.guia_mazyos})`)) {
      errors.push(`Servidor '${nome}': coluna de documentação não aponta para guia_mazyos de '${id}'`);
    }
  }

  const limite = Math.max(readmeNames.length, jsonNames.length);
  for (let k = 0; k < limite; k += 1) {
    if (readmeNames[k] !== jsonNames[k]) {
      errors.push(`Ordem divergente entre catalogo/servidores.json e README.md na posição ${k}`);
      break;
    }
  }
}

function validarChecklist(texto) {
  const linhas = texto.split("\n").map(semCR);
  const regras = linhas.filter((linha) => typeof linha === "string" && /^[0-9]+\. \*\*[^*]+:\*\* \S/.test(linha));
  const nums = regras.map((linha) => parseInt(linha, 10));
  const n = nums.length;
  const sequencia = nums.every((num, i) => num === i + 1);
  if (!sequencia) {
    errors.push(`checklist: regras numeradas fora de sequência 1..N: ${nums.join(",")}`);
  }
  if (n > 12) {
    errors.push(`checklist: ${n} regras excede o extenso suportado (0..12)`);
  }
  const ocorrencias = [...texto.matchAll(/(\S+) regras práticas/g)];
  if (ocorrencias.length !== 1) {
    errors.push(`checklist: esperado exatamente uma ocorrência de 'regras práticas', encontradas ${ocorrencias.length}`);
  } else if (ocorrencias[0][1] !== EXTENSO[n]) {
    const palavra = ocorrencias[0][1];
    errors.push(`checklist: a introdução diz '${palavra} regras práticas', mas há ${n} regras (esperado '${EXTENSO[n]}')`);
  }
  if (!linhas.includes("## Leitura relacionada")) {
    errors.push("checklist: seção '## Leitura relacionada' ausente");
  }
}

function listarArquivos(rel, sufixo) {
  const dir = join(ROOT, rel);
  if (!existsSync(dir)) {
    errors.push(`Arquivo ausente: ${rel}`);
    return [];
  }
  try {
    return readdirSync(dir).filter((f) => typeof f === "string" && f.endsWith(sufixo)).sort();
  } catch {
    errors.push(`Arquivo ilegível: ${rel}`);
    return [];
  }
}

function validarExemplos() {
  for (const file of listarArquivos("exemplos", ".json")) {
    let raw = null;
    try {
      raw = readFileSync(join(ROOT, "exemplos", file), "utf8");
    } catch {
      errors.push(`Arquivo ilegível: exemplos/${file}`);
      continue;
    }
    varrerSegredos(`exemplos/${file}`, raw);
    try {
      const parsed = JSON.parse(raw);
      const mcp = parsed !== null && typeof parsed === "object" ? parsed.mcpServers : undefined;
      const mcpOk = mcp !== null && typeof mcp === "object" && Object.keys(mcp).length > 0;
      if (!mcpOk) errors.push(`exemplos/${file}: mcpServers ausente ou vazio`);
    } catch (err) {
      errors.push(`exemplos/${file}: JSON inválido (${err.message})`);
    }
  }
}

const readmeTexto = lerTexto("README.md");
const checklistTexto = lerTexto("seguranca/checklist-mcp.md");
const packageTexto = lerTexto("package.json");
const ciTexto = lerTexto(".mazy/ci.toml");
const catalogoTexto = lerTexto("catalogo/servidores.json");

let catalogo = null;
if (catalogoTexto !== null) {
  try {
    catalogo = JSON.parse(catalogoTexto);
  } catch (err) {
    console.error("catalogo/servidores.json inválido: " + err.message);
    process.exit(1);
  }
}

let servidoresLista = null;
if (catalogoTexto !== null) {
  if (catalogo === null || typeof catalogo !== "object" || Array.isArray(catalogo)) {
    errors.push("catalogo/servidores.json: raiz precisa ser objeto");
  } else {
    const chavesTopo = Object.keys(catalogo);
    const conjuntoTopo = new Set(chavesTopo);
    if (chavesTopo.length !== TOP_KEYS.length || TOP_KEYS.some((k) => !conjuntoTopo.has(k))) {
      errors.push("catalogo/servidores.json: chaves de topo precisam ser exatamente versao, idioma, atualizado_em, servidores");
    }
    if (typeof catalogo.versao !== "string" || !/^\d+\.\d+\.\d+$/.test(catalogo.versao)) {
      errors.push("catalogo/servidores.json: versao precisa ser semver x.y.z");
    }
    if (catalogo.idioma !== "pt-BR") {
      errors.push("catalogo/servidores.json: idioma precisa ser 'pt-BR'");
    }
    if (!atualizadoEmValido(catalogo.atualizado_em)) {
      errors.push(`catalogo/servidores.json: atualizado_em inválido '${comoTexto(catalogo.atualizado_em)}'`);
    }
    if (!Array.isArray(catalogo.servidores)) {
      errors.push("catalogo/servidores.json: 'servidores' precisa ser array");
    } else if (catalogo.servidores.length === 0) {
      errors.push("catalogo/servidores.json: 'servidores' não pode ser vazio");
    } else {
      servidoresLista = catalogo.servidores;
      for (let index = 0; index < servidoresLista.length; index += 1) {
        validarServidor(servidoresLista[index], index);
      }
    }
  }
}

validarExemplos();

varrerSegredos("README.md", readmeTexto);
varrerSegredos("seguranca/checklist-mcp.md", checklistTexto);
let catalogoSerial = null;
if (catalogoTexto !== null) {
  catalogoSerial = JSON.stringify(catalogo);
  varrerSegredos("catalogo/servidores.json", catalogoSerial);
}
varrerSegredos("package.json", packageTexto);
varrerSegredos(".mazy/ci.toml", ciTexto);
for (const file of listarArquivos("scripts", ".mjs")) {
  varrerSegredos(`scripts/${file}`, lerTexto(`scripts/${file}`));
}

coletarBlog(readmeTexto);
coletarBlog(checklistTexto);
coletarBlog(catalogoSerial);
if (blogUrls.size === 0) {
  errors.push("Nenhum link canônico blog.mazyos.com.br encontrado");
}

if (typeof checklistTexto === "string") validarChecklist(checklistTexto);

if (typeof readmeTexto === "string" && Array.isArray(servidoresLista) && servidoresLista.length > 0) {
  const secoes = parseCatalogSections(readmeTexto);
  if (secoes) sincronizarReadme(secoes);
}

if (CHECK_URLS) {
  for (const url of [...blogUrls].sort()) {
    try {
      const res = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(15000) });
      const status = res.status === 405
        ? (await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) })).status
        : res.status;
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
