import { TXT, SIGLA } from "./i18n.js";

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
  dias: 7, temas: new Set(), region: -1, pais: null, multi: true, feedN: 13, mir: 0, modoJuego: "quiz",
  brief: { modo: "semana", foco: null },
};
let D = {}, SEL = [], diaN = [];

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
// traducción: l = idioma original (0 es, 1 en); tt = traducción al otro idioma
const usaTrad = (l, tt) => !!tt && ((l === 1) !== (S.lang === "en"));
const titN = (i) => (usaTrad(D.notas.l?.[i], D.notas.tt?.[i]) ? D.notas.tt[i] : D.notas.t[i]);
const titH = (k) => { const h = D.historias[k]; return usaTrad(h.l, h.tt) ? h.tt : h.t; };
const resH = (k) => { const h = D.historias[k]; return usaTrad(h.sl, h.st) ? h.st : h.s; };
const regionN = (r) => D.meta.regiones[r]?.[S.lang] || "";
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
const pasaLugar = (i) => (S.pais ? D.notas.p[i].includes(S.pais) : S.region < 0 || D.notas.p[i].some((p) => regionDe(p) === S.region));
function filtrar() {
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity, temas = [...S.temas];
  SEL = [];
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue;
    if (temas.length && !D.notas.tm[i].some((x) => temas.includes(x))) continue;
    if (!pasaLugar(i)) continue;
    SEL.push(i);
  }
}
function pintarFiltros() {
  $$("#f-periodo button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.dias === S.dias)));
  const desde = S.dias ? D.hasta - S.dias + 1 : -Infinity, cnt = new Array(D.meta.temas.length).fill(0), cntP = {};
  for (let i = 0; i < diaN.length; i++) {
    if (diaN[i] < desde) continue;
    if (pasaLugar(i)) D.notas.tm[i].forEach((x) => cnt[x]++);
    if (S.region < 0 || D.notas.p[i].some((p) => regionDe(p) === S.region)) D.notas.p[i].forEach((p) => { if (S.region < 0 || regionDe(p) === S.region) cntP[p] = (cntP[p] || 0) + 1; });
  }
  $("#f-temas").innerHTML = D.meta.temas.map((_, i) => `<button type="button" class="chip" data-tema="${i}" aria-pressed="${S.temas.has(i)}">${esc(temaN(i))}<i>${nf(cnt[i])}</i></button>`).join("");
  $("#f-region").innerHTML = `<option value="-1">${t("filtro.region")}</option>` + D.meta.regiones.map((r, j) => `<option value="${j}"${j === S.region ? " selected" : ""}>${esc(r[S.lang])}</option>`).join("");
  const paises = Object.entries(cntP).sort((a, b) => b[1] - a[1]).slice(0, 80).map(([p]) => p);
  if (S.pais && !paises.includes(S.pais)) paises.unshift(S.pais);
  $("#f-pais").innerHTML = `<option value="">${t("filtro.pais")}</option>` + paises.map((p) => `<option value="${p}"${p === S.pais ? " selected" : ""}>${esc(paisN(p))} · ${nf(cntP[p] || 0)}</option>`).join("");
  $("#f-n").textContent = t("filtro.n", nf(SEL.length));
  $("#f-limpiar").hidden = !(S.temas.size || S.dias !== 7 || S.region >= 0 || S.pais);
  const lugar = S.pais ? paisN(S.pais) : S.region >= 0 ? regionN(S.region) : "";
  $("#h-hist").textContent = lugar ? t("feed.de", lugar) : t("feed.titulo");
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
  $("#hoy-kicker").textContent = t("hoy.kicker", D.meta.medios.length, new Set(D.meta.medios.map((m) => m.region)).size);
  $("#titular").innerHTML = t("hoy.titular", lk.length === 3 ? `${lk[0]}, ${lk[1]} ${t("hoy.y")} ${lk[2]}` : lk.join(", "));
  $$("#titular a").forEach((a) => (a.style.textDecoration = "none"));
  const ti = cntT.indexOf(Math.max(...cntT));
  $("#hoy-sub").innerHTML = t("hoy.sub", `<a href="#/tema/${D.meta.temas[ti].id}">${esc(temaN(ti, true).toLowerCase())}</a>`, nf(Math.round(100 * cntT[ti] / Math.max(n7, 1))), nf(n7));
  const hoy = new Intl.DateTimeFormat(S.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(D.meta.hasta + "T12:00:00Z"));
  $("#hoy-fecha").innerHTML = `<span>${esc(hoy.charAt(0).toUpperCase() + hoy.slice(1))}</span><span>${nf(D.meta.n_notas)} ${S.lang === "es" ? "notas" : "stories"} · ${D.meta.medios.length} ${S.lang === "es" ? "periódicos" : "newspapers"}</span>`;
  const top = D.historias.map((h, k) => [h, k]).filter(([h]) => dia(h.b) >= desde && h.m.length >= 2).slice(0, 3);
  $("#top3").innerHTML = top.map(([h, k]) => `<li><a href="${rutaH(k)}"><span>${esc(titH(k))}</span></a></li>`).join("");
}

/* =====================================================================
   Mapa
   ===================================================================== */
const M = { W: 960, H: 500, zoom: "" };
function iniciarMapa(mundo) {
  const geo = topojson.feature(mundo, mundo.objects.countries);
  geo.features = geo.features.filter((f) => f.id !== "010");
  M.geo = geo;
  const svg = d3.select("#mapa-svg"), W = M.W, H = M.H;
  svg.attr("viewBox", `0 0 ${W} ${H}`);
  M.proj = d3.geoNaturalEarth1().fitExtent([[2, 2], [W - 2, H - 2]], { type: "Sphere" });
  M.path = d3.geoPath(M.proj);
  M.g = svg.append("g").attr("class", "mapa-g");
  M.g.append("path").attr("class", "esfera").attr("d", M.path({ type: "Sphere" }));
  M.g.append("path").attr("class", "graticula").attr("d", M.path(d3.geoGraticule10()));
  M.paises = M.g.append("g").selectAll("path").data(geo.features).join("path").attr("class", "pais").attr("d", M.path)
    .on("mousemove", (ev, f) => {
      const iso = D.isoDeNum[+f.id]; if (!iso) return; const n = M.cnt[iso] || 0;
      tip.ver(`<b>${esc(paisN(iso))}</b><span>${nf(n)} ${t("pag.notas")}${M.tema[iso] != null ? " · " + esc(temaN(M.tema[iso])) : ""}</span>`, ev);
      M.paises.classed("activo", (g) => g === f);
    })
    .on("mouseleave", () => { tip.ocultar(); M.paises.classed("activo", false); })
    .on("click", (ev, f) => {
      const iso = D.isoDeNum[+f.id]; if (!iso || !D.totPais[iso]) return;
      tip.ocultar(); S.pais = S.pais === iso ? null : iso; S.feedN = 13; actualizar();
    });
  M.capaEtq = M.g.append("g");
}
function encuadre() {
  // región o país elegido: la cámara se acerca; sin filtro, el mundo entero
  const clave = S.pais ? "p" + S.pais : S.region >= 0 ? "r" + S.region : "";
  if (clave === M.zoom) return M.k || 1;
  M.zoom = clave;
  let feats = [];
  if (S.pais) { const r = regionDe(S.pais); feats = M.geo.features.filter((f) => { const iso = D.isoDeNum[+f.id]; return iso === S.pais || (r >= 0 && regionDe(iso) === r); }); }
  else if (S.region >= 0) feats = M.geo.features.filter((f) => regionDe(D.isoDeNum[+f.id]) === S.region);
  let k = 1, tx = 0, ty = 0;
  if (feats.length) {
    const partes = feats.flatMap((f) => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates.map((c) => ({ type: "Polygon", coordinates: c })) : [f.geometry]))
      .filter((g) => d3.geoArea(g) > 2e-5); // sin islas lejanas que estiren el encuadre
    const [[x0, y0], [x1, y1]] = M.path.bounds({ type: "GeometryCollection", geometries: partes });
    k = Math.max(1, Math.min(7, 0.86 / Math.max((x1 - x0) / M.W, (y1 - y0) / M.H)));
    tx = M.W / 2 - k * (x0 + x1) / 2; ty = M.H / 2 - k * (y0 + y1) / 2;
  }
  M.k = k;
  M.g.transition().duration(sinMov ? 0 : 850).ease(d3.easeCubicInOut).attr("transform", `translate(${tx},${ty}) scale(${k})`);
  $("#mapa-mundo").hidden = !clave;
  return k;
}
function pintarMapa() {
  if (!M.paises) return;
  M.cnt = {}; const tp = {};
  for (const i of SEL) for (const p of D.notas.p[i]) { M.cnt[p] = (M.cnt[p] || 0) + 1; const o = (tp[p] ||= {}); D.notas.tm[i].forEach((x) => (o[x] = (o[x] || 0) + 1)); }
  M.tema = {}; for (const [p, o] of Object.entries(tp)) { const e = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; if (e) M.tema[p] = +e[0]; }
  const enFoco = (iso) => (S.region < 0 && !S.pais) || (S.pais ? regionDe(iso) === regionDe(S.pais) || iso === S.pais : regionDe(iso) === S.region);
  const vals = Object.entries(M.cnt).filter(([p]) => p !== S.pais && enFoco(p)).map(([, n]) => n);
  const max = Math.max(1, ...vals);
  const color = d3.scaleSequentialLog([1, max], d3.interpolateLab(css("--mapa-a"), css("--mapa-b"))).clamp(true), cero = css("--mapa-0");
  M.paises.attr("fill", (f) => { const iso = D.isoDeNum[+f.id], n = M.cnt[iso]; if (iso && iso === S.pais) return css("--acento"); return n && enFoco(iso) ? color(n) : cero; })
    .classed("fuera", (f) => !enFoco(D.isoDeNum[+f.id])).classed("elegido", (f) => D.isoDeNum[+f.id] === S.pais);
  $("#mapa-leyenda").innerHTML = `<span class="mono">1</span><span class="barra" style="background:linear-gradient(90deg,${color(1)},${color(Math.sqrt(max))},${color(max)})"></span><span class="mono">${nf(max)}</span><span class="cero">0</span>`;
  const k = encuadre();
  // etiquetas y pulsos en los 3 países más mencionados del filtro
  const top = Object.entries(M.cnt).filter(([p]) => enFoco(p)).sort((a, b) => b[1] - a[1]).slice(0, S.region >= 0 || S.pais ? 5 : 3).map(([p]) => p);
  const feats = top.map((iso) => [iso, M.geo.features.find((f) => D.isoDeNum[+f.id] === iso)]).filter(([, f]) => f);
  M.capaEtq.selectAll("*").remove();
  feats.forEach(([iso, f]) => {
    let [x, y] = M.path.centroid(f.geometry.type === "MultiPolygon" ? mayorPoligono(f) : f);
    if (iso === "USA" && !S.pais && S.region < 0) { x += 18; y += 12; }
    if (!sinMov) M.capaEtq.append("circle").attr("class", "pulso-mapa").attr("cx", x).attr("cy", y).attr("r", 4 / k).style("stroke-width", 1.5 / k)
      .append("animate").attr("attributeName", "r").attr("values", `${4 / k};${22 / k}`).attr("dur", "2.2s").attr("repeatCount", "indefinite");
    M.capaEtq.select("circle:last-child").append("animate").attr("attributeName", "opacity").attr("values", "0.9;0").attr("dur", "2.2s").attr("repeatCount", "indefinite");
    M.capaEtq.append("text").attr("class", "etq-pais").attr("x", x).attr("y", y - 10 / k).attr("text-anchor", "middle").style("font-size", `${11 / k}px`).style("stroke-width", `${3 / k}px`).text(paisN(iso));
  });
  pintarFicha();
}
function pintarFicha() {
  const el = $("#mapa-ficha");
  if (!S.pais) { el.hidden = true; return; }
  const n = M.cnt[S.pais] || 0, tm = M.tema[S.pais];
  el.hidden = false;
  el.innerHTML = `<p class="kicker">${esc(regionN(regionDe(S.pais)))}</p><h3>${esc(paisN(S.pais))}</h3>
    <p class="mono">${t("mapa.ficha.notas", nf(n))}${tm != null ? ` · ${esc(temaN(tm))}` : ""}</p>
    <div class="ficha__acc"><a class="btn btn--fuerte btn--chico" href="#/pais/${S.pais}">${t("mapa.ficha.ver")}</a>
    <a class="btn btn--linea btn--chico" href="#/briefing/pais/${S.pais}">${t("mapa.ficha.brief")}</a>
    <button type="button" class="enlace" data-quitar-pais>${t("mapa.ficha.quitar")}</button></div>`;
}
function mayorPoligono(f) {
  let mejor = null, area = -1;
  for (const c of f.geometry.coordinates) { const g = { type: "Polygon", coordinates: c }, a = d3.geoArea(g); if (a > area) { area = a; mejor = g; } }
  return mejor;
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
    <h3>${esc(titH(k))}</h3>${h.s && (lider || h.m.length > 2) ? `<p>${esc(resH(k))}</p>` : ""}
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
    return `<button type="button" class="pesa${x.indice < 1 ? " baja" : ""}" data-j="${j}" data-region="${D.meta.regiones.findIndex((r) => r.es === x.es)}"><span class="pesa__nombre">${esc(x[S.lang])}<small>${t("inv.ver")} →</small></span>
      <span class="pesa__pista"><span class="pesa__linea" data-l="${100 * a / max}" data-w="${100 * (b - a) / max}" style="left:0;width:0"></span>
      <span class="pesa__punto" data-x="${100 * x.pob / max}" style="left:0;background:var(--serie-2)"></span>
      <span class="pesa__punto" data-x="${100 * x.notas / max}" style="left:0;background:var(--serie-1)"></span></span>
      <span class="pesa__dato"><b>${nf(x.notas, 1)}%</b> / ${nf(x.pob, 1)}%</span></button>`;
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
    const ht = titH(m.h); return `<button type="button" class="pestana" role="tab" aria-selected="${j === S.mir}" data-mir="${j}"><b>${fecha(m.fecha)} · ${nMedios(m.filas.length)}</b>${esc(ht.length > 78 ? ht.slice(0, 76) + "…" : ht)}</button>`; }).join("");
  const m = L[S.mir];
  $("#mir-panel").innerHTML = `${m[S.lang] ? `<p class="miradas__nota">${esc(m[S.lang])}</p>` : ""}<div class="titulares">${filasTitulares(m.filas)}</div>
    <a class="mir-ver" href="${rutaH(m.h)}">${t("mir.ver")} →</a>`;
}
function filasTitulares(filas) {
  return filas.map((f, j) => { const med = D.meta.medios[f.m], sub = S.lang === "es" ? f.nes : f.nen, tr = usaTrad(f.l, f.tt);
    return `<a class="titular" href="${esc(f.u)}" target="_blank" rel="noopener" style="animation-delay:${j * 50}ms">
      <span class="titular__medio">${esc(med.n)}<span>${med.pais}</span></span><span class="titular__t">${esc(tr ? f.tt : f.t)}${tr ? `<span class="titular__orig" title="${t("trad.aviso")}">${t("trad.original")}: ${esc(f.t)}</span>` : ""}</span>
      ${sub ? `<span class="subraya">${t("mir.subraya")}: <b>${esc(sub)}</b></span>` : f.r ? `<span class="subraya">ⓡ ${t("mir.reconst")}</span>` : ""}</a>`; }).join("");
}

