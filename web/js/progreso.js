// Capa de juego de Radar Global: puntos, niveles, racha, misiones del día,
// pasaporte de países visitados e insignias. Todo vive en el navegador
// (localStorage): no hay cuentas ni inicio de sesión.

const CLAVE = "rg-progreso-v1";
const hoyISO = () => new Date().toISOString().slice(0, 10);

export const NIVELES = [
  { xp: 0, es: "Practicante", en: "Intern" },
  { xp: 60, es: "Corresponsal", en: "Correspondent" },
  { xp: 160, es: "Analista", en: "Analyst" },
  { xp: 320, es: "Estratega", en: "Strategist" },
  { xp: 600, es: "Leyenda del radar", en: "Radar legend" },
];

// Misiones posibles; cada día se eligen 3 con la fecha como semilla.
export const MISIONES = {
  regiones3: { meta: 3, xp: 25, es: "Visita países de 3 regiones distintas", en: "Visit countries in 3 different regions" },
  multi4: { meta: 1, xp: 20, es: "Abre una historia que cubrieron 4 o más medios", en: "Open a story covered by 4+ outlets" },
  invisible: { meta: 1, xp: 30, es: "Encuentra un país con menos de 5 notas", en: "Find a country with fewer than 5 stories" },
  africa: { meta: 1, xp: 25, es: "Lee una historia sobre África subsahariana", en: "Read a story about Sub-Saharan Africa" },
  masmenos3: { meta: 3, xp: 25, es: "Acierta 3 seguidas en Más o menos", en: "Get 3 in a row in Higher or lower" },
  comparar2: { meta: 2, xp: 20, es: "Compara los titulares de 2 historias", en: "Compare the headlines of 2 stories" },
  briefing: { meta: 1, xp: 15, es: "Arma tu briefing de un tema o país", en: "Build a briefing on a topic or country" },
  quiz5: { meta: 5, xp: 30, es: "Saca 5 o más en el quiz", en: "Score 5 or more in the quiz" },
  temas3: { meta: 3, xp: 20, es: "Explora 3 temas distintos", en: "Explore 3 different topics" },
};

export const INSIGNIAS = {
  sello1: { es: "Primer sello", en: "First stamp", d_es: "Visitaste tu primer país.", d_en: "You visited your first country." },
  trotamundos: { es: "Trotamundos", en: "Globetrotter", d_es: "10 países en tu pasaporte.", d_en: "10 countries in your passport." },
  sinburbuja: { es: "Sin burbuja", en: "No bubble", d_es: "Visitaste las 10 regiones del mundo.", d_en: "You visited all 10 world regions." },
  ojoinvisible: { es: "Ojo para lo invisible", en: "Eye for the unseen", d_es: "3 países casi sin cobertura.", d_en: "3 barely covered countries." },
  comparador: { es: "Comparador", en: "Comparer", d_es: "Comparaste 5 historias de 3+ medios.", d_en: "You compared 5 stories from 3+ outlets." },
  racha3: { es: "Racha de 3 días", en: "3-day streak", d_es: "Volviste 3 días seguidos.", d_en: "You came back 3 days in a row." },
  corresponsal: { es: "Ojo de corresponsal", en: "Correspondent's eye", d_es: "7 de 7 en el quiz.", d_en: "7 out of 7 in the quiz." },
  imparable: { es: "Imparable", en: "Unstoppable", d_es: "10 seguidas en Más o menos.", d_en: "10 in a row in Higher or lower." },
};

