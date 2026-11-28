import { TXT, SIGLA } from "./i18n.js";

/* ============================================================
   Estado y utilidades
   ============================================================ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const reducirMov = matchMedia("(prefers-reduced-motion: reduce)").matches;

const S = {
  lang: leer("rg-lang") || ((navigator.language || "es").toLowerCase().startsWith("en") ? "en" : "es"),
  dias: 7, temas: new Set(), multi: true, feedN: 12,
  briefModo: "tema", briefFoco: null, miradaSel: 0, paisHover: null,
};
let D = {};          // datos
let SEL = [];        // índices de notas que pasan el filtro
let diaN = [];       // fecha de cada nota como número de día

const t = (k, ...a) => { const v = (TXT[S.lang] || TXT.es)[k] ?? TXT.es[k] ?? k; return typeof v === "function" ? v(...a) : v; };
const nf = (n, dec = 0) => new Intl.NumberFormat(S.lang, { maximumFractionDigits: dec, minimumFractionDigits: dec }).format(n);
const dia = (s) => Math.round(Date.parse(s + "T00:00:00Z") / 864e5);
const fecha = (s, o = { day: "numeric", month: "short" }) => new Intl.DateTimeFormat(S.lang, { ...o, timeZone: "UTC" }).format(new Date(s + "T12:00:00Z"));
const paisN = (iso) => (D.paises[iso] && D.paises[iso][S.lang]) || iso;
const temaN = (i, largo = false) => { const x = D.meta.temas[i]; return x ? (largo ? x[S.lang === "es" ? "esL" : "enL"] : x[S.lang]) : ""; };
const medioN = (i) => D.meta.medios[i].n;
const sigla = (i) => SIGLA[medioN(i)] || medioN(i).slice(0, 3).toUpperCase();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const siglas = (ms, max = 6) => `<span class="siglas">${ms.slice(0, max).map((m) => `<span class="sigla" title="${esc(medioN(m))}">${sigla(m)}</span>`).join("")}${ms.length > max ? `<span class="sigla">+${ms.length - max}</span>` : ""}</span>`;
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function aviso(msg) {
  const a = $("#aviso"); a.textContent = msg; a.classList.add("ver");
  clearTimeout(aviso._t); aviso._t = setTimeout(() => a.classList.remove("ver"), 2200);
}
function contar(el, hasta, dec = 0, dur = 1200) {
  if (reducirMov) { el.textContent = nf(hasta, dec); return; }
  const t0 = performance.now();
  const paso = (ahora) => {
    const p = Math.min(1, (ahora - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = nf(hasta * e, dec);
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
const alVer = (el, fn, umbral = 0.3) => {
  if (!("IntersectionObserver" in window)) return fn();
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { fn(); io.disconnect(); } }), { threshold: umbral });
  io.observe(el);
};
const tip = {
  el: null,
  ver(html, ev) {
    this.el ||= $("#tip"); this.el.innerHTML = html; this.el.hidden = false;
    const w = this.el.offsetWidth, h = this.el.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    this.el.style.left = x + "px"; this.el.style.top = y + "px";
  },
  ocultar() { if (this.el) this.el.hidden = true; },
};

/* ============================================================
   Carga
   ============================================================ */
async function cargar() {
  const nombres = ["meta", "notas", "historias", "paises", "analisis", "miradas", "juego"];
  const r = await Promise.all(nombres.map((n) => fetch(`data/${n}.json`).then((x) => x.json())));
  nombres.forEach((n, i) => (D[n] = r[i]));
  diaN = D.notas.f.map(dia);
  D.hasta = dia(D.meta.hasta);
  D.isoDeNum = {};
  for (const [iso, p] of Object.entries(D.paises)) if (p.n > 0) D.isoDeNum[p.n] = iso;
}

/* ============================================================
   Filtros
   ============================================================ */
function filtrar() {
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity;
  const temas = [...S.temas];
  SEL = [];
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue;
    if (temas.length && !D.notas.tm[i].some((x) => temas.includes(x))) continue;
    SEL.push(i);
  }
  $("#f-n").textContent = t("filtro.n", nf(SEL.length));
  $("#f-limpiar").hidden = !(S.temas.size || S.dias !== 7);
}

function pintarFiltros() {
  $$("#f-periodo button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.dias === S.dias)));
  // conteo por tema dentro del periodo
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity;
  const cnt = new Array(D.meta.temas.length).fill(0);
  for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde) D.notas.tm[i].forEach((x) => cnt[x]++);
  $("#f-temas").innerHTML = D.meta.temas.map((_, i) =>
    `<button type="button" class="chip" data-tema="${i}" aria-pressed="${S.temas.has(i)}">${esc(temaN(i))}<i>${nf(cnt[i])}</i></button>`).join("");
}

function actualizar() {
  filtrar(); pintarFiltros(); pintarMapa(); pintarFeed(); pintarBrief();
}

/* ============================================================
   Hoy
   ============================================================ */
