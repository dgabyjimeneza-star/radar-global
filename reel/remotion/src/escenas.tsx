import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, sans } from "./tema";
import { clamp, entra, Marca, SALIDA } from "./ui";
import { Cinetico, Escenario, Estilo, Etiqueta, Globo, Golpe, Telefono, Ventana } from "./escena3d";

/** voz: frame local en que empieza la voz; dur: frames de voz de la escena. */
export type PropsEscena = { readonly voz: number; readonly dur: number };
const en = (p: PropsEscena, frac: number) => Math.round(p.voz + p.dur * frac);
const suave = (f: number, a: number, b: number, v0: number, v1: number) => interpolate(f, [a, b], [v0, v1], { ...clamp, easing: SALIDA });
const lento = (f: number, a: number, b: number, v0: number, v1: number) => interpolate(f, [a, b], [v0, v1], { ...clamp, easing: (t) => t * t * (3 - 2 * t) });

const AFRICA = 5, EUROPA = 3, ASIA_SUR = 6;
const AZUL = "#8B9DF4", VERDE = "#5EE2B3";
const Anillos: React.FC<{ x?: number; y?: number; color: string }> = ({ x = 540, y = 1020, color }) => {
  const f = useCurrentFrame();
  return (
    <>
      {[0, 1, 2].map((k) => {
        const t = ((f + k * 14) % 42) / 42;
        return <div key={k} style={{ position: "absolute", left: x, top: y, width: 40 + t * 260, height: 40 + t * 260, marginLeft: -(20 + t * 130), marginTop: -(20 + t * 130), borderRadius: "50%", border: `4px solid ${color}`, opacity: (1 - t) * 0.9 }} />;
      })}
    </>
  );
};
const Arriba: React.FC<{ children: React.ReactNode; top?: number }> = ({ children, top = 230 }) => (
  <div style={{ position: "absolute", top, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>{children}</div>
);

/* 1 · La pregunta, sobre un globo que gira ----------------------------------------------- */
export const E1Pregunta: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const af = f >= en(p, 0.35), eu = f >= en(p, 0.72);
  const estilo: Estilo = (pt) => (af && pt[2] === AFRICA ? [AZUL, 1.5] : eu && pt[2] === EUROPA ? [VERDE, 1.5] : null);
  return (
    <Escenario>
      <Globo lon={lento(f, 0, p.voz + p.dur + 10, 70, 10)} lat={18} r={suave(f, 0, 40, 300, 400)} cy={1080} estilo={estilo} />
      <Arriba>
        <Cinetico texto="Adivina:" desde={p.voz - 2} tam={60} fuente="sans" color={VERDE} />
        <Cinetico texto="por cada noticia sobre África…" desde={en(p, 0.18)} tam={96} acento={["áfrica"]} />
        <Cinetico texto="¿cuántas sobre Europa?" desde={en(p, 0.62)} tam={96} acento={["europa"]} />
      </Arriba>
    </Escenario>
  );
};

/* 2 · 7,5×: la cámara gira hacia Europa ---------------------------------------------------- */
export const E2Respuesta: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const rev = en(p, 0.55);
  const brilloEu = f >= rev ? 1.4 + 0.5 * Math.abs(Math.sin((f - rev) / 5)) : 1.2;
  const estilo: Estilo = (pt) => (pt[2] === AFRICA ? [AZUL, 1.2] : pt[2] === EUROPA ? [VERDE, brilloEu] : null);
  return (
    <Escenario>
      <Globo lon={lento(f, 0, rev, 10, 14)} lat={lento(f, 0, rev, 18, 28)} r={lento(f, 0, rev + 20, 400, 640)} cy={lento(f, 0, rev + 20, 1080, 1280)} estilo={estilo} />
      <Arriba top={250}>
        <div style={{ display: "flex", gap: 40, opacity: 1 - entra(f, rev - 4, 6) }}>
          <Cinetico texto="¿Dos?" desde={en(p, 0.02)} tam={110} color="rgba(238,234,223,.55)" ancho={300} />
          <Cinetico texto="¿Tres?" desde={en(p, 0.2)} tam={110} color="rgba(238,234,223,.55)" ancho={300} />
        </div>
      </Arriba>
      <Arriba top={210}>
        <Golpe desde={rev} tam={360}>7,5<span style={{ fontFamily: sans, fontWeight: 900, fontSize: 150, color: C.bandaTinta }}>×</span></Golpe>
        <div style={{ opacity: entra(f, rev + 8, 12), fontFamily: sans, fontWeight: 800, fontSize: 40, color: C.bandaTinta2, textAlign: "center" }}>
          notas sobre <span style={{ color: VERDE }}>Europa</span> por cada una sobre <span style={{ color: AZUL }}>África subsahariana</span>
        </div>
      </Arriba>
    </Escenario>
  );
};

