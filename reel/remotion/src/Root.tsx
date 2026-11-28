import React from "react";
import { Composition } from "remotion";
import { Reel } from "./Reel";
import tiempos from "./tiempos.json";
import { ReelV3 } from "./ReelV3";
import tiemposV3 from "./tiemposV3.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="RadarGlobalReel" component={Reel} durationInFrames={Math.ceil(tiempos.total * 30)} fps={30} width={1080} height={1920} />
      <Composition id="RadarGlobalV3" component={ReelV3} durationInFrames={Math.ceil(tiemposV3.total * 30)} fps={30} width={1080} height={1920} />
    </>
  );
};