function pintarHoy() {
  const h = D.hasta, desde = h - 6;
  const cntP = {}, cntT = new Array(D.meta.temas.length).fill(0);
  let n7 = 0;
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue;
    n7++;
    D.notas.p[i].forEach((p) => (cntP[p] = (cntP[p] || 0) + 1));
    D.notas.tm[i].forEach((x) => cntT[x]++);
  }
  const top3 = Object.entries(cntP).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p]) => `<em>${esc(paisN(p))}</em>`);
  const lista = top3.length === 3 ? `${top3[0]}, ${top3[1]} ${t("hoy.y")} ${top3[2]}` : top3.join(", ");
  $("#hoy-titular").innerHTML = t("hoy.titular", lista);
  const ti = cntT.indexOf(Math.max(...cntT));
  $("#hoy-sub").innerHTML = t("hoy.sub", esc(temaN(ti, true).toLowerCase()), nf(Math.round(100 * cntT[ti] / Math.max(n7, 1))));
  const hoy = new Intl.DateTimeFormat(S.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(D.meta.hasta + "T12:00:00Z"));
  $("#hoy-fecha").innerHTML = `<span>${esc(hoy.charAt(0).toUpperCase() + hoy.slice(1))}</span><span>${D.meta.medios.length} ${S.lang === "es" ? "periódicos" : "newspapers"} · ES / EN</span>`;

  const top = D.historias.map((x, i) => [x, i]).filter(([x]) => dia(x.b) >= desde && x.m.length >= 2).slice(0, 5);
  $("#top-lista").innerHTML = top.map(([x, i]) => `<li><button type="button" class="top__item" data-hist="${i}">
      <span><p class="top__titulo">${esc(x.t)}</p>
      <span class="meta">${siglas(x.m, 5)}<span>${t("top.medios", x.m.length)}</span>${x.p[0] ? `<span>· ${esc(paisN(x.p[0]))}</span>` : ""}</span></span>
    </button></li>`).join("");

  const paises = new Set(); D.notas.p.forEach((ps) => ps.forEach((p) => paises.add(p)));
  const c = { "#c-notas": D.meta.n_notas, "#c-medios": D.meta.medios.length, "#c-paises": paises.size };
  for (const [s, v] of Object.entries(c)) { const el = $(s); if (pintarHoy.hecho) el.textContent = nf(v); else contar(el, v); }
  pintarHoy.hecho = true;
}

/* ============================================================
   Mapa
   ============================================================ */
const M = {};
function iniciarMapa(mundo) {
  const svg = d3.select("#mapa-svg");
  const W = 960, H = 470;
  svg.attr("viewBox", `0 0 ${W} ${H}`);
  const geo = topojson.feature(mundo, mundo.objects.countries);
  geo.features = geo.features.filter((f) => f.id !== "010"); // sin Antártida
  M.proj = d3.geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
  M.path = d3.geoPath(M.proj);
  svg.append("path").attr("class", "esfera").attr("d", M.path({ type: "Sphere" }));
  svg.append("path").attr("class", "graticula").attr("d", M.path(d3.geoGraticule10()));
  M.paises = svg.append("g").selectAll("path").data(geo.features).join("path")
    .attr("class", "pais").attr("d", M.path)
    .on("mousemove", (ev, f) => {
      const iso = D.isoDeNum[+f.id]; if (!iso) return;
      const n = M.cnt[iso] || 0;
      tip.ver(`<b>${esc(paisN(iso))}</b><span>${n ? t("mapa.notas", nf(n)) : t("mapa.cero")}${M.tema[iso] != null ? " · " + esc(temaN(M.tema[iso])) : ""}</span>`, ev);
      resaltar(iso);
    })
    .on("mouseleave", () => { tip.ocultar(); resaltar(null); })
    .on("click", (ev, f) => { const iso = D.isoDeNum[+f.id]; if (iso && M.cnt[iso]) abrirPais(iso); });
}
function resaltar(iso) {
  S.paisHover = iso;
  $(".mapa__grid").classList.toggle("hover", !!iso);
  M.paises?.classed("activo", (f) => D.isoDeNum[+f.id] === iso);
  $$("#ranking button").forEach((b) => b.classList.toggle("activo", b.dataset.pais === iso));
}
function pintarMapa() {
  if (!M.paises) return;
  M.cnt = {}; const temasP = {};
  for (const i of SEL) for (const p of D.notas.p[i]) {
    M.cnt[p] = (M.cnt[p] || 0) + 1;
    const tp = (temasP[p] ||= {}); D.notas.tm[i].forEach((x) => (tp[x] = (tp[x] || 0) + 1));
  }
  M.tema = {};
  for (const [p, tp] of Object.entries(temasP)) { const e = Object.entries(tp).sort((a, b) => b[1] - a[1])[0]; if (e) M.tema[p] = +e[0]; }
  const max = Math.max(1, ...Object.values(M.cnt));
  const color = d3.scaleSequentialLog([1, max], d3.interpolateLab(css("--mapa-a"), css("--mapa-b")));
  const cero = css("--mapa-0");
  M.paises.attr("fill", (f) => { const n = M.cnt[D.isoDeNum[+f.id]]; return n ? color(n) : cero; });
  $("#mapa-leyenda").innerHTML = `<span class="mono">1</span><span class="barra" style="background:linear-gradient(90deg,${color(1)},${color(Math.sqrt(max))},${color(max)})"></span><span class="mono">${nf(max)} ${t("mapa.leyenda")}</span><span class="cero">${t("mapa.cero")}</span>`;
  const rk = Object.entries(M.cnt).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $("#ranking").innerHTML = rk.map(([p, n]) => `<li><button type="button" data-pais="${p}">
     <span class="nombre">${esc(paisN(p))}</span><span class="valor">${nf(n)}</span>
     <span class="barra"><i style="transform:scaleX(${n / max})"></i></span></button></li>`).join("");
}

/* ============================================================
   Feed de historias
   ============================================================ */
