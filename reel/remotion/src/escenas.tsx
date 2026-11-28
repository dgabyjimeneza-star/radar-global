import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { C, display, mono, sans } from "./tema";
import { clamp, entra, Marca, nf, rebote, Rotulo } from "./ui";

/** voz: frame (local) en que empieza la voz; dur: frames que dura la voz de la escena. */
export type PropsEscena = { readonly voz: number; readonly dur: number };
const en = (p: PropsEscena, frac: number) => Math.round(p.voz + p.dur * frac);

const Fondo: React.FC<{ oscuro?: boolean; children: React.ReactNode }> = ({ oscuro, children }) => (
  <AbsoluteFill style={{ background: oscuro ? C.banda : C.papel, color: oscuro ? C.bandaTinta : C.tinta }}>
    {/* retícula muy sutil de meridianos, como un atlas */}
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity: oscuro ? 0.09 : 0.07 }}>
      {Array.from({ length: 13 }).map((_, i) => <line key={"v" + i} x1={i * 90} y1={0} x2={i * 90} y2={1920} stroke="currentColor" strokeWidth={1} />)}
      {Array.from({ length: 22 }).map((_, i) => <line key={"h" + i} x1={0} y1={i * 90} x2={1080} y2={i * 90} stroke="currentColor" strokeWidth={1} />)}
    </svg>
    {children}
  </AbsoluteFill>
);

const Centro: React.FC<{ children: React.ReactNode; top?: number }> = ({ children, top = 250 }) => (
  <div style={{ position: "absolute", top, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "center" }}>{children}</div>
);

/* 1 · La pregunta ------------------------------------------------------------------ */
export const E1Pregunta: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const a = rebote(f, p.voz - 4, 14), b = rebote(f, en(p, 0.25), 16), c = rebote(f, en(p, 0.6), 16);
  const anillo = interpolate(f, [p.voz, p.voz + p.dur + 12], [0, 1], clamp);
  const cuenta = Math.max(1, 3 - Math.floor(anillo * 3));
  return (
    <Fondo oscuro>
      <Centro top={300}>
        <Rotulo color={C.bandaAcento} style={{ opacity: a, fontSize: 34 }}>Adivina</Rotulo>
        <div style={{ fontFamily: display, fontSize: 86, lineHeight: 1.05, textAlign: "center", marginTop: 40, opacity: b, translate: `0 ${(1 - b) * 30}px` }}>
          Por cada noticia sobre
        </div>
        <div style={{ fontFamily: display, fontSize: 200, lineHeight: 0.95, color: C.bandaAcento, scale: String(0.7 + 0.3 * b), opacity: b }}>África</div>
        <div style={{ fontFamily: display, fontSize: 86, lineHeight: 1.05, marginTop: 30, opacity: c, translate: `0 ${(1 - c) * 30}px` }}>¿cuántas sobre</div>
        <div style={{ fontFamily: display, fontSize: 200, lineHeight: 0.95, opacity: c, scale: String(0.7 + 0.3 * c) }}>Europa?</div>
      </Centro>
      <div style={{ position: "absolute", top: 1240, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: c }}>
        <svg width="190" height="190" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(238,234,223,.2)" strokeWidth="6" />
          <circle cx="50" cy="50" r="44" fill="none" stroke={C.bandaAcento} strokeWidth="6" strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 44} strokeDashoffset={2 * Math.PI * 44 * (1 - anillo)} style={{ rotate: "-90deg", transformOrigin: "50px 50px" }} />
          <text x="50" y="64" textAnchor="middle" fontFamily={display} fontSize="44" fill={C.bandaTinta}>{cuenta}</text>
        </svg>
      </div>
    </Fondo>
  );
};