/* 3 · El portal aparece: 10.069 notas ------------------------------------------------------ */
export const E3Portal: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const n = interpolate(f, [p.voz, en(p, 0.5)], [0, 10069], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  return (
    <Escenario>
      <Globo lon={lento(f, 0, 200, 14, -40)} lat={20} r={640} cy={suave(f, 0, 30, 1180, 1500)} opacidad={suave(f, 0, 30, 1, 0.45)} />
      <Ventana src="esc_portada.mp4" desde={1.4} vel={1.05} ancho={940} y={suave(f, 0, 30, 500, 130)} rotY={lento(f, 0, p.voz + p.dur + 10, -42, -6)} rotX={suave(f, 0, 30, 30, 9)} escala={suave(f, 0, 30, 0.7, 1)} />
      <Arriba top={230}>
        <div style={{ fontFamily: "Gloock", fontSize: 190, lineHeight: 1, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{new Intl.NumberFormat("es").format(Math.round(n))}</div>
        <Cinetico texto="noticias · 10 periódicos · 8 semanas" desde={en(p, 0.35)} tam={44} fuente="sans" color={C.bandaTinta2} acento={["10", "8"]} />
      </Arriba>
    </Escenario>
  );
};

/* 4 · Nigeria → Israel: la cámara viaja por el globo --------------------------------------- */
export const E4Viaje: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const giro = lento(f, en(p, 0.44), en(p, 0.56), 0, 1);
  const lon = interpolate(giro, [0, 1], [8, 35]), lat = interpolate(giro, [0, 1], [8, 31]);
  const pulso = 1.6 + 0.5 * Math.abs(Math.sin(f / 6));
  const estilo: Estilo = (pt) => (pt[3] === "NGA" ? [AZUL, giro < 0.5 ? pulso : 1.2] : pt[3] === "ISR" ? [VERDE, giro > 0.5 ? pulso * 1.4 : 1.4] : null);
  const a1 = entra(f, p.voz + 4, 14), a2 = entra(f, en(p, 0.2), 14), b1 = entra(f, en(p, 0.58), 14), b2 = entra(f, en(p, 0.78), 14);
  return (
    <Escenario>
      <Globo lon={lon} lat={lat} r={suave(f, 0, 30, 640, 1500)} cy={1020} estilo={estilo} />
      {giro < 0.15 && <Anillos color={AZUL} />}
      {giro > 0.85 && <Anillos color={VERDE} />}
      <div style={{ position: "absolute", top: 250, left: 80, right: 80, display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-start", opacity: 1 - giro }}>
        <Cinetico texto="Nigeria" desde={p.voz} tam={130} centrado={false} />
        <Etiqueta ap={a1} color={AZUL}>233 millones de personas</Etiqueta>
        <Etiqueta ap={a2}>28 notas</Etiqueta>
      </div>
      <div style={{ position: "absolute", top: 250, left: 80, right: 80, display: "flex", flexDirection: "column", gap: 20, alignItems: "flex-end", opacity: giro }}>
        <Cinetico texto="Israel" desde={en(p, 0.52)} tam={130} centrado={false} />
        <Etiqueta ap={b1} color={AZUL}>10 millones de personas</Etiqueta>
        <Etiqueta ap={b2}>587 notas</Etiqueta>
      </div>
    </Escenario>
  );
};

/* 5 · Asia del Sur ---------------------------------------------------------------------------- */
export const E5AsiaSur: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const cambio = f >= en(p, 0.58);
  const estilo: Estilo = (pt) => {
    if (pt[2] !== ASIA_SUR) return null;
    if (!cambio) return [AZUL, 1.5];
    // solo 3 de cada 100 puntos quedan encendidos
    const h = Math.abs(Math.sin(pt[0] * 12.9898 + pt[1] * 78.233)) % 1;
    return h < 0.03 ? [VERDE, 2.6] : ["rgba(238,234,223,.14)", 1];
  };
  return (
    <Escenario>
      <Globo lon={lento(f, 0, 40, 35, 78)} lat={lento(f, 0, 40, 31, 22)} r={lento(f, 0, 40, 1500, 900)} cy={1150} estilo={estilo} />
      <Arriba top={250}>
        <Cinetico texto="Asia del Sur" desde={p.voz} tam={60} fuente="sans" color={cambio ? VERDE : AZUL} />
        {!cambio ? <Cinetico texto="1 de cada 4 personas" desde={en(p, 0.18)} tam={112} acento={["1", "4"]} />
          : <Cinetico texto="3 de cada 100 noticias" desde={en(p, 0.58)} tam={112} acento={["3", "100"]} />}
      </Arriba>
    </Escenario>
  );
};

/* 6 · Misma noticia, dos titulares, dentro del portal ------------------------------------------ */
export const E6Titulares: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const g1 = en(p, 0.7), g2 = en(p, 0.84);
  return (
    <Escenario>
      <Ventana src="esc_invisible.mp4" desde={6.8} vel={0.75} ancho={960} y={20} rotY={lento(f, 0, p.voz + p.dur, 34, 8)} rotX={10} escala={suave(f, 0, 24, 0.8, 1)} oscuro />
      <Arriba top={230}>
        <Cinetico texto="Misma noticia, otros titulares" desde={p.voz} tam={84} acento={["otros"]} />
      </Arriba>
      <div style={{ position: "absolute", top: 1290, left: 80, right: 80, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ opacity: entra(f, g1, 10), display: "flex", alignItems: "baseline", gap: 24 }}>
          <Golpe desde={g1} tam={92}>«terrorismo»</Golpe>
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 30, color: C.bandaTinta2 }}>The Hindu · India</div>
        </div>
        <div style={{ opacity: entra(f, g2, 10), display: "flex", alignItems: "baseline", gap: 24, justifyContent: "flex-end" }}>
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 30, color: C.bandaTinta2 }}>El País · España</div>
          <Golpe desde={g2} tam={92} color="#F4F1EA">«humillada»</Golpe>
        </div>
      </div>
    </Escenario>
  );
};