function historiasFiltradas() {
  const set = new Set(SEL), vistos = new Set(), out = [];
  for (let k = 0; k < D.historias.length; k++) {
    const h = D.historias[k];
    if (S.multi && h.m.length < 2) continue;
    if (h.n.some((i) => set.has(i)) && !vistos.has(k)) { vistos.add(k); out.push(k); }
  }
  return out;
}
function tarjeta(k, grande = false) {
  const h = D.historias[k];
  const f = h.a === h.b ? fecha(h.a) : `${fecha(h.a)} – ${fecha(h.b)}`;
  return `<button type="button" class="tarjeta${grande ? " tarjeta--grande" : ""}" data-hist="${k}">
    ${h.tm.length ? `<span class="tema">${esc(temaN(h.tm[0]))}</span>` : ""}
    <h3>${esc(h.t)}</h3>${h.s ? `<p>${esc(h.s)}</p>` : ""}
    <span class="meta">${siglas(h.m, 5)}<span>${f}</span>${h.p[0] ? `<span>· ${h.p.slice(0, 2).map(paisN).map(esc).join(", ")}</span>` : ""}</span></button>`;
}
function pintarFeed() {
  const hs = historiasFiltradas();
  const feed = $("#feed");
  if (!hs.length) { feed.innerHTML = `<p class="vacio">${t("feed.vacio")}</p>`; $("#feed-mas").hidden = true; return; }
  feed.innerHTML = hs.slice(0, S.feedN).map((k, j) => tarjeta(k, j === 0)).join("");
  $("#feed-mas").hidden = hs.length <= S.feedN;
}

/* ============================================================
   Cajón: historia y país
   ============================================================ */
let focoPrevio = null;
function abrirCajon(html) {
  focoPrevio = document.activeElement;
  $("#cajon-in").innerHTML = html;
  $("#cajon").hidden = false; $("#velo").hidden = false;
  $("#cajon").scrollTop = 0;
  document.body.style.overflow = "hidden";
  $("#cajon-cerrar").focus();
}
function cerrarCajon() {
  $("#cajon").hidden = true; $("#velo").hidden = true; document.body.style.overflow = "";
  focoPrevio?.focus?.();
}
function abrirHistoria(k) {
  const h = D.historias[k];
  const notas = [...h.n].sort((a, b) => D.notas.m[a] - D.notas.m[b] || diaN[a] - diaN[b]);
  const vistas = new Set();
  const filas = notas.filter((i) => { const key = D.notas.m[i] + "|" + D.notas.t[i]; if (vistas.has(key)) return false; vistas.add(key); return true; });
  const f = h.a === h.b ? fecha(h.a, { day: "numeric", month: "long" }) : `${fecha(h.a)} – ${fecha(h.b, { day: "numeric", month: "long" })}`;
  abrirCajon(`
    <p class="kicker">${h.tm.map((x) => esc(temaN(x))).join(" · ") || "&nbsp;"}</p>
    <h2 id="cajon-t">${esc(h.t)}</h2>
    <p class="meta">${siglas(h.m, 10)}<span>${f}</span></p>
    ${h.s ? `<h3>${t("drawer.resumen")}</h3><p class="resumen">${esc(h.s)}</p>` : ""}
    <h3>${t("drawer.como")}</h3>
    <ul class="lista-notas">${filas.map((i) => `<li><span class="sigla" title="${esc(medioN(D.notas.m[i]))}">${sigla(D.notas.m[i])}</span>
      <span><a href="${esc(D.notas.u[i])}" target="_blank" rel="noopener">${esc(D.notas.t[i])}</a>${D.notas.r[i] ? `<span class="r" title="${esc(t("reconst"))}">ⓡ</span>` : ""}
      <span class="f">${esc(medioN(D.notas.m[i]))} · ${fecha(D.notas.f[i])}</span></span></li>`).join("")}</ul>
    ${h.p.length ? `<h3>${t("drawer.paises")}</h3><div class="etiquetas">${h.p.map((p) => `<button type="button" class="etiqueta" data-pais="${p}">${esc(paisN(p))}</button>`).join("")}</div>` : ""}
  `);
}
function abrirPais(iso) {
  const idx = SEL.filter((i) => D.notas.p[i].includes(iso));
  const cntT = {}, cntM = {};
  idx.forEach((i) => { D.notas.tm[i].forEach((x) => (cntT[x] = (cntT[x] || 0) + 1)); cntM[D.notas.m[i]] = (cntM[D.notas.m[i]] || 0) + 1; });
  const tt = Object.entries(cntT).sort((a, b) => b[1] - a[1]).slice(0, 6), maxT = tt[0]?.[1] || 1;
  const mm = Object.entries(cntM).sort((a, b) => b[1] - a[1]).slice(0, 6), maxM = mm[0]?.[1] || 1;
  const set = new Set(idx), hs = [];
  for (let k = 0; k < D.historias.length && hs.length < 8; k++) if (D.historias[k].n.some((i) => set.has(i))) hs.push(k);
  const reg = D.paises[iso]?.r >= 0 ? D.meta.regiones[D.paises[iso].r][S.lang] : "";
  abrirCajon(`
    <p class="kicker">${esc(reg)}</p>
    <h2 id="cajon-t">${esc(paisN(iso))}</h2>
    <p><span class="grande">${nf(idx.length)}</span> <span class="meta">${t("drawer.notas")}</span></p>
    <h3>${t("drawer.temas")}</h3>
    <div class="barras-h">${tt.map(([x, n]) => `<div><span>${esc(temaN(+x))}</span><i style="width:${100 * n / maxT}%"></i><span>${nf(n)}</span></div>`).join("")}</div>
    <h3>${t("drawer.medios")}</h3>
    <div class="barras-h">${mm.map(([m, n]) => `<div><span>${esc(medioN(+m))}</span><i style="width:${100 * n / maxM}%;background:var(--serie-2)"></i><span>${nf(n)}</span></div>`).join("")}</div>
    <h3>${t("drawer.historias")}</h3>
    <ul class="lista-notas">${hs.map((k) => { const h = D.historias[k]; return `<li>${siglas(h.m, 1)}<span><a href="#" data-hist="${k}">${esc(h.t)}</a>
      <span class="f">${t("top.medios", h.m.length)} · ${fecha(h.b)}</span></span></li>`; }).join("")}</ul>
  `);
}

