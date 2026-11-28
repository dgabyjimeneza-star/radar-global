"""Procesamiento NLP de Radar Global.

  python procesar.py            # procesa lo pendiente y recalcula historias
  python procesar.py --todo     # reprocesa todas las notas (p. ej. tras
                                # cambiar el diccionario de países)

Pasos:
 1. Embeddings (solo notas nuevas; los vectores se guardan).
 2. Casi-duplicados: mismo medio, ±2 días, similitud >= 0.95.
 3. spaCy: entidades (personas, organizaciones, lugares) + países (ISO-3).
 4. Problemas globales por similitud con las descripciones de cada tema.
 5. Historias: notas sobre el mismo hecho en una ventana de 3 días.
 6. Resumen extractivo de cada historia (2-3 frases cercanas a su centro).
"""
from __future__ import annotations

import argparse
import logging
import warnings
from collections import Counter

import numpy as np
import pandas as pd

from radar import db, nlp
from radar.fuentes import FUENTES
from radar.limpieza import dividir_frases, normalizar_para_comparar
from radar.paises import paises_de_nota

warnings.filterwarnings("ignore", message=r".*\[W095\].*")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("procesar")

UMBRAL_DUP = 0.95
UMBRAL_HISTORIA = 0.66


# ------------------------------------------------------------------ 1. embeddings
def asegurar_embeddings(notas: pd.DataFrame, todo: bool, carpeta: str = "emb") -> np.ndarray:
    dim = 1024 if carpeta == "emb_temas" else 384
    fn = nlp.embeber_para_temas if carpeta == "emb_temas" else nlp.embeber
    mat, ids = db.cargar_embeddings(carpeta, dim)
    idx = {k: i for i, k in enumerate(ids)}
    pend = notas[(~notas["id"].isin(idx)) | (~notas["procesado"].fillna(False).astype(bool)) | todo]
    if len(pend):
        log.info("Calculando %d embeddings (%s)…", len(pend), carpeta)
        textos = [nlp.texto_para_embedding(t, r) for t, r in zip(pend["titulo"], pend["resumen_rss"].fillna(""))]
        nuevos = fn(textos)
        db.guardar_embeddings(pend["id"].tolist(), nuevos, pend["fecha"], carpeta)
        mat, ids = db.cargar_embeddings(carpeta, dim)
        idx = {k: i for i, k in enumerate(ids)}
    return mat[[idx[i] for i in notas["id"]]]


# ------------------------------------------------------------------ 2. duplicados
def marcar_duplicados(notas: pd.DataFrame, emb: np.ndarray) -> pd.Series:
    dup = pd.Series([None] * len(notas), index=notas.index, dtype=object)
    fechas = notas["fecha"].astype("int64").to_numpy() // 10**9
    for medio, g in notas.groupby("medio"):
        pos = np.array([notas.index.get_loc(i) for i in g.sort_values("fecha").index])
        E, F = emb[pos], fechas[pos]
        for a in range(0, len(pos), 2000):
            bloque = slice(a, min(a + 2000, len(pos)))
            S = E[bloque] @ E.T
            for k, fila in enumerate(S):
                i = a + k
                cand = np.nonzero((fila >= UMBRAL_DUP) & (np.abs(F - F[i]) <= 2 * 86400))[0]
                cand = cand[cand < i]
                if len(cand):
                    original = notas.iloc[pos[cand[0]]]["id"]
                    dup.iloc[pos[i]] = original
    return dup


# ------------------------------------------------------------------ 3. spaCy + países
_NLP = {}


def _spacy(idioma: str):
    if idioma not in _NLP:
        import spacy
        nombre = "es_core_news_md" if idioma == "es" else "en_core_web_md"
        _NLP[idioma] = spacy.load(nombre, disable=["parser", "lemmatizer", "tagger", "attribute_ruler", "morphologizer"])
    return _NLP[idioma]


ETIQUETAS = {"PER": "PER", "PERSON": "PER", "ORG": "ORG", "GPE": "LOC", "LOC": "LOC", "NORP": "NORP"}


