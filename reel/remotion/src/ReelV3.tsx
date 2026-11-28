// Reel v3 · "Diez mil noticias". Voz: la autora. Cada cambio visual cae en una palabra de la locución.
import React from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import D from "./datosV3.json";
import T from "./tiemposV3.json";
import { C, display, mono, sans } from "./tema";
import { clamp, Latigo, Letras, Marca, Palabra } from "./ui";
import { Escenario, Estilo, Globo, Telefono, Ventana } from "./escena3d";
import { Destello3, fr, Impacto3, M, Subtitulos3 } from "./ui3";

const VERDE = "#5EE2B3", PAPEL = "#F4F1EA";
const SAL = Easing.bezier(0.16, 1, 0.3, 1);
const rnd = (i: number, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const ease = (f: number, a: number, b: number, v0: number, v1: number) => interpolate(f, [a, b], [v0, v1], { ...clamp, easing: SAL });
const nf = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const L = (off: number) => (t: number) => fr(t) - off; // segundo absoluto → frame local de la sección

/* ------------------------------------------------------------------ piezas */
const Tarjeta: React.FC<{ t: string; m: string; ancho?: number; tam?: number; style?: React.CSSProperties }> = ({ t, m, ancho = 520, tam = 30, style }) => (
  <div style={{ width: ancho, background: PAPEL, color: C.tinta, borderRadius: 10, padding: "16px 20px", boxShadow: "0 24px 50px -20px rgba(0,0,0,.75)", ...style }}>
    <div style={{ fontFamily: mono, fontWeight: 600, fontSize: tam * 0.55, color: C.acento, textTransform: "uppercase", letterSpacing: "0.06em" }}>{m}</div>
    <div style={{ fontFamily: sans, fontWeight: 700, fontSize: tam, lineHeight: 1.12, marginTop: 4 }}>{t}</div>
  </div>
);

/** Lluvia de titulares reales: cada vez caen más rápido hasta tapar la pantalla. */
const Lluvia: React.FC<{ desde: number; hasta: number; n: number; densa?: number }> = ({ desde, hasta, n, densa = 1 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {D.titulares.slice(0, n).map((h, i) => {
        const a = desde + (hasta - desde) * Math.sqrt(i / n);
        if (f < a) return null;
        const p = interpolate(f, [a, a + 6], [0, 1], { ...clamp, easing: SAL });
        const x = rnd(i, 1) * 760 - 140, y = 140 + rnd(i, 2) * 1500 * densa;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, rotate: `${(rnd(i, 3) - 0.5) * 18}deg`, translate: `0 ${(1 - p) * -900}px`, scale: String(1.6 - 0.6 * p) }}>
            <Tarjeta t={h.t} m={h.m} ancho={460} tam={26} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Contador: React.FC<{ desde: number; hasta: number; v0: number; v1: number; tam?: number; color?: string; sufijo?: string }> = ({ desde, hasta, v0, v1, tam = 230, color = PAPEL, sufijo }) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [desde, hasta], [v0, v1], { ...clamp, easing: Easing.bezier(0.3, 0, 0.2, 1) });
  return (
    <div style={{ textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: tam, letterSpacing: "-0.05em", lineHeight: 0.9, color, fontVariantNumeric: "tabular-nums", textShadow: "0 10px 60px rgba(0,0,0,.6)" }}>
      {nf(v)}{sufijo && <div style={{ fontSize: tam * 0.36, letterSpacing: "-0.02em", textTransform: "uppercase" }}>{sufijo}</div>}
    </div>
  );
};

/** Cámara del globo: [frame en que empieza a moverse, lon, lat, radio, duración del giro]. */
type Clave = [number, number, number, number, number?];
const camino = (f: number, k: Clave[]) => {
  let i = 0;
  while (i < k.length - 1 && f >= k[i + 1][0]) i++;
  if (i === 0) return { lon: k[0][1], lat: k[0][2], r: k[0][3] };
  const a = k[i - 1], b = k[i], dur = b[4] ?? 12;
  const p = interpolate(f, [b[0], b[0] + dur], [0, 1], { ...clamp, easing: dur > 20 ? (x: number) => x : Easing.bezier(0.65, 0, 0.35, 1) });
  return { lon: a[1] + (b[1] - a[1]) * p, lat: a[2] + (b[2] - a[2]) * p, r: a[3] + (b[3] - a[3]) * p };
};
const proyectar = (lon: number, lat: number, c: { lon: number; lat: number; r: number }, cx = 540, cy = 900) => {
  const R = Math.PI / 180, l = (lon - c.lon) * R, f = lat * R, f0 = c.lat * R;
  const cosc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l);
  return { x: cx + c.r * Math.cos(f) * Math.sin(l), y: cy - c.r * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l)), v: cosc > 0.05 };
};
const MAXC = Math.log(1 + D.conteo.USA);
const calor = (resaltar: string[] = []): Estilo => (p) => {
  if (resaltar.includes(p[3])) return [VERDE, 2.4];
  const n = (D.conteo as Record<string, number>)[p[3]] || 0;
  if (!n) return ["rgba(94,226,179,0.16)", 0.9];
  const k = Math.log(1 + n) / MAXC;
  return [`rgba(94,226,179,${0.25 + 0.75 * k})`, 0.9 + 0.9 * k];
};