/* ============================================================
   Lo que no vemos
   ============================================================ */
function pintarInvisible() {
  const A = D.analisis, c = A.cifras;
  $("#inv-bajada").textContent = t("inv.bajada", nf(c.n_notas));
  const ratio = c.nigeria_pob / c.israel_pob;
  const f2 = S.lang === "es"
    ? `${nf(ratio, 0)} veces más habitantes, ${nf(c.israel_notas / Math.max(c.nigeria_notas, 1), 0)} veces menos notas.`
    : `${nf(ratio, 0)} times the population, ${nf(c.israel_notas / Math.max(c.nigeria_notas, 1), 0)} times fewer stories.`;
  $("#hechos").innerHTML = `
    <div class="hecho"><div class="hecho__n"><span data-n="${c.europa_por_africa}" data-d="1">0</span><small>×</small></div><p>${t("inv.f1")}</p></div>
    <div class="hecho"><div class="hecho__vs">
      <div><div class="hecho__n" data-n="${c.nigeria_notas}">0</div><div class="lbl"><b>${t("inv.f2a")}</b>${nf(c.nigeria_pob / 1e6)} ${t("inv.hab")}</div></div>
      <div><div class="hecho__n" style="color:var(--tinta)" data-n="${c.israel_notas}">0</div><div class="lbl"><b>${t("inv.f2b")}</b>${nf(c.israel_pob / 1e6)} ${t("inv.hab")}</div></div>
    </div><p>${f2}</p></div>
    <div class="hecho"><div class="hecho__n"><span data-n="${c.asia_sur_notas}" data-d="1">0</span><small>%</small></div><p>${t("inv.f3", nf(c.asia_sur_pob, 0), nf(c.asia_sur_notas, 1))}</p></div>`;
  const anim = () => $$("#hechos [data-n]").forEach((el) => contar(el, +el.dataset.n, +(el.dataset.d || 0), 1600));
  if (pintarInvisible.hecho) $$("#hechos [data-n]").forEach((el) => (el.textContent = nf(+el.dataset.n, +(el.dataset.d || 0))));
  else alVer($("#hechos"), anim);

  $("#pesas-ley").innerHTML = `<span><i style="background:var(--serie-1)"></i>${t("inv.notas")}</span><span><i style="background:var(--serie-2)"></i>${t("inv.pob")}</span>`;
  const max = Math.max(...A.regiones.map((r) => Math.max(r.notas, r.pob))) * 1.05;
  $("#pesas").innerHTML = A.regiones.map((r, j) => {
    const a = Math.min(r.notas, r.pob), b = Math.max(r.notas, r.pob);
    return `<div class="pesa${r.indice < 1 ? " baja" : ""}" data-j="${j}">
      <span class="pesa__nombre">${esc(r[S.lang])}</span>
      <span class="pesa__pista">
        <span class="pesa__linea" data-l="${100 * a / max}" data-w="${100 * (b - a) / max}" style="left:0;width:0"></span>
        <span class="pesa__punto" data-x="${100 * r.pob / max}" style="left:0;background:var(--serie-2)"></span>
        <span class="pesa__punto" data-x="${100 * r.notas / max}" style="left:0;background:var(--serie-1)"></span>
      </span>
      <span class="pesa__dato"><b>${nf(r.notas, 1)}%</b> / ${nf(r.pob, 1)}%</span></div>`;
  }).join("");
  const mover = () => {
    $$("#pesas .pesa__punto").forEach((p) => (p.style.left = p.dataset.x + "%"));
    $$("#pesas .pesa__linea").forEach((l) => { l.style.left = l.dataset.l + "%"; l.style.width = l.dataset.w + "%"; });
  };
  if (pintarInvisible.hecho) requestAnimationFrame(mover); else alVer($("#pesas"), () => requestAnimationFrame(mover), 0.2);
  $$("#pesas .pesa").forEach((el) => {
    const r = A.regiones[+el.dataset.j];
    el.addEventListener("mousemove", (ev) => tip.ver(`<b>${esc(r[S.lang])}</b><span>${t("inv.notas")}: ${nf(r.notas, 1)} · ${t("inv.pob")}: ${nf(r.pob, 1)}</span>`, ev));
    el.addEventListener("mouseleave", () => tip.ocultar());
  });
  pintarInvisible.hecho = true;
}

/* ============================================================
   Termómetro
   ============================================================ */
