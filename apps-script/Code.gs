/**
 * Banco de propostas do Gerador de Propostas Solturi.
 * Cada proposta é uma linha da aba "Propostas". Publicar como App da Web:
 * Executar como: Eu · Quem pode acessar: Qualquer pessoa.
 *
 * Acesso com login e senha: os usuários ficam na aba "Usuarios".
 * Para criar um usuário, preencha Login, Nome e Senha numa linha nova (Ativo: Sim).
 * A senha digitada é trocada automaticamente por um código (hash) e deixa de ficar legível na planilha.
 * Para bloquear alguém, mude Ativo para Não: a pessoa sai na próxima ação.
 * Cada proposta guarda quem a criou (Criado por, fixo) e quem a alterou por último (Atualizado por).
 * Função (coluna E): ADMIN acessa tudo; SUPERVISOR usa os preços já definidos, sem alterar valores
 * (não abre o Ajuste de valores nem muda campos em R$ das propostas). Em branco vale como SUPERVISOR.
 * O Portal Elettra (página de vendas) lê a lista com o login do portal (ação list_portal, só leitura).
 */
const ABA = "Propostas";
const CABECALHO = ["Número", "Tipo", "Cliente", "Valor", "Emissão", "Atualizado em", "ID", "Dados", "Criado por", "Atualizado por"];
const COL_CRIADO = 9, COL_ATUALIZADO = 10;
const PRIMEIRO_NUMERO = 203;

const ABA_USUARIOS = "Usuarios";
const CAB_USUARIOS = ["Login", "Nome", "Senha", "Ativo", "Função"];
const FUNCOES = ["ADMIN", "SUPERVISOR"];
const SESSAO_DIAS = 7;
const MAX_TENTATIVAS = 5, BLOQUEIO_MIN = 15;
const HASH_PREFIXO = "sha256$", HASH_VOLTAS = 200;

/* Portal Elettra (vendas.html): lê a lista com o login do próprio portal (Supabase).
   O endereço e a chave publicável são públicos; o login é conferido no Supabase a cada sessão. */
const PORTAL_SUPABASE_URL = "https://pcuintlzgsthsjlcuxkc.supabase.co";
const PORTAL_SUPABASE_KEY = "sb_publishable_ViDPBkuumjWPq5rbzsin2w_ZCG3TSsr";

/** Planilha: a do vínculo (se o script estiver dentro de uma) ou uma criada automaticamente. */
function planilha_() {
  const ativa = SpreadsheetApp.getActiveSpreadsheet();
  if (ativa) return ativa;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("PLANILHA_ID");
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (err) {}
  }
  const nova = SpreadsheetApp.create("Propostas Solturi");
  props.setProperty("PLANILHA_ID", nova.getId());
  return nova;
}

/** Rode uma vez pelo editor para autorizar, criar as abas e proteger as senhas já digitadas. */
function configurar() {
  const ss = planilha_();
  aba_();
  abaUsuarios_();
  protegerSenhas();
  const padrao = ss.getSheetByName("Página1") || ss.getSheetByName("Sheet1");
  if (padrao && ss.getSheets().length > 1) ss.deleteSheet(padrao);
  Logger.log("Planilha: " + ss.getUrl());
}

function aba_() {
  const ss = planilha_();
  let sh = ss.getSheetByName(ABA);
  if (!sh) {
    sh = ss.insertSheet(ABA);
    sh.appendRow(CABECALHO);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, CABECALHO.length).setFontWeight("bold");
  } else {
    const cab = sh.getRange(1, COL_CRIADO, 1, 2);
    const atual = cab.getValues()[0];
    if (atual[0] !== CABECALHO[COL_CRIADO - 1] || atual[1] !== CABECALHO[COL_ATUALIZADO - 1]) {
      cab.setValues([[CABECALHO[COL_CRIADO - 1], CABECALHO[COL_ATUALIZADO - 1]]]).setFontWeight("bold");
    }
  }
  return sh;
}

function linhas_() {
  const sh = aba_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, CABECALHO.length).getValues();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- usuários e senhas ---------- */

const NOTA_USUARIOS = "Para criar um usuário: Login, Nome e Senha numa linha nova, Ativo = Sim e Função = ADMIN ou SUPERVISOR. A senha vira um código ao ser usada.";

function validacaoFuncao_(sh) {
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(FUNCOES, true).setAllowInvalid(false).build();
  sh.getRange(2, 5, 200, 1).setDataValidation(regra);
}