const Titulo: React.FC<{ n?: string; children: React.ReactNode; desde?: number }> = ({ n, children, desde = 0 }) => {
  const f = useCurrentFrame();
  const a = ease(f, desde, desde + 8, 0, 1);
  return (
    <div style={{ position: "absolute", top: 250, left: 70, right: 70, display: "flex", alignItems: "baseline", gap: 22, opacity: a, translate: `${(1 - a) * -50}px 0` }}>
      {n && <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 64, color: VERDE }}>{n}</span>}
      <span style={{ fontFamily: display, fontSize: 76, lineHeight: 1, letterSpacing: "-0.02em", color: PAPEL }}>{children}</span>
    </div>
  );
};

const Sello: React.FC<{ desde: number; children: React.ReactNode; rot?: number; top?: number }> = ({ desde, children, rot = -8, top = 1180 }) => {
  const f = useCurrentFrame();
  if (f < desde) return null;
  const p = ease(f, desde, desde + 5, 0, 1);
  return (
    <div style={{ position: "absolute", top, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div style={{ rotate: `${rot}deg`, scale: String(2.4 - 1.4 * p), opacity: p, border: `8px solid ${VERDE}`, color: VERDE, borderRadius: 14, padding: "10px 34px",
        fontFamily: sans, fontWeight: 900, fontSize: 92, letterSpacing: "-0.02em", textTransform: "uppercase", background: "rgba(5,14,11,.85)" }}>{children}</div>
    </div>
  );
};

/* ------------------------------------------------------------------ A · gancho: la avalancha */
const MEDIOS = ["The New York Times", "Al Jazeera", "DW", "South China Morning Post", "Infobae", "The Guardian", "BBC Mundo", "El País", "The Hindu", "Africanews"];
const A_Gancho: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const sem = l(M.semanas), not = l(M.noticias), qui = l(M.quien), abs = l(M.absolutamente) - 3, nad = l(M.nadie);
  if (f >= abs) {
    // silencio: corte seco a papel
    return (
      <AbsoluteFill style={{ background: PAPEL }}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ position: "absolute", top: 640, fontFamily: display, fontSize: 92, color: C.tinta2, opacity: ease(f, abs + 3, abs + 9, 0, 1) }}>Absolutamente</div>
        </AbsoluteFill>
        <Palabra desde={nad} hasta={9999} tam={300} color={C.tinta} y={60}>nadie.</Palabra>
      </AbsoluteFill>
    );
  }
  const g = { lon: interpolate(f, [0, abs], [-40, 60]), lat: 15, r: interpolate(f, [not, qui], [380, 620], clamp) };
  return (
    <AbsoluteFill style={{ background: "#050B09" }}>
      {/* 10 periódicos: muro de nombres */}
      {f < sem + 2 && (
        <AbsoluteFill style={{ padding: "300px 60px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
          {MEDIOS.map((m, i) => (
            <div key={m} style={{ fontFamily: i % 2 ? display : sans, fontWeight: 900, fontSize: 64, color: i === Math.floor(f / 2) % 10 ? VERDE : "rgba(238,234,223,.16)", textAlign: i % 2 ? "right" : "left",
              opacity: f > i * 1.5 ? 1 : 0, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>{m}</div>
          ))}
        </AbsoluteFill>
      )}
      <Palabra desde={0} hasta={sem - 1} tam={158} color={PAPEL}>10<br />periódicos</Palabra>
      {/* 8 semanas: calendario que se llena */}
      {f >= sem && f < not + 1 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 104px)", gap: 12, opacity: 0.45 }}>
            {Array.from({ length: 56 }).map((_, i) => (
              <div key={i} style={{ height: 104, borderRadius: 8, background: f - sem > i * 0.4 ? VERDE : "rgba(238,234,223,.08)" }} />
            ))}
          </div>
        </AbsoluteFill>
      )}
      <Palabra desde={sem} hasta={not - 1} tam={180} color={PAPEL}>8<br />semanas</Palabra>
      {/* 10.000 noticias sobre el mundo */}
      {f >= not && (
        <>
          <Globo lon={g.lon} lat={g.lat} r={g.r} cy={960} estilo={calor()} opacidad={0.9} />
          <Lluvia desde={not} hasta={abs} n={150} />
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", background: f >= qui ? "rgba(3,8,6,.55)" : undefined }}>
            {f < qui && <Contador desde={not} hasta={not + 30} v0={0} v1={10069} sufijo="noticias" />}
          </AbsoluteFill>
          <Palabra desde={qui} hasta={abs} tam={170} color={PAPEL}>¿Quién lee<br />todo eso?</Palabra>
        </>
      )}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ B · idea: Radar Global */
const TEMAS = D.temas.map((t) => t.es);
const B_Idea: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const rad = l(M.radar), lee = l(M.lee), ord = l(M.ordena), pai = l(M.pais), res = l(M.resume), cla = l(M.clase);
  if (f < rad) {
    return (
      <AbsoluteFill style={{ background: "#000", justifyContent: "center", alignItems: "center" }}>
        <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 56, color: "rgba(238,234,223,.8)" }}>{"Por eso hice".slice(0, Math.max(0, Math.floor(f * 1.2)))}<span style={{ opacity: f % 10 < 5 ? 1 : 0 }}>▌</span></div>
      </AbsoluteFill>
    );
  }
  const barrido = (
    <div style={{ position: "absolute", width: 1600, height: 1600, borderRadius: "50%", left: -260, top: 160,
      background: `conic-gradient(from ${f * 10}deg, rgba(94,226,179,.45), rgba(94,226,179,0) 70deg, rgba(94,226,179,0) 360deg)` }} />
  );
  return (
    <Escenario>
      {f < pai && barrido}
      {[280, 500, 720].map((r) => <div key={r} style={{ position: "absolute", top: 960 - r, left: 540 - r, width: r * 2, height: r * 2, borderRadius: "50%", border: "2px solid rgba(94,226,179,.2)", opacity: f < pai ? 1 : 0 }} />)}
      {/* RADAR GLOBAL */}
      {f < lee + 4 && (
        <div style={{ position: "absolute", top: 700, left: 0, right: 0, opacity: interpolate(f, [lee, lee + 4], [1, 0], clamp), scale: String(interpolate(f, [lee, lee + 4], [1, 0.4], clamp)) }}>
          <Letras texto="RADAR" desde={rad} paso={2} tam={250} />
          <Letras texto="GLOBAL" desde={rad + 6} paso={2} tam={250} color={VERDE} />
        </div>
      )}
      {/* lee esas noticias por ti: los titulares se aspiran al centro */}
      {f >= lee && f < ord + 2 && (
        <AbsoluteFill>
          {D.titulares.slice(0, 36).map((h, i) => {
            const a = lee + (i % 12) * 0.9;
            const p = interpolate(f, [a, a + 12], [0, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.9, 0.6) });
            const ang = rnd(i, 4) * Math.PI * 2, d0 = 1100;
            const x = 540 + Math.cos(ang) * d0 * (1 - p) - 200, y = 960 + Math.sin(ang) * d0 * (1 - p) - 50;
            return <div key={i} style={{ position: "absolute", left: x, top: y, scale: String(1 - p * 0.95), opacity: p < 0.98 ? 1 : 0, rotate: `${(1 - p) * 40 * (rnd(i, 5) - 0.5)}deg` }}><Tarjeta t={h.t} m={h.m} ancho={400} tam={24} /></div>;
          })}
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}><Marca tam={110} color={PAPEL} acento={VERDE} giro={f * 8} /></AbsoluteFill>
        </AbsoluteFill>
      )}
      {/* ordena por problema global */}
      {f >= ord && f < pai && (
        <AbsoluteFill style={{ justifyContent: "center", padding: "0 70px", gap: 14 }}>
          <Titulo desde={ord}>por problema global</Titulo>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 120 }}>
            {TEMAS.map((t, i) => {
              const p = ease(f, ord + i * 2, ord + i * 2 + 8, 0, 1);
              return (
                <div key={t} style={{ display: "flex", alignItems: "center", gap: 18, opacity: p, translate: `${(1 - p) * 300}px 0` }}>
                  <div style={{ width: 300, fontFamily: sans, fontWeight: 800, fontSize: 34, color: PAPEL, textAlign: "right" }}>{t}</div>
                  <div style={{ display: "flex", gap: 6 }}>{Array.from({ length: 2 + Math.round(D.temas[i].pct / 3) }).map((_, j) => <div key={j} style={{ width: 34, height: 52, borderRadius: 4, background: j % 2 ? "#E6E1D5" : PAPEL, opacity: f - ord - i * 2 > j * 0.6 ? 1 : 0 }} />)}</div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}
      {/* y por país */}
      {f >= pai && f < res && (
        <>
          <Globo lon={interpolate(f, [pai, res], [-100, 40])} lat={20} r={520} cy={960} estilo={calor()} />
          <Titulo desde={pai}>y por país</Titulo>
        </>
      )}
      {/* te las resume · para llegar a clase al día */}
      {f >= res && (
        <>
          <Ventana src="esc_portada.mp4" desde={1.4} vel={1.1} ancho={960} y={20} rotY={interpolate(f, [res, res + 50], [-28, 6], clamp)} rotX={8} escala={ease(f, res, res + 7, 1.9, 1)} />
          <Titulo desde={res}>te las resume</Titulo>
          <Sello desde={cla}>Listo para clase</Sello>
        </>
      )}
    </Escenario>
  );
};

/* ------------------------------------------------------------------ C · datos */
const SEDES: [string, number, number][] = [["NYT", -74, 40.7], ["Al Jazeera", 51.5, 25.3], ["DW", 7.1, 50.7], ["SCMP", 114.2, 22.3], ["Infobae", -58.4, -34.6],
  ["The Guardian", -0.1, 51.5], ["BBC Mundo", -0.1, 51.5], ["El País", -3.7, 40.4], ["The Hindu", 80.3, 13.1], ["Africanews", 11.9, -4.8]];
const C_Datos: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const nyt = l(M.nyt), aj = l(M.aj), sol = l(M.solo), reg = l(M.reglas);
  if (f >= sol) {
    const lineas = ["User-agent: RadarGlobal/0.1", "Allow: /mundo/", "Disallow: /suscriptores/", "Crawl-delay: 1"];
    return (
      <Escenario>
        <div style={{ position: "absolute", top: 380, left: 80, right: 80, background: PAPEL, borderRadius: 14, padding: 34, color: C.tinta, boxShadow: "0 40px 90px -30px rgba(0,0,0,.8)",
          scale: String(ease(f, sol, sol + 6, 1.7, 1)), opacity: f >= reg ? 0.25 : 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono, fontSize: 24, color: C.acento }}><span>AL JAZEERA</span><span>✓ TITULAR</span></div>
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 46, lineHeight: 1.1, marginTop: 8 }}>Two Italians killed after Iranian drones strike facility, says Kuwait</div>
          <div style={{ fontFamily: mono, fontSize: 24, color: C.acento, marginTop: 26 }}>✓ RESUMEN</div>
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 30, lineHeight: 1.3, color: C.tinta2 }}>Kuwait atribuye el ataque a Irán, que lo niega.</div>
          <div style={{ marginTop: 26, position: "relative" }}>
            {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ height: 18, marginTop: 14, borderRadius: 4, background: "#CFC8B8", width: `${92 - (i % 3) * 12}%`, filter: "blur(3px)" }} />)}
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: ease(f, sol + 18, sol + 24, 0, 1) }}>
              <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 44, color: "#B4412F", border: "5px solid #B4412F", padding: "4px 18px", rotate: "-6deg", background: PAPEL }}>✕ TEXTO COMPLETO</span>
            </div>
          </div>
        </div>
        {f >= reg && (
          <div style={{ position: "absolute", top: 600, left: 70, right: 70, background: "#07110E", border: `2px solid ${VERDE}`, borderRadius: 14, padding: "30px 34px", scale: String(ease(f, reg, reg + 6, 1.6, 1)) }}>
            <div style={{ fontFamily: mono, fontSize: 26, color: "rgba(238,234,223,.5)" }}>robots.txt</div>
            {lineas.map((x, i) => <div key={x} style={{ fontFamily: mono, fontWeight: 600, fontSize: 40, color: i === 2 ? "#E8806E" : VERDE, marginTop: 12, opacity: f > reg + 4 + i * 5 ? 1 : 0 }}>{x}</div>)}
            <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 46, color: PAPEL, marginTop: 24, opacity: f > reg + 26 ? 1 : 0 }}>✓ las reglas de cada sitio</div>
          </div>
        )}
      </Escenario>
    );
  }
  const cam = camino(f, [[0, 25, 28, 450], [1, -30, 28, 450, nyt - 4], [nyt, -74, 38, 640, 10], [aj, 51, 25, 640, 12]]);
  const foco = f >= aj ? "Al Jazeera" : f >= nyt ? "NYT" : null;
  return (
    <Escenario>
      <Globo lon={cam.lon} lat={cam.lat} r={cam.r} cy={960} estilo={calor(foco === "NYT" ? ["USA"] : foco ? ["QAT"] : [])} />
      {SEDES.map(([n, lo, la], i) => {
        const q = proyectar(lo, la, cam, 540, 960);
        if (!q.v) return null;
        const p = ease(f, i * 2, i * 2 + 6, 0, 1), on = foco === n;
        return (
          <div key={n} style={{ position: "absolute", left: q.x, top: q.y, translate: "-50% -50%", opacity: p }}>
            <div style={{ width: on ? 34 : 18, height: on ? 34 : 18, borderRadius: "50%", background: on ? VERDE : PAPEL, boxShadow: `0 0 0 ${on ? 14 + (f % 15) : 6}px rgba(94,226,179,.3)` }} />
            {!foco && <div style={{ position: "absolute", left: 26, top: -16, fontFamily: sans, fontWeight: 800, fontSize: 28, color: PAPEL, whiteSpace: "nowrap", textShadow: "0 2px 10px #000", rotate: i % 2 ? "0deg" : "0deg" }}>{n}</div>}
          </div>
        );
      })}
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 20, opacity: foco ? 0 : 1 }}>
        {["10 medios", "6 regiones"].map((x, i) => <span key={x} style={{ fontFamily: sans, fontWeight: 900, fontSize: 76, color: i ? C.banda : PAPEL, background: i ? VERDE : "transparent", border: `5px solid ${VERDE}`, borderRadius: 12, padding: "4px 24px", scale: String(ease(f, i * 6, i * 6 + 5, 2, 1)) }}>{x}</span>)}
      </div>
      <Palabra desde={nyt} hasta={aj - 1} tam={120} fuente="display" y={-560}>The New York Times</Palabra>
      <Palabra desde={aj} hasta={sol} tam={150} fuente="display" color={VERDE} y={-560}>Al Jazeera</Palabra>
    </Escenario>
  );
};