function pintarTermo() {
  const T = D.analisis.termo, sem = T.semanas;
  const orden = D.analisis.temas.map((x) => x.i);
  $("#termo").innerHTML = orden.map((i) => {
    const s = T.series[i] || [], ult = s[s.length - 1] ?? 0, d = ult - (s[0] ?? 0);
    return `<div class="mini" data-i="${i}"><h3>${esc(temaN(i, true))}</h3>
      <span class="valor">${nf(ult, 1)}%</span><span class="delta${d > 0.05 ? " sube" : ""}">${d > 0 ? "▲" : d < 0 ? "▼" : "•"} ${nf(Math.abs(d), 1)} ${t("termo.pp")}</span>
      <svg viewBox="0 0 200 60" preserveAspectRatio="none"></svg></div>`;
  }).join("");
  const maxG = Math.max(...Object.values(T.series).flat());
  $$("#termo .mini").forEach((el) => {
    const s = T.series[el.dataset.i] || [];
    const x = d3.scaleLinear([0, s.length - 1], [2, 198]), y = d3.scaleLinear([0, maxG], [58, 4]);
    const svg = d3.select(el).select("svg");
    svg.append("path").attr("class", "area").attr("d", d3.area().x((_, j) => x(j)).y0(58).y1((v) => y(v)).curve(d3.curveMonotoneX)(s));
    const ln = svg.append("path").attr("class", "linea").attr("d", d3.line().x((_, j) => x(j)).y((v) => y(v)).curve(d3.curveMonotoneX)(s));
    if (!reducirMov) { const L = ln.node().getTotalLength(); ln.attr("stroke-dasharray", L).attr("stroke-dashoffset", L); alVer(el, () => ln.transition().duration(1100).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0)); }
    const guia = svg.append("line").attr("class", "guia").attr("y1", 0).attr("y2", 60).style("opacity", 0);
    const pto = svg.append("circle").attr("class", "marca-p").attr("r", 3.5).style("opacity", 0);
    svg.on("mousemove", (ev) => {
      const [mx] = d3.pointer(ev), j = Math.max(0, Math.min(s.length - 1, Math.round(x.invert(mx))));
      guia.attr("x1", x(j)).attr("x2", x(j)).style("opacity", 1);
      pto.attr("cx", x(j)).attr("cy", y(s[j])).style("opacity", 1);
      tip.ver(`<b>${nf(s[j], 1)}%</b><span>${t("termo.sem")} ${fecha(sem[j])}</span>`, ev);
    }).on("mouseleave", () => { guia.style("opacity", 0); pto.style("opacity", 0); tip.ocultar(); });
  });
}

/* ============================================================
   Miradas
   ============================================================ */
function pintarMiradas() {
  const L = D.miradas;
  $("#mir-pestanas").innerHTML = L.map((m, j) => `<button type="button" class="pestana" role="tab" aria-selected="${j === S.miradaSel}" data-mir="${j}">
      <b>${fecha(m.fecha)} · ${m.filas.length} ${S.lang === "es" ? "medios" : "outlets"}</b>${esc(D.historias[m.h].t.length > 80 ? D.historias[m.h].t.slice(0, 78) + "…" : D.historias[m.h].t)}</button>`).join("");
  const m = L[S.miradaSel];
  const nota = m[S.lang];
  $("#mir-panel").innerHTML = `${nota ? `<p class="miradas__nota">${esc(nota)}</p>` : ""}
    <div class="titulares">${m.filas.map((f, j) => {
      const med = D.meta.medios[f.m], sub = S.lang === "es" ? f.nes : f.nen;
      return `<a class="titular" href="${esc(f.u)}" target="_blank" rel="noopener" style="animation-delay:${j * 60}ms">
        <span class="titular__medio">${esc(med.n)}<span>${med.pais}</span></span>
        <q>${esc(f.t)}</q>
        ${sub ? `<span class="subraya">${t("mir.subraya")}: <b>${esc(sub)}</b></span>` : f.r ? `<span class="subraya">ⓡ ${t("mir.reconst")}</span>` : ""}</a>`;
    }).join("")}</div>`;
}

/* ============================================================
   Juego
   ============================================================ */