/* 2 · La respuesta: 7,5× ------------------------------------------------------------ */
const Opcion: React.FC<{ txt: string; ap: number; tachado: number }> = ({ txt, ap, tachado }) => (
  <div style={{ position: "relative", width: 300, height: 220, borderRadius: 8, border: `3px solid ${C.filete}`, background: "#FBF9F4", display: "grid", placeItems: "center",
    opacity: ap * (1 - tachado * 0.55), scale: String(0.8 + 0.2 * ap) }}>
    <span style={{ fontFamily: display, fontSize: 150, color: C.tinta2 }}>{txt}</span>
    <div style={{ position: "absolute", left: 30, right: 30, top: "50%", height: 10, background: C.tinta, borderRadius: 5, rotate: "-12deg", scale: `${tachado} 1`, transformOrigin: "left" }} />
  </div>
);
export const E2Respuesta: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const o1 = rebote(f, en(p, 0.02), 10), o2 = rebote(f, en(p, 0.18), 10), x = entra(f, en(p, 0.36), 8);
  const rev = en(p, 0.55), r = rebote(f, rev, 16), barras = entra(f, rev + 6, 30);
  const sacude = f >= rev && f < rev + 10 ? Math.sin((f - rev) * 2.6) * (10 - (f - rev)) * 1.6 : 0;
  return (
    <Fondo>
      <Centro top={300}>
        <div style={{ display: "flex", gap: 40, opacity: 1 - r }}>
          <Opcion txt="2" ap={o1} tachado={x} />
          <Opcion txt="3" ap={o2} tachado={x} />
        </div>
      </Centro>
      <Centro top={280}>
        <div style={{ fontFamily: display, fontSize: 420, lineHeight: 0.9, color: C.acento, letterSpacing: "-0.04em", opacity: r, scale: String(interpolate(r, [0, 1], [1.8, 1])), translate: `${sacude}px 0` }}>
          7,5<span style={{ fontFamily: sans, fontWeight: 900, fontSize: 170, color: C.tinta }}>×</span>
        </div>
        <div style={{ width: 900, marginTop: 70, opacity: r }}>
          {[["África subsahariana", 1, C.azul], ["Europa", 7.48, C.acento]].map(([n, v, col], i) => (
            <div key={i} style={{ marginBottom: 34 }}>
              <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 40, marginBottom: 12 }}>{n as string}</div>
              <div style={{ height: 56, width: `${(v as number) / 7.48 * 100 * barras}%`, minWidth: 18, background: col as string, borderRadius: "0 6px 6px 0" }} />
            </div>
          ))}
        </div>
      </Centro>
    </Fondo>
  );
};

/* 3 · 10.000 noticias, 10 periódicos ------------------------------------------------ */
const MEDIOS = [["NYT", "EE. UU."], ["AJ", "Catar"], ["DW", "Alemania"], ["SCMP", "Hong Kong"], ["INF", "Argentina"], ["BBC", "R. Unido"], ["PAÍS", "España"], ["HIN", "India"], ["AFN", "Congo"], ["GDN", "R. Unido"]];
export const E3Corpus: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const n = interpolate(f, [p.voz, en(p, 0.45)], [0, 10069], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const sem = interpolate(f, [en(p, 0.68), en(p, 0.98)], [0, 8], clamp);
  return (
    <Fondo>
      <Centro top={290}>
        <Rotulo>Leímos</Rotulo>
        <div style={{ fontFamily: display, fontSize: 250, lineHeight: 1, letterSpacing: "-0.03em", marginTop: 20, fontVariantNumeric: "tabular-nums" }}>{nf(Math.round(n))}</div>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 52, marginTop: 6 }}>noticias internacionales de</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16, marginTop: 50, width: 920 }}>
          {MEDIOS.map(([s, pais], i) => {
            const a = rebote(f, en(p, 0.3) + i * 3, 12);
            return (
              <div key={s} style={{ border: `3px solid ${C.tinta}`, borderRadius: 6, padding: "18px 8px", textAlign: "center", opacity: a, scale: String(0.6 + 0.4 * a), background: "#FBF9F4" }}>
                <div style={{ fontFamily: mono, fontWeight: 600, fontSize: 38 }}>{s}</div>
                <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 22, color: C.tinta2, marginTop: 6 }}>{pais}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: 60, alignItems: "center" }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ width: 72, height: 72, borderRadius: 6, border: `3px solid ${C.acento}`, background: sem > i ? C.acento : "transparent", scale: String(sem > i ? 1 : 0.85) }} />
          ))}
        </div>
        <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 52, marginTop: 20, color: C.acento, opacity: entra(f, en(p, 0.68)) }}>8 semanas</div>
      </Centro>
    </Fondo>
  );
};

