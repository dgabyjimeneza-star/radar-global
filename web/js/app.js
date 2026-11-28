import { TXT, SIGLA } from "./i18n.js";
import { Progreso, NIVELES, INSIGNIAS } from "./progreso.js";

/* =====================================================================
   Utilidades
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const sinMov = matchMedia("(prefers-reduced-motion: reduce)").matches;

const S = {
  lang: leer("rg-lang") || ((navigator.language || "es").toLowerCase().startsWith("en") ? "en" : "es"),
  dias: 7, temas: new Set(), multi: true, feedN: 13, mir: 0, modoJuego: "quiz",
  brief: { modo: "semana", foco: null },
};
let D = {}, SEL = [], diaN = [];
const P = new Progreso();

const t = (k, ...a) => { const v = (TXT[S.lang] || TXT.es)[k] ?? TXT.es[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const nf = (n, d = 0) => new Intl.NumberFormat(S.lang, { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
const dia = (s) => Math.round(Date.parse(s + "T00:00:00Z") / 864e5);
const fecha = (s, o = { day: "numeric", month: "short" }) => new Intl.DateTimeFormat(S.lang, { ...o, timeZone: "UTC" }).format(new Date(s + "T12:00:00Z"));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const paisN = (iso) => D.paises[iso]?.[S.lang] || iso;
const regionDe = (iso) => D.paises[iso]?.r ?? -1;
const temaN = (i, largo = false) => { const x = D.meta.temas[i]; return x ? (largo ? x[S.lang === "es" ? "esL" : "enL"] : x[S.lang]) : ""; };
const temaPorId = (id) => D.meta.temas.findIndex((x) => x.id === id);
const medioN = (i) => D.meta.medios[i].n;
const sigla = (i) => SIGLA[medioN(i)] || medioN(i).slice(0, 3).toUpperCase();
const siglas = (ms, max = 6) => `<span class="siglas">${ms.slice(0, max).map((m) => `<span class="sigla" title="${esc(medioN(m))}">${sigla(m)}</span>`).join("")}${ms.length > max ? `<span class="sigla">+${ms.length - max}</span>` : ""}</span>`;
const rutaH = (k) => `#/historia/${D.historias[k].id}`;
const nMedios = (n) => (n === 1 ? t("feed.medio") : t("feed.medios", n));
function mezclar(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function contar(el, hasta, dec = 0, dur = 1300) {
  if (sinMov) { el.textContent = nf(hasta, dec); return; }
  const t0 = performance.now();
  const paso = (a) => { const p = Math.min(1, (a - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.textContent = nf(hasta * e, dec); if (p < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
const alVer = (el, fn, umbral = 0.25) => {
  if (!el) return; if (!("IntersectionObserver" in window)) return fn();
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { fn(); io.disconnect(); } }), { threshold: umbral });
  io.observe(el);
};
const tip = {
  ver(html, ev) {
    const el = $("#tip"); el.innerHTML = html; el.hidden = false;
    const w = el.offsetWidth, h = el.offsetHeight; let x = ev.clientX + 14, y = ev.clientY + 16;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14; if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    el.style.left = x + "px"; el.style.top = y + "px";
  },
  ocultar() { $("#tip").hidden = true; },
};
function brindis(html, grande = false) {
  const el = document.createElement("div"); el.className = "toast" + (grande ? " destacado" : ""); el.innerHTML = html;
  $("#brindis").appendChild(el);
  setTimeout(() => { el.classList.add("sale"); setTimeout(() => el.remove(), 260); }, grande ? 3200 : 2200);
}

/* =====================================================================
   Datos
   ===================================================================== */
async function cargar() {
  const nombres = ["meta", "notas", "historias", "paises", "analisis", "miradas", "juego"];
  const r = await Promise.all(nombres.map((n) => fetch(`data/${n}.json`).then((x) => x.json())));
  nombres.forEach((n, i) => (D[n] = r[i]));
  diaN = D.notas.f.map(dia);
  D.hasta = dia(D.meta.hasta);
  D.isoDeNum = {}; for (const [iso, p] of Object.entries(D.paises)) if (p.n > 0) D.isoDeNum[p.n] = iso;
  D.histPorId = {}; D.historias.forEach((h, k) => (D.histPorId[h.id] = k));
  D.totPais = {}; D.notas.p.forEach((ps) => ps.forEach((p) => (D.totPais[p] = (D.totPais[p] || 0) + 1)));
}

/* =====================================================================
   Filtros
   ===================================================================== */
function filtrar() {
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity, temas = [...S.temas];
  SEL = [];
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue;
    if (temas.length && !D.notas.tm[i].some((x) => temas.includes(x))) continue;
    SEL.push(i);
  }
}
function pintarFiltros() {
  $$("#f-periodo button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.dias === S.dias)));
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity, cnt = new Array(D.meta.temas.length).fill(0);
  for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde) D.notas.tm[i].forEach((x) => cnt[x]++);
  $("#f-temas").innerHTML = D.meta.temas.map((_, i) => `<button type="button" class="chip" data-tema="${i}" aria-pressed="${S.temas.has(i)}">${esc(temaN(i))}<i>${nf(cnt[i])}</i></button>`).join("");
  $("#f-n").textContent = t("filtro.n", nf(SEL.length));
  $("#f-limpiar").hidden = !(S.temas.size || S.dias !== 7);
}
function actualizar() { filtrar(); pintarFiltros(); pintarMapa(); pintarFeed(); }

/* =====================================================================
   Portada
   ===================================================================== */
function pintarPortada() {
  const desde = D.hasta - 6, cntP = {}, cntT = new Array(D.meta.temas.length).fill(0); let n7 = 0;
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue; n7++;
    D.notas.p[i].forEach((p) => (cntP[p] = (cntP[p] || 0) + 1)); D.notas.tm[i].forEach((x) => cntT[x]++);
  }
  D.top3 = Object.entries(cntP).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p]) => p);
  const lk = D.top3.map((p) => `<a class="resalte" href="#/pais/${p}">${esc(paisN(p))}</a>`);
  $("#titular").innerHTML = t("hoy.titular", lk.length === 3 ? `${lk[0]}, ${lk[1]} ${t("hoy.y")} ${lk[2]}` : lk.join(", "));
  $$("#titular a").forEach((a) => (a.style.textDecoration = "none"));
  const ti = cntT.indexOf(Math.max(...cntT));
  $("#hoy-sub").innerHTML = t("hoy.sub", `<a href="#/tema/${D.meta.temas[ti].id}">${esc(temaN(ti, true).toLowerCase())}</a>`, nf(Math.round(100 * cntT[ti] / Math.max(n7, 1))), nf(n7));
  const hoy = new Intl.DateTimeFormat(S.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(D.meta.hasta + "T12:00:00Z"));
  $("#hoy-fecha").innerHTML = `<span>${esc(hoy.charAt(0).toUpperCase() + hoy.slice(1))}</span><span>${nf(D.meta.n_notas)} ${S.lang === "es" ? "notas" : "stories"} · ${D.meta.medios.length} ${S.lang === "es" ? "periódicos" : "newspapers"}</span>`;
  const top = D.historias.map((h, k) => [h, k]).filter(([h]) => dia(h.b) >= desde && h.m.length >= 2).slice(0, 3);
  $("#top3").innerHTML = top.map(([h, k]) => `<li><a href="${rutaH(k)}"><span>${esc(h.t)}</span></a></li>`).join("");
}

/* =====================================================================
   Mapa
   ===================================================================== */
