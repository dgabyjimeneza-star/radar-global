// Piezas reutilizables: globo de puntos que gira, ventanas 3D con el portal y texto cinético.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import puntos from "./puntos.json";
import { C, display, mono, sans } from "./tema";
import { clamp, SALIDA } from "./ui";

type Punto = [number, number, number, string];
const P = puntos as Punto[];
const RAD = Math.PI / 180;

export type Estilo = (p: Punto) => [string, number] | null; // color y radio (null = color base)

/** Globo ortográfico de puntos. `lon`/`lat`: centro de la cámara; `r`: radio en px. */
export const Globo: React.FC<{ lon: number; lat: number; r: number; cx?: number; cy?: number; estilo?: Estilo; base?: string; opacidad?: number }> = ({
  lon, lat, r, cx = 540, cy = 960, estilo, base = "rgba(94,226,179,0.30)", opacidad = 1,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current; if (!cv) return;
    const g = cv.getContext("2d"); if (!g) return;
    g.clearRect(0, 0, 1080, 1920);
    // halo
    const halo = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.25);
    halo.addColorStop(0, "rgba(61,214,163,0.10)"); halo.addColorStop(1, "rgba(61,214,163,0)");
    g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, r * 1.25, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(238,234,223,0.10)"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    const l0 = lon * RAD, f0 = lat * RAD, sf0 = Math.sin(f0), cf0 = Math.cos(f0);
    const tam = Math.max(1.6, r / 175);
    for (const p of P) {
      const l = p[0] * RAD, f = p[1] * RAD, cf = Math.cos(f), sf = Math.sin(f), dl = l - l0;
      const cosc = sf0 * sf + cf0 * cf * Math.cos(dl);
      if (cosc <= 0) continue;
      const x = cx + r * cf * Math.sin(dl), y = cy - r * (cf0 * sf - sf0 * cf * Math.cos(dl));
      if (y < -20 || y > 1940 || x < -20 || x > 1100) continue;
      const e = estilo ? estilo(p) : null;
      g.globalAlpha = (0.18 + 0.82 * cosc) * opacidad;
      g.fillStyle = e ? e[0] : base;
      g.beginPath(); g.arc(x, y, (e ? e[1] : 1) * tam * (0.55 + 0.45 * cosc), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  });
  return <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", inset: 0 }} />;
};

/** Escenario oscuro con piso en perspectiva y brillo suave. */
export const Escenario: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 50% 40%, #12382D 0%, ${C.banda} 45%, #06140F 100%)`, color: C.bandaTinta, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -540, right: -540, bottom: -200, height: 900, perspective: 900, opacity: 0.35 }}>
        <div style={{ position: "absolute", inset: 0, rotate: "x 72deg", transformOrigin: "50% 100%",
          backgroundImage: "linear-gradient(rgba(94,226,179,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(94,226,179,.35) 1px, transparent 1px)",
          backgroundSize: "80px 80px", backgroundPosition: `0 ${(f * 2) % 80}px` }} />
      </div>
      {children}
    </AbsoluteFill>
  );
};