/* ------------------------------------------------------------------ D · métodos: la máquina en 4 estaciones */
const KUWAIT = [
  { m: "Al Jazeera", t: "Two Italians killed after Iranian drones strike facility, says Kuwait" },
  { m: "DW Español", t: "Dos italianos mueren en ataque iraní con drones en Kuwait" },
  { m: "The Hindu", t: "Two Italians killed in drone attack in Kuwait" },
  { m: "SCMP", t: "Iran denies launching drone attack that killed Italians in Kuwait" },
  { m: "Infobae", t: "Kuwait convocó al embajador de Irán tras el ataque con drones" },
];
const D_Metodos: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const pai = l(M.programa) + 6, mod = l(M.modelo), tem = l(M.temas), jun = l(M.junta), res = l(M.laresume), rev = l(M.revisado), aci = l(M.acierta);
  const est = f >= rev ? 3 : f >= jun ? 2 : f >= mod ? 1 : 0;
  const cambios = [0, mod, jun, rev];
  const x = -est * 1080 + interpolate(f - cambios[est], [0, 9], [1080, 0], { ...clamp, easing: SAL }) * (est ? 1 : 0);
  const nombres = ["Países", "Tema", "Historia", "Validación"];
  const titular = "Two Italians Killed in Iranian Drone Attack on Kuwait, Officials Say";
  const marcas: [string, string][] = [["Italians", "Italia"], ["Iranian", "Irán"], ["Kuwait", "Kuwait"]];
  return (
    <Escenario>
      {/* riel de estaciones */}
      <div style={{ position: "absolute", top: 250, left: 70, right: 70, display: "flex", gap: 12 }}>
        {nombres.map((n, i) => (
          <div key={n} style={{ flex: 1, padding: "10px 0", borderRadius: 10, textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: 30,
            background: i === est ? VERDE : "rgba(238,234,223,.08)", color: i === est ? C.banda : "rgba(238,234,223,.5)", scale: String(i === est ? ease(f, cambios[i], cambios[i] + 6, 1.25, 1) : 1) }}>{i + 1} · {n}</div>
        ))}
      </div>
      <div style={{ position: "absolute", top: 0, left: 0, width: 1080 * 4, height: 1920, translate: `${x}px 0`, display: "flex" }}>
        {/* 1 · países */}
        <div style={{ width: 1080, position: "relative" }}>
          <div style={{ position: "absolute", top: 520, left: 80, right: 80 }}>
            <div style={{ background: PAPEL, color: C.tinta, borderRadius: 14, padding: 34 }}>
              <div style={{ fontFamily: mono, fontSize: 26, color: C.acento }}>THE NEW YORK TIMES</div>
              <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 52, lineHeight: 1.12 }}>
                {titular.split(" ").map((w, i) => {
                  const k = marcas.findIndex(([m]) => w.startsWith(m));
                  const on = k >= 0 && f >= pai + k * 6;
                  return <span key={i} style={{ background: on ? VERDE : "transparent", borderRadius: 6, padding: on ? "0 6px" : 0 }}>{w} </span>;
                })}
              </div>
            </div>
            <div style={{ display: "flex", gap: 18, marginTop: 40, justifyContent: "center" }}>
              {marcas.map(([, p], k) => <span key={p} style={{ fontFamily: sans, fontWeight: 900, fontSize: 54, color: C.banda, background: VERDE, borderRadius: 12, padding: "8px 26px", opacity: f >= pai + k * 6 ? 1 : 0, scale: String(ease(f, pai + k * 6, pai + k * 6 + 5, 2, 1)) }}>{p}</span>)}
            </div>
          </div>
        </div>
        {/* 2 · modelo de lenguaje → tema */}
        <div style={{ width: 1080, position: "relative" }}>
          <div style={{ position: "absolute", top: 420, left: 80, right: 80, fontFamily: mono, fontSize: 34, color: "rgba(94,226,179,.75)", lineHeight: 1.5, wordBreak: "break-all", opacity: f < tem ? 1 : 0.15 }}>
            {Array.from({ length: 60 }).map((_, i) => <span key={i} style={{ opacity: f - mod > i * 0.35 ? 1 : 0 }}>{(rnd(i, 7) * 2 - 1).toFixed(2)} </span>)}
          </div>
          <div style={{ position: "absolute", top: 420, left: 80, right: 80, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, opacity: f >= tem ? 1 : 0 }}>
            {TEMAS.map((t, i) => (
              <div key={t} style={{ padding: "18px 22px", borderRadius: 12, fontFamily: sans, fontWeight: 900, fontSize: 40, textAlign: "center",
                background: i === 0 ? VERDE : "rgba(238,234,223,.07)", color: i === 0 ? C.banda : "rgba(238,234,223,.45)", scale: String(i === 0 ? ease(f, tem + 4, tem + 9, 1.6, 1) : 1) }}>{t}</div>
            ))}
          </div>
          <div style={{ position: "absolute", top: 1180, left: 0, right: 0, textAlign: "center", fontFamily: display, fontSize: 64, color: PAPEL, opacity: f >= tem ? 1 : 0 }}>10 problemas globales</div>
        </div>
        {/* 3 · mismo hecho → una historia → resumen */}
        <div style={{ width: 1080, position: "relative" }}>
          {KUWAIT.map((k, i) => {
            const a = jun + i * 3;
            const p = ease(f, a, a + 8, 0, 1), s = ease(f, res - 6, res, 0, 1);
            const ang = (i / KUWAIT.length) * Math.PI * 2;
            return (
              <div key={k.m} style={{ position: "absolute", left: 140 + Math.cos(ang) * 700 * (1 - p), top: 460 + i * 22 + Math.sin(ang) * 900 * (1 - p), rotate: `${(i - 2) * 3 * (1 - s)}deg`, opacity: f < a ? 0 : 1 - s, translate: `0 ${s * -60}px` }}>
                <Tarjeta t={k.t} m={k.m} ancho={800} tam={34} />
              </div>
            );
          })}
          <div style={{ position: "absolute", top: 860, left: 0, right: 0, textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: 64, color: PAPEL, opacity: f > jun + 18 && f < res ? 1 : 0 }}>5 medios = <span style={{ color: VERDE }}>1 historia</span></div>
          {f >= res && (
            <div style={{ position: "absolute", top: 480, left: 80, right: 80, background: PAPEL, color: C.tinta, borderRadius: 14, padding: 36, scale: String(ease(f, res, res + 6, 1.5, 1)) }}>
              <div style={{ fontFamily: mono, fontSize: 26, color: C.acento }}>RESUMEN DE LA HISTORIA</div>
              <div style={{ fontFamily: display, fontSize: 58, lineHeight: 1.05, marginTop: 8 }}>Dos italianos mueren en Kuwait por un ataque con drones</div>
              <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 34, lineHeight: 1.3, color: C.tinta2, marginTop: 16 }}>Kuwait atribuye el ataque a Irán, que lo niega.</div>
            </div>
          )}
        </div>
        {/* 4 · validación: 79 de 100 */}
        <div style={{ width: 1080, position: "relative" }}>
          <div style={{ position: "absolute", top: 420, left: 140, display: "grid", gridTemplateColumns: "repeat(10, 68px)", gap: 12 }}>
            {Array.from({ length: 100 }).map((_, i) => {
              const on = i < 79 && f >= aci + i * 0.28;
              return <div key={i} style={{ height: 68, borderRadius: 8, background: on ? VERDE : "rgba(238,234,223,.1)", border: f >= rev + i * 0.1 ? "2px solid rgba(238,234,223,.25)" : "2px solid transparent" }} />;
            })}
          </div>
          <div style={{ position: "absolute", top: 1240, left: 0, right: 0, textAlign: "center", fontFamily: sans, fontWeight: 700, fontSize: 38, color: C.bandaTinta2, opacity: f >= aci + 20 ? 1 : 0 }}>de 100 noticias revisadas a mano</div>
        </div>
      </div>
      {f >= aci + 22 && <Palabra desde={aci + 22} hasta={9999} tam={300} color={PAPEL} y={-40}>79%</Palabra>}
    </Escenario>
  );
};