const M = {};
function iniciarMapa(mundo) {
  const geo = topojson.feature(mundo, mundo.objects.countries);
  geo.features = geo.features.filter((f) => f.id !== "010");
  M.geo = geo;
  const svg = d3.select("#mapa-svg"), W = 960, H = 500;
  svg.attr("viewBox", `0 0 ${W} ${H}`);
  M.proj = d3.geoNaturalEarth1().fitExtent([[2, 2], [W - 2, H - 2]], { type: "Sphere" });
  M.path = d3.geoPath(M.proj);
  svg.append("path").attr("class", "esfera").attr("d", M.path({ type: "Sphere" }));
  svg.append("path").attr("class", "graticula").attr("d", M.path(d3.geoGraticule10()));
  M.paises = svg.append("g").selectAll("path").data(geo.features).join("path").attr("class", "pais").attr("d", M.path)
    .on("mousemove", (ev, f) => {
      const iso = D.isoDeNum[+f.id]; if (!iso) return; const n = M.cnt[iso] || 0;
      tip.ver(`<b>${esc(paisN(iso))}</b><span>${nf(n)} ${t("pag.notas")}${M.tema[iso] != null ? " · " + esc(temaN(M.tema[iso])) : ""}</span>`, ev);
      M.paises.classed("activo", (g) => g === f);
    })
    .on("mouseleave", () => { tip.ocultar(); M.paises.classed("activo", false); })
    .on("click", (ev, f) => { const iso = D.isoDeNum[+f.id]; if (iso && D.totPais[iso]) location.hash = `#/pais/${iso}`; });
  M.capaEtq = svg.append("g");
}
function pintarMapa() {
  if (!M.paises) return;
  M.cnt = {}; const tp = {};
  for (const i of SEL) for (const p of D.notas.p[i]) { M.cnt[p] = (M.cnt[p] || 0) + 1; const o = (tp[p] ||= {}); D.notas.tm[i].forEach((x) => (o[x] = (o[x] || 0) + 1)); }
  M.tema = {}; for (const [p, o] of Object.entries(tp)) { const e = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; if (e) M.tema[p] = +e[0]; }
  const max = Math.max(1, ...Object.values(M.cnt));
  const color = d3.scaleSequentialLog([1, max], d3.interpolateLab(css("--mapa-a"), css("--mapa-b"))), cero = css("--mapa-0");
  M.paises.attr("fill", (f) => { const n = M.cnt[D.isoDeNum[+f.id]]; return n ? color(n) : cero; });
  $("#mapa-leyenda").innerHTML = `<span class="mono">1</span><span class="barra" style="background:linear-gradient(90deg,${color(1)},${color(Math.sqrt(max))},${color(max)})"></span><span class="mono">${nf(max)}</span><span class="cero">0</span>`;
  // etiquetas y pulsos en los 3 países más mencionados del filtro
  const top = Object.entries(M.cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p]) => p);
  const feats = top.map((iso) => [iso, M.geo.features.find((f) => D.isoDeNum[+f.id] === iso)]).filter(([, f]) => f);
  M.capaEtq.selectAll("*").remove();
  feats.forEach(([iso, f]) => {
    let [x, y] = M.path.centroid(f.geometry.type === "MultiPolygon" ? mayorPoligono(f) : f);
    if (iso === "USA") { x += 18; y += 12; }
    if (!sinMov) M.capaEtq.append("circle").attr("class", "pulso-mapa").attr("cx", x).attr("cy", y).attr("r", 4)
      .append("animate").attr("attributeName", "r").attr("values", "4;22").attr("dur", "2.2s").attr("repeatCount", "indefinite");
    M.capaEtq.select("circle:last-child").append("animate").attr("attributeName", "opacity").attr("values", "0.9;0").attr("dur", "2.2s").attr("repeatCount", "indefinite");
    M.capaEtq.append("text").attr("class", "etq-pais").attr("x", x).attr("y", y - 10).attr("text-anchor", "middle").text(paisN(iso));
  });
}
function mayorPoligono(f) {
  let mejor = null, area = -1;
  for (const c of f.geometry.coordinates) { const g = { type: "Polygon", coordinates: c }, a = d3.geoArea(g); if (a > area) { area = a; mejor = g; } }
  return mejor;
}
function miniMapa(svgEl, colorDe) {
  const W = 480, H = 250, proj = d3.geoNaturalEarth1().fitExtent([[1, 1], [W - 1, H - 1]], { type: "Sphere" }), path = d3.geoPath(proj);
  const svg = d3.select(svgEl).attr("viewBox", `0 0 ${W} ${H}`);
  svg.append("path").attr("class", "esfera").attr("d", path({ type: "Sphere" }));
  svg.append("g").selectAll("path").data(M.geo.features).join("path").attr("d", path).attr("fill", (f) => colorDe(D.isoDeNum[+f.id])).attr("stroke", css("--papel")).attr("stroke-width", .4);
}

/* =====================================================================
   Historias
   ===================================================================== */
function historiasFiltradas() {
  const set = new Set(SEL), out = [];
  for (let k = 0; k < D.historias.length; k++) { const h = D.historias[k]; if (S.multi && h.m.length < 2) continue; if (h.n.some((i) => set.has(i))) out.push(k); }
  return out;
}
function tarjeta(k, lider = false, delay = 0) {
  const h = D.historias[k], f = h.a === h.b ? fecha(h.a) : `${fecha(h.a)} – ${fecha(h.b)}`;
  return `<a class="tarjeta${lider ? " tarjeta--lider" : ""}" href="${rutaH(k)}" style="animation-delay:${delay}ms">
    ${h.tm.length ? `<span class="tema">${esc(temaN(h.tm[0]))}</span>` : ""}
    <h3>${esc(h.t)}</h3>${h.s && (lider || h.m.length > 2) ? `<p>${esc(h.s)}</p>` : ""}
    <span class="meta"><span class="medios-n">${nMedios(h.m.length)}</span>${siglas(h.m, lider ? 8 : 4)}<span>${f}</span></span></a>`;
}
function pintarFeed() {
  const hs = historiasFiltradas(), feed = $("#feed");
  if (!hs.length) { feed.innerHTML = `<p class="vacio">${t("feed.vacio")}</p>`; $("#feed-mas").hidden = true; return; }
  feed.innerHTML = hs.slice(0, S.feedN).map((k, j) => tarjeta(k, j === 0, Math.min(j, 8) * 40)).join("");
  $("#feed-mas").hidden = hs.length <= S.feedN;
}

/* =====================================================================
   Lo que no vemos + miradas
   ===================================================================== */
