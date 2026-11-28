import { continueRender, delayRender, staticFile } from "remotion";

// Misma identidad que la web: papel + tinta + un solo acento esmeralda.
export const C = {
  papel: "#F4F1EA",
  papel2: "#EBE6DA",
  tinta: "#141614",
  tinta2: "#4B504C",
  tinta3: "#7A8079",
  filete: "#D8D2C4",
  acento: "#0F7B5F",
  acentoSuave: "#DCEDE5",
  banda: "#0E2A22",
  bandaTinta: "#EEEADF",
  bandaTinta2: "#A9BDB4",
  bandaAcento: "#5EE2B3",
  azul: "#4A63C9",
  azulClaro: "#8B9DF4",
};

// Fuentes locales (public/fuentes), así el render no depende de internet.
const FUENTES: [string, string, string][] = [
  ["Gloock", "Gloock-400", "400"],
  ["Schibsted Grotesk", "SchibstedGrotesk-600", "600 900"],
  ["IBM Plex Mono", "IBMPlexMono-500", "500"],
  ["IBM Plex Mono", "IBMPlexMono-600", "600"],
];
const espera = delayRender("Cargando fuentes locales");
Promise.all(
  FUENTES.map(([familia, archivo, peso]) =>
    new FontFace(familia, `url(${staticFile(`fuentes/${archivo}.woff2`)}) format("woff2")`, { weight: peso }).load().then((f) => document.fonts.add(f)),
  ),
).then(() => continueRender(espera));

export const display = "Gloock";
export const sans = "Schibsted Grotesk";
export const mono = "IBM Plex Mono";

export type Fondo = "papel" | "banda";