function abaUsuarios_() {
  const ss = planilha_();
  let sh = ss.getSheetByName(ABA_USUARIOS);
  if (!sh) {
    sh = ss.insertSheet(ABA_USUARIOS);
    sh.appendRow(CAB_USUARIOS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, CAB_USUARIOS.length).setFontWeight("bold");
    sh.getRange(2, 1, 200, CAB_USUARIOS.length).setNumberFormat("@");
    validacaoFuncao_(sh);
    sh.getRange(1, 7).setValue(NOTA_USUARIOS);
  } else if (sh.getRange(1, 5).getValue() !== "Função") {
    /* aba criada antes das funções: quem já estava cadastrado tinha acesso total, então vira ADMIN */
    const n = sh.getLastRow() - 1;
    if (n > 0) {
      const rg = sh.getRange(2, 1, n, 5), vals = rg.getValues();
      const fun = vals.map(function (r) { return [String(r[0] || "").trim() ? (FUNCOES.indexOf(String(r[4] || "").trim().toUpperCase()) >= 0 ? String(r[4]).trim().toUpperCase() : "ADMIN") : ""]; });
      sh.getRange(2, 5, n, 1).setValues(fun);
    }
    if (String(sh.getRange(1, 6).getValue()).indexOf("Para criar um usuário") === 0) sh.getRange(1, 6).setValue("");
    sh.getRange(1, 5).setValue("Função").setFontWeight("bold");
    sh.getRange(1, 7).setValue(NOTA_USUARIOS);
    validacaoFuncao_(sh);
  }
  return sh;
}

function funcao_(v) { return String(v || "").trim().toUpperCase() === "ADMIN" ? "ADMIN" : "SUPERVISOR"; }

function hash_(senha, sal) {
  let h = sal + ":" + senha;
  for (let i = 0; i < HASH_VOLTAS; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  }
  return h;
}

function senhaCodificada_(senha) {
  const sal = Utilities.getUuid().replace(/-/g, "");
  return HASH_PREFIXO + sal + "$" + hash_(senha, sal);
}

function confere_(senha, guardada) {
  const p = String(guardada || "").split("$");
  if (p.length !== 3 || p[0] + "$" !== HASH_PREFIXO) return false;
  const a = hash_(senha, p[1]), b = p[2];
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

/** Troca por código (hash) toda senha digitada em texto na aba Usuarios. Pode ser rodada pelo editor. */
function protegerSenhas() {
  const sh = abaUsuarios_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return;
  const rg = sh.getRange(2, 3, n, 1), vals = rg.getValues();
  let mudou = false;
  vals.forEach(function (r) {
    const s = String(r[0] || "");
    if (s && s.indexOf(HASH_PREFIXO) !== 0) { r[0] = senhaCodificada_(s); mudou = true; }
  });
  if (mudou) { rg.setNumberFormat("@"); rg.setValues(vals); }
}

/** Com o script dentro da planilha, a senha é codificada assim que é digitada. */
function onEdit(e) {
  try {
    const sh = e && e.range && e.range.getSheet();
    if (sh && sh.getName() === ABA_USUARIOS && e.range.getColumn() <= 3 && e.range.getLastColumn() >= 3) protegerSenhas();
  } catch (err) {}
}

function ativo_(v) { return !/^(n|não|nao|no|false|0)$/i.test(String(v == null ? "" : v).trim()); }

function usuario_(login) {
  const sh = abaUsuarios_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return null;
  const alvo = String(login || "").trim().toLowerCase();
  if (!alvo) return null;
  const r = sh.getRange(2, 1, n, CAB_USUARIOS.length).getValues().find(function (x) { return String(x[0]).trim().toLowerCase() === alvo; });
  return r ? { login: String(r[0]).trim(), nome: String(r[1] || "").trim() || String(r[0]).trim(), senha: String(r[2] || ""), ativo: ativo_(r[3]), funcao: funcao_(r[4]) } : null;
}

/* ---------- sessões ---------- */

function sessao_(token) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("s:" + token);
  if (!raw) return null;
  let s;
  try { s = JSON.parse(raw); } catch (err) { return null; }
  if (!s || s.exp < Date.now()) { props.deleteProperty("s:" + token); return null; }
  const u = usuario_(s.login);
  if (!u || !u.ativo) { props.deleteProperty("s:" + token); return null; }
  return { login: u.login, nome: u.nome, funcao: u.funcao };
}

