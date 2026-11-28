// Reel de lanzamiento: a quién va → problema → por qué importa → revelación → funciones → llamado.
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, display, mono, sans } from "./tema";
import { clamp, entra, Letras, Marca, Palabra, rebote, SALIDA } from "./ui";
import { Cinetico, Escenario, Estilo, Etiqueta, Globo, Telefono, Ventana } from "./escena3d";

export type PropsEscena = { readonly voz: number; readonly dur: number };
const en = (p: PropsEscena, frac: number) => Math.round(p.voz + p.dur * frac);
const suave = (f: number, a: number, b: number, v0: number, v1: number) => interpolate(f, [a, b], [v0, v1], { ...clamp, easing: SALIDA });
const lento = (f: number, a: number, b: number, v0: number, v1: number) => interpolate(f, [a, b], [v0, v1], { ...clamp, easing: (t) => t * t * (3 - 2 * t) });
const VERDE = "#5EE2B3", AZUL = "#8B9DF4";

const Arriba: React.FC<{ children: React.ReactNode; top?: number; align?: "center" | "flex-start" }> = ({ children, top = 230, align = "center" }) => (
  <div style={{ position: "absolute", top, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: align, gap: 18 }}>{children}</div>
);

/* 1 · A quién va -------------------------------------------------------------------------- */
const Pildora: React.FC<{ texto: string; desde: number; rot: number }> = ({ texto, desde, rot }) => {
  const f = useCurrentFrame();
  const y = interpolate(f, [desde, desde + 16], [-700, 0], { ...clamp, easing: (t) => 1 - Math.abs(Math.cos(t * Math.PI * 1.5)) * (1 - t) });
  return (
    <div style={{ opacity: f < desde ? 0 : 1, translate: `0 ${y}px`, rotate: `${rot}deg`, padding: "26px 46px", borderRadius: 999, border: `4px solid ${VERDE}`, background: "rgba(6,20,15,.6)",
      fontFamily: sans, fontWeight: 900, fontSize: 78, letterSpacing: "-0.03em", color: C.bandaTinta, whiteSpace: "nowrap", boxShadow: "0 30px 60px -30px rgba(0,0,0,.7)" }}>
      {texto}
    </div>
  );
};
export const L1Audiencia: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  return (
    <Escenario>
      <Globo lon={lento(f, 0, 200, 60, 20)} lat={10} r={420} cy={1450} opacidad={0.5} />
      <Arriba top={300}>
        <Cinetico texto="Si estudias" desde={p.voz} tam={70} fuente="sans" color={C.bandaTinta2} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26, marginTop: 20 }}>
          <Pildora texto="Estudios Globales" desde={en(p, 0.12)} rot={-3} />
          <Cinetico texto="o" desde={en(p, 0.4)} tam={60} fuente="sans" color={C.bandaTinta2} />
          <Pildora texto="Ciencia Política" desde={en(p, 0.45)} rot={2.5} />
        </div>
        <div style={{ marginTop: 50 }}><Cinetico texto="esto te va a sonar." desde={en(p, 0.7)} tam={96} acento={["sonar."]} /></div>
      </Arriba>
    </Escenario>
  );
};

