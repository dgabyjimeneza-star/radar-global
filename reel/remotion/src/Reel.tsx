import React from "react";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import tiempos from "./tiempos.json";
import { L1Audiencia, L2Problema, L3Sesgo, L4Revelacion, L5QueEs, L6Mapa, L7Compara, L8Briefing, L9Invisible, L10Llamado } from "./escenasLanzamiento";
import { Cabecera, Destello, Impacto, Latigo, Progreso, Subtitulos } from "./ui";

const ESCENAS = [L1Audiencia, L2Problema, L3Sesgo, L4Revelacion, L5QueEs, L6Mapa, L7Compara, L8Briefing, L9Invisible, L10Llamado];
const ADELANTO = 0.25; // la escena entra un poco antes que la voz (con el latigazo)
const SOLAPE = 7; // frames en que la escena saliente sigue visible bajo la entrante
const REV = 3; // índice de la revelación: corte seco a negro, sin latigazo

export const Reel: React.FC = () => {
  const { fps, durationInFrames } = useVideoConfig();
  const E = tiempos.escenas;
  return (
    <AbsoluteFill style={{ background: "#06100D" }}>
      <Impacto>
        {E.map((e, i) => {
          const Escena = ESCENAS[i];
          const desde = i === 0 ? 0 : Math.round((e.ini - ADELANTO) * fps);
          const hasta = i < E.length - 1 ? Math.round((E[i + 1].ini - ADELANTO) * fps) : durationInFrames;
          const ultima = i === E.length - 1;
          const sale = !ultima && i + 1 !== REV;
          return (
            <Sequence key={e.n} name={`Escena ${e.n}`} from={desde} durationInFrames={hasta - desde + (sale ? SOLAPE : 0)}>
              <Latigo id={`latigo${i}`} dir={i % 2 ? -1 : 1} dur={hasta - desde} entra={i > 0 && i !== REV} sale={sale}>
                <Escena voz={Math.round(e.ini * fps) - desde} dur={Math.round((e.fin - e.ini) * fps)} />
              </Latigo>
            </Sequence>
          );
        })}
      </Impacto>
      <Destello />
      <Progreso />
      <Cabecera />
      <Subtitulos />
      <Audio src={staticFile("mezcla.wav")} />
    </AbsoluteFill>
  );
};
