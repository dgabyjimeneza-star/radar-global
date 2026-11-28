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
export const FONDOS: Fondo[] = ["banda", "papel", "papel", "banda", "banda", "papel", "banda", "papel", "banda"];
export const fondoEn = (t: number): Fondo => {
  let f: Fondo = FONDOS[0];
  tiempos.escenas.forEach((e, i) => { if (t >= e.ini - 0.25) f = FONDOS[i]; });
  return f;
};

const CLAVES = /\d|siete|media|veintiocho|quinientas|ochenta|terrorismo|humillada|radar|global|cuatro|tres|cien|doscientos|millones|diez/i;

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
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 300, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 900, textAlign: "center", fontFamily: sans, fontWeight: 900, fontSize: 64, lineHeight: 1.08,
          letterSpacing: "-0.02em", color: oscuro ? C.bandaTinta : C.tinta,
          scale: String(interpolate(p, [0, 1], [0.86, 1])), opacity: interpolate(p, [0, 0.4], [0, 1], clamp),
          textShadow: oscuro ? "0 2px 18px rgba(0,0,0,.35)" : "0 2px 14px rgba(244,241,234,.9)",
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