function pintarBanda() {
  const A = D.analisis, c = A.cifras;
  $("#inv-bajada").textContent = t("inv.bajada", nf(c.n_notas));
  const r = c.nigeria_pob / c.israel_pob, v = c.israel_notas / Math.max(c.nigeria_notas, 1);
  $("#hechos").innerHTML = `
    <div class="hecho"><div class="hecho__n"><span data-n="${c.europa_por_africa}" data-d="1">0</span><small>×</small></div><p>${t("inv.f1")}</p></div>
    <div class="hecho"><div class="hecho__vs">
      <a href="#/pais/NGA" style="text-decoration:none"><div class="hecho__n" data-n="${c.nigeria_notas}">0</div><div class="lbl"><b>${esc(paisN("NGA"))}</b>${nf(c.nigeria_pob / 1e6)} ${t("inv.hab")}</div></a>
      <a href="#/pais/ISR" style="text-decoration:none"><div class="hecho__n n2" data-n="${c.israel_notas}">0</div><div class="lbl"><b>${esc(paisN("ISR"))}</b>${nf(c.israel_pob / 1e6)} ${t("inv.hab")}</div></a>
    </div><p>${t("inv.f2", nf(r, 0), nf(v, 0))}</p></div>
    <div class="hecho"><div class="hecho__n"><span data-n="${c.asia_sur_notas}" data-d="1">0</span><small>%</small></div><p>${t("inv.f3", nf(c.asia_sur_pob, 0), nf(c.asia_sur_notas, 1))}</p></div>`;
  const fijar = () => $$("#hechos [data-n]").forEach((el) => (el.textContent = nf(+el.dataset.n, +(el.dataset.d || 0))));
  if (pintarBanda.hecho) fijar(); else alVer($("#hechos"), () => $$("#hechos [data-n]").forEach((el) => contar(el, +el.dataset.n, +(el.dataset.d || 0), 1700)));
  $("#pesas-ley").innerHTML = `<span><i style="background:var(--serie-1)"></i>${t("inv.notas")}</span><span><i style="background:var(--serie-2)"></i>${t("inv.pob")}</span>`;
  const max = Math.max(...A.regiones.map((x) => Math.max(x.notas, x.pob))) * 1.05;
  $("#pesas").innerHTML = A.regiones.map((x, j) => {
    const a = Math.min(x.notas, x.pob), b = Math.max(x.notas, x.pob);
    return `<div class="pesa${x.indice < 1 ? " baja" : ""}" data-j="${j}"><span class="pesa__nombre">${esc(x[S.lang])}</span>
      <span class="pesa__pista"><span class="pesa__linea" data-l="${100 * a / max}" data-w="${100 * (b - a) / max}" style="left:0;width:0"></span>
      <span class="pesa__punto" data-x="${100 * x.pob / max}" style="left:0;background:var(--serie-2)"></span>
      <span class="pesa__punto" data-x="${100 * x.notas / max}" style="left:0;background:var(--serie-1)"></span></span>
      <span class="pesa__dato"><b>${nf(x.notas, 1)}%</b> / ${nf(x.pob, 1)}%</span></div>`;
  }).join("");
  const mover = () => { $$("#pesas .pesa__punto").forEach((p) => (p.style.left = p.dataset.x + "%")); $$("#pesas .pesa__linea").forEach((l) => { l.style.left = l.dataset.l + "%"; l.style.width = l.dataset.w + "%"; }); };
  if (pintarBanda.hecho) requestAnimationFrame(mover); else alVer($("#pesas"), () => requestAnimationFrame(mover), 0.15);
  $$("#pesas .pesa").forEach((el) => { const x = A.regiones[+el.dataset.j];
    el.addEventListener("mousemove", (ev) => tip.ver(`<b>${esc(x[S.lang])}</b><span>${t("inv.notas")} ${nf(x.notas, 1)} · ${t("inv.pob")} ${nf(x.pob, 1)}</span>`, ev));
    el.addEventListener("mouseleave", tip.ocultar); });
  pintarBanda.hecho = true;
  pintarMiradas();
}
function pintarMiradas() {
  const L = D.miradas;
  $("#mir-pestanas").innerHTML = L.map((m, j) => { const h = D.historias[m.h];
    return `<button type="button" class="pestana" role="tab" aria-selected="${j === S.mir}" data-mir="${j}"><b>${fecha(m.fecha)} · ${nMedios(m.filas.length)}</b>${esc(h.t.length > 78 ? h.t.slice(0, 76) + "…" : h.t)}</button>`; }).join("");
  const m = L[S.mir];
  $("#mir-panel").innerHTML = `${m[S.lang] ? `<p class="miradas__nota">${esc(m[S.lang])}</p>` : ""}<div class="titulares">${filasTitulares(m.filas)}</div>
    <a class="mir-ver" href="${rutaH(m.h)}">${t("mir.ver")} →</a>`;
}
function filasTitulares(filas) {
  return filas.map((f, j) => { const med = D.meta.medios[f.m], sub = S.lang === "es" ? f.nes : f.nen;
    return `<a class="titular" href="${esc(f.u)}" target="_blank" rel="noopener" style="animation-delay:${j * 50}ms">
      <span class="titular__medio">${esc(med.n)}<span>${med.pais}</span></span><span class="titular__t">${esc(f.t)}</span>
      ${sub ? `<span class="subraya">${t("mir.subraya")}: <b>${esc(sub)}</b></span>` : f.r ? `<span class="subraya">ⓡ ${t("mir.reconst")}</span>` : ""}</a>`; }).join("");
}

/* =====================================================================
   Juego: quiz y "Más o menos"
   ===================================================================== */