/* 4 · Nigeria vs Israel ------------------------------------------------------------- */
export const E4Burbujas: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const a = rebote(f, p.voz, 18), giro = interpolate(f, [en(p, 0.48), en(p, 0.58)], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const R = 230, rn = interpolate(giro, [0, 1], [R, R * Math.sqrt(28 / 587)]), ri = interpolate(giro, [0, 1], [R * Math.sqrt(10 / 233), R]);
  const pais = (nombre: string, r: number, pob: string, notas: string, col: string, x: number) => (
    <div style={{ position: "absolute", left: x - 240, top: 360, width: 480, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ height: 500, display: "flex", alignItems: "center" }}>
        <div style={{ width: r * 2 * a, height: r * 2 * a, borderRadius: "50%", background: col }} />
      </div>
      <div style={{ fontFamily: display, fontSize: 92, marginTop: 20 }}>{nombre}</div>
      <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 56, color: giro > 0.5 ? C.bandaAcento : C.azulClaro, marginTop: 4 }}>{giro > 0.5 ? notas : pob}</div>
    </div>
  );
  return (
    <Fondo oscuro>
      <Centro top={250}>
        <Rotulo color={giro > 0.5 ? C.bandaAcento : C.azulClaro} style={{ fontSize: 38 }}>{giro > 0.5 ? "Notas en el radar" : "Habitantes"}</Rotulo>
      </Centro>
      {pais("Nigeria", rn, "233 M", "28 notas", giro > 0.5 ? C.bandaAcento : C.azulClaro, 290)}
      {pais("Israel", ri, "10 M", "587 notas", giro > 0.5 ? C.bandaAcento : C.azulClaro, 790)}
    </Fondo>
  );
};

/* 5 · Asia del Sur: 1 de cada 4 vs 3 de cada 100 ------------------------------------- */
export const E5Reticula: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const giro = f >= en(p, 0.58);
  const prendidos = giro ? 3 : 25;
  return (
    <Fondo oscuro>
      <Centro top={270}>
        <Rotulo color={giro ? C.bandaAcento : C.azulClaro} style={{ fontSize: 36 }}>Asia del Sur</Rotulo>
        <div style={{ fontFamily: display, fontSize: 96, lineHeight: 1.02, textAlign: "center", marginTop: 26, minHeight: 210 }}>
          {giro ? <>3 de cada 100<br /><span style={{ color: C.bandaAcento }}>noticias</span></> : <>1 de cada 4<br /><span style={{ color: C.azulClaro }}>personas</span></>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 64px)", gap: 18, marginTop: 50 }}>
          {Array.from({ length: 100 }).map((_, i) => {
            const ap = rebote(f, (giro ? en(p, 0.58) : p.voz) + (i % 10) + Math.floor(i / 10), 10);
            const on = i < prendidos;
            return <div key={i} style={{ width: 64, height: 64, borderRadius: giro ? 8 : 32, background: on ? (giro ? C.bandaAcento : C.azulClaro) : "rgba(238,234,223,.16)", scale: String(on ? 0.6 + 0.4 * ap : 1) }} />;
          })}
        </div>
      </Centro>
    </Fondo>
  );
};

