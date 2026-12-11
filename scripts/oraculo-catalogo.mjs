#!/usr/bin/env node
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const DEADLINE = Date.now() + 240000;
const EXTENSO = ['zero','uma','duas','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze'];
const COPIAS = ["catalogo", "exemplos", "scripts", "seguranca", ".mazy", "README.md", "package.json"];
const LINHA_FANTASMA = "| **Servidor Fantasma** | Ninguém | `http` | teste | [Docs](https://example.com/x) |";
const RE_REGRA = /^[0-9]+\. \*\*[^*]+:\*\* \S/;
const RE_BLOG = /https:\/\/blog\.mazyos\.com\.br[^\s)"'`<>]*/g;
const ERRO_ANCORA = "âncora não encontrada";
const NOMES_SECRET = [
  "Anthropic API Key",
  "OpenAI API Key",
  "GitHub Token",
  "Supabase Secret Key",
  "JWT real",
  "IP privado hardcoded",
  "Chave sk_ hexadecimal",
  "Stripe Secret/Restricted Key",
  "Stripe Webhook Secret",
];

const resultados = [];

function ancorar() {
  throw new Error(ERRO_ANCORA);
}

function skHex(char, n) {
  return "sk" + "_" + char.repeat(n);
}

function passar(id) {
  console.log("ok " + id);
  resultados.push({ id, ok: true });
}

function falhar(id, motivo) {
  console.error("FALHOU " + id + ": " + motivo);
  resultados.push({ id, ok: false });
}

function recorte(texto) {
  return (texto || "").replace(/\r?\n/g, "\\n").slice(0, 400);
}

function ehCrash(texto) {
  const t = texto || "";
  if (/\b(TypeError|ReferenceError|SyntaxError|RangeError)\b/.test(t)) return true;
  if (/^\s*at \S.*:\d+:\d+\)?$/m.test(t)) return true;
  if (t.includes("node:internal")) return true;
  return false;
}

function indicesDe(texto, agulha) {
  const achados = [];
  let i = 0;
  while (i <= texto.length) {
    const j = texto.indexOf(agulha, i);
    if (j < 0) break;
    achados.push(j);
    i = j + agulha.length;
  }
  return achados;
}

function ler(arquivo) {
  return readFileSync(arquivo, "utf8");
}

function escreverSeMudou(arquivo, novo) {
  const antes = ler(arquivo);
  if (novo === antes) ancorar();
  writeFileSync(arquivo, novo);
}

function substituirLiteral(texto, de, para) {
  if (!de) ancorar();
  const i = texto.indexOf(de);
  if (i < 0) ancorar();
  const novo = texto.slice(0, i) + para + texto.slice(i + de.length);
  if (novo === texto) ancorar();
  return novo;
}

function substituirTodas(texto, de, para) {
  if (!de || !texto.includes(de)) ancorar();
  const novo = texto.split(de).join(para);
  if (novo === texto) ancorar();
  return novo;
}

function retrato(dir) {
  const partes = [];
  function andar(atual, rel) {
    const entradas = readdirSync(atual, { withFileTypes: true })
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const ent of entradas) {
      const caminho = join(atual, ent.name);
      const nome = rel ? rel + "/" + ent.name : ent.name;
      if (ent.isDirectory()) andar(caminho, nome);
      else if (ent.isFile()) partes.push(nome + "\0" + readFileSync(caminho));
    }
  }
  andar(dir, "");
  return partes.join("\0\0");
}

function criarContexto(tmp) {
  const catPath = join(tmp, "catalogo/servidores.json");
  const readmePath = join(tmp, "README.md");
  const checkPath = join(tmp, "seguranca/checklist-mcp.md");

  function lerJ() {
    return JSON.parse(ler(catPath));
  }

  function gravarJ(obj) {
    escreverSeMudou(catPath, JSON.stringify(obj, null, 2) + "\n");
  }

  function substituir(arquivo, de, para) {
    escreverSeMudou(arquivo, substituirLiteral(ler(arquivo), de, para));
  }

  function inserirApos(arquivo, ancora, insercao) {
    const antes = ler(arquivo);
    const i = antes.indexOf(ancora);
    if (i < 0) ancorar();
    const novo = antes.slice(0, i + ancora.length) + insercao + antes.slice(i + ancora.length);
    if (novo === antes) ancorar();
    writeFileSync(arquivo, novo);
  }

  function alvos() {
    const cat = lerJ();
    const servidores = cat.servidores;
    if (!Array.isArray(servidores) || servidores.length === 0) ancorar();
    const h = servidores.findIndex((srv) => srv && srv.transporte === "http");
    const s = servidores.findIndex((srv) => srv && srv.transporte === "stdio");
    let g = -1;
    let gl = -1;
    for (let i = 0; i < servidores.length; i += 1) {
      const guia = servidores[i] && servidores[i].guia_mazyos;
      if (typeof guia === "string" && guia.length > 0) {
        if (g < 0) g = i;
        gl = i;
      }
    }
    if (h < 0 || s < 0 || g < 0 || gl < 0) ancorar();
    return {
      cat,
      servidores,
      h,
      s,
      g,
      gl,
      m: Math.floor(servidores.length / 2),
      u: servidores.length - 1,
    };
  }

  function linhaDe(nome) {
    const prefixo = "| **" + nome + "** |";
    const linhas = ler(readmePath).split("\n");
    const achadas = linhas.filter((l) => l.startsWith(prefixo));
    if (achadas.length !== 1) ancorar();
    return achadas[0];
  }

  function primeiroExemplo() {
    const dir = join(tmp, "exemplos");
    if (!existsSync(dir)) ancorar();
    const arquivos = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
    if (arquivos.length === 0) ancorar();
    return { arquivo: arquivos[0], caminho: join(dir, arquivos[0]) };
  }

  return {
    tmp,
    catPath,
    readmePath,
    checkPath,
    ler,
    lerJ,
    gravarJ,
    substituir,
    inserirApos,
    escreverSeMudou,
    alvos,
    linhaDe,
    primeiroExemplo,
  };
}