/* 7 · El portal en escritorio y celular, la cámara orbita ---------------------------------------- */
export const E7Portal: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const orbita = lento(f, 0, p.voz + p.dur + 10, -26, 14);
  return (
    <Escenario>
      <Arriba top={230}>
        <Cinetico texto="Radar Global" desde={0} tam={120} acento={["global"]} />
        <Cinetico texto="toca un país · mira quién habla de él" desde={8} tam={42} fuente="sans" color={C.bandaTinta2} />
      </Arriba>
      <Ventana src="esc_pais.mp4" desde={1.0} vel={1.45} ancho={860} x={-60} y={-20} rotY={orbita} rotX={8} z={-120} escala={suave(f, 0, 20, 0.85, 1)} />
      <Telefono src="web_pais.mp4" desde={1.6} vel={2.0} ancho={270} x={300} y={290} rotY={orbita - 14} rotX={4} z={200} />
    </Escenario>
  );
};

/* 8 · Buscar, briefing, idioma y modo oscuro -------------------------------------------------- */
export const E8Herramientas: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chips = ["Busca un tema", "Briefing para clase", "Español / English", "Modo oscuro"];
  return (
    <Escenario>
      <Ventana src="esc_buscar.mp4" desde={5.6} vel={1.9} ancho={940} y={10} rotY={lento(f, 0, p.voz + p.dur + 10, 28, -10)} rotX={9} escala={suave(f, 0, 20, 0.85, 1)} />
      <Arriba top={230}>
        <Cinetico texto="¿Cinco minutos antes de clase?" desde={p.voz} tam={88} acento={["cinco", "minutos"]} />
      </Arriba>
      <div style={{ position: "absolute", top: 1310, left: 80, right: 80, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
        {chips.map((c, i) => <Etiqueta key={c} ap={entra(f, p.voz + Math.round((0.6 + i * 1.1) * fps), 12)}>{c}</Etiqueta>)}
      </div>
    </Escenario>
  );
};

/* 9 · Cierre: el globo entero se enciende ------------------------------------------------------- */
export const E9Cierre: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const enc = entra(f, en(p, 0.3), 40);
  const estilo: Estilo = (pt) => {
    const h = Math.abs(Math.sin(pt[0] * 3.1 + pt[1] * 7.7)) % 1;
    return h < enc ? [VERDE, 1.3] : null;
  };
  const c = entra(f, en(p, 0.62), 20), d = entra(f, en(p, 0.86), 16);
  return (
    <Escenario>
      <Globo lon={lento(f, 0, 300, -40, 60)} lat={15} r={suave(f, 0, 50, 360, 300)} cy={1200} estilo={estilo} opacidad={1 - c * 0.6} />
      <Arriba top={260}>
        <Cinetico texto="No es para leer más noticias." desde={p.voz} tam={92} />
        <Cinetico texto="Es para ver las que faltan." desde={en(p, 0.3)} tam={108} acento={["ver", "las", "que", "faltan."]} />
      </Arriba>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", top: 260 }}>
        <div style={{ opacity: c, scale: String(0.75 + 0.25 * c) }}><Marca tam={120} color={C.bandaTinta} acento={VERDE} giro={f * 5} /></div>
        <div style={{ marginTop: 30, opacity: d, fontFamily: "IBM Plex Mono", fontSize: 30, color: C.bandaTinta2 }}>dgabyjimeneza-star.github.io/radar-global</div>
        <div style={{ marginTop: 22, opacity: d, fontFamily: sans, fontWeight: 900, fontSize: 44, background: VERDE, color: C.banda, padding: "14px 30px", borderRadius: 8 }}>Link en la bio</div>
      </AbsoluteFill>
    </Escenario>
  );
};
