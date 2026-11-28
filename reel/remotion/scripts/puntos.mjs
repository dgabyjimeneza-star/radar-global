// Precalcula un mapa del mundo hecho de puntos (cada punto sabe su país y región).
import fs from "node:fs";
import { geoContains, geoBounds } from "d3-geo";
import { feature } from "topojson-client";
const mundo = JSON.parse(fs.readFileSync("../../web/vendor/countries-110m.json", "utf8"));
const paises = JSON.parse(fs.readFileSync("../../web/data/paises.json", "utf8"));
const isoDeNum = Object.fromEntries(Object.entries(paises).filter(([, p]) => p.n > 0).map(([iso, p]) => [p.n, [iso, p.r]]));
const feats = feature(mundo, mundo.objects.countries).features.filter((f) => f.id !== "010");
const cajas = feats.map((f) => geoBounds(f));
const PASO = 1.25, out = [];
for (let lat = -58; lat <= 82; lat += PASO) {
  const pasoLon = PASO / Math.max(0.35, Math.cos((lat * Math.PI) / 180));   // densidad pareja en la esfera
  for (let lon = -180; lon < 180; lon += pasoLon) {
    for (let i = 0; i < feats.length; i++) {
      const [[x0, y0], [x1, y1]] = cajas[i];
      if (lat < y0 || lat > y1 || (x0 <= x1 && (lon < x0 || lon > x1))) continue;
      if (geoContains(feats[i], [lon, lat])) { const m = isoDeNum[+feats[i].id] || ["", -1]; out.push([+lon.toFixed(2), +lat.toFixed(2), m[1], m[0]]); break; }
    }
  }
}
fs.writeFileSync("src/puntos.json", JSON.stringify(out));
console.log("puntos:", out.length);