function contarBlog(readme, checklist, catalogo) {
  const set = new Set();
  for (const texto of [readme, checklist, JSON.stringify(catalogo)]) {
    const re = new RegExp(RE_BLOG.source, "g");
    for (const m of texto.matchAll(re)) set.add(m[0].replace(/[.,;:]+$/, ""));
  }
  return set.size;
}

function calcularNB(tmp) {
  const readme = ler(join(tmp, "README.md"));
  const checklist = ler(join(tmp, "seguranca/checklist-mcp.md"));
  const catalogo = JSON.parse(ler(join(tmp, "catalogo/servidores.json")));
  if (!Array.isArray(catalogo.servidores)) ancorar();
  return { n: catalogo.servidores.length, b: contarBlog(readme, checklist, catalogo) };
}

function linhaOk(n, b) {
  return (
    "OK: " +
    n +
    " servidores MCP validados e sincronizados com README.md, exemplos JSON limpos, 0 segredos e " +
    b +
    " links blog.mazyos.com.br."
  );
}

function copiarArvore(tmp) {
  for (const item of COPIAS) {
    cpSync(join(ROOT, item), join(tmp, item), { recursive: true });
  }
}

function preparar() {
  const tmp = mkdtempSync(join(tmpdir(), "oraculo-catalogo-"));
  try {
    copiarArvore(tmp);
    return tmp;
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
}

function julgar(id, esperado, r, fragmentos, proibidos, nb) {
  const stdout = typeof r.stdout === "string" ? r.stdout : "";
  const stderr = typeof r.stderr === "string" ? r.stderr : "";
  if (r.status === null) {
    falhar(id, "timeout; status=null; stderr: " + recorte(stderr));
    return;
  }
  if (ehCrash(stdout + "\n" + stderr)) {
    falhar(id, "crash; status=" + r.status + "; stderr: " + recorte(stderr));
    return;
  }
  if (esperado === 0) {
    const linha = linhaOk(nb.n, nb.b);
    if (r.status !== 0 || stdout.trim() !== linha) {
      falhar(
        id,
        "status=" +
          r.status +
          "; fragmento faltante: " +
          linha +
          "; stdout: " +
          recorte(stdout) +
          "; stderr: " +
          recorte(stderr),
      );
      return;
    }
    passar(id);
    return;
  }
  const faltantes = (fragmentos || []).filter((f) => !stderr.includes(f));
  const proibidosPresentes = (proibidos || []).filter((f) => stderr.includes(f));
  if (r.status !== 1 || faltantes.length > 0 || proibidosPresentes.length > 0) {
    const partes = ["status=" + r.status];
    if (faltantes.length > 0) partes.push("fragmento faltante: " + faltantes.join(" | "));
    if (proibidosPresentes.length > 0) partes.push("fragmento proibido: " + proibidosPresentes.join(" | "));
    partes.push("stderr: " + recorte(stderr));
    falhar(id, partes.join("; "));
    return;
  }
  passar(id);
}

function rodarCaso(caso) {
  if (Date.now() > DEADLINE) {
    falhar(caso.id, "orçamento global de 240 s esgotado");
    return;
  }
  let tmp;
  try {
    tmp = preparar();
    const ctx = criarContexto(tmp);
    let info = {};
    if (caso.aplicar) {
      const antes = retrato(tmp);
      info = caso.aplicar(ctx) || {};
      if (retrato(tmp) === antes) ancorar();
    }
    const r = spawnSync(process.execPath, ["scripts/validar-catalogo.mjs"], {
      cwd: tmp,
      encoding: "utf8",
      timeout: 10000,
      shell: false,
    });
    const nb = caso.saida === 0 ? calcularNB(tmp) : null;
    const fragmentos = info.fragmentos || caso.fragmentos || [];
    const proibidos = info.proibidos || caso.proibidos || [];
    julgar(caso.id, caso.saida, r, fragmentos, proibidos, nb);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    falhar(caso.id, msg === ERRO_ANCORA ? ERRO_ANCORA : msg);
  } finally {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }
}

function checarS01(src) {
  const inicio = src.indexOf("const SECRET_PATTERNS = [");
  if (inicio < 0) return "bloco SECRET_PATTERNS ausente";
  const fim = src.indexOf("];", inicio);
  if (fim < 0) return "fechamento do bloco SECRET_PATTERNS ausente";
  const bloco = src.slice(inicio, fim + 2);
  const linhas = bloco.split("\n").filter((l) => l.includes("regex:"));
  if (linhas.length !== 9) return "esperado 9 linhas com regex:, obtido " + linhas.length;
  for (let i = 0; i < NOMES_SECRET.length; i += 1) {
    if (!linhas[i].includes(NOMES_SECRET[i])) return "nome fora de ordem: " + NOMES_SECRET[i];
    if (!/\/\s*\},?\s*$/.test(linhas[i])) return "regex com flags ou terminação inválida: " + NOMES_SECRET[i];
  }
  return null;
}

