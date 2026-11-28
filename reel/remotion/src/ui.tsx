import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import tiempos from "./tiempos.json";
import { C, display, Fondo, mono, sans } from "./tema";

export const SALIDA = Easing.bezier(0.23, 1, 0.32, 1);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 entre `desde` y `desde + dur` (en frames) con curva de salida. */
export const entra = (frame: number, desde: number, dur = 18) =>
  interpolate(frame, [desde, desde + dur], [0, 1], { ...clamp, easing: SALIDA });

/** Resorte simple con rebote leve (0→1). */
export const rebote = (frame: number, desde: number, dur = 22) =>
  interpolate(frame, [desde, desde + dur], [0, 1], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) });

// fondo de cada escena (para colorear subtítulos y la barra superior)
export const FONDOS: Fondo[] = Array(12).fill("banda");
export const fondoEn = (t: number): Fondo => {
  let f: Fondo = FONDOS[0];
  tiempos.escenas.forEach((e, i) => { if (t >= e.ini - 0.25) f = FONDOS[i]; });
  return f;
};

const CLAVES = /\d|siete|media|radar|global|diez|cuarenta|seis|cinco|sudán|áfrica|europa|gratis|ninguna/i;

export const Subtitulos: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const actual = tiempos.subtitulos.find((s) => t >= s.ini && t < s.fin + 0.08);
  if (!actual) return null;
  const desde = Math.round(actual.ini * fps);
  const p = rebote(frame, desde, 9);
  const oscuro = fondoEn(t) === "banda";
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 250, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 900, textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: 54, lineHeight: 1.08,
          letterSpacing: "-0.02em", color: oscuro ? C.bandaTinta : C.tinta,
          scale: String(interpolate(p, [0, 1], [0.86, 1])), opacity: interpolate(p, [0, 0.4], [0, 1], clamp),
          background: "rgba(6,16,13,.78)", padding: "14px 26px", borderRadius: 14,
        }}
      >
        {actual.texto.split(" ").map((w, i) => (
          <span key={i} style={{ color: CLAVES.test(w) ? (oscuro ? C.bandaAcento : C.acento) : undefined }}>
            {w}{" "}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Barra de progreso tipo historias: un segmento por escena. */
export const Progreso: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const oscuro = fondoEn(t) === "banda";
  return (
    <div style={{ position: "absolute", top: 64, left: 64, right: 64, display: "flex", gap: 10 }}>
      {tiempos.escenas.map((e, i) => {
        const fin = i < tiempos.escenas.length - 1 ? tiempos.escenas[i + 1].ini : tiempos.total;
        const p = interpolate(t, [e.ini - 0.3, fin - 0.3], [0, 1], clamp);
        return (
          <div key={i} style={{ flex: 1, height: 7, borderRadius: 4, background: oscuro ? "rgba(238,234,223,.22)" : "rgba(20,22,20,.14)", overflow: "hidden" }}>
            <div style={{ width: `${p * 100}%`, height: "100%", background: oscuro ? C.bandaAcento : C.acento }} />
          </div>
        );
      })}
    </div>
  );
};

export const Marca: React.FC<{ tam?: number; color?: string; acento?: string; giro?: number }> = ({ tam = 46, color = C.tinta, acento = C.acento, giro = 0 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: tam * 0.28 }}>
    <svg width={tam} height={tam} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke={color} strokeWidth="2" />
      <path d="M16 16 L16 1.5 A14.5 14.5 0 0 1 29.7 11.2 Z" fill={acento} opacity={0.35} style={{ transformOrigin: "16px 16px", rotate: `${giro}deg` }} />
      <circle cx="16" cy="16" r="2.4" fill={color} />
      <circle cx="22.5" cy="8.5" r="2.4" fill={acento} />
    </svg>
    <span style={{ fontFamily: sans, fontWeight: 900, fontSize: tam * 0.62, letterSpacing: "-0.035em", color }}>
      Radar<span style={{ fontFamily: display, fontWeight: 400, marginLeft: tam * 0.05 }}>Global</span>
    </span>
  </div>
);

export const Cabecera: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const oscuro = fondoEn(frame / fps) === "banda";
  return (
    <div style={{ position: "absolute", top: 100, left: 64 }}>
      <Marca tam={44} color={oscuro ? C.bandaTinta : C.tinta} acento={oscuro ? C.bandaAcento : C.acento} giro={frame * 4} />
    </div>
  );
};

/** Cortina verde que barre la pantalla en cada cambio de escena. */
export const Cortina: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      {tiempos.escenas.slice(1).map((e, i) => {
        const c = Math.round((e.ini - 0.25) * fps);
        const y = interpolate(frame, [c - 6, c, c + 6], [100, 0, -100], clamp);
        if (frame < c - 6 || frame > c + 6) return null;
        return <AbsoluteFill key={i} style={{ background: C.acento, translate: `0 ${y}%` }} />;
      })}
    </>
  );
};

export const Rotulo: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = C.acento, style }) => (
  <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 30, letterSpacing: "0.14em", textTransform: "uppercase", color, ...style }}>{children}</div>
);

export const Mono: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <span style={{ fontFamily: mono, fontWeight: 500, ...style }}>{children}</span>
);