const J = { ronda: [], i: 0, ok: [], respondida: false };
function mezclar(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function nuevaRonda() {
  const Q = D.juego;
  const por = (tp) => mezclar(Q.filter((q) => q.tipo === tp));
  J.ronda = mezclar([...por("titular").slice(0, 3), ...por("pais").slice(0, 2), ...por("cifra").slice(0, 2)]);
  J.i = 0; J.ok = []; J.respondida = false;
}
function pintarJuego(estado = "inicio") {
  const caja = $("#juego-caja");
  if (estado === "inicio") {
    caja.innerHTML = `<div class="juego__final"><div class="n">7<small> ${S.lang === "es" ? "preguntas" : "questions"}</small></div>
      <p>${S.lang === "es" ? "Titulares, países y cifras." : "Headlines, countries and numbers."}</p>
      <button class="btn" type="button" id="j-empezar">${t("juego.empezar")}</button></div>`;
    return;
  }
  if (estado === "final") {
    const n = J.ok.filter(Boolean).length;
    const msg = t("juego.msg")[Math.min(3, Math.floor(n / 7 * 4))];
    caja.innerHTML = `<div class="juego__final estallido"><div class="n">${n}<small>/7</small></div><p>${esc(msg)}</p>
      <div class="juego__acc" style="justify-content:center"><button class="btn btn--linea" type="button" id="j-compartir">${t("juego.compartir")}</button>
      <button class="btn" type="button" id="j-otra">${t("juego.otra")}</button></div></div>`;
    return;
  }
  const q = J.ronda[J.i];
  const barra = J.ronda.map((_, j) => `<i class="${j < J.i ? (J.ok[j] ? "ok" : "no") : j === J.i ? "ahora" : ""}"></i>`).join("");
  let cuerpo = "";
  if (q.tipo === "titular") {
    cuerpo = `<p class="juego__q">${t("juego.q.titular")}</p><p class="juego__enunciado"><q>${esc(q.t)}</q></p>
      <div class="opciones">${mezclar(q.op).map((m) => `<button type="button" class="opcion" data-v="${m}">${esc(medioN(m))}<small>${D.meta.medios[m].pais}</small></button>`).join("")}</div>`;
  } else if (q.tipo === "pais") {
    const ops = mezclar([["a", q.a, q.pa, q.na], ["b", q.b, q.pb, q.nb]]);
    cuerpo = `<p class="juego__q">${t("juego.q.pais")}</p><p class="juego__enunciado">${esc(paisN(q.a))} vs. ${esc(paisN(q.b))}</p>
      <div class="opciones">${ops.map(([k, iso, pob, n]) => `<button type="button" class="opcion" data-v="${k}" data-n="${n}">
        ${esc(paisN(iso))}<small>${nf(pob / 1e6, pob < 2e7 ? 1 : 0)} M ${t("juego.pob")}</small><span class="barra" data-w="${n}"></span><small class="cuenta"></small></button>`).join("")}</div>`;
  } else {
    const ini = Math.round((q.min + (q.max - q.min) / 2) / q.paso) * q.paso;
    cuerpo = `<p class="juego__q">${S.lang === "es" ? "Adivina la cifra" : "Guess the number"}</p><p class="juego__enunciado">${t("juego.q.cifra." + q.clave)}</p>
      <div class="deslizador"><output id="j-out">${nf(ini, q.paso < 1 ? 1 : 0)}</output>
      <input type="range" id="j-rango" min="${q.min}" max="${q.max}" step="${q.paso}" value="${ini}" aria-label="valor">
      <div class="escala"><span>${q.min}</span><span>${q.max}</span></div></div>
      <div class="juego__acc" style="justify-content:flex-start;padding-top:0"><button class="btn" type="button" id="j-responder">${t("juego.responder")}</button></div>`;
  }
  caja.innerHTML = `<div class="juego__barra">${barra}</div>${cuerpo}<div class="juego__fb" id="j-fb" aria-live="polite"></div>
    <div class="juego__acc"><button class="btn" type="button" id="j-sig" hidden>${J.i === J.ronda.length - 1 ? t("juego.fin") : t("juego.sig")}</button></div>`;
  J.respondida = false;
}
function responderJuego(valor) {
  if (J.respondida) return;
  J.respondida = true;
  const q = J.ronda[J.i]; let ok = false, fb = "";
  if (q.tipo === "titular") {
    ok = +valor === q.ok;
    $$(".opcion").forEach((b) => { b.disabled = true; if (+b.dataset.v === q.ok) b.classList.add("ok"); else if (b.dataset.v === String(valor)) b.classList.add("no"); });
    fb = `<b>${ok ? t("juego.bien") : t("juego.mal")}</b>${t("juego.era", esc(medioN(q.ok)))}`;
  } else if (q.tipo === "pais") {
    const gana = q.na >= q.nb ? "a" : "b"; ok = valor === gana;
    const mx = Math.max(q.na, q.nb, 1);
    $$(".opcion").forEach((b) => {
      b.disabled = true; if (b.dataset.v === gana) b.classList.add("ok"); else if (b.dataset.v === valor) b.classList.add("no");
      b.querySelector(".barra").style.width = (100 * +b.dataset.n / mx) + "%";
      b.querySelector(".cuenta").textContent = t("mapa.notas", nf(+b.dataset.n));
    });
    fb = `<b>${ok ? t("juego.bien") : t("juego.mal")}</b>${esc(paisN(q.a))}: ${nf(q.na)} · ${esc(paisN(q.b))}: ${nf(q.nb)}`;
  } else {
    const v = +$("#j-rango").value, err = Math.abs(v - q.v), tol = Math.max(q.v * 0.25, q.paso);
    ok = err <= tol;
    $("#j-rango").disabled = true; $("#j-responder").disabled = true;
    fb = `<b>${err <= q.paso ? t("juego.bien") : ok ? t("juego.cerca") : t("juego.lejos")}</b>${t("juego.era", nf(q.v, 1) + (q.clave === "europa_por_africa" ? "×" : "%"))}`;
  }
  J.ok[J.i] = ok;
  $("#j-fb").innerHTML = fb;
  $("#j-sig").hidden = false; $("#j-sig").focus();
  if (ok) $("#juego-caja").classList.add("estallido"), setTimeout(() => $("#juego-caja").classList.remove("estallido"), 500);
}

/* ============================================================
   Búsqueda por significado (modelo en el navegador)
   ============================================================ */
const B = { modelo: null, emb: null, cargando: null };
async function prepararBuscador() {
  if (B.modelo && B.emb) return;
  if (B.cargando) return B.cargando;
  const prog = $("#buscar-progreso"); prog.hidden = false; prog.querySelector("span").textContent = t("buscar.cargando");
  const barra = prog.querySelector("i");
  B.cargando = (async () => {
    const [{ pipeline, env }, buf] = await Promise.all([
      import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1"),
      fetch("data/emb.bin").then((r) => r.arrayBuffer()),
    ]);
    env.allowLocalModels = false;
    B.emb = new Int8Array(buf);
    const vistos = {};
    B.modelo = await pipeline("feature-extraction", "Xenova/paraphrase-multilingual-MiniLM-L12-v2", {
      dtype: "q8",
      progress_callback: (p) => {
        if (p.status === "progress" && p.total) { vistos[p.file] = [p.loaded, p.total];
          const [a, b] = Object.values(vistos).reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
          barra.style.setProperty("--p", Math.round(100 * a / b) + "%"); }
      },
    });
    prog.hidden = true;
  })();
  try { await B.cargando; } catch (e) { prog.querySelector("span").textContent = t("buscar.error"); B.cargando = null; throw e; }
}
async function buscar(q) {
  q = q.trim(); if (!q) return;
  const ol = $("#resultados"); ol.innerHTML = "";
  try { await prepararBuscador(); } catch (e) { return; }
  const out = await B.modelo(q, { pooling: "mean", normalize: true });
  const v = out.data, d = 384, n = B.emb.length / d, puntos = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * d; for (let j = 0; j < d; j++) s += B.emb[o + j] * v[j]; puntos[i] = s / 127; }
  const orden = [...puntos.keys()].sort((a, b) => puntos[b] - puntos[a]);
  const vistos = new Set(), top = [];
  for (const i of orden) { const k = D.notas.t[i].toLowerCase(); if (vistos.has(k)) continue; vistos.add(k); top.push(i); if (top.length === 15) break; }
  ol.innerHTML = top.length ? top.map((i, j) => `<li style="animation-delay:${j * 30}ms"><span class="sim">${nf(puntos[i], 2)}</span><span>
      <a href="${esc(D.notas.u[i])}" target="_blank" rel="noopener">${esc(D.notas.t[i])}</a>
      <span class="meta"><span>${esc(medioN(D.notas.m[i]))}</span><span>${fecha(D.notas.f[i])}</span>${D.notas.tm[i][0] != null ? `<span>· ${esc(temaN(D.notas.tm[i][0]))}</span>` : ""}</span></span></li>`).join("")
    : `<li>${t("buscar.sin")}</li>`;
}