function checarS02(src) {
  const fetches = indicesDe(src, "fetch(");
  const checks = indicesDe(src, "if (CHECK_URLS)");
  if (fetches.length !== 2) return "esperado 2 fetch(, obtido " + fetches.length;
  if (checks.length !== 1) return "esperado 1 if (CHECK_URLS), obtido " + checks.length;
  if (fetches.some((i) => i <= checks[0])) return "fetch( anterior a if (CHECK_URLS)";
  return null;
}

function checarS03(src) {
  const abort = indicesDe(src, "AbortSignal.timeout(15000)").length;
  const redirect = indicesDe(src, 'redirect: "manual"').length;
  if (abort !== 2 || redirect !== 2) return "AbortSignal=" + abort + " redirect=" + redirect;
  return null;
}

function exigeEsqueleto(src) {
  if (!src.includes("const SECRET_PATTERNS = [")) return "bloco SECRET_PATTERNS ausente";
  return null;
}

function checarS04(src) {
  for (const i of indicesDe(src, "fetch(")) {
    const depois = src.slice(i + "fetch(".length, i + "fetch(".length + 120);
    if (depois.includes("doc_oficial") || depois.includes("comando_claude_code")) {
      return "fetch( próximo de doc_oficial ou comando_claude_code";
    }
  }
  return exigeEsqueleto(src);
}

