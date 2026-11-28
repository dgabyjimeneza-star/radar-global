"""Almacenamiento simple en archivos Parquet dentro del repositorio.

data/
  notas/AAAA-MM.parquet      una fila por nota (un archivo por mes: cada
                             corrida solo reescribe el mes en curso, así el
                             historial de git no crece sin control)
  emb/AAAA-MM-DD.parquet       vectores MiniLM (float16): búsqueda e historias
  emb_temas/AAAA-MM-DD.parquet vectores Qwen3 (float16): clasificación por tema
                               (un archivo por día: una corrida solo añade
                               archivos pequeños y no reescribe los viejos)
  nota_pais.parquet          id, iso3, peso, principal
  nota_tema.parquet          id, tema, score
  nota_entidad.parquet       id, texto, tipo (PER/ORG/LOC)
  historias.parquet          una fila por historia

`exportar_sqlite()` genera data/radar.db con las mismas tablas para quien
prefiera consultar con SQL.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
PRIORIDAD_ORIGEN = {"api_guardian": 0, "api_nyt": 0, "rss": 1, "gdelt": 2, "sitemap": 3}

COLUMNAS_NOTAS = ["id", "fuente", "medio", "pais_medio", "idioma", "fecha", "titulo",
                  "resumen_rss", "url", "texto", "origen", "titulo_reconstruido",
                  "recolectado", "procesado", "duplicado_de", "historia_id", "temas", "paises"]


def cargar_notas() -> pd.DataFrame:
    archivos = sorted((DATA / "notas").glob("*.parquet"))
    if not archivos:
        return pd.DataFrame(columns=COLUMNAS_NOTAS)
    df = pd.concat([pd.read_parquet(a) for a in archivos], ignore_index=True)
    df["fecha"] = pd.to_datetime(df["fecha"], utc=True)
    return df


def guardar_notas(df: pd.DataFrame, meses: set[str] | None = None) -> None:
    (DATA / "notas").mkdir(parents=True, exist_ok=True)
    df = df.copy()
    df["fecha"] = pd.to_datetime(df["fecha"], utc=True)
    df["_mes"] = df["fecha"].dt.strftime("%Y-%m")
    for mes, g in df.groupby("_mes"):
        if meses is not None and mes not in meses:
            continue
        g = g.drop(columns="_mes").sort_values(["fecha", "id"])
        g.to_parquet(DATA / "notas" / f"{mes}.parquet", index=False)


def unir_notas(viejas: pd.DataFrame, nuevas: list[dict]) -> tuple[pd.DataFrame, int, set[str]]:
    """Añade notas nuevas. Si una URL ya existe, se queda la versión de mejor
    origen (API/RSS con título real > GDELT > sitemap con título reconstruido)."""
    if not nuevas:
        return viejas, 0, set()
    nv = pd.DataFrame(nuevas)
    nv["recolectado"] = pd.Timestamp.now(tz="UTC")
    nv["procesado"] = False
    for c in COLUMNAS_NOTAS:
        if c not in nv.columns:
            nv[c] = None
    nv["fecha"] = pd.to_datetime(nv["fecha"], utc=True)
    todo = pd.concat([viejas, nv[COLUMNAS_NOTAS]], ignore_index=True) if len(viejas) else nv[COLUMNAS_NOTAS]
    todo["_p"] = todo["origen"].map(PRIORIDAD_ORIGEN).fillna(9)
    # si una nota con título real reemplaza a una reconstruida, hay que reprocesarla
    todo = todo.sort_values(["id", "_p", "recolectado"]).drop_duplicates("id", keep="first")
    ids_viejos = set(viejas["id"]) if len(viejas) else set()
    reemplazos = todo[todo["id"].isin(ids_viejos)].merge(
        viejas[["id", "origen"]], on="id", suffixes=("", "_v"))
    cambiados = set(reemplazos.loc[reemplazos["origen"] != reemplazos["origen_v"], "id"])
    todo.loc[todo["id"].isin(cambiados), "procesado"] = False
    todo = todo.drop(columns="_p")
    nuevos_ids = set(todo["id"]) - ids_viejos
    meses = set(todo.loc[todo["id"].isin(nuevos_ids | cambiados), "fecha"].dt.strftime("%Y-%m"))
    return todo.reset_index(drop=True), len(nuevos_ids), meses


# ------------------------------------------------------------ embeddings
def cargar_embeddings(carpeta: str = "emb", dim: int = 384) -> tuple[np.ndarray, list[str]]:
    """carpeta="emb": MiniLM (búsqueda, historias); "emb_temas": Qwen3 (temas)."""
    archivos = sorted((DATA / carpeta).glob("*.parquet"))
    if not archivos:
        return np.zeros((0, dim), dtype=np.float32), []
    df = pd.concat([pd.read_parquet(a) for a in archivos], ignore_index=True).drop_duplicates("id", keep="last")
    mat = np.stack([np.frombuffer(b, dtype=np.float16) for b in df["vec"]]).astype(np.float32)
    return mat, df["id"].tolist()


def guardar_embeddings(ids: list[str], mat: np.ndarray, fechas: pd.Series, carpeta: str = "emb") -> None:
    (DATA / carpeta).mkdir(parents=True, exist_ok=True)
    nuevo = pd.DataFrame({"id": ids, "vec": [v.astype(np.float16).tobytes() for v in mat],
                          "_mes": pd.to_datetime(fechas, utc=True).dt.strftime("%Y-%m-%d").values})
    for mes, g in nuevo.groupby("_mes"):
        ruta = DATA / carpeta / f"{mes}.parquet"
        g = g.drop(columns="_mes")
        if ruta.exists():
            g = pd.concat([pd.read_parquet(ruta), g]).drop_duplicates("id", keep="last")
        g.to_parquet(ruta, index=False)


# ------------------------------------------------------------ tablas derivadas
def guardar_tabla(nombre: str, df: pd.DataFrame) -> None:
    DATA.mkdir(exist_ok=True)
    df.to_parquet(DATA / f"{nombre}.parquet", index=False)


def cargar_tabla(nombre: str) -> pd.DataFrame:
    ruta = DATA / f"{nombre}.parquet"
    return pd.read_parquet(ruta) if ruta.exists() else pd.DataFrame()


def exportar_sqlite(ruta: Path | None = None) -> Path:
    import sqlite3
    ruta = ruta or DATA / "radar.db"
    con = sqlite3.connect(ruta)
    notas = cargar_notas().drop(columns=["texto"], errors="ignore")
    notas["fecha"] = notas["fecha"].astype(str)
    notas["recolectado"] = notas["recolectado"].astype(str)
    for c in ("temas", "paises"):
        notas[c] = notas[c].astype(str)
    notas.to_sql("notas", con, if_exists="replace", index=False)
    for t in ("historias", "nota_pais", "nota_tema", "nota_entidad"):
        d = cargar_tabla(t)
        for c in d.columns:
            if d[c].dtype == object or str(d[c].dtype).startswith("datetime"):
                d[c] = d[c].astype(str)
        d.to_sql(t, con, if_exists="replace", index=False)
    con.close()
    return ruta


if __name__ == "__main__":
    print("SQLite exportado en", exportar_sqlite())
