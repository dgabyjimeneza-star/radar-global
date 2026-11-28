import React from "react";
import { Composition } from "remotion";
import { Reel } from "./Reel";
import tiempos from "./tiempos.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="RadarGlobalReel" component={Reel} durationInFrames={Math.ceil(tiempos.total * 30)} fps={30} width={1080} height={1920} />
    </>
  );
};