/* 6 · Misma noticia, dos titulares ---------------------------------------------------- */
const Tarjeta: React.FC<{ medio: string; pais: string; antes: string; clave: string; despues: string; ap: number; resalta: number; desde: "izq" | "der" }> = ({ medio, pais, antes, clave, despues, ap, resalta, desde }) => (
  <div style={{ width: 900, background: "#FBF9F4", border: `3px solid ${C.tinta}`, borderRadius: 8, padding: "34px 40px", boxShadow: "0 30px 60px -30px rgba(0,0,0,.35)",
    translate: `${(1 - ap) * (desde === "izq" ? -1200 : 1200)}px 0`, rotate: `${(1 - ap) * (desde === "izq" ? -6 : 6)}deg` }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontFamily: sans, fontWeight: 900, fontSize: 36 }}>
      {medio}<span style={{ fontFamily: mono, fontWeight: 500, fontSize: 28, color: C.tinta3 }}>{pais}</span>
    </div>
    <div style={{ fontFamily: display, fontSize: 64, lineHeight: 1.08, marginTop: 20 }}>
      {antes}
      <span style={{ background: `linear-gradient(${C.acentoSuave}, ${C.acentoSuave}) no-repeat 0 85% / ${resalta * 100}% 45%`, color: resalta > 0.5 ? C.acento : C.tinta }}>{clave}</span>
      {despues}
    </div>
  </div>
);
export const E6Titulares: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const r = entra(f, p.voz, 14), t1 = entra(f, en(p, 0.45), 16), h1 = entra(f, en(p, 0.76), 12), t2 = entra(f, en(p, 0.84), 14), h2 = entra(f, en(p, 0.93), 10);
  return (
    <Fondo>
      <Centro top={240}>
        <Rotulo style={{ opacity: r, fontSize: 34 }}>Misma noticia · 27 nov 2026</Rotulo>
        <div style={{ fontFamily: display, fontSize: 70, lineHeight: 1.05, textAlign: "center", marginTop: 20, opacity: r }}>Costa Rica le niega la entrada a la relatora de la ONU</div>
        <div style={{ marginTop: 60 }}><Tarjeta medio="The Hindu" pais="IND" antes="Costa Rica bars entry to UN rapporteur over ‘links to " clave="terrorist acts" despues="’" ap={t1} resalta={h1} desde="izq" /></div>
        <div style={{ fontFamily: display, fontSize: 80, color: C.tinta3, margin: "18px 0", opacity: t2 }}>vs.</div>
        <Tarjeta medio="El País" pais="ESP" antes="Costa Rica niega el ingreso a Francesca Albanese: «Nunca me había sentido tan " clave="humillada" despues="»" ap={t2} resalta={h2} desde="der" />
      </Centro>
    </Fondo>
  );
};

/* 7 · La web en el celular ------------------------------------------------------------- */
export const Celular: React.FC<{ src: string; velocidad: number; desde?: number; ancho?: number }> = ({ src, velocidad, desde = 0, ancho = 560 }) => {
  const { fps } = useVideoConfig();
  const alto = ancho * 1688 / 780;
  return (
    <div style={{ width: ancho + 36, height: alto + 36, borderRadius: 64, background: "#0B0D0C", padding: 18, boxShadow: "0 50px 90px -40px rgba(0,0,0,.6)" }}>
      <div style={{ width: ancho, height: alto, borderRadius: 48, overflow: "hidden", position: "relative", background: C.papel }}>
        <Video src={staticFile(src)} playbackRate={velocidad} trimBefore={Math.round(desde * fps)} muted style={{ width: ancho, height: alto, display: "block" }} />
      </div>
    </div>
  );
};
export const E7Demo: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const a = rebote(f, 0, 18);
  return (
    <Fondo oscuro>
      <Centro top={190}>
        <Rotulo color={C.bandaAcento} style={{ opacity: a, fontSize: 32 }}>Toca un país · compara titulares</Rotulo>
        <div style={{ marginTop: 40, translate: `0 ${(1 - a) * 300}px`, rotate: `${(1 - a) * -4}deg` }}>
          <Celular src="web_pais.mp4" velocidad={2.3} desde={1.6} ancho={540} />
        </div>
      </Centro>
    </Fondo>
  );
};

