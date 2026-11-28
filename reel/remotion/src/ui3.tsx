// Capa de impacto y subtítulos del reel v3 (voz grabada por la autora).
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import T from "./tiemposV3.json";
import { C, sans } from "./tema";
import { clamp } from "./ui";

export const FPS = 30;
export const fr = (t: number) => Math.round(t * FPS);
export const M = T.M;
const BEAT = 60 / 116;

export const energia3 = (t: number) => {
  let k = 0;
  for (const x of T.impactos) {
    const d = t - x.t;
    if (d >= -0.01 && d < 0.6) k = Math.max(k, Math.exp(-Math.max(0, d) * 8) * x.f);
  }
  return k;
};
const ultimo = (t: number) => T.impactos.reduce((a, x) => (x.t <= t + 0.01 ? x : a), { t: -10, f: 0 });

/** Sacude, empuja el zoom y late con el beat. */
export const Impacto3: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const k = Math.min(1.6, energia3(t));
  const amp = 26 * k;
  const dx = Math.sin(frame * 2.7 + 1) * amp, dy = Math.cos(frame * 3.4) * amp * 0.75;
  const enBeat = t > T.revelacion ? (t - T.revelacion) % BEAT : 99;
  const pulso = t > T.revelacion && t < M.fin_voz ? Math.exp(-enBeat * 14) * 0.012 : 0;
  return <AbsoluteFill style={{ translate: `${dx}px ${dy}px`, rotate: `${Math.sin(frame * 1.9) * k}deg`, scale: String(1 + 0.06 * k + pulso) }}>{children}</AbsoluteFill>;
};

export const Destello3: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const u = ultimo(t), d = t - u.t;
  const flash = d >= 0 && d < 0.13 && u.f >= 1 ? (1 - d / 0.13) * (u.f > 1.2 ? 0.95 : 0.38) : 0;
  const k = Math.min(1, energia3(t));
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,${0.3 + 0.35 * k}) 100%)`, pointerEvents: "none" }} />
      <AbsoluteFill style={{ background: "#F4F1EA", opacity: flash, mixBlendMode: "screen" }} />
    </>
  );
};

/** Subtítulos tipo karaoke: la palabra que suena se enciende. Se ocultan donde la pantalla ya dice la frase. */
export const Subtitulos3: React.FC<{ ocultar: [number, number][] }> = ({ ocultar }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (ocultar.some(([a, b]) => t >= a && t < b)) return null;
  const b = T.subtitulos.find((s) => t >= s.ini - 0.05 && t < s.fin + 0.12);
  if (!b) return null;
  const p = interpolate(frame, [fr(b.ini) - 2, fr(b.ini) + 4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 410, pointerEvents: "none" }}>
      <div style={{ display: "flex", gap: 16, padding: "12px 26px", borderRadius: 14, background: "rgba(5,12,10,.82)", scale: String(0.9 + 0.1 * p), opacity: p,
        fontFamily: sans, fontWeight: 900, fontSize: 58, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
        {b.palabras.map((w, i) => {
          const activa = t >= w.ini - 0.03;
          const actual = b.palabras.reduce((a, x, j) => (t >= x.ini - 0.03 ? j : a), -1);
          return <span key={i} style={{ color: activa ? (i === actual ? C.bandaAcento : C.bandaTinta) : "rgba(238,234,223,.35)" }}>{w.w}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};