/* ============================================================
   Briefing
   ============================================================ */
function opcionesBrief() {
  const sel = $("#brief-foco");
  if (S.briefModo === "tema") {
    sel.innerHTML = D.meta.temas.map((_, i) => `<option value="${i}">${esc(temaN(i, true))}</option>`).join("");
    if (S.briefFoco == null || isNaN(+S.briefFoco)) S.briefFoco = "0";
  } else {
    const cnt = {}; D.notas.p.forEach((ps) => ps.forEach((p) => (cnt[p] = (cnt[p] || 0) + 1)));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([p]) => p).sort((a, b) => paisN(a).localeCompare(paisN(b), S.lang));
    sel.innerHTML = top.map((p) => `<option value="${p}">${esc(paisN(p))}</option>`).join("");
    if (!top.includes(S.briefFoco)) S.briefFoco = "USA";
  }
  sel.value = S.briefFoco;
  $$("#brief-modo button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === S.briefModo)));
}
function pintarBrief() {
  if (!D.meta) return;
  const dias = S.dias || 30, desde = D.hasta - dias + 1;
  const esTema = S.briefModo === "tema", foco = esTema ? +S.briefFoco : S.briefFoco;
  const idx = []; for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde && (esTema ? D.notas.tm[i].includes(foco) : D.notas.p[i].includes(foco))) idx.push(i);
  const nombre = esTema ? temaN(foco, true) : paisN(foco);
  const cnt = {};
  idx.forEach((i) => (esTema ? D.notas.p[i] : D.notas.tm[i]).forEach((x) => (cnt[x] = (cnt[x] || 0) + 1)));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([x, n]) => `${esTema ? paisN(x) : temaN(+x, true)} (${n})`);
  const set = new Set(idx), hs = [];
  for (let k = 0; k < D.historias.length && hs.length < 3; k++) { const h = D.historias[k]; if (h.m.length >= 2 && h.n.some((i) => set.has(i))) hs.push(k); }
  const medios = new Set(idx.map((i) => D.notas.m[i]));
  const rango = `${fecha(D.notas.f[idx[0]] || D.meta.hasta)} – ${fecha(D.meta.hasta)} · ${nf(idx.length)} ${S.lang === "es" ? "notas" : "stories"} · ${medios.size} ${S.lang === "es" ? "medios" : "outlets"}`;
  const md = [`# ${nombre}`, `_${rango}_`, "", `**${esTema ? t("brief.paises") : t("brief.temas")}:** ${top.join(", ")}`, "", `## ${t("brief.historias")}`];
  hs.forEach((k, j) => { const h = D.historias[k]; md.push(`${j + 1}. **${h.t}** (${h.m.map(medioN).join(", ")})`); if (h.s) md.push(`   ${h.s}`);
    md.push("   " + [...new Set(h.n.map((i) => D.notas.m[i]))].slice(0, 3).map((m) => { const i = h.n.find((x) => D.notas.m[x] === m); return `[${medioN(m)}](${D.notas.u[i]})`; }).join(" · ")); });
  md.push("", `## ${t("brief.preguntas")}`, `- ${t("brief.q1", nombre)}`, `- ${t("brief.q2")}`, `- ${t("brief.q3")}`, "", `_${t("brief.aviso")}_`);
  pintarBrief.md = md.join("\n"); pintarBrief.nombre = nombre;
  $("#brief").innerHTML = `<h3>${esc(nombre)}</h3><p class="mono">${esc(rango)}</p>
    <h4>${esTema ? t("brief.paises") : t("brief.temas")}</h4><p>${esc(top.join(" · ")) || "—"}</p>
    <h4>${t("brief.historias")}</h4><ol>${hs.map((k) => { const h = D.historias[k]; return `<li><b><a href="#" data-hist="${k}">${esc(h.t)}</a></b><span>${esc(h.s || h.m.map(medioN).join(", "))}</span></li>`; }).join("") || "<li>—</li>"}</ol>
    <h4>${t("brief.preguntas")}</h4><ul><li>${esc(t("brief.q1", nombre))}</li><li>${t("brief.q2")}</li><li>${t("brief.q3")}</li></ul>
    <p class="aviso-b">${t("brief.aviso")}</p>`;
}

/* ============================================================
   Idioma, tema y textos fijos
   ============================================================ */
function textosFijos() {
  document.documentElement.lang = S.lang;
  $$("[data-i18n]").forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
  $("#q").placeholder = t("buscar.ph");
  $("#ejemplos").innerHTML = `<span>${t("buscar.ej")}</span>` + t("buscar.ejemplos").map((e) => `<button type="button" class="chip" data-ej="${esc(e)}">${esc(e)}</button>`).join("");
  $("#pie-act").textContent = `${t("pie.datos", fecha(D.meta.desde, { day: "numeric", month: "short", year: "numeric" }), fecha(D.meta.hasta, { day: "numeric", month: "short", year: "numeric" }))}`;
  $("#pie-medios").innerHTML = D.meta.medios.map((m) => `<li>${esc(m.n)} <span class="mono">${m.pais}</span></li>`).join("");
  const oscuro = temaActual() === "dark";
  $("#btn-tema").setAttribute("aria-label", oscuro ? t("tema.claro") : t("tema.oscuro"));
}
const temaActual = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
function pintarTodo() {
  textosFijos(); pintarHoy(); filtrar(); pintarFiltros(); pintarMapa(); pintarFeed(); pintarInvisible(); pintarTermo(); pintarMiradas();
  if (J.ronda.length && J.i < J.ronda.length) { /* conserva la partida */ pintarJuego(J.respondida ? "juego" : "juego"); } else pintarJuego("inicio");
  opcionesBrief(); pintarBrief();
}