/** Ventana de navegador flotando en 3D con el portal real adentro. */
export const Ventana: React.FC<{ src: string; desde?: number; vel?: number; ancho?: number; rotY: number; rotX?: number; z?: number; x?: number; y?: number; escala?: number; oscuro?: boolean }> = ({
  src, desde = 0, vel = 1, ancho = 900, rotY, rotX = 8, z = 0, x = 0, y = 0, escala = 1, oscuro,
}) => {
  const { fps } = useVideoConfig();
  const alto = ancho * 900 / 1440;
  const brillo = interpolate(rotY, [-40, 0, 40], [0.0, 0.18, 0.0], clamp);
  return (
    <div style={{ position: "absolute", left: 540 - ancho / 2 + x, top: 960 - alto / 2 + y, width: ancho, perspective: 2200 }}>
      <div style={{ transformStyle: "preserve-3d", rotate: `y ${rotY}deg`, transform: `rotateX(${rotX}deg) translateZ(${z}px) scale(${escala})`, borderRadius: 14, overflow: "hidden",
        boxShadow: "0 60px 120px -40px rgba(0,0,0,.75), 0 0 0 1px rgba(255,255,255,.08)", background: oscuro ? "#0D1110" : "#F4F1EA" }}>
        <div style={{ height: 40, display: "flex", alignItems: "center", gap: 9, padding: "0 16px", background: oscuro ? "#151B19" : "#E6E1D5" }}>
          {["#E06C5E", "#E2B33F", "#5DB86A"].map((c) => <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}
          <span style={{ marginLeft: 16, flex: 1, height: 24, borderRadius: 6, background: oscuro ? "#0D1110" : "#F4F1EA", fontFamily: mono, fontSize: 14, color: "#7A8079", display: "flex", alignItems: "center", paddingLeft: 12 }}>
            dgabyjimeneza-star.github.io/radar-global
          </span>
        </div>
        <Video src={staticFile(src)} trimBefore={Math.round(desde * fps)} playbackRate={vel} muted style={{ width: ancho, height: alto, display: "block" }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(115deg, rgba(255,255,255,${brillo}) 0%, rgba(255,255,255,0) 40%)`, pointerEvents: "none" }} />
      </div>
    </div>
  );
};

export const Telefono: React.FC<{ src: string; desde?: number; vel?: number; ancho?: number; rotY: number; rotX?: number; x?: number; y?: number; z?: number }> = ({
  src, desde = 0, vel = 1, ancho = 380, rotY, rotX = 6, x = 0, y = 0, z = 0,
}) => {
  const { fps } = useVideoConfig();
  const alto = ancho * 1688 / 780;
  return (
    <div style={{ position: "absolute", left: 540 - ancho / 2 + x, top: 960 - alto / 2 + y, perspective: 1800 }}>
      <div style={{ rotate: `y ${rotY}deg`, transform: `rotateX(${rotX}deg) translateZ(${z}px)`, padding: 14, borderRadius: 54, background: "#050807", boxShadow: "0 60px 110px -40px rgba(0,0,0,.8), 0 0 0 2px rgba(255,255,255,.07)" }}>
        <div style={{ width: ancho, height: alto, borderRadius: 42, overflow: "hidden" }}>
          <Video src={staticFile(src)} trimBefore={Math.round(desde * fps)} playbackRate={vel} muted style={{ width: ancho, height: alto, display: "block" }} />
        </div>
      </div>
    </div>
  );
};

/** Texto cinético: cada palabra sube y aparece en cascada. */
export const Cinetico: React.FC<{ texto: string; desde: number; tam?: number; color?: string; acento?: string[]; ancho?: number; fuente?: "display" | "sans"; paso?: number; centrado?: boolean }> = ({
  texto, desde, tam = 96, color = C.bandaTinta, acento = [], ancho = 920, fuente = "display", paso = 3, centrado = true,
}) => {
  const f = useCurrentFrame();
  return (
    <div style={{ width: ancho, display: "flex", flexWrap: "wrap", justifyContent: centrado ? "center" : "flex-start", columnGap: tam * 0.26, rowGap: 0,
      fontFamily: fuente === "display" ? display : sans, fontWeight: fuente === "display" ? 400 : 900, fontSize: tam, lineHeight: 1.04, letterSpacing: fuente === "display" ? "-0.02em" : "-0.03em" }}>
      {texto.split(" ").map((w, i) => {
        const p = interpolate(f, [desde + i * paso, desde + i * paso + 12], [0, 1], { ...clamp, easing: SALIDA });
        const limpio = w.replace(/[¿?¡!.,:…]/g, "").toLowerCase();
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: tam * 0.12 }}>
            <span style={{ display: "inline-block", translate: `0 ${(1 - p) * 105}%`, color: acento.includes(limpio) ? C.bandaAcento : color }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/** Golpe tipográfico: entra grande y se asienta con un pequeño temblor. */
export const Golpe: React.FC<{ children: React.ReactNode; desde: number; tam: number; color?: string }> = ({ children, desde, tam, color = C.bandaAcento }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [desde, desde + 10], [0, 1], { ...clamp, easing: SALIDA });
  const t = f >= desde && f < desde + 12 ? Math.sin((f - desde) * 2.4) * (12 - (f - desde)) * 1.2 : 0;
  return (
    <div style={{ fontFamily: display, fontSize: tam, lineHeight: 0.9, letterSpacing: "-0.04em", color, opacity: p, scale: String(interpolate(p, [0, 1], [1.9, 1])), translate: `${t}px 0`,
      textShadow: "0 20px 60px rgba(0,0,0,.45)" }}>
      {children}
    </div>
  );
};

export const Etiqueta: React.FC<{ children: React.ReactNode; ap: number; color?: string }> = ({ children, ap, color = C.bandaAcento }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "14px 24px", borderRadius: 10, background: "rgba(6,20,15,.72)", border: `2px solid ${color}`,
    fontFamily: sans, fontWeight: 800, fontSize: 38, color: C.bandaTinta, opacity: ap, translate: `0 ${(1 - ap) * 40}px`, backdropFilter: "blur(6px)" }}>
    {children}
  </div>
);
