"""Exporta los datos procesados para la web estática (web/data/).

  python exportar_web.py

Genera JSON compactos + embeddings int8 para la búsqueda por significado en el
navegador. No exporta texto completo: solo títulos, resúmenes cortos y enlaces.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
import pycountry

from radar import analisis as A
from radar import db
from radar import traduccion as TR
from radar.fuentes import FUENTES
from radar.nlp import TEMAS
from radar.paises import REGION_DE, REGIONES, nombres_iso

OUT = Path(__file__).resolve().parent / "web" / "data"

TEMA_INFO = {  # id, corto ES, corto EN, largo EN
    "Conflictos armados y seguridad": ("conflicto", "Conflictos", "Conflict", "Armed conflict & security"),
    "Democracia, elecciones y autoritarismo": ("democracia", "Democracia", "Democracy", "Democracy, elections & authoritarianism"),
    "Organismos multilaterales y diplomacia": ("diplomacia", "Diplomacia", "Diplomacy", "Multilateralism & diplomacy"),
    "Cambio climático y medio ambiente": ("clima", "Clima", "Climate", "Climate & environment"),
    "Economía global, comercio y aranceles": ("economia", "Economía", "Economy", "Global economy, trade & tariffs"),
    "Tecnología, IA y gobernanza digital": ("tecnologia", "Tecnología", "Tech & AI", "Tech, AI & digital governance"),
    "Energía y recursos": ("energia", "Energía", "Energy", "Energy & resources"),
    "Derechos humanos": ("ddhh", "Derechos humanos", "Human rights", "Human rights"),
    "Migración y refugiados": ("migracion", "Migración", "Migration", "Migration & refugees"),
    "Salud global": ("salud", "Salud", "Health", "Global health"),
}
REGION_EN = {"América del Norte": "North America", "Centroamérica y Caribe": "Central America & Caribbean",
             "Sudamérica": "South America", "Europa": "Europe",
             "Oriente Medio y Norte de África": "Middle East & North Africa",
             "África subsahariana": "Sub-Saharan Africa", "Asia del Sur y Central": "South & Central Asia",
             "Asia Oriental": "East Asia", "Sudeste Asiático": "Southeast Asia", "Oceanía": "Oceania"}
EN_FIX = {"RUS": "Russia", "IRN": "Iran", "KOR": "South Korea", "PRK": "North Korea", "BOL": "Bolivia",
          "VEN": "Venezuela", "TZA": "Tanzania", "SYR": "Syria", "MDA": "Moldova", "VNM": "Vietnam", "LAO": "Laos",
          "COD": "DR Congo", "COG": "Congo", "TWN": "Taiwan", "PSE": "Palestine", "TUR": "Türkiye", "VAT": "Vatican",
          "FSM": "Micronesia", "CZE": "Czechia", "GBR": "United Kingdom", "USA": "United States", "XKX": "Kosovo",
          "CIV": "Côte d'Ivoire", "BRN": "Brunei", "MKD": "North Macedonia", "HKG": "Hong Kong"}

# Ejemplos editoriales para "Misma historia, otras miradas" (ver hallazgos.md)
CURADOS = {
    "Albanese": {
        "es": "Mismo hecho: un medio pone en el titular la acusación de «terrorismo»; otro, la palabra «humillada».",
        "en": "Same event: one outlet headlines the 'terrorism' accusation; another, the word 'humiliated'.",
        "notas": {"The Hindu": ["la acusación del gobierno", "the government's accusation"],
                  "El País": ["la voz de Albanese", "Albanese's own words"],
                  "BBC Mundo": ["lo excepcional de la medida", "how unusual the move is"],
                  "DW Español": ["su respuesta", "her response"],
                  "Al Jazeera": ["la identifica por Gaza", "identifies her through Gaza"],
                  "South China Morning Post": ["«experta en derechos humanos»", "'human rights expert'"],
                  "Infobae": ["el doctorado por videollamada", "the video-call doctorate"]}},
    "Zelens": {
        "es": "Dos medios llevan la comparación con Hitler al titular; otros la dejan fuera.",
        "en": "Two outlets put the Hitler comparison in the headline; others leave it out.",
        "notas": {"El País": ["la comparación con Hitler", "the Hitler comparison"],
                  "South China Morning Post": ["la comparación con Hitler", "the Hitler comparison"],
                  "BBC Mundo": ["«extraña» amistad", "a 'strange' friendship"],
                  "DW Español": ["sin Hitler", "no Hitler"],
                  "The Hindu": ["la petición a EE. UU.", "the request to the US"]}},
    "Kuwait": {
        "es": "¿Quién es el sujeto? Unos abren con «Irán niega»; otros atribuyen el ataque a Irán; otro no nombra a nadie.",
        "en": "Who is the subject? Some lead with 'Iran denies'; others blame Iran; one names no one.",
        "notas": {"Africanews": ["«Irán niega»", "'Iran denies'"],
                  "South China Morning Post": ["«Irán niega»", "'Iran denies'"],
                  "The New York Times": ["atribuye a Irán", "blames Iran"],
                  "DW Español": ["atribuye a Irán", "blames Iran"],
                  "The Hindu": ["no nombra responsable", "names no one"]}},
}


def corto(texto: str, max_chars: int = 240) -> str:
    if not isinstance(texto, str):
        return ""
    frases = re.split(r"(?<=[\.\!\?])\s+", texto.strip())
    out = ""
    for f in frases:
        if len(out) + len(f) > max_chars and out:
            break
        out = (out + " " + f).strip()
    return out[:max_chars + 40]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    notas = A.cargar_notas_unicas().sort_values("fecha").reset_index(drop=True)
    historias = db.cargar_tabla("historias")
    temas_lista = list(TEMA_INFO)
    tema_idx = {t: i for i, t in enumerate(temas_lista)}
    medios = sorted(notas["medio"].unique(), key=lambda m: -int((notas["medio"] == m).sum()))
    medio_idx = {m: i for i, m in enumerate(medios)}
    fuente_de = {v["medio"]: k for k, v in FUENTES.items()}
    dic = TR.diccionario()

    def tr(texto):
        """(idioma original 0=es/1=en, traducción al otro idioma o "")."""
        if not isinstance(texto, str) or not texto:
            return 0, ""
        o = TR.idioma(texto)
        return int(o == "en"), dic.get(TR.clave(texto, f"{o}-{'es' if o == 'en' else 'en'}"), "")

    # ---------------- historias
    historias = historias.sort_values(["n_medios", "n_notas"], ascending=False).reset_index(drop=True)
    hid_idx = {h: i for i, h in enumerate(historias["historia_id"])}
    id_idx = {i: k for k, i in enumerate(notas["id"])}
    H = []
    for r in historias.itertuples():
        ids = [id_idx[i] for i in r.ids if i in id_idx]
        if not ids:
            continue
        s_ = corto(r.resumen) if r.n_medios >= 2 and r.resumen != r.titulo else ""
        lt, tt = tr(r.titulo)
        H.append({"id": r.historia_id.replace("h", "", 1), "t": r.titulo, "r": int(bool(r.titulo_reconstruido)),
                  "l": lt, "tt": tt, "s": s_, "sl": tr(r.resumen)[0] if s_ else 0, "st": corto(tr(r.resumen)[1]) if s_ else "",
                  "a": r.fecha_inicio.strftime("%Y-%m-%d"), "b": r.fecha_fin.strftime("%Y-%m-%d"),
                  "m": [medio_idx[m] for m in r.medios if m in medio_idx],
                  "tm": [tema_idx[t] for t in r.temas if t in tema_idx], "p": list(r.paises)[:5], "n": ids})

    # ---------------- notas (arreglos compactos)
    N = {"m": [medio_idx[m] for m in notas["medio"]],
         "f": notas["fecha"].dt.strftime("%Y-%m-%d").tolist(),
         "t": notas["titulo"].tolist(),
         "l": [], "tt": [],
         "u": notas["url"].tolist(),
         "r": notas["titulo_reconstruido"].astype(int).tolist(),
         "tm": [[tema_idx[t] for t in ts if t in tema_idx] for ts in notas["temas"]],
         "p": [list(ps) for ps in notas["paises"]],
         "h": [hid_idx.get(h, -1) for h in notas["historia_id"]]}
    for x in N["t"]:
        a, b = tr(x)
        N["l"].append(a); N["tt"].append(b)
    # el índice de historia debe apuntar a la lista H ya filtrada
    remap = {}
    k = 0
    for r in historias.itertuples():
        if any(i in id_idx for i in r.ids):
            remap[hid_idx[r.historia_id]] = k
            k += 1
    N["h"] = [remap.get(h, -1) for h in N["h"]]

    # ---------------- países
    nom = nombres_iso()
    P = {}
    for c in pycountry.countries:
        if c.alpha_3 in REGION_DE or c.alpha_3 in nom:
            P[c.alpha_3] = {"es": nom.get(c.alpha_3, c.name), "en": EN_FIX.get(c.alpha_3, getattr(c, "common_name", c.name)),
                            "r": list(REGIONES).index(REGION_DE[c.alpha_3]) if c.alpha_3 in REGION_DE else -1,
                            "n": int(c.numeric)}
    P["XKX"] = {"es": "Kosovo", "en": "Kosovo", "r": list(REGIONES).index("Europa"), "n": -1}

    # ---------------- análisis (corpus comparable)
    comp = A.corpus_comparable(notas)
    reg = A.regiones(comp)
    tp = A.proporciones(comp, "temas")
    termo = A.termometro(comp)
    cnt = A.conteo_paises(comp)
    pob = A.poblacion()
    cif = A.cifras_clave(comp)
    analisis = {
        "periodo": ["2026-10-03", "2026-11-27"], "cifras": cif,
        "regiones": [{"es": r, "en": REGION_EN[r], "notas": round(float(x.promedio_medios), 2),
                      "pob": round(float(x.pct_poblacion), 2), "indice": round(float(x.indice_atencion), 2)}
                     for r, x in reg.iterrows()],
        "temas": [{"i": tema_idx[t], "pct": round(float(tp.loc[t, "promedio_medios"]), 2),
                   "porMedio": {m: round(float(tp.loc[t, m]), 1) for m in A.HIST}} for t in tp.index],
        "termo": {"semanas": [s.strftime("%Y-%m-%d") for s in termo.index],
                  "series": {str(tema_idx[t]): [round(float(v), 2) for v in termo[t]] for t in termo.columns}},
        "conteoPaises": {k_: int(v) for k_, v in cnt.items()},
        "poblacion": {k_: int(v) for k_, v in pob.items()},
    }

    # ---------------- misma historia, otras miradas
    multi = []
    nidx = notas.set_index("id")
    for r in historias.itertuples():
        if len(r.paises_medios) < 3:
            continue
        g = notas[notas["id"].isin(r.ids)].sort_values("fecha").drop_duplicates("medio")
        reales = g[~g["titulo_reconstruido"].astype(bool)]
        if len(reales) < 3:
            continue
        cur = next((c for k_, c in CURADOS.items() if k_.lower() in r.titulo.lower()), None)
        filas = []
        for x in g.itertuples():
            nota = (cur or {}).get("notas", {}).get(x.medio)
            lt, tt = tr(x.titulo)
            filas.append({"m": medio_idx[x.medio], "t": x.titulo, "u": x.url, "r": int(bool(x.titulo_reconstruido)), "l": lt, "tt": tt,
                          "nes": nota[0] if nota else "", "nen": nota[1] if nota else ""})
        multi.append({"h": remap[hid_idx[r.historia_id]], "fecha": r.fecha_inicio.strftime("%Y-%m-%d"),
                      "es": (cur or {}).get("es", ""), "en": (cur or {}).get("en", ""), "filas": filas,
                      "curado": int(cur is not None), "nr": len(reales)})
    multi.sort(key=lambda x: (-x["curado"], -x["nr"]))
    multi = multi[:14]

    # ---------------- juego
    quiz = []
    for s in multi[:12]:
        reales = [f for f in s["filas"] if not f["r"]]
        if len(reales) < 3:
            continue
        resp = reales[0] if s["curado"] else reales[len(reales) // 2]
        opciones = sorted({f["m"] for f in s["filas"]})[:4]
        if resp["m"] not in opciones:
            opciones = opciones[:3] + [resp["m"]]
        quiz.append({"tipo": "titular", "t": resp["t"], "ok": resp["m"], "op": sorted(opciones), "h": s["h"]})
    pares = [("NGA", "ISR"), ("IND", "UKR"), ("BGD", "TWN"), ("PAK", "FRA"), ("IDN", "YEM"), ("ETH", "VEN")]
    total = notas[["id", "paises"]].explode("paises").dropna()["paises"].value_counts()  # todo el radar
    for a, b in pares:
        quiz.append({"tipo": "pais", "a": a, "b": b, "na": int(total.get(a, 0)), "nb": int(total.get(b, 0)),
                     "pa": int(pob.get(a, 0)), "pb": int(pob.get(b, 0))})
    quiz += [
        {"tipo": "cifra", "clave": "europa_por_africa", "v": round(cif["europa_por_africa"], 1), "min": 1, "max": 15, "paso": 0.5},
        {"tipo": "cifra", "clave": "usa_pct", "v": round(cif["usa_pct"], 1), "min": 0, "max": 50, "paso": 1},
        {"tipo": "cifra", "clave": "salud_pct", "v": round(float(tp.loc["Salud global", "promedio_medios"]), 1), "min": 0, "max": 30, "paso": 0.5},
        {"tipo": "cifra", "clave": "asia_sur", "v": round(cif["asia_sur_notas"], 1), "min": 0, "max": 30, "paso": 0.5},
    ]

    meta = {
        "actualizado": pd.Timestamp.now(tz="UTC").strftime("%Y-%m-%dT%H:%MZ"),
        "desde": notas["fecha"].min().strftime("%Y-%m-%d"), "hasta": notas["fecha"].max().strftime("%Y-%m-%d"),
        "n_notas": int(len(notas)), "n_historias": len(H),
        "medios": [{"n": m, "pais": FUENTES[fuente_de[m]]["pais_medio"], "idioma": FUENTES[fuente_de[m]]["idioma"],
                    "region": FUENTES[fuente_de[m]]["region_medio"], "notas": int((notas["medio"] == m).sum()),
                    "hist": m in A.HIST} for m in medios],
        "temas": [{"id": TEMA_INFO[t][0], "es": TEMA_INFO[t][1], "en": TEMA_INFO[t][2], "esL": t, "enL": TEMA_INFO[t][3]}
                  for t in temas_lista],
        "regiones": [{"es": r, "en": REGION_EN[r]} for r in REGIONES],
    }

    def dump(nombre, obj):
        (OUT / nombre).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    dump("meta.json", meta)
    dump("notas.json", N)
    dump("historias.json", H)
    dump("paises.json", P)
    dump("analisis.json", analisis)
    dump("miradas.json", multi)
    dump("juego.json", quiz)

    # ---------------- embeddings int8 en el orden de notas
    mat, ids = db.cargar_embeddings("emb", 384)
    pos = {k_: i for i, k_ in enumerate(ids)}
    E = np.stack([mat[pos[i]] if i in pos else np.zeros(384, np.float32) for i in notas["id"]])
    q = np.clip(np.round(E * 127), -127, 127).astype(np.int8)
    (OUT / "emb.bin").write_bytes(q.tobytes())

    for f in sorted(OUT.iterdir()):
        print(f"{f.name:16s} {f.stat().st_size/1024:8.0f} KB")


if __name__ == "__main__":
    main()