function limparSessoes_() {
  const props = PropertiesService.getScriptProperties(), todas = props.getProperties(), agora = Date.now();
  Object.keys(todas).forEach(function (k) {
    if (k.indexOf("s:") !== 0) return;
    try { if (JSON.parse(todas[k]).exp < agora) props.deleteProperty(k); } catch (err) { props.deleteProperty(k); }
  });
}

function login_(req) {
  protegerSenhas();
  const login = String(req.login || "").trim().toLowerCase();
  const cache = CacheService.getScriptCache(), chave = "f:" + login;
  const falhas = Number(cache.get(chave) || 0);
  if (falhas >= MAX_TENTATIVAS) return { ok: false, bloqueado: true, erro: "Muitas tentativas. Tente de novo em " + BLOQUEIO_MIN + " minutos." };
  const u = usuario_(login);
  if (!u || !u.ativo || !confere_(String(req.senha || ""), u.senha)) {
    cache.put(chave, String(falhas + 1), BLOQUEIO_MIN * 60);
    return { ok: false, erro: "Usuário ou senha incorretos." };
  }
  cache.remove(chave);
  limparSessoes_();
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  PropertiesService.getScriptProperties().setProperty("s:" + token, JSON.stringify({ login: u.login, exp: Date.now() + SESSAO_DIAS * 86400000 }));
  return { ok: true, token: token, nome: u.nome, login: u.login, funcao: u.funcao };
}

/* ---------- portal (somente leitura) ---------- */

/** Confere no Supabase o login do portal; guarda o resultado por 5 minutos. */
function usuarioPortal_(token) {
  token = String(token || "");
  if (!/^[A-Za-z0-9._-]{20,4096}$/.test(token)) return null;
  const cache = CacheService.getScriptCache();
  const chave = "p:" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8));
  const guardado = cache.get(chave);
  if (guardado) { try { return JSON.parse(guardado); } catch (err) {} }
  const r = UrlFetchApp.fetch(PORTAL_SUPABASE_URL + "/auth/v1/user", {
    method: "get", muteHttpExceptions: true,
    headers: { apikey: PORTAL_SUPABASE_KEY, Authorization: "Bearer " + token }
  });
  if (r.getResponseCode() !== 200) return null;
  let u = null;
  try { u = JSON.parse(r.getContentText()); } catch (err) { return null; }
  if (!u || !u.id) return null;
  const out = { id: String(u.id), email: String(u.email || "") };
  cache.put(chave, JSON.stringify(out), 300);
  return out;
}

/** Rode uma vez pelo editor depois de colar esta versão: pede a autorização de acesso externo (Supabase). */
function autorizarPortal() {
  const r = UrlFetchApp.fetch(PORTAL_SUPABASE_URL + "/auth/v1/health", { muteHttpExceptions: true, headers: { apikey: PORTAL_SUPABASE_KEY } });
  Logger.log("Supabase respondeu " + r.getResponseCode());
}

/* ---------- propostas ---------- */

/** Nome de cada login (aba Usuarios), para mostrar quem criou e quem alterou. */
function nomes_() {
  const sh = abaUsuarios_(), n = sh.getLastRow() - 1, out = {};
  if (n < 1) return out;
  sh.getRange(2, 1, n, 2).getValues().forEach(function (r) {
    const l = String(r[0] || "").trim();
    if (l) out[l.toLowerCase()] = String(r[1] || "").trim() || l;
  });
  return out;
}

function lista_() {
  const nomes = nomes_();
  const nome = function (l) { l = String(l || "").trim(); return l ? nomes[l.toLowerCase()] || l : ""; };
  return linhas_().filter(function (r) { return r[0] !== ""; }).map(function (r) {
    let state = {};
    try { state = JSON.parse(r[7] || "{}"); } catch (err) {}
    return { numero: Number(r[0]), tipo: r[1], cliente: r[2], valor: String(r[3]), emissao: String(r[4]), atualizadoEm: String(r[5]), uid: r[6], state: state,
             criadoPor: String(r[COL_CRIADO - 1] || ""), criadoPorNome: nome(r[COL_CRIADO - 1]),
             atualizadoPor: String(r[COL_ATUALIZADO - 1] || ""), atualizadoPorNome: nome(r[COL_ATUALIZADO - 1]) };
  }).sort(function (a, b) { return b.numero - a.numero; });
}