function checarS05(src) {
  if (src.includes("child_process")) return "child_process presente";
  if (/\b(exec|execSync|execFile|execFileSync|spawn|spawnSync|fork)\s*\(/.test(src)) {
    return "execução de processo presente";
  }
  return exigeEsqueleto(src);
}

function checarS06(src) {
  if (src.includes("toISOString")) return "toISOString presente";
  return exigeEsqueleto(src);
}

function checarS07(src) {
  if (/[<>]=?\s*(?:20|24|25)\b|[!=]==?\s*(?:20|24|25)\b/.test(src)) return "comparação numérica proibida";
  if (src.includes("ao menos 20")) return "literal ao menos 20";
  return exigeEsqueleto(src);
}

function checarS08(src) {
  const proibidos = [
    "TokPortal",
    "cinco regras",
    "seis regras",
    "Banco de Dados e Backend",
    "Marketing e Redes Sociais",
  ];
  for (const p of proibidos) {
    if (src.includes(p)) return "texto proibido: " + p;
  }
  return exigeEsqueleto(src);
}

function checarS09(src) {
  const esperado = "const EXTENSO = ['zero','uma','duas','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze'];";
  if (!src.includes(esperado)) return "EXTENSO ausente ou diferente";
  return null;
}

function checarS10(src) {
  const saem1 = indicesDe(src, "process.exit(1)").length;
  const saem0 = indicesDe(src, "process.exit(0)").length;
  if (saem1 !== 2 || saem0 !== 0) return "process.exit(1)=" + saem1 + " process.exit(0)=" + saem0;
  return null;
}

function checarS11(src) {
  if (src.includes("import(")) return "import dinâmico";
  const specs = new Set();
  const reFrom = /(?:^|\n)\s*import\s[\s\S]*?\sfrom\s*['"]([^'"]+)['"]/g;
  const reSide = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g;
  for (const m of src.matchAll(reFrom)) specs.add(m[1]);
  for (const m of src.matchAll(reSide)) specs.add(m[1]);
  if (specs.size === 0) return "nenhum import";
  for (const spec of specs) {
    if (spec !== "node:fs" && spec !== "node:path") return "especificador não permitido: " + spec;
  }
  return null;
}

function rodarEstaticas(src) {
  const checagens = [
    ["S01", checarS01],
    ["S02", checarS02],
    ["S03", checarS03],
    ["S04", checarS04],
    ["S05", checarS05],
    ["S06", checarS06],
    ["S07", checarS07],
    ["S08", checarS08],
    ["S09", checarS09],
    ["S10", checarS10],
    ["S11", checarS11],
  ];
  for (const [id, fn] of checagens) {
    if (src == null) {
      falhar(id, "fonte do validador ilegível; status=n/a; fragmento faltante: fonte; stderr: ");
      continue;
    }
    const motivo = fn(src);
    if (motivo) falhar(id, motivo + "; status=n/a; fragmento faltante: contrato estático; stderr: ");
    else passar(id);
  }
}

function escreverReadme(ctx, linhas) {
  ctx.escreverSeMudou(ctx.readmePath, linhas.join("\n"));
}

function linhasReadme(ctx) {
  return ctx.ler(ctx.readmePath).split("\n");
}

function indiceCatalogo(linhas) {
  const i = linhas.indexOf("## Catálogo por categoria");
  if (i < 0) ancorar();
  return i;
}

function indicePrimeiraLinhaServidor(linhas) {
  const ini = indiceCatalogo(linhas);
  for (let i = ini + 1; i < linhas.length; i += 1) {
    if (linhas[i].startsWith("| **")) return i;
  }
  ancorar();
}

function extrairNome(linha) {
  const m = /^\| \*\*(.+?)\*\* \|/.exec(linha);
  if (!m) ancorar();
  return m[1];
}

function indiceSecao(linhas, categoria) {
  for (let i = 0; i < linhas.length; i += 1) {
    if (!linhas[i].startsWith("### ")) continue;
    const titulo = linhas[i].slice(4);
    if (titulo === categoria || titulo.startsWith(categoria + " (")) return i;
  }
  ancorar();
}

function definirCampo(srv, campo, valor) {
  if (srv[campo] === valor) ancorar();
  srv[campo] = valor;
}

function anexarTexto(arquivo, extra) {
  if (!extra) ancorar();
  const antes = ler(arquivo);
  writeFileSync(arquivo, antes + extra);
}

function nomeSegredoHex() {
  return "Chave sk" + "_ hexadecimal";
}

function fragSegredo(rotulo, nome) {
  return rotulo + ": possível segredo (" + nome + ")";
}

function montarCasos() {
  const fragOficial = "'oficial' precisa ser true";
  const fragHeader = "não pode carregar header/credencial";
  const fragSk = nomeSegredoHex();
  const fragStripe = "Stripe Secret/Restricted Key";

  return [
    {
      id: "C01",
      saida: 0,
      aplicar(ctx) {
        const a = ctx.alvos();
        const novo = substituirLiteral(
          a.servidores[a.s].comando_claude_code,
          " -- ",
          " -e API_KEY=" + "${API_KEY}" + " -- ",
        );
        a.servidores[a.s].comando_claude_code = novo;
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "C02",
      saida: 0,
      aplicar(ctx) {
        const a = ctx.alvos();
        const srv = a.servidores[a.gl];
        const guia = srv.guia_mazyos;
        const nome = srv.nome;
        if (typeof guia !== "string" || guia.length === 0) ancorar();
        delete srv.guia_mazyos;
        ctx.gravarJ(a.cat);
        const linha = ctx.linhaDe(nome);
        const re = new RegExp(" · \\[[^\\]]*\\]\\(" + guia.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\)");
        const nova = linha.replace(re, "");
        if (nova === linha) ancorar();
        ctx.substituir(ctx.readmePath, linha, nova);
      },
    },
    {
      id: "C03",
      saida: 0,
      aplicar(ctx) {
        const a = ctx.alvos();
        const cat = a.servidores[a.u].categoria;
        let mudouJson = false;
        for (const srv of a.servidores) {
          if (srv.categoria === cat) {
            srv.categoria = "Categoria Nova de Controle";
            mudouJson = true;
          }
        }
        if (!mudouJson) ancorar();
        ctx.gravarJ(a.cat);
        const linhas = linhasReadme(ctx);
        let mudou = false;
        for (let i = 0; i < linhas.length; i += 1) {
          if (!linhas[i].startsWith("### ")) continue;
          const titulo = linhas[i].slice(4);
          if (titulo === cat || titulo.startsWith(cat + " (")) {
            linhas[i] = "### Categoria Nova de Controle";
            mudou = true;
          }
        }
        if (!mudou) ancorar();
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M01",
      saida: 1,
      fragmentos: [fragOficial],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "oficial", false);
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M02",
      saida: 1,
      fragmentos: [fragOficial],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "oficial", "true");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M03",
      saida: 1,
      fragmentos: [fragOficial],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "oficial", 1);
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M04",
      saida: 1,
      fragmentos: ["chave não permitida 'icone'"],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.h].icone = "nao-permitido";
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M05",
      saida: 1,
      fragmentos: ["versao precisa ser semver x.y.z"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        if (cat.versao === "1.1") ancorar();
        cat.versao = "1.1";
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M06",
      saida: 1,
      fragmentos: ["atualizado_em inválido '2026-13-01'"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.atualizado_em = "2026-13-01";
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M07",
      saida: 1,
      fragmentos: ["atualizado_em inválido '2026-02-31'"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.atualizado_em = "2026-02-31";
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M08",
      saida: 1,
      fragmentos: ["idioma precisa ser 'pt-BR'"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.idioma = "en";
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M09",
      saida: 1,
      fragmentos: ["chaves de topo precisam ser exatamente"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.extra = 1;
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M10",
      saida: 1,
      aplicar(ctx) {
        const a = ctx.alvos();
        const nome = a.servidores[a.m].nome;
        if (a.servidores[a.u].nome === nome) ancorar();
        a.servidores[a.u].nome = nome;
        ctx.gravarJ(a.cat);
        return { fragmentos: ["Nome duplicado no catálogo: " + nome] };
      },
    },
    {
      id: "M11",
      saida: 1,
      aplicar(ctx) {
        const a = ctx.alvos();
        const id = a.servidores[0].id;
        if (a.servidores[1].id === id) ancorar();
        a.servidores[1].id = id;
        ctx.gravarJ(a.cat);
        return { fragmentos: ["ID duplicado no catálogo: " + id] };
      },
    },
    {
      id: "M12",
      saida: 1,
      fragmentos: ["campo obrigatório 'quando_usar' ausente ou inválido"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.m], "quando_usar", "x");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M13",
      saida: 1,
      fragmentos: ["transporte inválido 'websocket'"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "transporte", "websocket");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M14",
      saida: 1,
      fragmentos: ["doc_oficial precisa usar https://"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "doc_oficial", "http://example.com/inseguro");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M15",
      saida: 1,
      fragmentos: ["guia_mazyos fora do domínio canônico"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.g], "guia_mazyos", "https://example.com/fora");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M16",
      saida: 1,
      fragmentos: ["raiz precisa ser objeto"],
      aplicar(ctx) {
        writeFileSync(ctx.catPath, "null");
      },
    },
    {
      id: "M17",
      saida: 1,
      fragmentos: ["raiz precisa ser objeto"],
      aplicar(ctx) {
        writeFileSync(ctx.catPath, "[]");
      },
    },
    {
      id: "M18",
      saida: 1,
      fragmentos: ["'servidores' precisa ser array"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.servidores = {};
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M19",
      saida: 1,
      fragmentos: ["'servidores' não pode ser vazio"],
      aplicar(ctx) {
        const cat = ctx.lerJ();
        cat.servidores = [];
        ctx.gravarJ(cat);
      },
    },
    {
      id: "M20",
      saida: 1,
      aplicar(ctx) {
        const cat = ctx.lerJ();
        const pos = cat.servidores.length;
        cat.servidores.push(42);
        ctx.gravarJ(cat);
        return { fragmentos: ["Servidor na posição " + pos + ": entrada precisa ser objeto"] };
      },
    },
    {
      id: "M21",
      saida: 1,
      fragmentos: ["catalogo/servidores.json inválido: "],
      aplicar(ctx) {
        writeFileSync(ctx.catPath, "{");
      },
    },
    {
      id: "M22",
      saida: 1,
      aplicar(ctx) {
        const ex = ctx.primeiroExemplo();
        const obj = JSON.parse(ler(ex.caminho));
        if (!obj.mcpServers || Object.keys(obj.mcpServers).length === 0) ancorar();
        obj._leak = skHex("a", 64);
        ctx.escreverSeMudou(ex.caminho, JSON.stringify(obj, null, 2) + "\n");
        return { fragmentos: [fragSegredo("exemplos/" + ex.arquivo, fragSk)] };
      },
    },
    {
      id: "M23",
      saida: 1,
      fragmentos: [fragSegredo("seguranca/checklist-mcp.md", fragSk)],
      aplicar(ctx) {
        anexarTexto(ctx.checkPath, "\n" + skHex("A", 64));
      },
    },
    {
      id: "M24",
      saida: 1,
      fragmentos: [fragSegredo("README.md", fragSk)],
      aplicar(ctx) {
        anexarTexto(ctx.readmePath, "\n" + skHex("0", 64));
      },
    },
    {
      id: "M25",
      saida: 1,
      fragmentos: [fragSegredo(".mazy/ci.toml", fragSk)],
      aplicar(ctx) {
        anexarTexto(join(ctx.tmp, ".mazy/ci.toml"), "\n# X_" + skHex("a", 64));
      },
    },
    {
      id: "M26",
      saida: 1,
      fragmentos: [fragSegredo("catalogo/servidores.json", fragStripe)],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.m].escopo_seguranca += " " + "sk" + "_live_" + "M".repeat(16);
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M27",
      saida: 1,
      fragmentos: [fragSegredo("README.md", fragStripe)],
      aplicar(ctx) {
        anexarTexto(ctx.readmePath, " " + "rk" + "_test_" + "m".repeat(16));
      },
    },
    {
      id: "M28",
      saida: 1,
      fragmentos: [fragSegredo("seguranca/checklist-mcp.md", "Stripe Webhook Secret")],
      aplicar(ctx) {
        anexarTexto(ctx.checkPath, "\n" + "wh" + "sec_" + "A".repeat(24));
      },
    },
    {
      id: "M29",
      saida: 1,
      fragmentos: [fragSegredo("package.json", fragSk)],
      aplicar(ctx) {
        const caminho = join(ctx.tmp, "package.json");
        const obj = JSON.parse(ler(caminho));
        obj.description += " " + skHex("d", 32);
        ctx.escreverSeMudou(caminho, JSON.stringify(obj, null, 2) + "\n");
      },
    },
    {
      id: "M30",
      saida: 1,
      fragmentos: [fragSegredo("scripts/nao-executar.mjs", fragSk)],
      aplicar(ctx) {
        const destino = join(ctx.tmp, "scripts/nao-executar.mjs");
        if (existsSync(destino)) ancorar();
        writeFileSync(destino, "// " + skHex("e", 32) + "\n");
      },
    },
    {
      id: "M31",
      saida: 1,
      fragmentos: [fragSegredo("README.md", "GitHub Token")],
      aplicar(ctx) {
        anexarTexto(ctx.readmePath, " " + "gh" + "p_" + "a".repeat(36));
      },
    },
    {
      id: "M32",
      saida: 1,
      fragmentos: [fragSegredo("seguranca/checklist-mcp.md", "Anthropic API Key")],
      aplicar(ctx) {
        anexarTexto(ctx.checkPath, " " + "sk" + "-ant-" + "a".repeat(24));
      },
    },
    {
      id: "M33",
      saida: 1,
      aplicar(ctx) {
        const ex = ctx.primeiroExemplo();
        const obj = JSON.parse(ler(ex.caminho));
        obj._host = "192.168" + ".0.10";
        ctx.escreverSeMudou(ex.caminho, JSON.stringify(obj, null, 2) + "\n");
        return { fragmentos: [fragSegredo("exemplos/" + ex.arquivo, "IP privado hardcoded")] };
      },
    },
    {
      id: "M34",
      saida: 1,
      aplicar(ctx) {
        const ex = ctx.primeiroExemplo();
        writeFileSync(ex.caminho, "{");
        return { fragmentos: ["exemplos/" + ex.arquivo + ": JSON inválido ("] };
      },
    },
    {
      id: "M35",
      saida: 1,
      aplicar(ctx) {
        const ex = ctx.primeiroExemplo();
        const obj = JSON.parse(ler(ex.caminho));
        obj.mcpServers = {};
        ctx.escreverSeMudou(ex.caminho, JSON.stringify(obj, null, 2) + "\n");
        return { fragmentos: ["exemplos/" + ex.arquivo + ": mcpServers ausente ou vazio"] };
      },
    },
    {
      id: "M36",
      saida: 1,
      fragmentos: ["Arquivo ausente: exemplos"],
      aplicar(ctx) {
        const dir = join(ctx.tmp, "exemplos");
        if (!existsSync(dir)) ancorar();
        rmSync(dir, { recursive: true, force: true });
      },
    },
    {
      id: "M37",
      saida: 1,
      fragmentos: ["Arquivo ausente: README.md"],
      aplicar(ctx) {
        if (!existsSync(ctx.readmePath)) ancorar();
        unlinkSync(ctx.readmePath);
      },
    },
    {
      id: "M38",
      saida: 1,
      fragmentos: ["Arquivo ausente: seguranca/checklist-mcp.md"],
      aplicar(ctx) {
        if (!existsSync(ctx.checkPath)) ancorar();
        unlinkSync(ctx.checkPath);
      },
    },
    {
      id: "M39",
      saida: 1,
      fragmentos: ["Nenhum link canônico blog.mazyos.com.br encontrado"],
      aplicar(ctx) {
        for (const rel of ["README.md", "seguranca/checklist-mcp.md", "catalogo/servidores.json"]) {
          const caminho = join(ctx.tmp, rel);
          ctx.escreverSeMudou(caminho, substituirTodas(ler(caminho), "https://blog.mazyos.com.br", "https://example.invalid"));
        }
      },
    },
    {
      id: "M40",
      saida: 1,
      fragmentos: ["transporte http exige '--transport http '"],
      aplicar(ctx) {
        const a = ctx.alvos();
        const id = a.servidores[a.h].id;
        definirCampo(
          a.servidores[a.h],
          "comando_claude_code",
          "claude mcp add " + id + " -- npx -y pacote@1.0.0",
        );
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M41",
      saida: 1,
      fragmentos: ["transporte stdio não pode conter '--transport'"],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.s].comando_claude_code = substituirLiteral(
          a.servidores[a.s].comando_claude_code,
          "claude mcp add ",
          "claude mcp add --transport http ",
        );
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M42",
      saida: 1,
      fragmentos: [fragHeader],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.h].comando_claude_code += " --header X-API-Key";
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M43",
      saida: 1,
      fragmentos: [fragHeader],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.h].comando_claude_code += " Authorization: x";
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M44",
      saida: 1,
      fragmentos: [fragHeader],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.s].comando_claude_code += " Bearer x";
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M45",
      saida: 1,
      fragmentos: ["precisa referenciar variável de ambiente", "nunca valor literal"],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.s].comando_claude_code = substituirLiteral(
          a.servidores[a.s].comando_claude_code,
          " -- ",
          " -e API_KEY=abc123 -- ",
        );
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M46",
      saida: 1,
      fragmentos: ["transporte http não pode conter '-e'"],
      proibidos: ["nunca valor literal"],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.h].comando_claude_code += " -e API_KEY=\"" + "$API_KEY" + "\"";
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M47",
      saida: 1,
      fragmentos: ["transporte stdio exige ' -- '"],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.servidores[a.s].comando_claude_code = substituirLiteral(a.servidores[a.s].comando_claude_code, " -- ", " ");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M48",
      saida: 1,
      fragmentos: ["precisa começar com 'claude mcp add '"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.u], "comando_claude_code", "npx -y @modelcontextprotocol/server-memory");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M49",
      saida: 1,
      fragmentos: ["categoria 'Categoria Fantasma' sem seção '### ' correspondente"],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "categoria", "Categoria Fantasma");
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M50",
      saida: 1,
      fragmentos: ["linha 'Servidor Fantasma' na seção '", "sem entrada correspondente em catalogo/servidores.json"],
      aplicar(ctx) {
        const texto = ctx.ler(ctx.readmePath);
        const base = texto.indexOf("## Catálogo por categoria");
        if (base < 0) ancorar();
        const ancora = "| --- | --- | --- | --- | --- |";
        const i = texto.indexOf(ancora, base);
        if (i < 0) ancorar();
        const novo = texto.slice(0, i + ancora.length) + "\n" + LINHA_FANTASMA + texto.slice(i + ancora.length);
        ctx.escreverSeMudou(ctx.readmePath, novo);
      },
    },
    {
      id: "M51",
      saida: 1,
      fragmentos: ["formato de linha inválido"],
      aplicar(ctx) {
        const linhas = linhasReadme(ctx);
        const i = indicePrimeiraLinhaServidor(linhas);
        linhas[i] = "| **Quebrada** | sem formato";
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M52",
      saida: 1,
      fragmentos: ["seção vazia '### Seção Vazia Fantasma'"],
      aplicar(ctx) {
        const linhas = linhasReadme(ctx);
        const i = linhas.findIndex((l) => l.startsWith("### "));
        if (i < 0) ancorar();
        linhas.splice(i, 0, "### Seção Vazia Fantasma", "");
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M53",
      saida: 1,
      fragmentos: ["duplicada", "ambígua"],
      aplicar(ctx) {
        const linhas = linhasReadme(ctx);
        const idxs = [];
        for (let i = 0; i < linhas.length; i += 1) {
          if (linhas[i].startsWith("### ")) idxs.push(i);
        }
        if (idxs.length < 2) ancorar();
        if (linhas[idxs[1]] === linhas[idxs[0]]) ancorar();
        linhas[idxs[1]] = linhas[idxs[0]];
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M54",
      saida: 1,
      fragmentos: ["transporte 'stdio' diverge do JSON"],
      aplicar(ctx) {
        const a = ctx.alvos();
        const linha = ctx.linhaDe(a.servidores[a.h].nome);
        const nova = substituirLiteral(linha, "`http`", "`stdio`");
        ctx.substituir(ctx.readmePath, linha, nova);
      },
    },
    {
      id: "M55",
      saida: 1,
      fragmentos: ["mantenedor 'Mantenedor Divergente' diverge do JSON"],
      aplicar(ctx) {
        const a = ctx.alvos();
        const nome = a.servidores[a.h].nome;
        const mantenedor = a.servidores[a.h].mantenedor;
        const linha = ctx.linhaDe(nome);
        const de = "| **" + nome + "** | " + mantenedor + " | ";
        const para = "| **" + nome + "** | Mantenedor Divergente | ";
        const nova = substituirLiteral(linha, de, para);
        ctx.substituir(ctx.readmePath, linha, nova);
      },
    },
    {
      id: "M56",
      saida: 1,
      aplicar(ctx) {
        const a = ctx.alvos();
        const id = a.servidores[a.h].id;
        definirCampo(a.servidores[a.h], "doc_oficial", "https://example.invalid/doc-divergente");
        ctx.gravarJ(a.cat);
        return { fragmentos: ["não aponta para doc_oficial de '" + id + "'"] };
      },
    },
    {
      id: "M57",
      saida: 1,
      aplicar(ctx) {
        const a = ctx.alvos();
        const srv = a.servidores[a.g];
        const linha = ctx.linhaDe(srv.nome);
        const nova = substituirLiteral(linha, "(" + srv.guia_mazyos + ")", "(" + srv.guia_mazyos + "/sufixo-divergente)");
        ctx.substituir(ctx.readmePath, linha, nova);
        return { fragmentos: ["não aponta para guia_mazyos de '" + srv.id + "'"] };
      },
    },
    {
      id: "M58",
      saida: 1,
      fragmentos: ["Ordem divergente entre catalogo/servidores.json e README.md na posição 0"],
      aplicar(ctx) {
        const a = ctx.alvos();
        const primeiro = a.servidores[0];
        a.servidores[0] = a.servidores[1];
        a.servidores[1] = primeiro;
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M59",
      saida: 1,
      fragmentos: ["README.md: seção '## Catálogo por categoria' não encontrada"],
      aplicar(ctx) {
        const linhas = linhasReadme(ctx);
        const i = linhas.indexOf("## Catálogo por categoria");
        if (i < 0) ancorar();
        linhas[i] = "## Catálogo removido";
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M60",
      saida: 1,
      aplicar(ctx) {
        const linhas = linhasReadme(ctx);
        const i = indicePrimeiraLinhaServidor(linhas);
        const nome = extrairNome(linhas[i]);
        linhas.splice(i + 1, 0, linhas[i]);
        escreverReadme(ctx, linhas);
        return { fragmentos: ["linha '" + nome + "' repetida no README.md"] };
      },
    },
    {
      id: "M61",
      saida: 1,
      fragmentos: ["fora da categoria do JSON"],
      aplicar(ctx) {
        const a = ctx.alvos();
        const cat0 = a.servidores[0].categoria;
        const outro = a.servidores.find((srv) => srv.categoria !== cat0);
        if (!outro) ancorar();
        const linhas = linhasReadme(ctx);
        const linha = ctx.linhaDe(a.servidores[0].nome);
        const origem = linhas.indexOf(linha);
        const secao = indiceSecao(linhas, outro.categoria);
        let destino = -1;
        for (let i = secao + 1; i < linhas.length; i += 1) {
          if (linhas[i].startsWith("### ") || linhas[i].startsWith("## ")) break;
          if (linhas[i].startsWith("| **")) {
            destino = i;
            break;
          }
        }
        if (origem < 0 || destino < 0 || linhas[destino] === linha) ancorar();
        const ancora = linhas[destino];
        linhas.splice(origem, 1);
        const j = linhas.indexOf(ancora);
        if (j < 0) ancorar();
        linhas.splice(j + 1, 0, linha);
        escreverReadme(ctx, linhas);
      },
    },
    {
      id: "M62",
      saida: 1,
      fragmentos: ["fora de uma seção '### '"],
      aplicar(ctx) {
        ctx.inserirApos(ctx.readmePath, "## Catálogo por categoria", "\n" + LINHA_FANTASMA);
      },
    },
    {
      id: "M63",
      saida: 1,
      aplicar(ctx) {
        const a = ctx.alvos();
        const nome = a.servidores[a.m].nome;
        const linhas = linhasReadme(ctx);
        const linha = ctx.linhaDe(nome);
        const i = linhas.indexOf(linha);
        if (i < 0) ancorar();
        linhas.splice(i, 1);
        escreverReadme(ctx, linhas);
        return { fragmentos: ["Servidor '" + nome + "' ausente da tabela da seção '"] };
      },
    },
    {
      id: "M64",
      saida: 1,
      aplicar(ctx) {
        const linhas = ctx.ler(ctx.checkPath).split("\n");
        let ultima = -1;
        for (let i = 0; i < linhas.length; i += 1) {
          if (RE_REGRA.test(linhas[i])) ultima = i;
        }
        if (ultima < 0) ancorar();
        const n = ultima >= 0 ? linhas.filter((l) => RE_REGRA.test(l)).length : 0;
        const palavra = EXTENSO[n + 1];
        if (!palavra) ancorar();
        linhas.splice(ultima + 1, 0, n + 1 + ". **Regra extra de teste:** texto adicional.");
        ctx.escreverSeMudou(ctx.checkPath, linhas.join("\n"));
        return { fragmentos: ["regras práticas", "(esperado '" + palavra + "')"] };
      },
    },
    {
      id: "M65",
      saida: 1,
      fragmentos: ["fora de sequência", "1,2,4,4"],
      aplicar(ctx) {
        const linhas = ctx.ler(ctx.checkPath).split("\n");
        const i = linhas.findIndex((l) => l.startsWith("3. **"));
        if (i < 0) ancorar();
        linhas[i] = "4. **" + linhas[i].slice("3. **".length);
        ctx.escreverSeMudou(ctx.checkPath, linhas.join("\n"));
      },
    },
    {
      id: "M66",
      saida: 1,
      fragmentos: ["esperado exatamente uma ocorrência de 'regras práticas'"],
      aplicar(ctx) {
        ctx.substituir(ctx.checkPath, "regras práticas", "regras");
      },
    },
    {
      id: "M67",
      saida: 1,
      fragmentos: ["seção '## Leitura relacionada' ausente"],
      aplicar(ctx) {
        const linhas = ctx.ler(ctx.checkPath).split("\n");
        const i = linhas.indexOf("## Leitura relacionada");
        if (i < 0) ancorar();
        linhas.splice(i, 1);
        ctx.escreverSeMudou(ctx.checkPath, linhas.join("\n"));
      },
    },
    {
      id: "M68",
      saida: 1,
      fragmentos: ["versao precisa ser semver x.y.z", fragOficial],
      aplicar(ctx) {
        const a = ctx.alvos();
        a.cat.versao = "1.1";
        definirCampo(a.servidores[a.h], "oficial", false);
        ctx.gravarJ(a.cat);
      },
    },
    {
      id: "M69",
      saida: 1,
      fragmentos: [
        "sem entrada correspondente em catalogo/servidores.json",
        "Servidor 'Nome Renomeado Sem README' ausente da tabela da seção '",
      ],
      aplicar(ctx) {
        const a = ctx.alvos();
        definirCampo(a.servidores[a.h], "nome", "Nome Renomeado Sem README");
        ctx.gravarJ(a.cat);
      },
    },
  ];
}

function validarIds(casos) {
  const esperados = ["C01", "C02", "C03"];
  for (let i = 1; i <= 69; i += 1) esperados.push("M" + String(i).padStart(2, "0"));
  if (casos.length !== esperados.length) ancorar();
  for (let i = 0; i < esperados.length; i += 1) {
    if (casos[i].id !== esperados[i]) ancorar();
  }
}

function main() {
  let fonte = null;
  try {
    fonte = ler(join(ROOT, "scripts/validar-catalogo.mjs"));
  } catch (err) {
    fonte = null;
  }
  rodarEstaticas(fonte);

  const catalogoRaiz = JSON.parse(ler(join(ROOT, "catalogo/servidores.json")));
  const nReal = catalogoRaiz.servidores.length;
  rodarCaso({ id: "B0", saida: 0 });

  const casos = montarCasos();
  validarIds(casos);
  for (const caso of casos) rodarCaso(caso);

  const falhas = resultados.filter((r) => !r.ok).length;
  if (falhas === 0) {
    console.log("Oráculo do catálogo: baseline OK (" + nReal + " servidores, " + casos.length + " mutações).");
    return 0;
  }
  console.error("Oráculo do catálogo: " + falhas + " falha(s) em " + resultados.length + " verificações");
  return 1;
}

try {
  process.exitCode = main();
} catch (err) {
  const msg = err && err.message ? err.message : String(err);
  console.error("FALHOU oraculo: " + msg);
  console.error("Oráculo do catálogo: 1 falha(s) em 1 verificações");
  process.exitCode = 1;
}