const J = { ronda: [], i: 0, ok: [], resp: false };
const MM = { racha: 0, a: null, b: null, resp: false };
function pintarModos() { $$("#juego-modos button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.modoJuego === S.modoJuego))); }
function pintarJuego(estado) {
  pintarModos();
  if (S.modoJuego === "mm") return pintarMM(estado === "mm-juego" ? "juego" : MM.a ? "juego" : "inicio");
  const caja = $("#juego-caja");
  if (!estado) estado = J.ronda.length && J.i < J.ronda.length ? "juego" : "inicio";
  if (estado === "inicio") {
    caja.innerHTML = `<div class="juego__final"><div class="n">7<small> ${S.lang === "es" ? "preguntas" : "questions"}</small></div>
      <p>${S.lang === "es" ? "Titulares, países y cifras reales." : "Real headlines, countries and numbers."}</p>
      <button class="btn btn--fuerte" type="button" data-j="empezar">${t("juego.empezar")}</button></div>`; return;
  }
  if (estado === "final") {
    const n = J.ok.filter(Boolean).length;
    caja.innerHTML = `<div class="juego__final estallido"><div class="n">${n}<small>/7</small></div><p>${esc(t("juego.msg")[Math.min(3, Math.floor(n / 7 * 4))])}</p>
      <div class="juego__acc" style="justify-content:center"><button class="btn btn--linea" type="button" data-j="compartir">${t("juego.compartir")}</button>
      <button class="btn btn--fuerte" type="button" data-j="empezar">${t("juego.otra")}</button></div></div>`;
    P.quiz(n); return;
  }
  const q = J.ronda[J.i];
  const barra = J.ronda.map((_, j) => `<i class="${j < J.i ? (J.ok[j] ? "ok" : "no") : j === J.i ? "ahora" : ""}"></i>`).join("");
  let cuerpo = "";
  if (q.tipo === "titular") {
    cuerpo = `<p class="juego__q">${t("juego.q.titular")}</p><p class="juego__enunciado">“${esc(q.t.replace(/^["“'‘]+|["”'’]+$/g, ""))}”</p>
      <div class="opciones">${mezclar(q.op).map((m) => `<button type="button" class="opcion" data-v="${m}">${esc(medioN(m))}<small>${D.meta.medios[m].pais}</small></button>`).join("")}</div>`;
  } else if (q.tipo === "pais") {
    cuerpo = `<p class="juego__q">${t("juego.q.pais")}</p><p class="juego__enunciado">${esc(paisN(q.a))} <span style="color:var(--tinta-3)">vs.</span> ${esc(paisN(q.b))}</p>
      <div class="opciones">${mezclar([["a", q.a, q.pa, q.na], ["b", q.b, q.pb, q.nb]]).map(([k, iso, pob, n]) => `<button type="button" class="opcion" data-v="${k}" data-n="${n}">
        ${esc(paisN(iso))}<small>${nf(pob / 1e6, pob < 2e7 ? 1 : 0)} M ${t("juego.pob")}</small><span class="barra"></span><span class="cuenta"></span></button>`).join("")}</div>`;
  } else {
    const ini = Math.round((q.min + (q.max - q.min) / 2) / q.paso) * q.paso;
    cuerpo = `<p class="juego__q">${t("juego.q.cifra")}</p><p class="juego__enunciado">${t("juego.q.cifra." + q.clave)}</p>
      <div class="deslizador"><output id="j-out">${nf(ini, q.paso < 1 ? 1 : 0)}</output><input type="range" id="j-rango" min="${q.min}" max="${q.max}" step="${q.paso}" value="${ini}" aria-label="valor">
      <div class="escala"><span>${q.min}</span><span>${q.max}</span></div></div>
      <div><button class="btn" type="button" data-j="responder">${t("juego.responder")}</button></div>`;
  }
  caja.innerHTML = `<div class="juego__barra">${barra}</div>${cuerpo}<div class="juego__fb" id="j-fb"></div>
    <div class="juego__acc"><button class="btn btn--fuerte" type="button" data-j="sig" hidden>${J.i === J.ronda.length - 1 ? t("juego.fin") : t("juego.sig")}</button></div>`;
  J.resp = false;
}
function nuevaRonda() {
  const por = (tp) => mezclar(D.juego.filter((q) => q.tipo === tp));
  J.ronda = mezclar([...por("titular").slice(0, 3), ...por("pais").slice(0, 2), ...por("cifra").slice(0, 2)]); J.i = 0; J.ok = [];
}
function responderQuiz(valor) {
  if (J.resp) return; J.resp = true;
  const q = J.ronda[J.i]; let ok = false, fb = "";
  if (q.tipo === "titular") {
    ok = +valor === q.ok;
    $$(".opcion").forEach((b) => { b.disabled = true; if (+b.dataset.v === q.ok) b.classList.add("ok"); else if (b.dataset.v === String(valor)) b.classList.add("no"); });
    fb = `<b>${ok ? t("juego.bien") : t("juego.mal")}</b>${t("juego.era", esc(medioN(q.ok)))}`;
  } else if (q.tipo === "pais") {
    const gana = q.na >= q.nb ? "a" : "b", mx = Math.max(q.na, q.nb, 1); ok = valor === gana;
    $$(".opcion").forEach((b) => { b.disabled = true; if (b.dataset.v === gana) b.classList.add("ok"); else if (b.dataset.v === valor) b.classList.add("no");
      b.querySelector(".barra").style.width = 100 * +b.dataset.n / mx + "%"; b.querySelector(".cuenta").textContent = `${nf(+b.dataset.n)} ${t("pag.notas")}`; });
    fb = `<b>${ok ? t("juego.bien") : t("juego.mal")}</b>${t("mm.pista")}`;
  } else {
    const v = +$("#j-rango").value, err = Math.abs(v - q.v), tol = Math.max(q.v * 0.25, q.paso); ok = err <= tol;
    $("#j-rango").disabled = true; $('[data-j="responder"]').disabled = true;
    fb = `<b>${err <= q.paso ? t("juego.bien") : ok ? t("juego.cerca") : t("juego.lejos")}</b>${t("juego.era", nf(q.v, 1) + (q.clave === "europa_por_africa" ? "×" : "%"))}`;
  }
  J.ok[J.i] = ok;
  $("#j-fb").innerHTML = fb + (ok ? `<span class="xp">+10 ${t("prog.pts")}</span>` : "");
  const sig = $('[data-j="sig"]'); sig.hidden = false; sig.focus({ preventScroll: true });
  const caja = $("#juego-caja"); caja.classList.remove("estallido", "sacudir"); void caja.offsetWidth; caja.classList.add(ok ? "estallido" : "sacudir");
  if (ok) P.sumar(10, "quiz");
}
// ---- Más o menos (infinito)
function parMM() {
  // conteos de todo el radar (los mismos que muestran las páginas de país)
  const pob = D.analisis.poblacion;
  const cand = Object.entries(D.totPais).filter(([iso, n]) => pob[iso] && D.paises[iso] && n >= 3);
  const pick = () => cand[Math.floor(Math.random() * cand.length)];
  const bueno = (a, b) => {
    if (a[0] === b[0] || a[1] === b[1]) return false;
    const r = Math.max(a[1], b[1]) / Math.min(a[1], b[1]);
    if (r > 4 || r < 1.25) return false;                        // ni obvio ni empate
    const sorpresa = (pob[a[0]] - pob[b[0]]) * (a[1] - b[1]) < 0; // el menos poblado sale más
    return sorpresa || Math.random() < 0.35;
  };
  let a = MM.b && MM.racha ? MM.b : pick(), b = pick(), n = 0;
  while (!bueno(a, b) && n++ < 400) b = pick();
  MM.a = a; MM.b = b; MM.resp = false;
}
function pintarMM(estado) {
  const caja = $("#juego-caja");
  if (estado === "inicio") {
    caja.innerHTML = `<div class="juego__final"><p style="margin-top:0">${t("mm.intro")}</p>
      <div class="mm-marcador" style="justify-content:center"><div>${t("mm.mejor")}<b>${P.e.mejorMM}</b></div></div>
      <button class="btn btn--fuerte" type="button" data-j="mm-empezar">${t("juego.empezar")}</button></div>`; return;
  }
  const carta = (k, [iso]) => { const pob = D.analisis.poblacion[iso];
    return `<button type="button" class="mm-carta" data-mm="${k}"><span class="pob">${nf(pob / 1e6, pob < 2e7 ? 1 : 0)} M ${t("juego.pob")}</span><span class="nombre">${esc(paisN(iso))}</span><span class="n" data-n></span></button>`; };
  caja.innerHTML = `<div class="mm-marcador"><div>${t("mm.racha")}<b>${MM.racha}</b></div><div>${t("mm.mejor")}<b>${Math.max(P.e.mejorMM, MM.racha)}</b></div></div>
    <p class="juego__q">${t("juego.q.pais")}</p>
    <div class="mm-par">${carta("a", MM.a)}<span class="mm-vs">vs.</span>${carta("b", MM.b)}</div>
    <div class="juego__fb" id="j-fb"></div><div class="juego__acc"><button class="btn btn--fuerte" type="button" data-j="mm-sig" hidden></button></div>`;
}
function responderMM(k) {
  if (MM.resp) return; MM.resp = true;
  const gana = MM.a[1] >= MM.b[1] ? "a" : "b", ok = k === gana;
  $$(".mm-carta").forEach((c) => { c.disabled = true; const par = c.dataset.mm === "a" ? MM.a : MM.b; contar(c.querySelector("[data-n]"), par[1], 0, 700);
    if (c.dataset.mm === gana) c.classList.add("ok"); else if (c.dataset.mm === k) c.classList.add("no"); });
  const sig = $('[data-j="mm-sig"]'); sig.hidden = false;
  if (ok) { MM.racha++; P.sumar(2, "mm"); P.masMenos(MM.racha); $("#j-fb").innerHTML = `<b>${t("juego.bien")}</b><span class="xp">+2 ${t("prog.pts")}</span>`; sig.textContent = t("juego.sig"); }
  else { $("#j-fb").innerHTML = `<b>${t("mm.fallo", MM.racha)}</b>${t("mm.pista")}`; P.masMenos(MM.racha); MM.racha = 0; sig.textContent = t("juego.otra"); $("#juego-caja").classList.add("sacudir"); setTimeout(() => $("#juego-caja").classList.remove("sacudir"), 450); }
  sig.focus({ preventScroll: true });
}

/* =====================================================================
   Panel de progreso
   ===================================================================== */
const ICONO_INS = (activa) => `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="${activa ? "var(--acento)" : "none"}" stroke="${activa ? "var(--acento)" : "var(--filete)"}" stroke-width="2" stroke-dasharray="${activa ? "0" : "3 3"}"/><path d="M11 18.5l4.5 4.5L25 13.5" fill="none" stroke="${activa ? "var(--acento-sobre)" : "var(--tinta-3)"}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function htmlNivel() {
  const n = P.nivel(), nombre = n.actual[S.lang];
  return `<div class="nivel-fila"><strong>${esc(nombre)}</strong><span>${nf(P.e.xp)} ${t("prog.pts")} · ${t("prog.racha", P.racha())}</span></div>
    <div class="barra-xp"><i style="width:${Math.round(n.pct * 100)}%"></i></div>
    <span class="mono" style="color:var(--tinta-3)">${n.sig ? t("prog.sig", nf(n.sig.xp - P.e.xp), n.sig[S.lang]) : t("prog.max")}</span>`;
}
function htmlMisiones() {
  return `<ul class="misiones">${P.misionesHoy().map((m) => `<li class="mision${m.prog >= m.meta ? " hecha" : ""}"><span class="mision__check"></span>
    <span class="mision__txt">${esc(m[S.lang])}${m.meta > 1 ? `<span class="mision__prog">${m.prog}/${m.meta}</span>` : ""}</span><span class="mision__xp">+${m.xp}</span></li>`).join("")}</ul>`;
}
function pintarProgreso() {
  const n = P.nivel();
  $("#hud-nivel").textContent = `${t("prog.nivel")} ${n.i + 1}`;
  $("#hud-barra").style.width = Math.round(n.pct * 100) + "%";
  $("#hud-xp").textContent = `${nf(P.e.xp)} ${t("prog.pts")}`;
  $("#hud").title = n.actual[S.lang];
  $("#panel-prog").innerHTML = `${htmlNivel()}<p class="rotulo" style="margin-top:32px">${t("prog.misiones")}</p>${htmlMisiones()}
    <p style="margin-top:16px"><a href="#/mi-radar" class="enlace">${t("prog.pasaporte")} · ${t("prog.insignias")} →</a></p>`;
}
P.on((ev) => {
  if (ev.tipo === "xp") {
    const motivo = t("xp." + ev.motivo); brindis(`<b>+${ev.xp}</b><span>${esc(motivo.startsWith("xp.") ? "" : motivo)}</span>`);
    if (ev.subio) setTimeout(() => brindis(`<b>${t("prog.nivel")} ${NIVELES.indexOf(ev.subio) + 1}</b><span>${esc(t("prog.subio", ev.subio[S.lang]))}</span>`, true), 400);
    const hud = $("#hud"); hud.classList.remove("pulso"); void hud.offsetWidth; hud.classList.add("pulso");
  }
  if (ev.tipo === "mision") brindis(`<b>${t("prog.mision")}</b><span>${esc(P.misionesHoy().find((m) => m.id === ev.id)?.[S.lang] || "")}</span>`, true);
  if (ev.tipo === "insignia") brindis(`<b>${t("prog.insignia")}</b><span>${esc(INSIGNIAS[ev.id][S.lang])}</span>`, true);
  pintarProgreso();
});

/* =====================================================================
   Páginas
   ===================================================================== */
function chispa(serie, etiquetas) {
  const w = 600, h = 96, max = Math.max(1, ...serie), x = d3.scaleLinear([0, serie.length - 1], [4, w - 4]), y = d3.scaleLinear([0, max], [h - 18, 6]);
  const area = d3.area().x((_, j) => x(j)).y0(h - 18).y1((v) => y(v)).curve(d3.curveMonotoneX)(serie);
  const linea = d3.line().x((_, j) => x(j)).y((v) => y(v)).curve(d3.curveMonotoneX)(serie);
  return `<svg class="chispa" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="area" d="${area}"/><path class="linea" d="${linea}"/>
    <text x="4" y="${h - 2}">${esc(etiquetas[0] || "")}</text><text x="${w - 4}" y="${h - 2}" text-anchor="end">${esc(etiquetas[etiquetas.length - 1] || "")}</text></svg>`;
}
function semanal(idx) {
  const ini = D.hasta - 7 * 8 + 1, cnt = new Array(8).fill(0);
  idx.forEach((i) => { const s = Math.floor((diaN[i] - ini) / 7); if (s >= 0 && s < 8) cnt[s]++; });
  const et = [0, 7].map((s) => fecha(new Date((ini + s * 7) * 864e5).toISOString().slice(0, 10)));
  return [cnt, et];
}
function paginaHistoria(id) {
  const k = D.histPorId[id]; if (k == null) return notFound();
  const h = D.historias[k];
  const vistas = new Set(), filas = [...h.n].sort((a, b) => D.notas.m[a] - D.notas.m[b] || diaN[a] - diaN[b])
    .filter((i) => { const key = D.notas.m[i]; if (vistas.has(key)) return false; vistas.add(key); return true; });
  const titulares = filas.map((i) => ({ m: D.notas.m[i], t: D.notas.t[i], u: D.notas.u[i], r: D.notas.r[i] }));
  // relacionadas: comparten país y tema, ±5 días
  const a = dia(h.a), rel = [];
  for (let j = 0; j < D.historias.length && rel.length < 5; j++) { if (j === k) continue; const g = D.historias[j];
    if (Math.abs(dia(g.a) - a) <= 5 && g.p.some((p) => h.p.slice(0, 2).includes(p)) && g.m.length >= 2) rel.push(j); }
  const f = h.a === h.b ? fecha(h.a, { day: "numeric", month: "long", year: "numeric" }) : `${fecha(h.a)} – ${fecha(h.b, { day: "numeric", month: "long", year: "numeric" })}`;
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${h.tm.map((x) => `<a href="#/tema/${D.meta.temas[x].id}" style="text-decoration:none">${esc(temaN(x))}</a>`).join(" · ") || "&nbsp;"}</p>
      <h1 class="pag__t${h.t.length > 70 ? " pag__t--largo" : ""}">${esc(h.t)}</h1><div class="meta"><span class="medios-n" style="font-weight:800;color:var(--tinta)">${nMedios(h.m.length)}</span>${siglas(h.m, 10)}<span>${f}</span></div></div>
      <button type="button" class="btn btn--linea btn--chico" data-copiar>${t("pag.compartir")}</button></header>
    <div class="pag__cuerpo"><div>
      ${h.s ? `<h2>${t("pag.resumen")}</h2><p class="resumen">${esc(h.s)}</p>` : ""}
      <h2>${t("pag.como")}</h2><div class="titulares">${filasTitulares(titulares)}</div></div>
      <aside>${h.p.length ? `<h2>${t("pag.paises")}</h2><div class="etiquetas">${h.p.map((p) => `<a class="etiqueta" href="#/pais/${p}">${esc(paisN(p))}</a>`).join("")}</div>` : ""}
      ${h.tm.length ? `<h2>${t("pag.temas")}</h2><div class="etiquetas">${h.tm.map((x) => `<a class="etiqueta" href="#/tema/${D.meta.temas[x].id}">${esc(temaN(x, true))}</a>`).join("")}</div>` : ""}
      ${rel.length ? `<h2>${t("pag.relacionadas")}</h2><ul class="lista">${rel.map((j) => `<li><a href="${rutaH(j)}"><strong>${esc(D.historias[j].t)}</strong><span class="meta">${nMedios(D.historias[j].m.length)} · ${fecha(D.historias[j].b)}</span></a></li>`).join("")}</ul>` : ""}
      </aside></div></div>`, h.t);
  P.leerHistoria(h.id, h.m.length, [...new Set(h.p.map(regionDe))]);
}
function paginaPais(iso) {
  if (!D.paises[iso]) return notFound();
  const idx = []; for (let i = 0; i < diaN.length; i++) if (D.notas.p[i].includes(iso)) idx.push(i);
  const cntT = {}, cntM = {}; idx.forEach((i) => { D.notas.tm[i].forEach((x) => (cntT[x] = (cntT[x] || 0) + 1)); cntM[D.notas.m[i]] = (cntM[D.notas.m[i]] || 0) + 1; });
  const tt = Object.entries(cntT).sort((a, b) => b[1] - a[1]).slice(0, 6), mt = tt[0]?.[1] || 1;
  const mm = Object.entries(cntM).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = mm[0]?.[1] || 1;
  const set = new Set(idx), hs = []; for (let k = 0; k < D.historias.length && hs.length < 10; k++) if (D.historias[k].n.some((i) => set.has(i))) hs.push(k);
  const [serie, et] = semanal(idx), reg = regionDe(iso), nuevo = P.visitarPais(iso, reg, idx.length);
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${reg >= 0 ? esc(D.meta.regiones[reg][S.lang]) : ""}</p><h1 class="pag__t">${esc(paisN(iso))}</h1>
      ${nuevo ? `<span class="sello">✓ ${t("xp.pais")}</span>` : ""}${idx.length < 5 ? `<p class="meta" style="margin-top:16px">${t("pag.poco")}</p>` : ""}</div>
      <div style="text-align:right"><div class="grande">${nf(idx.length)}</div><span class="meta" style="justify-content:flex-end">${t("pag.radar")}</span></div></header>
    <div class="pag__cuerpo"><div><h2>${t("pag.semanas")}</h2>${chispa(serie, et)}
      <h2>${t("pag.historias")}</h2><ul class="lista">${hs.map((k) => { const h = D.historias[k]; return `<li><a href="${rutaH(k)}"><strong>${esc(h.t)}</strong><span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 4)} · ${fecha(h.b)}</span></a></li>`; }).join("")}</ul></div>
    <aside><h2>${t("pag.temas")}</h2><div class="barras-h">${tt.map(([x, n]) => `<a href="#/tema/${D.meta.temas[+x].id}"><span>${esc(temaN(+x))}</span><i style="width:${100 * n / mt}%"></i><span>${nf(n)}</span></a>`).join("")}</div>
      <h2>${t("pag.medios")}</h2><div class="barras-h">${mm.map(([m, n]) => `<div><span>${esc(medioN(+m))}</span><i style="width:${100 * n / mx}%;background:var(--serie-2)"></i><span>${nf(n)}</span></div>`).join("")}</div>
      <p style="margin-top:32px"><a class="btn btn--linea btn--chico" href="#/briefing/pais/${iso}">${t("hoy.cta")}</a></p></aside></div></div>`, paisN(iso));
}
function paginaTema(id) {
  const ti = temaPorId(id); if (ti < 0) return notFound();
  const idx = []; for (let i = 0; i < diaN.length; i++) if (D.notas.tm[i].includes(ti)) idx.push(i);
  const cntP = {}; idx.forEach((i) => D.notas.p[i].forEach((p) => (cntP[p] = (cntP[p] || 0) + 1)));
  const pp = Object.entries(cntP).sort((a, b) => b[1] - a[1]).slice(0, 8), mp = pp[0]?.[1] || 1;
  const serie = D.analisis.termo.series[ti] || [], sem = D.analisis.termo.semanas, d = (serie.at(-1) ?? 0) - (serie[0] ?? 0);
  const set = new Set(idx), hs = []; for (let k = 0; k < D.historias.length && hs.length < 10; k++) { const h = D.historias[k]; if (h.m.length >= 2 && h.n.some((i) => set.has(i))) hs.push(k); }
  const pct = D.analisis.temas.find((x) => x.i === ti)?.pct ?? 0;
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${t("pag.temas")}</p><h1 class="pag__t">${esc(temaN(ti, true))}</h1><p class="meta">${t("pag.tema.sube", d)}</p></div>
      <div style="text-align:right"><div class="grande">${nf(pct, 1)}<span style="font-size:.4em">%</span></div><span class="meta" style="justify-content:flex-end">${t("inv.notas")}</span></div></header>
    <div class="pag__cuerpo"><div><h2>${t("pag.semanas")}</h2>${chispa(serie, [fecha(sem[0]), fecha(sem.at(-1))])}
      <h2>${t("pag.historias")}</h2><ul class="lista">${hs.map((k) => { const h = D.historias[k]; return `<li><a href="${rutaH(k)}"><strong>${esc(h.t)}</strong><span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 4)} · ${fecha(h.b)}</span></a></li>`; }).join("")}</ul></div>
    <aside><h2>${t("pag.tema.paises")}</h2><div class="barras-h">${pp.map(([p, n]) => `<a href="#/pais/${p}"><span>${esc(paisN(p))}</span><i style="width:${100 * n / mp}%"></i><span>${nf(n)}</span></a>`).join("")}</div>
      <p style="margin-top:32px"><a class="btn btn--linea btn--chico" href="#/briefing/tema/${id}">${t("hoy.cta")}</a></p></aside></div></div>`, temaN(ti, true));
  P.verTema(id);
}
function paginaBriefing(modo, foco) {
  S.brief = { modo: modo || "semana", foco: foco || null };
  const desde = D.hasta - 6;
  let filtro = () => true, nombre = t("brief.semana");
  if (S.brief.modo === "tema") { const ti = temaPorId(S.brief.foco ?? D.meta.temas[0].id); S.brief.foco = D.meta.temas[Math.max(ti, 0)].id; filtro = (i) => D.notas.tm[i].includes(Math.max(ti, 0)); nombre = temaN(Math.max(ti, 0), true); }
  if (S.brief.modo === "pais") { S.brief.foco ||= D.top3[0]; filtro = (i) => D.notas.p[i].includes(S.brief.foco); nombre = paisN(S.brief.foco); }
  const idx = []; for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde && filtro(i)) idx.push(i);
  const cnt = {}, porPais = S.brief.modo !== "pais";
  idx.forEach((i) => (porPais ? D.notas.p[i] : D.notas.tm[i]).forEach((x) => (cnt[x] = (cnt[x] || 0) + 1)));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const set = new Set(idx), hs = []; for (let k = 0; k < D.historias.length && hs.length < 5; k++) { const h = D.historias[k]; if (h.m.length >= 2 && h.n.some((i) => set.has(i))) hs.push(k); }
  const medios = new Set(idx.map((i) => D.notas.m[i])), c = D.analisis.cifras;
  const rango = `${fecha(new Date(desde * 864e5).toISOString().slice(0, 10))} – ${fecha(D.meta.hasta)} · ${nf(idx.length)} ${t("pag.notas")} · ${medios.size} ${S.lang === "es" ? "periódicos" : "newspapers"}`;
  const opts = S.brief.modo === "tema" ? D.meta.temas.map((x, i) => `<option value="${x.id}"${x.id === S.brief.foco ? " selected" : ""}>${esc(temaN(i, true))}</option>`).join("")
    : S.brief.modo === "pais" ? Object.entries(D.totPais).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([p]) => p).sort((a, b) => paisN(a).localeCompare(paisN(b), S.lang)).map((p) => `<option value="${p}"${p === S.brief.foco ? " selected" : ""}>${esc(paisN(p))}</option>`).join("") : "";
  const md = [`# ${nombre}`, `_${rango}_`, "", `**${porPais ? t("brief.paises") : t("brief.temas")}:** ${top.map(([x, n]) => `${porPais ? paisN(x) : temaN(+x, true)} (${n})`).join(", ")}`, "", `## ${t("brief.historias")}`];
  hs.forEach((k, j) => { const h = D.historias[k]; md.push(`${j + 1}. **${h.t}** (${h.m.map(medioN).join(", ")})`); if (h.s) md.push(`   ${h.s}`); md.push(`   ${location.origin}${location.pathname}${rutaH(k)}`); });
  md.push("", `## ${t("brief.preguntas")}`, `- ${t("brief.q1", nombre)}`, `- ${t("brief.q2")}`, `- ${t("brief.q3")}`, "", `_${t("brief.aviso")}_`);
  paginaBriefing.md = md.join("\n"); paginaBriefing.nombre = nombre;
  pintarPagina(`<div class="pag brief">
    <p class="kicker">${t("brief.kicker")}</p><h1 class="pag__t">${t("brief.titulo")}</h1>
    <div class="brief__ctrl"><div class="seg" role="group">${["semana", "tema", "pais"].map((m) => `<button type="button" data-brief="${m}" aria-pressed="${m === S.brief.modo}">${t("brief." + m)}</button>`).join("")}</div>
      ${opts ? `<select class="select" id="brief-foco" aria-label="${t("brief." + S.brief.modo)}">${opts}</select>` : ""}</div>
    <h2 style="font:400 40px/44px var(--display);letter-spacing:-.01em;text-transform:none;color:var(--tinta);margin:0 0 8px">${esc(nombre)}</h2><p class="mono" style="color:var(--tinta-3)">${esc(rango)}</p>
    <h2>${porPais ? t("brief.paises") : t("brief.temas")}</h2><div class="etiquetas">${top.map(([x, n]) => porPais ? `<a class="etiqueta" href="#/pais/${x}">${esc(paisN(x))} · ${n}</a>` : `<a class="etiqueta" href="#/tema/${D.meta.temas[+x].id}">${esc(temaN(+x))} · ${n}</a>`).join("")}</div>
    <h2>${t("brief.historias")}</h2><ol>${hs.map((k) => { const h = D.historias[k]; return `<li><div><strong><a href="${rutaH(k)}">${esc(h.t)}</a></strong>${h.s ? `<p>${esc(h.s)}</p>` : ""}<span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 6)}</span></div></li>`; }).join("") || "<li><div>—</div></li>"}</ol>
    <div class="cifra-b"><span>${nf(c.europa_por_africa, 1)}×</span><span>${t("inv.f1")}</span></div>
    <h2>${t("brief.preguntas")}</h2><ul><li>${esc(t("brief.q1", nombre))}</li><li>${t("brief.q2")}</li><li>${t("brief.q3")}</li></ul>
    <div class="brief__acc"><button type="button" class="btn" data-brief-copiar>${t("brief.copiar")}</button><button type="button" class="btn btn--linea" data-brief-bajar>${t("brief.descargar")}</button></div>
    <p class="aviso-b">${t("brief.aviso")}</p></div>`, t("brief.kicker"));
}
function paginaMiRadar() {
  const visit = new Set(Object.keys(P.e.pais)), regs = P.e.regiones.length;
  const max = Math.max(...Object.values(D.totPais)), color = d3.scaleSequentialLog([1, max], d3.interpolateLab(css("--mapa-a"), css("--mapa-b")));
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${t("prog.titulo")}</p><h1 class="pag__t">${esc(P.nivel().actual[S.lang])}</h1></div>
      <div style="text-align:right"><div class="grande">${nf(P.e.xp)}</div><span class="meta" style="justify-content:flex-end">${t("prog.pts")}</span></div></header>
    <div class="pag__cuerpo"><div>${htmlNivel()}
      <h2>${t("prog.pasaporte")}</h2><p class="bloque__b">${t("prog.pasaporte.b", visit.size, regs)}</p>
      <div class="dos-mapas" style="margin-top:24px"><figure><figcaption>${t("prog.tu")}</figcaption><svg id="mapa-tu"></svg></figure><figure><figcaption>${t("prog.prensa")}</figcaption><svg id="mapa-prensa"></svg></figure></div>
      <h2>${t("prog.insignias")}</h2><div class="insignias">${Object.entries(INSIGNIAS).map(([id, x]) => { const ok = !!P.e.insignias[id];
        return `<div class="insignia${ok ? "" : " bloq"}">${ICONO_INS(ok)}<strong>${esc(x[S.lang])}</strong><span>${esc(S.lang === "es" ? x.d_es : x.d_en)}</span></div>`; }).join("")}</div></div>
    <aside><h2>${t("prog.misiones")}</h2>${htmlMisiones()}<p style="margin-top:48px"><button type="button" class="enlace" data-reiniciar>${t("prog.reiniciar")}</button></p></aside></div></div>`, t("prog.titulo"));
  miniMapa($("#mapa-tu"), (iso) => (iso && visit.has(iso) ? css("--acento") : css("--mapa-0")));
  miniMapa($("#mapa-prensa"), (iso) => (iso && D.totPais[iso] ? color(D.totPais[iso]) : css("--mapa-0")));
}
function notFound() { pintarPagina(`<p class="notfound">${t("pag.notfound")}</p>`, "404"); }
function pintarPagina(html, titulo) {
  $("#inicio").hidden = true; $("#pagina").hidden = false; $("#pagina-in").innerHTML = html;
  document.title = `${titulo} · Radar Global`;
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

/* =====================================================================
   Router
   ===================================================================== */
const SECCIONES = { historias: "historias", "lo-que-no-vemos": "lo-que-no-vemos", juega: "juega" };
function rutear() {
  const partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  tip.ocultar(); cerrarBuscar();
  $$(".nav a").forEach((a) => a.classList.toggle("activo", a.getAttribute("href") === "#/" + (partes[0] || "")));
  const [r, a, b] = partes;
  if (!r || SECCIONES[r]) {
    const volviendo = $("#inicio").hidden;
    $("#pagina").hidden = true; $("#inicio").hidden = false; document.title = "Radar Global · " + (S.lang === "es" ? "Qué cuenta (y qué no) la prensa internacional" : "What the international press covers (and doesn't)");
    if (volviendo) pintarMapa();
    if (SECCIONES[r]) requestAnimationFrame(() => document.getElementById(SECCIONES[r]).scrollIntoView({ behavior: sinMov || volviendo ? "auto" : "smooth" }));
    else if (volviendo) window.scrollTo(0, 0);
    return;
  }
  if (r === "historia") return paginaHistoria(a);
  if (r === "pais") return paginaPais((a || "").toUpperCase());
  if (r === "tema") return paginaTema(a);
  if (r === "briefing") return paginaBriefing(a, b);
  if (r === "mi-radar") return paginaMiRadar();
  notFound();
}

/* =====================================================================
   Buscador
   ===================================================================== */
const B = { modelo: null, emb: null, cargando: null, sel: -1, t: null };
function abrirBuscar() { $("#buscador").hidden = false; $("#q").value = ""; $("#q").focus(); resultadosRapidos(""); prepararModelo().catch(() => {}); }
function cerrarBuscar() { $("#buscador").hidden = true; }
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function resultadosRapidos(q) {
  const res = $("#buscar-res"), nq = norm(q.trim());
  if (!nq) { res.innerHTML = `<h3>${t("buscar.ideas")}</h3><div class="ej">${t("buscar.ejemplos").map((e) => `<button type="button" class="chip" data-ej="${esc(e)}">${esc(e)}</button>`).join("")}</div>`; return; }
  const paises = Object.keys(D.totPais).filter((p) => norm(paisN(p)).includes(nq)).sort((a, b) => D.totPais[b] - D.totPais[a]).slice(0, 4);
  const temas = D.meta.temas.map((x, i) => i).filter((i) => norm(temaN(i, true)).includes(nq)).slice(0, 3);
  const hs = []; for (let k = 0; k < D.historias.length && hs.length < 5; k++) if (norm(D.historias[k].t).includes(nq)) hs.push(k);
  res.innerHTML = (paises.length || temas.length ? `<h3>${t("buscar.lugares")}</h3>${paises.map((p) => `<a href="#/pais/${p}"><strong>${esc(paisN(p))}</strong><span class="meta">${nf(D.totPais[p])} ${t("pag.notas")}</span></a>`).join("")}${temas.map((i) => `<a href="#/tema/${D.meta.temas[i].id}"><strong>${esc(temaN(i, true))}</strong></a>`).join("")}` : "")
    + (hs.length ? `<h3>${t("nav.historias")}</h3>${hs.map((k) => `<a href="${rutaH(k)}"><strong>${esc(D.historias[k].t)}</strong><span class="meta">${nMedios(D.historias[k].m.length)} · ${fecha(D.historias[k].b)}</span></a>`).join("")}` : "")
    + `<div id="res-sem"></div>`;
  clearTimeout(B.t); B.t = setTimeout(() => buscarSemantico(q), 350);
}
async function prepararModelo() {
  if (B.modelo) return; if (B.cargando) return B.cargando;
  B.cargando = (async () => {
    const [{ pipeline, env }, buf] = await Promise.all([import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1"), fetch("data/emb.bin").then((r) => r.arrayBuffer())]);
    env.allowLocalModels = false; B.emb = new Int8Array(buf); const vistos = {};
    B.modelo = await pipeline("feature-extraction", "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { dtype: "q8", progress_callback: (p) => {
      if (p.status === "progress" && p.total) { vistos[p.file] = [p.loaded, p.total]; const [a, b] = Object.values(vistos).reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
        const el = $("#res-sem .prog i"); if (el) el.style.setProperty("--p", Math.round(100 * a / b) + "%"); } } });
  })();
  try { await B.cargando; } catch (e) { B.cargando = null; throw e; }
}
async function buscarSemantico(q) {
  q = q.trim(); const caja = $("#res-sem"); if (!q || q.length < 3 || !caja) return;
  if (!B.modelo) caja.innerHTML = `<div class="prog">${t("buscar.cargando")}<i></i></div>`;
  try { await prepararModelo(); } catch (e) { if ($("#res-sem")) $("#res-sem").innerHTML = `<p class="prog">${t("buscar.error")}</p>`; return; }
  if ($("#q").value.trim() !== q) return;
  const v = (await B.modelo(q, { pooling: "mean", normalize: true })).data, d = 384, n = B.emb.length / d, s = new Float32Array(n);
  for (let i = 0; i < n; i++) { let a = 0; const o = i * d; for (let j = 0; j < d; j++) a += B.emb[o + j] * v[j]; s[i] = a / 127; }
  const orden = [...s.keys()].sort((a, b) => s[b] - s[a]), vistos = new Set(), top = [];
  for (const i of orden) { const k = D.notas.h[i] >= 0 ? "h" + D.notas.h[i] : "n" + i; if (vistos.has(k)) continue; vistos.add(k); top.push(i); if (top.length === 8) break; }
  const el = $("#res-sem"); if (!el) return;
  el.innerHTML = `<h3>${t("buscar.ideas")}</h3>` + top.map((i) => { const h = D.notas.h[i];
    return `<a href="${h >= 0 ? rutaH(h) : esc(D.notas.u[i])}"${h >= 0 ? "" : ' target="_blank" rel="noopener"'}><strong>${esc(h >= 0 ? D.historias[h].t : D.notas.t[i])}</strong>
      <span class="meta"><span class="mono" style="color:var(--acento-txt)">${nf(s[i], 2)}</span><span>${esc(medioN(D.notas.m[i]))}</span><span>${fecha(D.notas.f[i])}</span></span></a>`; }).join("");
}

/* =====================================================================
   Idioma, tema, textos fijos
   ===================================================================== */
const temaActual = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
function textosFijos() {
  document.documentElement.lang = S.lang;
  $$("[data-i18n]").forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
  $("#q").placeholder = t("buscar.ph");
  $("#abrir-buscar").setAttribute("aria-label", t("buscar.atajo"));
  $("#pie-act").textContent = t("pie.datos", fecha(D.meta.desde, { day: "numeric", month: "short", year: "numeric" }), fecha(D.meta.hasta, { day: "numeric", month: "short", year: "numeric" }));
  $("#pie-medios").innerHTML = D.meta.medios.map((m) => `<li>${esc(m.n)} <span class="mono">${m.pais}</span></li>`).join("");
  $("#btn-tema").setAttribute("aria-label", temaActual() === "dark" ? t("tema.claro") : t("tema.oscuro"));
}
function pintarTodo() {
  textosFijos(); pintarPortada(); filtrar(); pintarFiltros(); pintarMapa(); pintarFeed(); pintarBanda(); pintarJuego(); pintarProgreso();
  if (!$("#pagina").hidden) rutear();
}

/* =====================================================================
   Eventos
   ===================================================================== */
function eventos() {
  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-tema],[data-dias],[data-lang],[data-mir],[data-ej],[data-j],[data-mm],[data-modo-juego],[data-brief],[data-copiar],[data-brief-copiar],[data-brief-bajar],[data-reiniciar],.opcion,#buscar-res a");
    if (!el) return;
    if (el.matches("#buscar-res a")) return cerrarBuscar();
    if (el.matches(".opcion")) return responderQuiz(el.dataset.v);
    if (el.dataset.tema != null) { const i = +el.dataset.tema; S.temas.has(i) ? S.temas.delete(i) : S.temas.add(i); S.feedN = 13; return actualizar(); }
    if (el.dataset.dias != null) { S.dias = +el.dataset.dias; S.feedN = 13; return actualizar(); }
    if (el.dataset.lang) { S.lang = el.dataset.lang; guardar("rg-lang", S.lang); return pintarTodo(); }
    if (el.dataset.mir != null) { S.mir = +el.dataset.mir; return pintarMiradas(); }
    if (el.dataset.ej) { $("#q").value = el.dataset.ej; return resultadosRapidos(el.dataset.ej); }
    if (el.dataset.modoJuego) { S.modoJuego = el.dataset.modoJuego; return pintarJuego(); }
    if (el.dataset.mm) return responderMM(el.dataset.mm);
    if (el.dataset.brief) { location.hash = el.dataset.brief === "semana" ? "#/briefing" : `#/briefing/${el.dataset.brief}`; return; }
    if (el.hasAttribute("data-copiar")) { try { await navigator.clipboard.writeText(location.href); brindis(`<span>${t("pag.copiado")}</span>`); } catch (e) {} return; }
    if (el.hasAttribute("data-brief-copiar")) { try { await navigator.clipboard.writeText(paginaBriefing.md); brindis(`<span>${t("juego.copiado")}</span>`); P.briefing(); } catch (e) {} return; }
    if (el.hasAttribute("data-brief-bajar")) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([paginaBriefing.md], { type: "text/markdown" }));
      a.download = `briefing-${paginaBriefing.nombre.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}.md`; a.click(); P.briefing(); return; }
    if (el.hasAttribute("data-reiniciar")) { if (confirm(t("prog.reiniciar") + "?")) P.reiniciar(); return; }
    const j = el.dataset.j;
    if (j === "empezar") { nuevaRonda(); pintarJuego("juego"); }
    else if (j === "responder") responderQuiz(+$("#j-rango").value);
    else if (j === "sig") { J.i++; pintarJuego(J.i >= J.ronda.length ? "final" : "juego"); }
    else if (j === "compartir") { const n = J.ok.filter(Boolean).length;
      const txt = S.lang === "es" ? `Saqué ${n}/7 en el juego de Radar Global. ¿Cuánto sabes de lo que (no) cuenta la prensa? ${location.origin}${location.pathname}#/juega`
        : `I scored ${n}/7 on the Radar Global quiz. How much do you know about what the press (doesn't) cover? ${location.origin}${location.pathname}#/juega`;
      try { await navigator.clipboard.writeText(txt); brindis(`<span>${t("juego.copiado")}</span>`); } catch (e) {} }
    else if (j === "mm-empezar" || j === "mm-sig") { parMM(); pintarMM("juego"); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "brief-foco") location.hash = `#/briefing/${S.brief.modo}/${e.target.value}`;
    if (e.target.id === "feed-multi") { S.multi = e.target.checked; S.feedN = 13; pintarFeed(); }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "j-rango") $("#j-out").textContent = nf(+e.target.value, J.ronda[J.i].paso < 1 ? 1 : 0);
    if (e.target.id === "q") resultadosRapidos(e.target.value);
  });
  $("#f-limpiar").addEventListener("click", () => { S.temas.clear(); S.dias = 7; actualizar(); });
  $("#feed-mas").addEventListener("click", () => { S.feedN += 12; pintarFeed(); });
  $("#btn-azar").addEventListener("click", () => { const hs = historiasFiltradas(); if (hs.length) location.hash = rutaH(hs[Math.floor(Math.random() * Math.min(hs.length, 80))]); });
  $("#btn-tema").addEventListener("click", () => { const n = temaActual() === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; guardar("rg-tema", n); pintarMapa(); textosFijos(); if (location.hash.startsWith("#/mi-radar")) paginaMiRadar(); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!leer("rg-tema")) pintarMapa(); });
  $("#abrir-buscar").addEventListener("click", abrirBuscar);
  $("#buscador").addEventListener("click", (e) => { if (e.target.id === "buscador") cerrarBuscar(); });
  $("#buscar-form").addEventListener("submit", (e) => { e.preventDefault(); const a = $("#buscar-res a"); if (a) { a.click(); location.href = a.href; } });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#buscador").hidden) return cerrarBuscar();
    if ((e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); abrirBuscar(); }
  });
  addEventListener("hashchange", rutear);
}

/* =====================================================================
   Arranque
   ===================================================================== */
(async function () {
  if (!["es", "en"].includes(S.lang)) S.lang = "es";
  const [mundo] = await Promise.all([fetch("vendor/countries-110m.json").then((r) => r.json()), cargar()]);
  iniciarMapa(mundo); eventos(); pintarTodo(); P.revisarRacha(); rutear();
})();