export const nf = (n: number, d = 0) => new Intl.NumberFormat("es", { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);

/* ---------------------------------------------------------------- impacto (sincronizado con la música) */
const BEAT = 60 / 116;
/** Energía 0→1 del último impacto (decae en ~0,4 s). La revelación pega más fuerte. */
export const energia = (t: number) => {
  let k = 0;
  for (const x of tiempos.impactos) {
    const d = t - x;
    if (d >= -0.01 && d < 0.6) k = Math.max(k, Math.exp(-Math.max(0, d) * 8) * (Math.abs(x - tiempos.revelacion) < 0.05 ? 1.5 : 1));
  }
  return k;
};
const ultimoImpacto = (t: number) => tiempos.impactos.reduce((a, x) => (x <= t + 0.01 ? x : a), -10);

/** Sacude, empuja el zoom y late con el beat a todo lo que envuelve. */
export const Impacto: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const k = Math.min(1.5, energia(t));
  const amp = 30 * k;
  const dx = Math.sin(frame * 2.7 + 1) * amp, dy = Math.cos(frame * 3.4) * amp * 0.75;
  const giro = Math.sin(frame * 1.9) * k * 1.1;
  // pulso con el bombo después de la revelación
  const rev = tiempos.revelacion;
  const enBeat = t > rev ? (t - rev) % BEAT : 99;
  const pulso = t > rev && t < tiempos.escenas[tiempos.escenas.length - 1].fin ? Math.exp(-enBeat * 14) * 0.014 : 0;
  return (
    <AbsoluteFill style={{ translate: `${dx}px ${dy}px`, rotate: `${giro}deg`, scale: String(1 + 0.065 * k + pulso) }}>{children}</AbsoluteFill>
  );
};

/** Destello blanco + viñeta en cada impacto, y negro seco antes de la revelación. */
export const Destello: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const d = t - ultimoImpacto(t);
  const esRev = Math.abs(ultimoImpacto(t) - tiempos.revelacion) < 0.05;
  const flash = d >= 0 && d < 0.14 ? (1 - d / 0.14) * (esRev ? 0.95 : 0.42) : 0;
  const negro = t >= tiempos.revelacion - 0.55 && t < tiempos.revelacion ? 1 : 0;
  const k = energia(t);
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,${0.35 + 0.35 * Math.min(1, k)}) 100%)`, pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "#000", opacity: negro }} />
      <AbsoluteFill style={{ background: "#F4F1EA", opacity: flash, mixBlendMode: "screen" }} />
    </>
  );
};

/** Latigazo horizontal con desenfoque de movimiento al entrar y salir de una escena. */
export const Latigo: React.FC<{ id: string; dir: 1 | -1; dur: number; entra?: boolean; sale?: boolean; children: React.ReactNode }> = ({ id, dir, dur, entra: conEntrada = true, sale = true, children }) => {
  const f = useCurrentFrame();
  const pIn = conEntrada ? interpolate(f, [0, 7], [1, 0], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) }) : 0;
  const pOut = sale ? interpolate(f, [dur, dur + 7], [0, 1], { ...clamp, easing: Easing.bezier(0.7, 0, 0.84, 0) }) : 0;
  const x = pIn * dir * 1180 - pOut * dir * 520;
  const blur = Math.max(pIn, pOut) * 60;
  return (
    <AbsoluteFill style={{ translate: `${x}px 0`, filter: blur > 0.5 ? `url(#${id})` : undefined }}>
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter>
      </svg>
      {children}
    </AbsoluteFill>
  );
};

/** Palabra a pantalla completa: cae enorme, se asienta con separación de color y sale empujada. */
export const Palabra: React.FC<{ children: React.ReactNode; desde: number; hasta: number; tam?: number; color?: string; fondo?: string; y?: number; fuente?: "display" | "sans" }> = ({
  children, desde, hasta, tam = 200, color = C.bandaTinta, fondo, y = 0, fuente = "sans",
}) => {
  const f = useCurrentFrame();
  if (f < desde || f > hasta + 1) return null;
  const p = interpolate(f, [desde, desde + 5], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const e = interpolate(f, [hasta - 4, hasta], [0, 1], clamp);
  const off = 22 * Math.exp(-(f - desde) / 3.5) + 3;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", background: fondo, opacity: fondo ? 1 - e : 1 }}>
      <div style={{
        translate: `0 ${y}px`, textAlign: "center", fontFamily: fuente === "display" ? display : sans, fontWeight: fuente === "display" ? 400 : 900, fontSize: tam, lineHeight: 0.86,
        letterSpacing: fuente === "display" ? "-0.04em" : "-0.05em", textTransform: fuente === "sans" ? "uppercase" : undefined, color,
        scale: String(interpolate(p, [0, 1], [2.6, 1]) * (1 + 0.35 * e)), opacity: Math.min(p * 2, 1) * (1 - e),
        textShadow: `${off}px 0 0 rgba(255,64,110,.75), ${-off}px 0 0 rgba(64,220,255,.75)`,
      }}>{children}</div>
    </AbsoluteFill>
  );
};

/** Letras que caen una por una (para la marca). */
export const Letras: React.FC<{ texto: string; desde: number; paso?: number; tam?: number; color?: string }> = ({ texto, desde, paso = 2, tam = 220, color = C.bandaTinta }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      {texto.split("").map((l, i) => {
        const a = desde + i * paso;
        const p = interpolate(f, [a, a + 4], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
        const off = f >= a ? 16 * Math.exp(-(f - a) / 3) : 0;
        return (
          <span key={i} style={{ display: "inline-block", fontFamily: sans, fontWeight: 900, fontSize: tam, lineHeight: 0.9, letterSpacing: "-0.05em", color,
            opacity: p, scale: String(interpolate(p, [0, 1], [3, 1])), translate: `0 ${(1 - p) * -60}px`,
            textShadow: `${off}px 0 0 rgba(255,64,110,.8), ${-off}px 0 0 rgba(64,220,255,.8)` }}>{l === " " ? " " : l}</span>
        );
      })}
    </div>
  );
};
