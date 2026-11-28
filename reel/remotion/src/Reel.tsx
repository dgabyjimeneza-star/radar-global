import React from "react";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import tiempos from "./tiempos.json";
import { L1Audiencia, L2Problema, L3Sesgo, L4Revelacion, L5QueEs, L6Mapa, L7Compara, L8Briefing, L9Invisible, L10Llamado } from "./escenasLanzamiento";
import { Cabecera, Progreso, Subtitulos } from "./ui";

const ESCENAS = [L1Audiencia, L2Problema, L3Sesgo, L4Revelacion, L5QueEs, L6Mapa, L7Compara, L8Briefing, L9Invisible, L10Llamado];
const ADELANTO = 0.25; // la escena aparece un poco antes que la voz (detrás de la cortina)

export const Reel: React.FC = () => {
  const { fps, durationInFrames } = useVideoConfig();
  const E = tiempos.escenas;
  return (
    <AbsoluteFill style={{ background: "#0E2A22" }}>
      {E.map((e, i) => {
        const Escena = ESCENAS[i];
        const desde = i === 0 ? 0 : Math.round((e.ini - ADELANTO) * fps);
        const hasta = i < E.length - 1 ? Math.round((E[i + 1].ini - ADELANTO) * fps) : durationInFrames;
        return (
          <Sequence key={e.n} name={`Escena ${e.n}`} from={desde} durationInFrames={hasta - desde}>
            <Escena voz={Math.round(e.ini * fps) - desde} dur={Math.round((e.fin - e.ini) * fps)} />
          </Sequence>
        );
      })}
      <Progreso />
      <Cabecera />
      <Subtitulos />
      <Audio src={staticFile("mezcla.wav")} />
    </AbsoluteFill>
  );
};