/* 2 · El problema: reloj, mensaje del profe y cuarenta pestañas ------------------------------- */
const MEDIOS = ["NYT", "BBC", "AJ", "DW", "El País", "SCMP", "Infobae", "The Hindu", "Guardian", "Africanews"];
export const L2Problema: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seg = Math.floor(interpolate(f, [0, p.voz + p.dur], [0, 50], clamp));
  const reloj = `7:5${Math.min(9, Math.floor(seg / 6))}`;
  const msj = rebote(f, en(p, 0.3), 14), pest = en(p, 0.58), nada = en(p, 0.86);
  const nPest = Math.round(interpolate(f, [pest, pest + 1.2 * fps], [0, 40], clamp));
  return (
    <Escenario>
      <Arriba top={250}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 26, opacity: entra(f, p.voz + 20, 6) }}>
          <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 170, color: C.bandaTinta, fontVariantNumeric: "tabular-nums" }}>{reloj}</span>
          <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 40, color: "#E8806E" }}>clase 8:00</span>
        </div>
        <div style={{ alignSelf: "flex-start", marginTop: 30, maxWidth: 760, opacity: msj, scale: String(0.8 + 0.2 * msj), transformOrigin: "left bottom",
          background: "#F4F1EA", color: C.tinta, borderRadius: "34px 34px 34px 8px", padding: "26px 34px", boxShadow: "0 30px 60px -30px rgba(0,0,0,.7)" }}>
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 28, color: C.tinta3 }}>Profe · Política Internacional</div>
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 46, lineHeight: 1.15, marginTop: 6 }}>¿Alguien me cuenta qué pasó en Sudán?</div>
        </div>
      </Arriba>
      {/* pestañas que se amontonan */}
      <div style={{ position: "absolute", top: 980, left: 0, right: 0, height: 560 }}>
        {Array.from({ length: nPest }).map((_, i) => {
          const fila = Math.floor(i / 5), col = i % 5;
          const caos = Math.sin(i * 12.7) * 1, gris = f >= nada ? 1 : 0;
          return (
            <div key={i} style={{ position: "absolute", left: 60 + col * 196 + caos * 18, top: fila * 58 + Math.cos(i * 3.1) * 10, width: 210, height: 52, rotate: `${caos * 6}deg`,
              background: gris ? "#2A3A35" : "#F4F1EA", color: gris ? "#6E7F78" : C.tinta, borderRadius: "12px 12px 0 0", display: "flex", alignItems: "center", gap: 10, padding: "0 14px",
              fontFamily: sans, fontWeight: 700, fontSize: 22, boxShadow: "0 8px 20px -10px rgba(0,0,0,.6)" }}>
              <span style={{ width: 18, height: 18, borderRadius: 4, background: gris ? "#4A5A55" : C.acento }} />{MEDIOS[i % MEDIOS.length]}
            </div>
          );
        })}
        <div style={{ position: "absolute", right: 80, top: -70, fontFamily: mono, fontWeight: 600, fontSize: 40, color: VERDE, opacity: nPest ? 1 : 0 }}>{nPest} pestañas</div>
      </div>
      <Palabra desde={p.voz - 2} hasta={p.voz + 22} tam={196} color={C.banda} fondo={VERDE}>10<br />minutos</Palabra>
      <Palabra desde={pest} hasta={pest + 22} tam={172} fondo="rgba(4,14,11,.82)">40<br />pestañas</Palabra>
      <Palabra desde={nada} hasta={p.voz + p.dur + 60} tam={140} color={C.tinta} fondo="#F4F1EA"><span style={{ fontSize: 300 }}><span style={{ color: C.acento }}>0</span></span><br />respuestas</Palabra>
    </Escenario>
  );
};

/* 3 · Por qué importa: 7,5× ------------------------------------------------------------------- */
export const L3Sesgo: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const rev = en(p, 0.72);
  const brillo = f >= rev ? 1.4 + 0.5 * Math.abs(Math.sin((f - rev) / 5)) : 1.2;
  const estilo: Estilo = (pt) => (pt[2] === 5 ? [AZUL, 1.2] : pt[2] === 3 ? [VERDE, brillo] : null);
  return (
    <Escenario>
      <Globo lon={lento(f, 0, rev, -20, 14)} lat={lento(f, 0, rev, 0, 28)} r={lento(f, 0, rev + 20, 420, 640)} cy={lento(f, 0, rev + 20, 1200, 1300)} estilo={estilo} />
      <Arriba top={250}>
        <div style={{ opacity: 1 - entra(f, rev - 6, 8) }}>
          <Cinetico texto="La prensa mira poco y mira mal." desde={en(p, 0.25)} tam={92} acento={["poco", "mal."]} />
        </div>
      </Arriba>
      <Arriba top={220}>
        <div style={{ position: "relative", height: 330, width: "100%" }}>
          <Palabra desde={rev} hasta={9999} tam={360} fuente="display" color={VERDE}>7,5<span style={{ fontFamily: sans, fontWeight: 900, fontSize: 150, color: C.bandaTinta }}>×</span></Palabra>
        </div>
        <div style={{ opacity: entra(f, rev + 8, 12), fontFamily: sans, fontWeight: 800, fontSize: 40, color: C.bandaTinta2, textAlign: "center", textShadow: "0 4px 20px rgba(0,0,0,.6)" }}>
          noticias sobre <span style={{ color: VERDE }}>Europa</span> por cada una sobre <span style={{ color: AZUL }}>África</span>
        </div>
      </Arriba>
    </Escenario>
  );
};

