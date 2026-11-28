"""Cálculos de investigación compartidos por el cuaderno, la web y el reel.

Regla: proporciones por medio, promediadas con el mismo peso para cada medio.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from . import db
from .paises import REGION_DE

HIST = ["Al Jazeera", "The New York Times", "DW Español", "Infobae", "South China Morning Post"]
REGION_MEDIO = {"Al Jazeera": "Oriente Medio y Norte de África", "The New York Times": "América del Norte",
                "DW Español": "Europa", "Infobae": "Sudamérica", "South China Morning Post": "Asia Oriental"}


def cargar_notas_unicas() -> pd.DataFrame:
    n = db.cargar_notas()
    n = n[n["duplicado_de"].isna()].copy()
    n["temas"] = n["temas"].map(list)
    n["paises"] = n["paises"].map(list)
    return n


def corpus_comparable(notas: pd.DataFrame, ini="2026-10-03", fin="2026-11-28") -> pd.DataFrame:
    """Medios con histórico completo; `fin` excluido."""
    i, f = pd.Timestamp(ini, tz="UTC"), pd.Timestamp(fin, tz="UTC")
    return notas[notas["medio"].isin(HIST) & (notas["fecha"] >= i) & (notas["fecha"] < f)].copy()


def proporciones(df: pd.DataFrame, col: str) -> pd.DataFrame:
    ex = df[["medio", col]].explode(col).dropna()
    t = (pd.crosstab(ex["medio"], ex[col]).div(df["medio"].value_counts(), axis=0) * 100).T
    t["promedio_medios"] = t.mean(axis=1)
    return t.sort_values("promedio_medios", ascending=False)


def poblacion() -> pd.Series:
    ruta = Path(db.DATA) / "poblacion_banco_mundial_2024.csv"
    if not ruta.exists():
        import requests
        r = requests.get("https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL",
                         params={"date": "2024", "format": "json", "per_page": 400}, timeout=60)
        pd.DataFrame([(x["countryiso3code"], x["value"]) for x in r.json()[1] if x["value"]],
                     columns=["iso3", "poblacion"]).to_csv(ruta, index=False)
    pob = pd.read_csv(ruta)
    pob = pob[pob["iso3"].isin(REGION_DE)]
    return pob.set_index("iso3")["poblacion"]


def regiones(comp: pd.DataFrame) -> pd.DataFrame:
    reg = comp[["id", "medio", "paises"]].explode("paises").dropna()
    reg["region"] = reg["paises"].map(REGION_DE)
    reg = reg.dropna().drop_duplicates(["id", "region"])
    t = (pd.crosstab(reg["medio"], reg["region"]).div(comp["medio"].value_counts(), axis=0) * 100).T
    t["promedio_medios"] = t.mean(axis=1)
    pob = poblacion()
    pr = pob.groupby(pob.index.map(REGION_DE)).sum()
    t["pct_poblacion"] = 100 * pr / pr.sum()
    t["indice_atencion"] = t["promedio_medios"] / t["pct_poblacion"]
    return t.sort_values("promedio_medios", ascending=False)


def conteo_paises(comp: pd.DataFrame) -> pd.Series:
    return comp[["id", "paises"]].explode("paises").dropna().drop_duplicates()["paises"].value_counts()


def termometro(comp: pd.DataFrame, desde="2026-10-05", hasta="2026-11-23") -> pd.DataFrame:
    s = comp[(comp["fecha"] >= pd.Timestamp(desde, tz="UTC")) & (comp["fecha"] < pd.Timestamp(hasta, tz="UTC"))].copy()
    s["semana"] = s["fecha"].dt.tz_localize(None).dt.to_period("W-SUN").dt.start_time
    ex = s[["semana", "medio", "temas"]].explode("temas").dropna()
    num = ex.groupby(["semana", "medio", "temas"]).size()
    den = s.groupby(["semana", "medio"]).size()
    return (num / den * 100).unstack("temas").fillna(0).groupby("semana").mean()


def cifras_clave(comp: pd.DataFrame) -> dict:
    temas = proporciones(comp, "temas")["promedio_medios"]
    paises = proporciones(comp, "paises")["promedio_medios"]
    reg = regiones(comp)
    cnt = conteo_paises(comp)
    pob = poblacion()
    pocos = pob[pob.index.isin(cnt[cnt < 5].index) | ~pob.index.isin(cnt.index)]
    invis = pob[~pob.index.isin(cnt.index)]
    R = reg["promedio_medios"]
    return dict(
        n_notas=int(len(comp)), n_medios=int(comp["medio"].nunique()),
        europa_por_africa=float(R["Europa"] / R["África subsahariana"]),
        norteamerica_por_africa=float(R["América del Norte"] / R["África subsahariana"]),
        mena_por_centroamerica=float(R["Oriente Medio y Norte de África"] / R["Centroamérica y Caribe"]),
        conflicto_por_migracion=float(temas["Conflictos armados y seguridad"] / temas["Migración y refugiados"]),
        conflicto_por_salud=float(temas["Conflictos armados y seguridad"] / temas["Salud global"]),
        top2_temas_pct=float(temas.iloc[:2].sum()),
        usa_pct=float(paises["USA"]),
        asia_sur_pob=float(reg.loc["Asia del Sur y Central", "pct_poblacion"]),
        asia_sur_notas=float(R["Asia del Sur y Central"]),
        africa_pob=float(reg.loc["África subsahariana", "pct_poblacion"]),
        africa_notas=float(R["África subsahariana"]),
        nigeria_notas=int(cnt.get("NGA", 0)), nigeria_pob=float(pob["NGA"]),
        israel_notas=int(cnt.get("ISR", 0)), israel_pob=float(pob["ISR"]),
        ucrania_notas=int(cnt.get("UKR", 0)), ucrania_pob=float(pob["UKR"]),
        paises_cero=int(len(invis)), paises_menos5=int(len(pocos)),
        pob_menos5_pct=float(100 * pocos.sum() / pob.sum()),
    )