/* Campos de valor que o SUPERVISOR não pode mudar: cálculo automático, infraestrutura, valores digitados
   do padrão e do transformador, valores dos itens orçados e o valor total digitado à mão. */
function valoresProtegidos_(st) {
  st = st || {};
  const opc = st.opc || {}, itens = st.itens || {};
  const manual = st.tipo === "analisador" || st.valorAuto !== true;
  const grupos = (Array.isArray(itens.grupos) ? itens.grupos : []).map(function (g) { return String((g && g.valor) || "").trim(); }).filter(Boolean);
  return JSON.stringify([st.valorAuto === true, String(st.infraValor || "").trim(), String(opc.padraoValor || "").trim(), String(opc.trafoValor || "").trim(), grupos, manual ? String(st.valor || "").trim() : ""]);
}
const VALORES_NOVA = JSON.stringify([true, "", "", "", [], ""]);

function salva_(p, quem) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const numero = Number(p.numero);
    if (!numero) return { ok: false, erro: "número inválido" };
    const ehTabela = numero === 1 || p.tipo === "precos";
    if (ehTabela && quem.funcao !== "ADMIN") return { ok: false, proibido: true, erro: "Só administradores podem alterar a tabela de preços." };
    const sh = aba_();
    const dados = linhas_();
    let max = PRIMEIRO_NUMERO - 1, linha = -1;
    dados.forEach(function (r, i) {
      const n = Number(r[0]);
      if (n > max) max = n;
      if (n === numero) linha = i + 2;
    });
    if (linha > 0) {
      const uidExistente = sh.getRange(linha, 7).getValue();
      if (uidExistente && p.uid && uidExistente !== p.uid) {
        return { ok: false, conflict: true, next: max + 1 };
      }
    }
    if (!ehTabela && quem.funcao !== "ADMIN") {
      let antes = VALORES_NOVA;
      if (linha > 0) { try { antes = valoresProtegidos_(JSON.parse(sh.getRange(linha, 8).getValue() || "{}")); } catch (err) { antes = VALORES_NOVA; } }
      if (valoresProtegidos_(p.state) !== antes) return { ok: false, proibido: true, erro: "Supervisores não podem alterar valores. Use os valores da tabela ou peça a um administrador." };
    }
    /* quem criou fica gravado no primeiro salvamento e não muda mais; quem alterou por último muda a cada salvamento */
    const criadoPor = linha > 0 ? String(sh.getRange(linha, COL_CRIADO).getValue() || "") : quem.login;
    const valores = [[numero, p.tipo || "", p.cliente || "", p.valor || "", p.emissao || "", p.atualizadoEm || new Date().toISOString(), p.uid || "", JSON.stringify(p.state || {}), criadoPor, quem.login]];
    const destino = linha > 0 ? linha : sh.getLastRow() + 1;
    sh.getRange(destino, 3, 1, CABECALHO.length - 2).setNumberFormat("@");
    sh.getRange(destino, 1, 1, CABECALHO.length).setValues(valores);
    return { ok: true, numero: numero };
  } finally {
    lock.releaseLock();
  }
}

/* Sem login, nada é entregue: a lista também vem pelo POST, com o token no corpo. */
function doGet(e) {
  return json_({ ok: false, auth: false, erro: "login necessário" });
}

function doPost(e) {
  let req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (err) { return json_({ ok: false, erro: "requisição inválida" }); }
  if (req.action === "login") return json_(login_(req));
  if (req.action === "list_portal") {
    const u = usuarioPortal_(req.supabaseToken);
    if (!u) return json_({ ok: false, auth: false, erro: "login do portal não reconhecido" });
    return json_({ ok: true, propostas: lista_() });
  }
  if (req.action === "logout") { if (/^[a-f0-9]{64}$/.test(req.token || "")) PropertiesService.getScriptProperties().deleteProperty("s:" + req.token); return json_({ ok: true }); }
  const quem = sessao_(req.token);
  if (!quem) return json_({ ok: false, auth: false, erro: "login necessário" });
  if (req.action === "list") { protegerSenhas(); return json_({ ok: true, propostas: lista_(), usuario: quem }); }
  if (req.action === "save" && req.proposta) return json_(salva_(req.proposta, quem));
  return json_({ ok: false, erro: "requisição inválida" });
}