function semilla(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export class Progreso {
  constructor() {
    this.oyentes = [];
    try { this.e = JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { this.e = null; }
    this.e ||= { xp: 0, pais: {}, regiones: [], historias: {}, comparadas: [], temas: [], insignias: {}, dias: [], mejorMM: 0, mis: {} };
    this.e.historias ||= {}; this.e.mis ||= {};
    this._dia();
  }
  _guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(this.e)); } catch (e) {} }
  on(fn) { this.oyentes.push(fn); }
  _avisar(ev) { this.oyentes.forEach((f) => f(ev)); }

  // ---------------------------------------------------------------- racha
  _dia() {
    const h = hoyISO();
    if (!this.e.dias.includes(h)) { this.e.dias.push(h); this.e.dias = this.e.dias.slice(-60); this._guardar(); }
  }
  racha() {
    const set = new Set(this.e.dias); let n = 0; const d = new Date();
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  }

  // ---------------------------------------------------------------- niveles
  nivel() {
    let i = 0; NIVELES.forEach((n, j) => { if (this.e.xp >= n.xp) i = j; });
    const sig = NIVELES[i + 1];
    return { i, actual: NIVELES[i], sig, pct: sig ? (this.e.xp - NIVELES[i].xp) / (sig.xp - NIVELES[i].xp) : 1 };
  }
  sumar(xp, motivo) {
    const antes = this.nivel().i;
    this.e.xp += xp; this._guardar();
    const n = this.nivel();
    this._avisar({ tipo: "xp", xp, motivo, subio: n.i > antes ? n.actual : null });
  }

  // ---------------------------------------------------------------- misiones
  misionesHoy() {
    const ids = Object.keys(MISIONES), s = semilla(hoyISO()), out = [];
    let k = s; while (out.length < 3) { const id = ids[k % ids.length]; if (!out.includes(id)) out.push(id); k = Math.floor(k / 7) + 13 + out.length * 31; }
    const h = hoyISO(); this.e.mis[h] ||= {};
    return out.map((id) => ({ id, ...MISIONES[id], prog: Math.min(MISIONES[id].meta, this.e.mis[h][id] || 0) }));
  }
  _mision(id, valor = null) {
    const h = hoyISO(); this.e.mis[h] ||= {};
    if (!this.misionesHoy().some((m) => m.id === id)) return;
    const m = MISIONES[id], antes = this.e.mis[h][id] || 0;
    if (antes >= m.meta) return;
    const nuevo = valor == null ? antes + 1 : Math.max(antes, valor);
    this.e.mis[h][id] = Math.min(m.meta, nuevo); this._guardar();
    if (this.e.mis[h][id] >= m.meta) { this._avisar({ tipo: "mision", id }); this.sumar(m.xp, id); }
    else this._avisar({ tipo: "avance" });
  }

  // ---------------------------------------------------------------- insignias
  _insignia(id) {
    if (this.e.insignias[id]) return;
    this.e.insignias[id] = hoyISO(); this._guardar();
    this._avisar({ tipo: "insignia", id }); this.sumar(20, "insignia");
  }
  revisarRacha() { if (this.racha() >= 3) this._insignia("racha3"); }

  // ---------------------------------------------------------------- acciones
  visitarPais(iso, region, notas) {
    const nuevo = !this.e.pais[iso];
    if (nuevo) { this.e.pais[iso] = hoyISO(); this.sumar(3, "pais"); }
    if (region >= 0 && !this.e.regiones.includes(region)) this.e.regiones.push(region);
    this._guardar();
    this.registrarRegionHoy(region);
    if (notas < 5) { this.e.invisibles = [...new Set([...(this.e.invisibles || []), iso])]; this._guardar(); this._mision("invisible"); }
    const n = Object.keys(this.e.pais).length;
    if (n >= 1) this._insignia("sello1");
    if (n >= 10) this._insignia("trotamundos");
    if (this.e.regiones.length >= 10) this._insignia("sinburbuja");
    if ((this.e.invisibles || []).length >= 3) this._insignia("ojoinvisible");
    return nuevo;
  }
  registrarRegionHoy(region) {
    if (region < 0) return;
    this.e.regionesHoy ||= {}; const h = hoyISO();
    this.e.regionesHoy = { [h]: [...new Set([...(this.e.regionesHoy[h] || []), region])] };
    this._guardar(); this._mision("regiones3", this.e.regionesHoy[h].length);
  }
  leerHistoria(id, nMedios, regiones) {
    if (!this.e.historias[id]) { this.e.historias[id] = 1; this.sumar(5, "historia"); }
    if (nMedios >= 4) this._mision("multi4");
    if (nMedios >= 3 && !this.e.comparadas.includes(id)) {
      this.e.comparadas.push(id); this._guardar(); this._mision("comparar2");
      if (this.e.comparadas.length >= 5) this._insignia("comparador");
    }
    if (regiones.includes(5)) this._mision("africa"); // 5 = África subsahariana en REGIONES
  }
  verTema(id) {
    if (!this.e.temas.includes(id)) { this.e.temas.push(id); this._guardar(); }
    this._mision("temas3", this.e.temas.length);
  }
  briefing() { this._mision("briefing"); }
  quiz(aciertos) { this._mision("quiz5", aciertos); if (aciertos >= 7) this._insignia("corresponsal"); }
  masMenos(racha) {
    if (racha > this.e.mejorMM) { this.e.mejorMM = racha; this._guardar(); }
    this._mision("masmenos3", racha);
    if (racha >= 10) this._insignia("imparable");
  }
  reiniciar() { localStorage.removeItem(CLAVE); location.reload(); }
}