/* ------------------------------------------------------------------ E · conclusiones */
const E_Conclusiones: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const cab = l(M.caben), his = l(M.historias), dt = l(M.diez_temas), map = l(M.mapa), dom = l(M.domina), gue = l(M.guerra), mit = l(M.mitad), usa = l(M.eeuu), rus = l(M.rusia), chi = l(M.china);
  if (f < dt) {
    const fusion = ease(f, cab, his + 12, 0, 1);
    return (
      <Escenario>
        <AbsoluteFill style={{ padding: "330px 60px", display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 6, alignContent: "flex-start", opacity: 0.55 }}>
          {Array.from({ length: 420 }).map((_, i) => <div key={i} style={{ width: 44, height: 26, borderRadius: 3, background: i % 7 ? "#E6E1D5" : VERDE, opacity: f > i * 0.06 ? (rnd(i, 9) < 0.31 * fusion ? 0 : 1) : 0 }} />)}
        </AbsoluteFill>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", background: "radial-gradient(closest-side, rgba(5,14,11,.92), rgba(5,14,11,0))" }}>
          {f < his ? <Contador desde={0} hasta={8} v0={0} v1={10069} sufijo="noticias" /> : <Contador desde={his} hasta={his + 14} v0={10069} v1={6953} sufijo="historias" color={VERDE} />}
        </AbsoluteFill>
      </Escenario>
    );
  }
  if (f >= map && f < dom) {
    return (
      <Escenario>
        <Globo lon={interpolate(f, [map, dom], [-30, 50])} lat={20} r={560} cy={960} estilo={calor()} />
        <Titulo desde={map}>y un mapa</Titulo>
      </Escenario>
    );
  }
  if (f < usa) {
    const orden = f >= dom;
    return (
      <Escenario>
        <Titulo desde={orden ? dom : dt}>{orden ? "¿Qué domina?" : "10 temas"}</Titulo>
        <div style={{ position: "absolute", top: 420, left: 70, right: 70, display: "flex", flexDirection: "column", gap: 16 }}>
          {D.temas.map((t, i) => {
            const p = ease(f, (orden ? dom : dt) + i * 1.5, (orden ? dom : dt) + i * 1.5 + 10, 0, 1);
            const brilla = f >= gue && i < 2;
            return (
              <div key={t.es} style={{ display: "flex", alignItems: "center", gap: 16, opacity: f >= gue && i >= 2 ? 0.3 : 1 }}>
                <div style={{ width: 290, textAlign: "right", fontFamily: sans, fontWeight: 800, fontSize: 32, color: brilla ? VERDE : PAPEL }}>{t.es}</div>
                <div style={{ height: 50, width: (t.pct / 27.6) * 560 * p, borderRadius: 6, background: brilla ? VERDE : "rgba(238,234,223,.75)", boxShadow: brilla ? "0 0 40px rgba(94,226,179,.6)" : undefined }} />
                <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 30, color: PAPEL, opacity: p }}>{t.pct.toString().replace(".", ",")}%</div>
              </div>
            );
          })}
        </div>
        {f >= mit && <Palabra desde={mit} hasta={9999} tam={260} color={VERDE} fondo="rgba(5,14,11,.86)" y={-60}>55%<div style={{ fontSize: 76, color: PAPEL, letterSpacing: "-0.02em", marginTop: 20 }}>guerra + elecciones</div></Palabra>}
      </Escenario>
    );
  }
  const cam = camino(f, [[usa, -98, 38, 560], [rus, 90, 55, 560, 10], [chi, 104, 33, 600, 8]]);
  const foco = f >= chi ? "CHN" : f >= rus ? "RUS" : "USA";
  const datos: [string, string, number][] = [["USA", "EE. UU.", 19.2], ["RUS", "Rusia", 9.6], ["CHN", "China", 10.1]];
  return (
    <Escenario>
      <Globo lon={cam.lon} lat={cam.lat} r={cam.r} cy={1000} estilo={calor([foco])} />
      <div style={{ position: "absolute", top: 250, left: 70, right: 70, display: "flex", flexDirection: "column", gap: 10 }}>
        {datos.map(([iso, n, pct], i) => {
          const a = [usa, rus, chi][i];
          if (f < a) return null;
          const p = ease(f, a, a + 5, 0, 1);
          return (
            <div key={iso} style={{ display: "flex", alignItems: "baseline", gap: 22, scale: String(1.5 - 0.5 * p), transformOrigin: "left center", opacity: p }}>
              <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 96, color: iso === foco ? VERDE : PAPEL, letterSpacing: "-0.04em" }}>{n}</span>
              <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 54, color: PAPEL }}>{pct.toString().replace(".", ",")}%</span>
            </div>
          );
        })}
        <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 34, color: C.bandaTinta2, marginTop: 14, opacity: f >= usa + 8 ? 1 : 0 }}>de todas las noticias</div>
      </div>
    </Escenario>
  );
};