def entidades_y_paises(notas: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    filas_ent, filas_pais = [], []
    for idioma, g in notas.groupby("idioma"):
        nlp_ = _spacy(idioma)
        textos = [f"{t}. {r}" if r else t for t, r in zip(g["titulo"], g["resumen_rss"].fillna(""))]
        for (_, fila), doc in zip(g.iterrows(), nlp_.pipe(textos, batch_size=256)):
            confirmadas = set()
            vistos = set()
            for e in doc.ents:
                tipo = ETIQUETAS.get(e.label_)
                if not tipo:
                    continue
                norm = normalizar_para_comparar(e.text)
                confirmadas.add(norm)
                confirmadas.update(norm.split())
                clave = (e.text.strip(), tipo)
                if not fila["titulo_reconstruido"] and clave not in vistos and len(e.text.strip()) > 1:
                    vistos.add(clave)
                    filas_ent.append((fila["id"], e.text.strip(), tipo))
            for iso, peso, principal in paises_de_nota(
                    fila["titulo"], fila["resumen_rss"] or "", slug=bool(fila["titulo_reconstruido"]),
                    idioma=idioma, lugares_spacy=confirmadas):
                filas_pais.append((fila["id"], iso, peso, principal))
    ent = pd.DataFrame(filas_ent, columns=["id", "texto", "tipo"])
    pais = pd.DataFrame(filas_pais, columns=["id", "iso3", "peso", "principal"])
    return ent, pais


# ------------------------------------------------------------------ 5-6. historias
def construir_historias(notas: pd.DataFrame, emb: np.ndarray, temas: pd.DataFrame,
                        paises: pd.DataFrame) -> pd.DataFrame:
    ok = notas["duplicado_de"].isna().to_numpy()
    base = notas[ok].copy()
    E = emb[ok]
    orden = np.argsort(base["fecha"].to_numpy(), kind="stable")
    base, E = base.iloc[orden], E[orden]
    base["historia_id"] = nlp.agrupar_historias(base, E, umbral=UMBRAL_HISTORIA)
    notas.loc[base.index, "historia_id"] = base["historia_id"]

    tema_por_id = temas.groupby("id")["tema"].apply(list).to_dict()
    pais_por_id = paises.groupby("id")["iso3"].apply(list).to_dict()
    pos_de = {i: k for k, i in enumerate(base.index)}
    filas = []
    for hid, g in base.groupby("historia_id", sort=False):
        P = E[[pos_de[i] for i in g.index]]
        centro = P.sum(axis=0)
        centro /= np.linalg.norm(centro)
        sims = P @ centro
        # título: nota más central, preferimos títulos reales y en español
        bonus = (~g["titulo_reconstruido"].astype(bool)).to_numpy() * 0.10 + (g["idioma"] == "es").to_numpy() * 0.03
        rep = g.iloc[int(np.argmax(sims + bonus))]
        # frases candidatas: resúmenes RSS + títulos reales
        frases, idiomas = [], []
        for _, n in g.iterrows():
            for f in dividir_frases(n["resumen_rss"] or ""):
                frases.append(f if f[-1] in ".!?…»”\"" else f + ".")
                idiomas.append(n["idioma"])
        if not frases:
            frases = [t for t, r in zip(g["titulo"], g["titulo_reconstruido"]) if not r] or list(g["titulo"])
            idiomas = list(g["idioma"])[:len(frases)]
        frases = list(dict.fromkeys(frases))[:40]
        if len(frases) == 1:
            resumen = frases
        else:
            Ef = nlp.embeber(frases)
            resumen = nlp.resumen_extractivo(frases, Ef, centro, k=2 if len(g) < 3 else 3)
        cnt_t = Counter(t for i in g["id"] for t in tema_por_id.get(i, []))
        cnt_p = Counter(p for i in g["id"] for p in pais_por_id.get(i, []))
        medios = sorted(g["medio"].unique())
        filas.append(dict(
            historia_id=hid, titulo=rep["titulo"], titulo_reconstruido=bool(rep["titulo_reconstruido"]),
            url_principal=rep["url"], resumen=" ".join(resumen), fecha_inicio=g["fecha"].min(),
            fecha_fin=g["fecha"].max(), n_notas=len(g), n_medios=len(medios), medios=medios,
            paises_medios=sorted({FUENTES[f]["pais_medio"] for f in g["fuente"]}),
            idiomas=sorted(g["idioma"].unique()),
            temas=[t for t, _ in cnt_t.most_common(3)], paises=[p for p, _ in cnt_p.most_common(5)],
            ids=g["id"].tolist(),
        ))
    return pd.DataFrame(filas)


# ------------------------------------------------------------------ main
def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--todo", action="store_true")
    a = ap.parse_args()

    notas = db.cargar_notas().reset_index(drop=True)
    if notas.empty:
        log.info("No hay notas.")
        return
    notas["procesado"] = notas["procesado"].fillna(False).astype(bool)
    pend_mask = (~notas["procesado"]) | a.todo
    log.info("%d notas, %d pendientes.", len(notas), int(pend_mask.sum()))

    emb = asegurar_embeddings(notas, a.todo)
    notas["duplicado_de"] = marcar_duplicados(notas, emb)
    log.info("Casi-duplicados: %d", int(notas["duplicado_de"].notna().sum()))

    # entidades y países: solo pendientes; el resto se conserva
    ent_old, pais_old = db.cargar_tabla("nota_entidad"), db.cargar_tabla("nota_pais")
    pend = notas[pend_mask]
    ent_new, pais_new = entidades_y_paises(pend)
    ids_pend = set(pend["id"])
    if len(ent_old):
        ent_new = pd.concat([ent_old[~ent_old["id"].isin(ids_pend)], ent_new], ignore_index=True)
    if len(pais_old):
        pais_new = pd.concat([pais_old[~pais_old["id"].isin(ids_pend)], pais_new], ignore_index=True)
    ids_vivos = set(notas["id"])
    ent_new = ent_new[ent_new["id"].isin(ids_vivos)]
    pais_new = pais_new[pais_new["id"].isin(ids_vivos)]

    # temas: barato, se recalcula todo (así un cambio de umbral aplica a todo)
    emb_t = asegurar_embeddings(notas, a.todo, "emb_temas")
    punt = nlp.puntajes_temas(emb_t)
    asign = nlp.asignar_temas(punt)
    M = punt.to_dict("list")
    filas = [(i, t, round(float(M[t][k]), 4)) for k, (i, ts) in enumerate(zip(notas["id"], asign)) for t in ts]
    temas = pd.DataFrame(filas, columns=["id", "tema", "score"])
    puntajes = punt.copy()
    puntajes.insert(0, "id", notas["id"].values)

    historias = construir_historias(notas, emb, temas, pais_new)
    log.info("Historias: %d (con 2+ medios: %d)", len(historias), int((historias["n_medios"] >= 2).sum()))

    notas["temas"] = [list(t) for t in asign]
    pp = pais_new.groupby("id")["iso3"].apply(list).to_dict()
    notas["paises"] = [pp.get(i, []) for i in notas["id"]]
    notas["procesado"] = True

    db.guardar_notas(notas)
    db.guardar_tabla("nota_entidad", ent_new)
    db.guardar_tabla("nota_pais", pais_new)
    db.guardar_tabla("nota_tema", temas)
    db.guardar_tabla("puntajes_tema", puntajes)
    db.guardar_tabla("historias", historias)
    log.info("Listo. Sin tema: %.1f%% | sin país: %.1f%%",
             100 * np.mean([len(t) == 0 for t in asign]), 100 * np.mean([len(p) == 0 for p in notas["paises"]]))

    # traducciones español ↔ inglés para la web (solo lo que falta)
    try:
        from radar import traduccion
        traduccion.actualizar()
    except Exception as e:  # la web sigue funcionando sin traducción
        log.warning("No se pudo traducir: %s", e)


if __name__ == "__main__":
    main()