/* =====================================================================
   Aprende jugando: elige un tema, 10 preguntas hechas con las noticias del radar
   ===================================================================== */
const AJ = { tema: null, ronda: [], i: 0, ok: [], resp: false, vistos: [] };
const MM = { a: null, b: null, resp: false };
const azar = (a) => a[Math.floor(Math.random() * a.length)];
const ALIAS = { USA: ["EE. UU.", "EE.UU.", "EEUU", "U.S.", "US", "America"], GBR: ["UK", "Britain", "Reino Unido"], RUS: ["Rusia", "Russia"], PRK: ["North Korea", "Corea del Norte"], KOR: ["South Korea", "Corea del Sur"], COD: ["Congo", "RDC", "DRC"], PSE: ["Gaza", "Palestina", "Palestine"] };
function enmascarar(txt, isos) {
  const nombres = isos.flatMap((p) => [D.paises[p]?.es, D.paises[p]?.en, ...(ALIAS[p] || [])]).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!nombres.length) return txt;
  const re = new RegExp(`(^|[^\\p{L}])(${nombres.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=[^\\p{L}]|$)`, "giu");
  return txt.replace(re, "$1▢▢▢");
}
function poolTema(ti) {
  const armar = (desde) => {
    const notas = [], hs = [];
    for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde && (ti < 0 || D.notas.tm[i].includes(ti))) notas.push(i);
    for (let k = 0; k < D.historias.length; k++) { const h = D.historias[k]; if (h.m.length >= 2 && h.p.length && (ti < 0 || h.tm.includes(ti)) && dia(h.b) >= desde) hs.push(k); }
    return { notas, hs };
  };
  let P = armar(D.hasta - 45);
  if (P.notas.length < 80 || P.hs.length < 12) P = armar(-Infinity);
  const cntP = {}; P.notas.forEach((i) => D.notas.p[i].forEach((p) => (cntP[p] = (cntP[p] || 0) + 1)));
  P.rankP = Object.entries(cntP).filter(([p]) => D.paises[p]).sort((a, b) => b[1] - a[1]);
  P.ti = ti; P.usadosH = new Set(); P.usadosN = new Set();
  return P;
}
const historiaLibre = (P, cond = () => true) => { const c = P.hs.filter((k) => !P.usadosH.has(k) && cond(D.historias[k])); if (!c.length) return null; const k = azar(c.slice(0, 120)); P.usadosH.add(k); return k; };
const temaPregunta = (P) => (P.ti >= 0 ? P.ti : azar([0, 1, 2, 3, 4, 5]));
const GEN = {
  pais(P) {
    const k = historiaLibre(P, (h) => D.paises[h.p[0]]); if (k == null) return null;
    const h = D.historias[k], ok = h.p[0];
    const otros = mezclar(P.rankP.slice(0, 18).map(([p]) => p).filter((p) => !h.p.includes(p))).slice(0, 3);
    if (otros.length < 3) return null;
    return { op: mezclar([ok, ...otros]), ok, k,
      enun: () => `<p class="juego__q">${t("aj.q.pais")}</p><p class="juego__enunciado">“${esc(enmascarar(titH(k), h.p))}”</p>`,
      label: (v) => esc(paisN(v)),
      explica: () => `${t("aj.e.pais", `<b>${esc(paisN(ok))}</b>`, nMedios(h.m.length))}${resH(k) ? `<span class="aj-res">${esc(resH(k))}</span>` : ""}`,
      link: () => ({ href: rutaH(k), txt: t("aj.leer"), titulo: titH(k) }) };
  },
  top(P) {
    if (P.rankP.length < 10 || P.topHecho) return null; P.topHecho = true;
    const ti = P.ti, [ok] = P.rankP[0], otros = mezclar(P.rankP.slice(3, 14)).slice(0, 3).map(([p]) => p);
    const cnt = Object.fromEntries(P.rankP), lista = [ok, ...otros].sort((a, b) => cnt[b] - cnt[a]);
    return { op: mezclar([ok, ...otros]), ok,
      enun: () => `<p class="juego__q">${t("aj.q.top", ti >= 0 ? temaN(ti).toLowerCase() : (S.lang === "es" ? "todos los temas" : "all topics"))}</p>`,
      label: (v) => esc(paisN(v)),
      explica: () => `${t("aj.e.top")}<span class="aj-barras">${lista.map((p) => `<span><b>${esc(paisN(p))}</b><i style="width:${100 * cnt[p] / cnt[ok]}%"></i><em>${nf(cnt[p])}</em></span>`).join("")}</span>`,
      link: () => ({ href: `#/pais/${ok}`, txt: `${t("mapa.ficha.ver")}: ${paisN(ok)}`, titulo: paisN(ok) }) };
  },
  tema(P) {
    const ti = temaPregunta(P);
    const cand = P.notas.filter((i) => D.notas.tm[i].includes(ti) && !P.usadosN.has(i) && !D.notas.r[i]);
    const ajenas = []; for (let i = diaN.length - 1; i >= 0 && ajenas.length < 400; i -= 3) if (D.notas.tm[i].length && !D.notas.tm[i].includes(ti) && !D.notas.r[i]) ajenas.push(i);
    if (!cand.length || ajenas.length < 3) return null;
    const ok = azar(cand); P.usadosN.add(ok);
    const otros = []; for (const i of mezclar(ajenas)) { if (otros.every((j) => D.notas.tm[j][0] !== D.notas.tm[i][0])) otros.push(i); if (otros.length === 3) break; }
    if (otros.length < 3) return null;
    const h = D.notas.h[ok];
    return { op: mezclar([ok, ...otros]), ok,
      enun: () => `<p class="juego__q">${t("aj.q.tema", temaN(ti).toLowerCase())}</p>`,
      label: (v) => `<span class="opcion__titular">${esc(titN(v))}</span>`, ancho: true,
      explica: () => `${t("aj.e.tema", `<b>${esc(temaN(ti, true).toLowerCase())}</b>`)} ${otros.map((i) => esc(temaN(D.notas.tm[i][0]).toLowerCase())).join(", ")}.`,
      link: () => (h >= 0 ? { href: rutaH(h), txt: t("aj.leer"), titulo: titH(h) } : { href: D.notas.u[ok], txt: t("aj.leer.nota"), ext: true, titulo: titN(ok) }) };
  },
  medio(P) {
    const cand = P.notas.filter((i) => !D.notas.r[i] && !P.usadosN.has(i));
    if (!cand.length) return null;
    const ok = azar(cand); P.usadosN.add(ok);
    const m = D.notas.m[ok], otros = mezclar(D.meta.medios.map((_, j) => j).filter((j) => j !== m && D.meta.medios[j].notas > 20)).slice(0, 3);
    const med = D.meta.medios[m], h = D.notas.h[ok];
    return { op: mezclar([m, ...otros]), ok: m,
      enun: () => `<p class="juego__q">${t("aj.q.medio")}</p><p class="juego__enunciado">“${esc(titN(ok))}”</p>`,
      label: (v) => `${esc(medioN(v))}<small>${D.meta.medios[v].pais}</small>`,
      explica: () => t("aj.e.medio", `<b>${esc(med.n)}</b>`, esc(paisN(med.pais))),
      link: () => ({ href: D.notas.u[ok], txt: t("aj.leer.nota"), ext: true, titulo: titN(ok) }) };
  },
  grande(P) {
    const c = mezclar(P.hs.filter((k) => !P.usadosH.has(k)).slice(0, 60));
    const elegidas = []; for (const k of c) { if (elegidas.every((j) => D.historias[j].m.length !== D.historias[k].m.length)) elegidas.push(k); if (elegidas.length === 4) break; }
    if (elegidas.length < 4) return null;
    const ok = elegidas.reduce((a, k) => (D.historias[k].m.length > D.historias[a].m.length ? k : a)); elegidas.forEach((k) => P.usadosH.add(k));
    const ti = temaPregunta(P);
    return { op: mezclar(elegidas), ok, ancho: true,
      enun: () => `<p class="juego__q">${t("aj.q.grande", P.ti >= 0 ? temaN(ti).toLowerCase() : (S.lang === "es" ? "estas semanas" : "these weeks"))}</p>`,
      label: (v) => `<span class="opcion__titular">${esc(titH(v))}</span><small>${nMedios(D.historias[v].m.length)}</small>`,
      explica: () => `${t("aj.e.grande", `<b>${nMedios(D.historias[ok].m.length)}</b>`)}${resH(ok) ? `<span class="aj-res">${esc(resH(ok))}</span>` : ""}`,
      link: () => ({ href: rutaH(ok), txt: t("aj.leer"), titulo: titH(ok) }) };
  },
  region(P) {
    const k = historiaLibre(P, (h) => regionDe(h.p[0]) >= 0); if (k == null) return null;
    const h = D.historias[k], ok = regionDe(h.p[0]);
    const otros = mezclar(D.meta.regiones.map((_, j) => j).filter((j) => j !== ok)).slice(0, 3);
    return { op: mezclar([ok, ...otros]), ok,
      enun: () => `<p class="juego__q">${t("aj.q.region")}</p><p class="juego__enunciado">“${esc(enmascarar(titH(k), h.p))}”</p>`,
      label: (v) => esc(regionN(v)),
      explica: () => `${t("aj.e.region", `<b>${esc(regionN(ok))}</b>`)} ${esc(paisN(h.p[0]))}.${resH(k) ? `<span class="aj-res">${esc(resH(k))}</span>` : ""}`,
      link: () => ({ href: rutaH(k), txt: t("aj.leer"), titulo: titH(k) }) };
  },
  vf(P) {
    if (P.rankP.length < 8) return null;
    const [a, b] = mezclar(P.rankP.slice(0, 12)).slice(0, 2); if (a[1] === b[1]) return null;
    const ok = a[1] > b[1] ? "v" : "f", ti = P.ti;
    return { op: ["v", "f"], ok,
      enun: () => `<p class="juego__q">${t("aj.q.vf", `<b>${esc(paisN(a[0]))}</b>`, `<b>${esc(paisN(b[0]))}</b>`, ti >= 0 ? temaN(ti).toLowerCase() : (S.lang === "es" ? "el radar" : "the radar"))}</p>`,
      label: (v) => (v === "v" ? t("aj.v") : t("aj.f")),
      explica: () => t("aj.e.vf", esc(paisN(a[0])), nf(a[1]), esc(paisN(b[0])), nf(b[1])),
      link: () => ({ href: `#/pais/${a[0]}`, txt: `${t("mapa.ficha.ver")}: ${paisN(a[0])}`, titulo: paisN(a[0]) }) };
  },
};
function nuevaRonda(ti) {
  const P = poolTema(ti), orden = mezclar(["pais", "tema", "top", "medio", "grande", "region", "vf", "pais", "medio", "region", "tema", "grande"]);
  if (ti < 0) orden.splice(orden.indexOf("tema"), 1);
  const ronda = [];
  for (let intento = 0; ronda.length < 10 && intento < 60; intento++) {
    const tipo = orden[intento % orden.length], q = GEN[tipo](P);
    if (q) ronda.push({ ...q, tipo });
  }
  for (let a = 1; a < ronda.length; a++) if (ronda[a].tipo === ronda[a - 1].tipo) { const b = ronda.findIndex((q, j) => j > a && q.tipo !== ronda[a].tipo && q.tipo !== ronda[a - 1].tipo); if (b > 0) [ronda[a], ronda[b]] = [ronda[b], ronda[a]]; }
  AJ.tema = ti; AJ.ronda = ronda; AJ.i = 0; AJ.ok = []; AJ.vistos = [];
}
function pintarModos() { $$("#juego-modos button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.modoJuego === S.modoJuego))); }
function pintarJuego(estado) {
  pintarModos();
  if (S.modoJuego === "mm") return pintarMM(MM.a ? "juego" : "inicio");
  const caja = $("#juego-caja");
  if (!estado) estado = AJ.ronda.length ? (AJ.i < AJ.ronda.length ? "juego" : "final") : "inicio";
  if (estado === "inicio") {
    const desde = D.hasta - 45, cnt = new Array(D.meta.temas.length).fill(0);
    for (let i = 0; i < diaN.length; i++) if (diaN[i] >= desde) D.notas.tm[i].forEach((x) => cnt[x]++);
    caja.innerHTML = `<p class="juego__q">${t("aj.titulo")}</p><div class="temas-juego">${D.meta.temas.map((x, i) => `<button type="button" class="tema-j" data-aj-tema="${i}"><b>${esc(temaN(i, true))}</b><small>${t("aj.n", nf(cnt[i]))}</small></button>`).join("")}
      <button type="button" class="tema-j tema-j--todos" data-aj-tema="-1"><b>${t("aj.todos")}</b><small>${t("aj.n", nf(cnt.reduce((a, b) => a + b, 0)))}</small></button></div>`;
    return;
  }
  if (estado === "final") {
    const n = AJ.ok.filter(Boolean).length;
    caja.innerHTML = `<div class="juego__final estallido"><p class="kicker">${AJ.tema >= 0 ? esc(temaN(AJ.tema, true)) : t("aj.todos")}</p><div class="n">${t("aj.final", n)}</div><p>${esc(t("aj.msg")[Math.min(3, Math.floor(n / 10 * 4))])}</p></div>
      <p class="juego__q">${t("aj.aprendiste")}</p><ol class="aj-vistos">${AJ.vistos.map((v) => `<li><a href="${esc(v.href)}"${v.ext ? ' target="_blank" rel="noopener"' : ""}>${esc(v.titulo)}</a></li>`).join("")}</ol>
      <div class="juego__acc"><button class="btn btn--linea" type="button" data-aj="cambiar">${t("aj.cambiar")}</button><button class="btn btn--fuerte" type="button" data-aj="otra">${t("aj.otra")}</button></div>`;
    return;
  }
  const q = AJ.ronda[AJ.i];
  const barra = AJ.ronda.map((_, j) => `<i class="${j < AJ.i ? (AJ.ok[j] ? "ok" : "no") : j === AJ.i ? "ahora" : ""}"></i>`).join("");
  caja.innerHTML = `<div class="juego__barra">${barra}</div><p class="aj-tema mono">${AJ.tema >= 0 ? esc(temaN(AJ.tema)) : t("aj.todos")} · ${AJ.i + 1}/${AJ.ronda.length}</p>${q.enun()}
    <div class="opciones${q.ancho ? " opciones--ancho" : ""}${q.op.length === 2 ? " opciones--dos" : ""}">${q.op.map((v) => `<button type="button" class="opcion" data-aj-op="${esc(String(v))}">${q.label(v)}</button>`).join("")}</div>
    <div class="aj-exp" id="aj-exp" hidden></div>
    <div class="juego__acc"><button class="btn btn--fuerte" type="button" data-aj="sig" hidden>${AJ.i === AJ.ronda.length - 1 ? t("juego.fin") : t("juego.sig")}</button></div>`;
  AJ.resp = false;
}
function responderAJ(valor) {
  if (AJ.resp) return; AJ.resp = true;
  const q = AJ.ronda[AJ.i], ok = String(valor) === String(q.ok);
  $$(".opcion").forEach((b) => { b.disabled = true; if (b.dataset.ajOp === String(q.ok)) b.classList.add("ok"); else if (b.dataset.ajOp === String(valor)) b.classList.add("no"); });
  AJ.ok[AJ.i] = ok;
  const l = q.link(); AJ.vistos.push(l);
  const exp = $("#aj-exp"); exp.hidden = false;
  exp.innerHTML = `<b class="aj-veredicto">${ok ? t("juego.bien") : t("juego.mal")}</b><p>${q.explica()}</p>
    <a class="enlace-flecha" href="${esc(l.href)}"${l.ext || !l.href.startsWith("#") ? ' target="_blank" rel="noopener"' : ' target="_blank"'}>${esc(l.txt)} →</a>`;
  const sig = $('[data-aj="sig"]'); sig.hidden = false; sig.focus({ preventScroll: true });
  const caja = $("#juego-caja"); caja.classList.remove("estallido", "sacudir"); void caja.offsetWidth; caja.classList.add(ok ? "estallido" : "sacudir");
}
// ---- Compara dos países (infinito)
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
  let a = pick(), b = pick(), n = 0;
  while (!bueno(a, b) && n++ < 400) b = pick();
  MM.a = a; MM.b = b; MM.resp = false;
}
function pintarMM(estado) {
  const caja = $("#juego-caja");
  if (estado === "inicio") {
    caja.innerHTML = `<div class="juego__final"><p style="margin-top:0">${t("mm.intro")}</p>
      <button class="btn btn--fuerte" type="button" data-j="mm-empezar">${t("juego.empezar")}</button></div>`; return;
  }
  const carta = (k, [iso]) => { const pob = D.analisis.poblacion[iso];
    return `<button type="button" class="mm-carta" data-mm="${k}"><span class="pob">${nf(pob / 1e6, pob < 2e7 ? 1 : 0)} M ${t("juego.pob")}</span><span class="nombre">${esc(paisN(iso))}</span><span class="n" data-n></span></button>`; };
  caja.innerHTML = `<p class="juego__q">${t("juego.q.pais")}</p>
    <div class="mm-par">${carta("a", MM.a)}<span class="mm-vs">vs.</span>${carta("b", MM.b)}</div>
    <div class="juego__fb" id="j-fb"></div><div class="juego__acc"><button class="btn btn--fuerte" type="button" data-j="mm-sig" hidden></button></div>`;
}
function responderMM(k) {
  if (MM.resp) return; MM.resp = true;
  const gana = MM.a[1] >= MM.b[1] ? "a" : "b", ok = k === gana;
  $$(".mm-carta").forEach((c) => { c.disabled = true; const par = c.dataset.mm === "a" ? MM.a : MM.b; contar(c.querySelector("[data-n]"), par[1], 0, 700);
    if (c.dataset.mm === gana) c.classList.add("ok"); else if (c.dataset.mm === k) c.classList.add("no"); });
  const sig = $('[data-j="mm-sig"]'); sig.hidden = false;
  if (ok) { $("#j-fb").innerHTML = `<b>${t("juego.bien")}</b>${t("mm.dato", nf(MM.a[1]), nf(MM.b[1]))}`; sig.textContent = t("mm.otro"); }
  else { $("#j-fb").innerHTML = `<b>${t("juego.mal")}</b>${t("mm.pista")}`; sig.textContent = t("mm.otro"); $("#juego-caja").classList.add("sacudir"); setTimeout(() => $("#juego-caja").classList.remove("sacudir"), 450); }
  sig.focus({ preventScroll: true });
}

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
  const titulares = filas.map((i) => ({ m: D.notas.m[i], t: D.notas.t[i], u: D.notas.u[i], r: D.notas.r[i], l: D.notas.l?.[i], tt: D.notas.tt?.[i] }));
  // relacionadas: comparten país y tema, ±5 días
  const a = dia(h.a), rel = [];
  for (let j = 0; j < D.historias.length && rel.length < 5; j++) { if (j === k) continue; const g = D.historias[j];
    if (Math.abs(dia(g.a) - a) <= 5 && g.p.some((p) => h.p.slice(0, 2).includes(p)) && g.m.length >= 2) rel.push(j); }
  const f = h.a === h.b ? fecha(h.a, { day: "numeric", month: "long", year: "numeric" }) : `${fecha(h.a)} – ${fecha(h.b, { day: "numeric", month: "long", year: "numeric" })}`;
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${h.tm.map((x) => `<a href="#/tema/${D.meta.temas[x].id}" style="text-decoration:none">${esc(temaN(x))}</a>`).join(" · ") || "&nbsp;"}</p>
      <h1 class="pag__t${titH(k).length > 70 ? " pag__t--largo" : ""}">${esc(titH(k))}</h1><div class="meta"><span class="medios-n" style="font-weight:800;color:var(--tinta)">${nMedios(h.m.length)}</span>${siglas(h.m, 10)}<span>${f}</span></div></div>
      <button type="button" class="btn btn--linea btn--chico" data-copiar>${t("pag.compartir")}</button></header>
    <div class="pag__cuerpo"><div>
      ${h.s ? `<h2>${t("pag.resumen")}</h2><p class="resumen">${esc(resH(k))}</p>` : ""}
      <h2>${t("pag.como")}</h2><div class="titulares">${filasTitulares(titulares)}</div></div>
      <aside>${h.p.length ? `<h2>${t("pag.paises")}</h2><div class="etiquetas">${h.p.map((p) => `<a class="etiqueta" href="#/pais/${p}">${esc(paisN(p))}</a>`).join("")}</div>` : ""}
      ${h.tm.length ? `<h2>${t("pag.temas")}</h2><div class="etiquetas">${h.tm.map((x) => `<a class="etiqueta" href="#/tema/${D.meta.temas[x].id}">${esc(temaN(x, true))}</a>`).join("")}</div>` : ""}
      ${rel.length ? `<h2>${t("pag.relacionadas")}</h2><ul class="lista">${rel.map((j) => `<li><a href="${rutaH(j)}"><strong>${esc(titH(j))}</strong><span class="meta">${nMedios(D.historias[j].m.length)} · ${fecha(D.historias[j].b)}</span></a></li>`).join("")}</ul>` : ""}
      </aside></div></div>`, titH(k));
}
function paginaPais(iso) {
  if (!D.paises[iso]) return notFound();
  const idx = []; for (let i = 0; i < diaN.length; i++) if (D.notas.p[i].includes(iso)) idx.push(i);
  const cntT = {}, cntM = {}; idx.forEach((i) => { D.notas.tm[i].forEach((x) => (cntT[x] = (cntT[x] || 0) + 1)); cntM[D.notas.m[i]] = (cntM[D.notas.m[i]] || 0) + 1; });
  const tt = Object.entries(cntT).sort((a, b) => b[1] - a[1]).slice(0, 6), mt = tt[0]?.[1] || 1;
  const mm = Object.entries(cntM).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = mm[0]?.[1] || 1;
  const set = new Set(idx), hs = []; for (let k = 0; k < D.historias.length && hs.length < 10; k++) if (D.historias[k].n.some((i) => set.has(i))) hs.push(k);
  const [serie, et] = semanal(idx), reg = regionDe(iso);
  pintarPagina(`<div class="pag">
    <header class="pag__cab"><div><p class="kicker">${reg >= 0 ? esc(D.meta.regiones[reg][S.lang]) : ""}</p><h1 class="pag__t">${esc(paisN(iso))}</h1>
      ${idx.length < 5 ? `<p class="meta" style="margin-top:16px">${t("pag.poco")}</p>` : ""}</div>
      <div style="text-align:right"><div class="grande">${nf(idx.length)}</div><span class="meta" style="justify-content:flex-end">${t("pag.radar")}</span></div></header>
    <div class="pag__cuerpo"><div><h2>${t("pag.semanas")}</h2>${chispa(serie, et)}
      <h2>${t("pag.historias")}</h2><ul class="lista">${hs.map((k) => { const h = D.historias[k]; return `<li><a href="${rutaH(k)}"><strong>${esc(titH(k))}</strong><span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 4)} · ${fecha(h.b)}</span></a></li>`; }).join("")}</ul></div>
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
      <h2>${t("pag.historias")}</h2><ul class="lista">${hs.map((k) => { const h = D.historias[k]; return `<li><a href="${rutaH(k)}"><strong>${esc(titH(k))}</strong><span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 4)} · ${fecha(h.b)}</span></a></li>`; }).join("")}</ul></div>
    <aside><h2>${t("pag.tema.paises")}</h2><div class="barras-h">${pp.map(([p, n]) => `<a href="#/pais/${p}"><span>${esc(paisN(p))}</span><i style="width:${100 * n / mp}%"></i><span>${nf(n)}</span></a>`).join("")}</div>
      <p style="margin-top:32px"><a class="btn btn--linea btn--chico" href="#/briefing/tema/${id}">${t("hoy.cta")}</a></p></aside></div></div>`, temaN(ti, true));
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
  hs.forEach((k, j) => { const h = D.historias[k]; md.push(`${j + 1}. **${titH(k)}** (${h.m.map(medioN).join(", ")})`); if (h.s) md.push(`   ${resH(k)}`); md.push(`   ${location.origin}${location.pathname}${rutaH(k)}`); });
  md.push("", `## ${t("brief.preguntas")}`, `- ${t("brief.q1", nombre)}`, `- ${t("brief.q2")}`, `- ${t("brief.q3")}`, "", `_${t("brief.aviso")}_`);
  paginaBriefing.md = md.join("\n"); paginaBriefing.nombre = nombre;
  pintarPagina(`<div class="pag brief">
    <p class="kicker">${t("brief.kicker")}</p><h1 class="pag__t">${t("brief.titulo")}</h1>
    <div class="brief__ctrl"><div class="seg" role="group">${["semana", "tema", "pais"].map((m) => `<button type="button" data-brief="${m}" aria-pressed="${m === S.brief.modo}">${t("brief." + m)}</button>`).join("")}</div>
      ${opts ? `<select class="select" id="brief-foco" aria-label="${t("brief." + S.brief.modo)}">${opts}</select>` : ""}</div>
    <h2 style="font:400 40px/44px var(--display);letter-spacing:-.01em;text-transform:none;color:var(--tinta);margin:0 0 8px">${esc(nombre)}</h2><p class="mono" style="color:var(--tinta-3)">${esc(rango)}</p>
    <h2>${porPais ? t("brief.paises") : t("brief.temas")}</h2><div class="etiquetas">${top.map(([x, n]) => porPais ? `<a class="etiqueta" href="#/pais/${x}">${esc(paisN(x))} · ${n}</a>` : `<a class="etiqueta" href="#/tema/${D.meta.temas[+x].id}">${esc(temaN(+x))} · ${n}</a>`).join("")}</div>
    <h2>${t("brief.historias")}</h2><ol>${hs.map((k) => { const h = D.historias[k]; return `<li><div><strong><a href="${rutaH(k)}">${esc(titH(k))}</a></strong>${h.s ? `<p>${esc(resH(k))}</p>` : ""}<span class="meta">${nMedios(h.m.length)} ${siglas(h.m, 6)}</span></div></li>`; }).join("") || "<li><div>—</div></li>"}</ol>
    <div class="cifra-b"><span>${nf(c.europa_por_africa, 1)}×</span><span>${t("inv.f1")}</span></div>
    <h2>${t("brief.preguntas")}</h2><ul><li>${esc(t("brief.q1", nombre))}</li><li>${t("brief.q2")}</li><li>${t("brief.q3")}</li></ul>
    <div class="brief__acc"><button type="button" class="btn" data-brief-copiar>${t("brief.copiar")}</button><button type="button" class="btn btn--linea" data-brief-bajar>${t("brief.descargar")}</button></div>
    <p class="aviso-b">${t("brief.aviso")}</p></div>`, t("brief.kicker"));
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
  const hs = []; for (let k = 0; k < D.historias.length && hs.length < 5; k++) if (norm(D.historias[k].t).includes(nq) || norm(D.historias[k].tt || "").includes(nq)) hs.push(k);
  res.innerHTML = (paises.length || temas.length ? `<h3>${t("buscar.lugares")}</h3>${paises.map((p) => `<a href="#/pais/${p}"><strong>${esc(paisN(p))}</strong><span class="meta">${nf(D.totPais[p])} ${t("pag.notas")}</span></a>`).join("")}${temas.map((i) => `<a href="#/tema/${D.meta.temas[i].id}"><strong>${esc(temaN(i, true))}</strong></a>`).join("")}` : "")
    + (hs.length ? `<h3>${t("nav.historias")}</h3>${hs.map((k) => `<a href="${rutaH(k)}"><strong>${esc(titH(k))}</strong><span class="meta">${nMedios(D.historias[k].m.length)} · ${fecha(D.historias[k].b)}</span></a>`).join("")}` : "")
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
    return `<a href="${h >= 0 ? rutaH(h) : esc(D.notas.u[i])}"${h >= 0 ? "" : ' target="_blank" rel="noopener"'}><strong>${esc(h >= 0 ? titH(h) : titN(i))}</strong>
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
  $("#como-se").innerHTML = t("aj.como", nf(D.meta.n_notas)).map((x) => `<li>${esc(x)}</li>`).join("");
}
function pintarTodo() {
  textosFijos(); pintarPortada(); filtrar(); pintarFiltros(); pintarMapa(); pintarFeed(); pintarBanda(); pintarJuego();
  if (!$("#pagina").hidden) rutear();
}

/* =====================================================================
   Eventos
   ===================================================================== */
function eventos() {
  document.addEventListener("click", async (ev) => {
    const el = ev.target.closest("[data-tema],[data-dias],[data-lang],[data-mir],[data-ej],[data-j],[data-mm],[data-modo-juego],[data-brief],[data-copiar],[data-brief-copiar],[data-brief-bajar],[data-aj-tema],[data-aj-op],[data-aj],[data-region],[data-quitar-pais],#buscar-res a");
    if (!el) return;
    if (el.matches("#buscar-res a")) return cerrarBuscar();
    if (el.dataset.ajOp != null) return responderAJ(el.dataset.ajOp);
    if (el.dataset.ajTema != null) { nuevaRonda(+el.dataset.ajTema); return pintarJuego("juego"); }
    if (el.dataset.aj === "sig") { AJ.i++; return pintarJuego(AJ.i >= AJ.ronda.length ? "final" : "juego"); }
    if (el.dataset.aj === "otra") { nuevaRonda(AJ.tema); return pintarJuego("juego"); }
    if (el.dataset.aj === "cambiar") { AJ.ronda = []; return pintarJuego("inicio"); }
    if (el.hasAttribute("data-quitar-pais")) { S.pais = null; return actualizar(); }
    if (el.dataset.region != null) { const r = +el.dataset.region; if (r < 0) return; S.region = r; S.pais = null; S.dias = 0; S.feedN = 13; actualizar(); return $("#historias").scrollIntoView({ behavior: sinMov ? "auto" : "smooth" }); }
    if (el.dataset.tema != null) { const i = +el.dataset.tema; S.temas.has(i) ? S.temas.delete(i) : S.temas.add(i); S.feedN = 13; return actualizar(); }
    if (el.dataset.dias != null) { S.dias = +el.dataset.dias; S.feedN = 13; return actualizar(); }
    if (el.dataset.lang) { S.lang = el.dataset.lang; guardar("rg-lang", S.lang); return pintarTodo(); }
    if (el.dataset.mir != null) { S.mir = +el.dataset.mir; return pintarMiradas(); }
    if (el.dataset.ej) { $("#q").value = el.dataset.ej; return resultadosRapidos(el.dataset.ej); }
    if (el.dataset.modoJuego) { S.modoJuego = el.dataset.modoJuego; return pintarJuego(); }
    if (el.dataset.mm) return responderMM(el.dataset.mm);
    if (el.dataset.brief) { location.hash = el.dataset.brief === "semana" ? "#/briefing" : `#/briefing/${el.dataset.brief}`; return; }
    if (el.hasAttribute("data-copiar")) { try { await navigator.clipboard.writeText(location.href); brindis(`<span>${t("pag.copiado")}</span>`); } catch (e) {} return; }
    if (el.hasAttribute("data-brief-copiar")) { try { await navigator.clipboard.writeText(paginaBriefing.md); brindis(`<span>${t("juego.copiado")}</span>`); } catch (e) {} return; }
    if (el.hasAttribute("data-brief-bajar")) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([paginaBriefing.md], { type: "text/markdown" }));
      a.download = `briefing-${paginaBriefing.nombre.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}.md`; a.click(); return; }
    const j = el.dataset.j;
    if (false) {}
    else if (j === "mm-empezar" || j === "mm-sig") { parMM(); pintarMM("juego"); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "f-region") { S.region = +e.target.value; S.pais = null; S.feedN = 13; return actualizar(); }
    if (e.target.id === "f-pais") { S.pais = e.target.value || null; S.feedN = 13; return actualizar(); }
    if (e.target.id === "brief-foco") location.hash = `#/briefing/${S.brief.modo}/${e.target.value}`;
    if (e.target.id === "feed-multi") { S.multi = e.target.checked; S.feedN = 13; pintarFeed(); }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "q") resultadosRapidos(e.target.value);
  });
  $("#f-limpiar").addEventListener("click", () => { S.temas.clear(); S.dias = 7; S.region = -1; S.pais = null; actualizar(); });
  $("#mapa-mundo").addEventListener("click", () => { S.region = -1; S.pais = null; actualizar(); });
  $("#feed-mas").addEventListener("click", () => { S.feedN += 12; pintarFeed(); });
  $("#btn-azar").addEventListener("click", () => { const hs = historiasFiltradas(); if (hs.length) location.hash = rutaH(hs[Math.floor(Math.random() * Math.min(hs.length, 80))]); });
  $("#btn-tema").addEventListener("click", () => { const n = temaActual() === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; guardar("rg-tema", n); pintarMapa(); textosFijos(); });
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
  iniciarMapa(mundo); eventos(); pintarTodo(); rutear();
})();