/* 4 · Revelación: barrido de radar y la marca --------------------------------------------------- */
export const L4Revelacion: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const letras = en(p, 0.5), marcaEn = en(p, 1.15);
  const sale = interpolate(f, [marcaEn - 3, marcaEn + 3], [0, 1], clamp);
  const marca = rebote(f, marcaEn, 14), lema = entra(f, marcaEn + 10, 14);
  const radar = entra(f, marcaEn - 2, 8);
  return (
    <Escenario>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ position: "absolute", width: 1500, height: 1500, borderRadius: "50%", top: 210,
          background: `conic-gradient(from ${f * 12}deg, rgba(94,226,179,.5), rgba(94,226,179,0) 70deg, rgba(94,226,179,0) 360deg)`, opacity: entra(f, p.voz, 6) }} />
        {[300, 520, 740].map((r, i) => {
          const o = interpolate(f, [p.voz + i * 3, p.voz + i * 3 + 14], [0.6, 1], clamp);
          return <div key={r} style={{ position: "absolute", top: 960 - r, left: 540 - r, width: r * 2, height: r * 2, borderRadius: "50%", border: "2px solid rgba(94,226,179,.25)", scale: String(o) }} />;
        })}
        {/* "por eso hicimos" */}
        <div style={{ position: "absolute", top: 560, opacity: interpolate(f, [letras - 2, letras + 2], [1, 0], clamp) }}>
          <Palabra desde={p.voz} hasta={letras + 2} tam={120} color={C.bandaTinta2}>Por eso<br />hicimos</Palabra>
        </div>
        {/* RADAR / GLOBAL */}
        <div style={{ position: "absolute", top: 640, opacity: 1 - sale, scale: String(1 + sale * 0.6) }}>
          <Letras texto="RADAR" desde={letras} paso={2} tam={250} />
          <Letras texto="GLOBAL" desde={letras + 6} paso={2} tam={250} color={VERDE} />
        </div>
        <div style={{ opacity: marca * radar, scale: String(1.8 - 0.8 * marca), marginTop: -40 }}>
          <Marca tam={150} color={C.bandaTinta} acento={VERDE} giro={f * 6} />
        </div>
        <div style={{ position: "absolute", top: 1150, fontFamily: display, fontSize: 64, color: C.bandaTinta2, opacity: lema, translate: `0 ${(1 - lema) * 20}px`, textAlign: "center", width: 900 }}>
          Las noticias del mundo, <span style={{ color: VERDE }}>ordenadas para clase.</span>
        </div>
      </AbsoluteFill>
    </Escenario>
  );
};

/* 5 · Qué es ------------------------------------------------------------------------------------ */
export const L5QueEs: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chips = ["10 periódicos", "6 regiones", "cada 6 horas", "por tema y país"];
  return (
    <Escenario>
      <Ventana src="esc_portada.mp4" desde={1.4} vel={1.0} ancho={940} y={suave(f, 0, 12, 200, 40)} rotY={lento(f, 0, p.voz + p.dur + 10, -40, -6)} rotX={suave(f, 0, 12, 28, 9)} escala={suave(f, 0, 9, 1.9, 1)} />
      <div style={{ position: "absolute", top: 230, left: 60, right: 60, display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "center", scale: "1.15" }}>
        {chips.map((c, i) => {
          const a = p.voz + Math.round(i * 0.55 * fps), q = entra(f, a, 5);
          return <div key={c} style={{ scale: String(2.2 - 1.2 * q) }}><Etiqueta ap={q}>{c}</Etiqueta></div>;
        })}
      </div>
    </Escenario>
  );
};