/* ------------------------------------------------------------------ F · llamado */
const F_Llamado: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame(), l = L(off);
  const sub = l(M.substack);
  const orbita = interpolate(f, [0, 260], [-24, 18]);
  return (
    <Escenario>
      <div style={{ opacity: f < sub ? 1 : 0.35, scale: f < sub ? "1" : String(ease(f, sub, sub + 8, 1, 0.82)) }}>
        <Ventana src="esc_buscar.mp4" desde={5.6} vel={1.4} ancho={860} x={-60} y={200} rotY={orbita} rotX={10} z={-160} escala={ease(f, 0, 7, 1.8, 0.95)} />
        <Telefono src="web_pais.mp4" desde={1.6} vel={1.2} ancho={240} x={320} y={320} rotY={orbita - 14} rotX={4} z={200} />
      </div>
      {f < sub && <Palabra desde={0} hasta={sub} tam={170} color={PAPEL} y={-560}>Pruébalo</Palabra>}
      {f >= sub && (
        <AbsoluteFill style={{ alignItems: "center", paddingTop: 300 }}>
          <div style={{ fontFamily: display, fontSize: 78, color: PAPEL, opacity: ease(f, sub, sub + 6, 0, 1) }}>Léelo completo en</div>
          <div style={{ marginTop: 18, fontFamily: sans, fontWeight: 900, fontSize: 170, letterSpacing: "-0.05em", color: C.banda, background: VERDE, borderRadius: 18, padding: "0 40px",
            scale: String(ease(f, sub + 2, sub + 8, 2.4, 1)), opacity: ease(f, sub + 2, sub + 5, 0, 1) }}>Substack</div>
          <div style={{ marginTop: 40, opacity: ease(f, sub + 30, sub + 40, 0, 1) }}><Marca tam={90} color={PAPEL} acento={VERDE} giro={f * 5} /></div>
          <div style={{ marginTop: 22, fontFamily: mono, fontWeight: 600, fontSize: 34, color: C.banda, background: PAPEL, padding: "8px 20px", borderRadius: 6, opacity: ease(f, sub + 40, sub + 50, 0, 1) }}>link en la bio</div>
          <div style={{ marginTop: 22, fontFamily: sans, fontWeight: 700, fontSize: 28, color: "rgba(238,234,223,.85)", background: "rgba(5,12,10,.88)", padding: "8px 18px", borderRadius: 8, opacity: ease(f, sub + 55, sub + 65, 0, 1) }}>Hecho con asistencia de Claude Code</div>
        </AbsoluteFill>
      )}
    </Escenario>
  );
};