/* 8 · La capa de juego --------------------------------------------------------------- */
const Brindis: React.FC<{ ap: number; fuerte?: boolean; izq: string; der: string }> = ({ ap, fuerte, izq, der }) => (
  <div style={{ display: "flex", gap: 22, alignItems: "center", background: fuerte ? C.acento : C.tinta, color: fuerte ? "#fff" : C.papel, borderRadius: 10, padding: "26px 34px",
    opacity: ap, translate: `0 ${(1 - ap) * 60}px`, scale: String(0.85 + 0.15 * ap), boxShadow: "0 24px 50px -24px rgba(0,0,0,.5)" }}>
    <span style={{ fontFamily: mono, fontWeight: 600, fontSize: 40, color: fuerte ? "#fff" : "#3DD6A3" }}>{izq}</span>
    <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 40 }}>{der}</span>
  </div>
);
// países con 0 menciones en el corpus comparable (analisis_radar.ipynb, sección 2)
const SELLOS = [["Angola", -8], ["Togo", 6], ["Burundi", -4], ["Sierra Leona", 9], ["Liberia", -10]] as const;
export const E8Juego: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t1 = rebote(f, Math.round(0.5 * fps) + p.voz, 14), t2 = rebote(f, Math.round(1.5 * fps) + p.voz, 14), t3 = rebote(f, Math.round(2.6 * fps) + p.voz, 14);
  const nivel = interpolate(f, [p.voz + 0.4 * fps, p.voz + 3.2 * fps], [0.15, 1], clamp);
  return (
    <Fondo>
      <Centro top={230}>
        <Rotulo style={{ fontSize: 34 }}>Y sí, es un juego</Rotulo>
        <div style={{ width: 900, marginTop: 40, border: `3px solid ${C.tinta}`, borderRadius: 10, padding: "30px 36px", background: "#FBF9F4" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontFamily: display, fontSize: 72 }}>{nivel >= 1 ? "Corresponsal" : "Practicante"}</span>
            <span style={{ fontFamily: mono, fontSize: 34, color: C.tinta3 }}>Nivel {nivel >= 1 ? 2 : 1}</span>
          </div>
          <div style={{ height: 22, background: C.papel2, borderRadius: 4, marginTop: 20, overflow: "hidden" }}>
            <div style={{ width: `${nivel * 100}%`, height: "100%", background: C.acento }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 40, width: 900 }}>
          <Brindis ap={t1} izq="+5" der="historia leída" />
          <Brindis ap={t2} fuerte izq="✓" der="Misión cumplida: un país con < 5 notas" />
        </div>
        <div style={{ position: "relative", width: 900, height: 330, marginTop: 50 }}>
          {SELLOS.map(([n, rot], i) => {
            const a = rebote(f, Math.round((2.6 + i * 0.35) * fps) + p.voz, 12);
            return (
              <div key={n} style={{ position: "absolute", left: i < 3 ? i * 300 : (i - 3) * 470 + 40, top: i > 2 ? 170 : 0, padding: "18px 26px", border: `5px solid ${C.acento}`, borderRadius: 8,
                color: C.acento, fontFamily: sans, fontWeight: 900, fontSize: 40, letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap", rotate: `${rot}deg`,
                opacity: a, scale: String(interpolate(a, [0, 1], [2.2, 1])), background: "rgba(220,237,229,.6)" }}>
                ✓ {n}
              </div>
            );
          })}
          <div style={{ position: "absolute", bottom: -70, left: 0, right: 0, textAlign: "center", fontFamily: sans, fontWeight: 800, fontSize: 36, color: C.tinta2, opacity: t3 }}>
            Tu pasaporte: los países que nadie mira
          </div>
        </div>
      </Centro>
    </Fondo>
  );
};

/* 9 · Cierre ----------------------------------------------------------------------------- */
export const E9Cierre: React.FC<PropsEscena> = (p) => {
  const f = useCurrentFrame();
  const a = entra(f, p.voz, 16), b = entra(f, en(p, 0.3), 16), c = rebote(f, en(p, 0.62), 20), d = entra(f, en(p, 0.85), 16);
  return (
    <Fondo oscuro>
      <Centro top={330}>
        <div style={{ fontFamily: display, fontSize: 104, lineHeight: 1.02, textAlign: "center", opacity: a, translate: `0 ${(1 - a) * 30}px` }}>No es para leer más noticias.</div>
        <div style={{ fontFamily: display, fontSize: 124, lineHeight: 1.0, textAlign: "center", color: C.bandaAcento, marginTop: 40, opacity: b, translate: `0 ${(1 - b) * 30}px` }}>Es para ver las que faltan.</div>
        <div style={{ marginTop: 120, opacity: c, scale: String(0.7 + 0.3 * c) }}>
          <Marca tam={120} color={C.bandaTinta} acento={C.bandaAcento} giro={f * 5} />
        </div>
        <div style={{ fontFamily: mono, fontWeight: 500, fontSize: 32, marginTop: 40, color: C.bandaTinta2, opacity: d }}>dgabyjimeneza-star.github.io/radar-global</div>
        <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 46, marginTop: 24, opacity: d, background: C.bandaAcento, color: C.banda, padding: "16px 32px", borderRadius: 8 }}>Link en la bio</div>
      </Centro>
    </Fondo>
  );
};