/* 6–9 · Funciones (número + título + portal en 3D) -------------------------------------------- */
const Funcion: React.FC<{ n: string; titulo: string; p: PropsEscena; children: React.ReactNode }> = ({ n, titulo, p, children }) => {
  const f = useCurrentFrame();
  const a = entra(f, 14, 8);
  return (
    <Escenario>
      {children}
      <Palabra desde={0} hasta={16} tam={560} fuente="display" color={VERDE} fondo="rgba(4,14,11,.7)">{n}</Palabra>
      <Arriba top={220} align="flex-start">
        <div style={{ display: "flex", alignItems: "baseline", gap: 26, opacity: a, translate: `${(1 - a) * -60}px 0` }}>
          <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 110, color: VERDE, lineHeight: 1 }}>{n}</span>
          <span style={{ fontFamily: display, fontSize: 92, lineHeight: 1, letterSpacing: "-0.02em" }}>{titulo}</span>
        </div>
        <div style={{ height: 4, width: interpolate(f, [4, 24], [0, 920], { ...clamp, easing: SALIDA }), background: VERDE, borderRadius: 2 }} />
      </Arriba>
    </Escenario>
  );
};
export const L6Mapa: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  return (
    <Funcion n="01" titulo="El mapa" p={p}>
      <Ventana src="esc_pais.mp4" desde={1.0} vel={1.45} ancho={1000} y={-40} rotY={lento(f, 0, p.voz + p.dur + 10, 24, -8)} rotX={8} escala={suave(f, 10, 20, 1.9, 1)} />
    </Funcion>
  );
};
export const L7Compara: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  return (
    <Funcion n="02" titulo="Compara titulares" p={p}>
      <Ventana src="esc_invisible.mp4" desde={6.8} vel={0.9} ancho={1000} y={-40} rotY={lento(f, 0, p.voz + p.dur + 10, -24, 8)} rotX={8} escala={suave(f, 10, 20, 1.9, 1)} oscuro />
    </Funcion>
  );
};
export const L8Briefing: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  return (
    <Funcion n="03" titulo="Briefing para clase" p={p}>
      <Ventana src="esc_briefing.mp4" desde={1.0} vel={1.7} ancho={1000} y={-40} rotY={lento(f, 0, p.voz + p.dur + 10, 24, -8)} rotX={8} escala={suave(f, 10, 20, 1.9, 1)} />
    </Funcion>
  );
};
export const L9Invisible: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  return (
    <Funcion n="04" titulo="Lo que no vemos" p={p}>
      <Ventana src="esc_invisible.mp4" desde={0.8} vel={1.5} ancho={1000} y={-40} rotY={lento(f, 0, p.voz + p.dur + 10, -24, 6)} rotX={8} escala={suave(f, 10, 20, 1.9, 1)} oscuro />
    </Funcion>
  );
};

/* 10 · Llamado a la acción ------------------------------------------------------------------------ */
export const L10Llamado: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const orbita = lento(f, 0, p.voz + p.dur + 60, -22, 16);
  const m = rebote(f, p.voz, 10), g = entra(f, en(p, 0.28), 5), r = entra(f, en(p, 0.42), 5), l = entra(f, en(p, 0.66), 8);
  return (
    <Escenario>
      <Ventana src="esc_buscar.mp4" desde={5.6} vel={1.6} ancho={820} x={-70} y={170} rotY={orbita} rotX={10} z={-160} escala={0.95} />
      <Telefono src="web_pais.mp4" desde={1.6} vel={1.6} ancho={230} x={320} y={290} rotY={orbita - 14} rotX={4} z={200} />
      <Arriba top={240}>
        <div style={{ opacity: m, scale: String(0.7 + 0.3 * m) }}><Marca tam={120} color={C.bandaTinta} acento={VERDE} giro={f * 5} /></div>
        <div style={{ display: "flex", gap: 16, marginTop: 20 }}>
          <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 64, background: VERDE, color: C.banda, padding: "12px 30px", borderRadius: 10, opacity: g, scale: String(2.4 - 1.4 * g), rotate: `${(1 - g) * -8}deg` }}>Gratis</span>
          <span style={{ fontFamily: sans, fontWeight: 900, fontSize: 64, border: `5px solid ${VERDE}`, color: C.bandaTinta, padding: "8px 28px", borderRadius: 10, opacity: r, scale: String(2.4 - 1.4 * r), rotate: `${(1 - r) * 8}deg` }}>Sin registro</span>
        </div>
        <div style={{ marginTop: 22, fontFamily: mono, fontWeight: 600, fontSize: 34, color: C.banda, background: C.bandaTinta, padding: "10px 20px", borderRadius: 6, opacity: l, scale: String(1.6 - 0.6 * l) }}>dgabyjimeneza-star.github.io/radar-global</div>
      </Arriba>
    </Escenario>
  );
};