/* ------------------------------------------------------------------ montaje */
const SECCIONES: [React.FC<{ off: number }>, number][] = [
  [A_Gancho, 0], [B_Idea, M.poreso], [C_Datos, T.cortes[1]], [D_Metodos, T.cortes[2]], [E_Conclusiones, T.cortes[3]], [F_Llamado, T.cortes[4]],
];
const SOLAPE = 7;

export const ReelV3: React.FC = () => {
  const total = fr(T.total);
  return (
    <AbsoluteFill style={{ background: "#050B09" }}>
      <Impacto3>
        {SECCIONES.map(([S, t0], i) => {
          const desde = fr(t0), hasta = i < SECCIONES.length - 1 ? fr(SECCIONES[i + 1][1]) : total;
          const conLatigo = i >= 2; // gancho → idea va en seco (silencio y negro)
          const sale = i >= 1 && i < SECCIONES.length - 1;
          return (
            <Sequence key={i} name={S.name} from={desde} durationInFrames={hasta - desde + (sale ? SOLAPE : 0)}>
              <Latigo id={`l${i}`} dir={i % 2 ? -1 : 1} dur={hasta - desde} entra={conLatigo} sale={sale}>
                <S off={desde} />
              </Latigo>
            </Sequence>
          );
        })}
      </Impacto3>
      <Destello3 />
      <Subtitulos3 ocultar={[[0, M.lee - 0.1]]} />
      <Audio src={staticFile("mezcla_v3.wav")} />
    </AbsoluteFill>
  );
};