/* ============================================================
   Eventos
   ============================================================ */
function eventos() {
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-hist],[data-pais],[data-tema],[data-dias],[data-lang],[data-mir],[data-ej],[data-modo],.opcion");
    if (!el) return;
    if (el.matches(".opcion")) return responderJuego(el.dataset.v);
    if (el.dataset.hist != null) { ev.preventDefault(); return abrirHistoria(+el.dataset.hist); }
    if (el.dataset.pais) { ev.preventDefault(); return abrirPais(el.dataset.pais); }
    if (el.dataset.tema != null) { const i = +el.dataset.tema; S.temas.has(i) ? S.temas.delete(i) : S.temas.add(i); S.feedN = 12; return actualizar(); }
    if (el.dataset.dias != null) { S.dias = +el.dataset.dias; S.feedN = 12; return actualizar(); }
    if (el.dataset.lang) { S.lang = el.dataset.lang; guardar("rg-lang", S.lang); return pintarTodo(); }
    if (el.dataset.mir != null) { S.miradaSel = +el.dataset.mir; return pintarMiradas(); }
    if (el.dataset.ej) { $("#q").value = el.dataset.ej; return buscar(el.dataset.ej); }
    if (el.dataset.modo) { S.briefModo = el.dataset.modo; S.briefFoco = null; opcionesBrief(); return pintarBrief(); }
  });
  $("#ranking").addEventListener("mouseover", (ev) => { const b = ev.target.closest("[data-pais]"); if (b) resaltar(b.dataset.pais); });
  $("#ranking").addEventListener("mouseleave", () => resaltar(null));
  $("#f-limpiar").addEventListener("click", () => { S.temas.clear(); S.dias = 7; actualizar(); });
  $("#feed-mas").addEventListener("click", () => { S.feedN += 12; pintarFeed(); });
  $("#feed-multi").addEventListener("change", (e) => { S.multi = e.target.checked; S.feedN = 12; pintarFeed(); });
  $("#btn-sorpresa").addEventListener("click", () => { const hs = historiasFiltradas(); if (hs.length) abrirHistoria(hs[Math.floor(Math.random() * Math.min(hs.length, 60))]); });
  $("#btn-tema").addEventListener("click", () => {
    const nuevo = temaActual() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nuevo; guardar("rg-tema", nuevo);
    pintarMapa(); textosFijos();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!leer("rg-tema")) pintarMapa(); });
  $("#cajon-cerrar").addEventListener("click", cerrarCajon);
  $("#velo").addEventListener("click", cerrarCajon);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#cajon").hidden) cerrarCajon();
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("#q").focus(); $("#buscar").scrollIntoView(); }
  });
  $("#buscador").addEventListener("submit", (e) => { e.preventDefault(); buscar($("#q").value); });
  $("#q").addEventListener("focus", () => prepararBuscador().catch(() => {}), { once: true });
  $("#brief-foco").addEventListener("change", (e) => { S.briefFoco = e.target.value; pintarBrief(); });
  $("#brief-copiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(pintarBrief.md); aviso(t("juego.copiado")); } catch (e) {} });
  $("#brief-bajar").addEventListener("click", () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([pintarBrief.md], { type: "text/markdown" }));
    a.download = `briefing-${pintarBrief.nombre.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}.md`; a.click();
  });
  $("#juego-caja").addEventListener("click", async (e) => {
    const id = e.target.id;
    if (id === "j-empezar" || id === "j-otra") { nuevaRonda(); pintarJuego("juego"); }
    else if (id === "j-responder") responderJuego(+$("#j-rango").value);
    else if (id === "j-sig") { J.i++; J.i >= J.ronda.length ? pintarJuego("final") : pintarJuego("juego"); }
    else if (id === "j-compartir") {
      const n = J.ok.filter(Boolean).length;
      const txt = S.lang === "es" ? `Saqué ${n}/7 en el juego de Radar Global: ¿cuánto sabes de lo que (no) cuenta la prensa? ${location.href.split("#")[0]}#juego`
        : `I scored ${n}/7 on the Radar Global quiz: how much do you know about what the press (doesn't) cover? ${location.href.split("#")[0]}#juego`;
      try { await navigator.clipboard.writeText(txt); aviso(t("juego.copiado")); } catch (err) {}
    }
  });
  $("#juego-caja").addEventListener("input", (e) => { if (e.target.id === "j-rango") { const q = J.ronda[J.i]; $("#j-out").textContent = nf(+e.target.value, q.paso < 1 ? 1 : 0); } });
  // sección activa en la navegación
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) $$(".nav a").forEach((a) => a.classList.toggle("activo", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["hoy", "mapa", "invisible", "miradas", "juego", "buscar"].forEach((id) => io.observe(document.getElementById(id)));
}

/* ============================================================
   Arranque
   ============================================================ */
(async function () {
  if (!["es", "en"].includes(S.lang)) S.lang = "es";
  const [mundo] = await Promise.all([fetch("vendor/countries-110m.json").then((r) => r.json()), cargar()]);
  iniciarMapa(mundo);
  eventos();
  pintarTodo();
  if (location.hash === "#juego") { nuevaRonda(); pintarJuego("juego"); }
})();
