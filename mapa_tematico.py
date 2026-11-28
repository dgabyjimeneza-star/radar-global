"""Mapa temático sin categorías previas: K-means + c-TF-IDF + UMAP.

  python mapa_tematico.py --k 30

1. K-means agrupa las notas por sus embeddings (MiniLM multilingüe).
2. c-TF-IDF (TF-IDF por clase, como en BERTopic): para cada grupo, las palabras
   que más lo distinguen de los demás -> etiqueta legible.
3. UMAP reduce los vectores a 2D para dibujar el mapa.
Guarda data/mapa_tematico.parquet (id, cluster, etiqueta, x, y) y
data/mapa_tematico_palabras.parquet (cluster, palabras, n).
"""
from __future__ import annotations

import argparse
import re

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.preprocessing import normalize

from radar import db
from radar.limpieza import normalizar_para_comparar

VACIAS = set("""
a al algo como con contra de del desde donde durante e el ella ellos en entre era es esta este esto fue han hasta
la las le les lo los mas me mientras muy ni no nos o para pero por que se segun sin sobre su sus tambien tras un una
uno unos y ya ante bajo cual cuando dos tres anos ano dijo dice puede ser hay nuevo nueva nuevos tiene
the of to in and for on with at by from as is are was were be been it its that this after over about into says
said new how what why who will more than up out amid his her their they he she we you not but has have had can
could would may first two three year years s us video live latest news updates update vs could
""".split())


def ctfidf(textos_por_cluster: list[str], top: int = 6) -> list[list[str]]:
    cv = CountVectorizer(token_pattern=r"(?u)\b[a-z][a-z]{2,}\b", min_df=2,
                         stop_words=sorted(VACIAS))
    X = cv.fit_transform(textos_por_cluster).astype(float)
    tf = normalize(X, norm="l1", axis=1)
    A = X.sum(axis=1).mean()
    idf = np.log(1 + A / (np.asarray(X.sum(axis=0)).ravel() + 1))
    W = tf.multiply(idf).tocsr()
    vocab = np.array(cv.get_feature_names_out())
    return [list(vocab[np.argsort(-W[i].toarray().ravel())[:top]]) for i in range(W.shape[0])]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--k", type=int, default=30)
    a = ap.parse_args()

    notas = db.cargar_notas()
    notas = notas[notas["duplicado_de"].isna()].reset_index(drop=True)
    mat, ids = db.cargar_embeddings("emb", 384)
    idx = {k: i for i, k in enumerate(ids)}
    notas = notas[notas["id"].isin(idx)].reset_index(drop=True)
    E = mat[[idx[i] for i in notas["id"]]]

    km = KMeans(n_clusters=a.k, n_init=10, random_state=42).fit(E)
    notas["cluster"] = km.labels_
    textos = notas.assign(t=notas["titulo"].map(normalizar_para_comparar)).groupby("cluster")["t"].apply(" ".join)
    palabras = ctfidf(textos.tolist())
    etiqueta = {c: f"{c:02d} · " + ", ".join(p[:4]) for c, p in zip(textos.index, palabras)}

    import umap
    xy = umap.UMAP(n_neighbors=25, min_dist=0.08, metric="cosine", random_state=42).fit_transform(E)
    out = pd.DataFrame({"id": notas["id"], "cluster": notas["cluster"], "etiqueta": notas["cluster"].map(etiqueta),
                        "x": xy[:, 0], "y": xy[:, 1]})
    db.guardar_tabla("mapa_tematico", out)
    db.guardar_tabla("mapa_tematico_palabras", pd.DataFrame({
        "cluster": textos.index, "palabras": [", ".join(p) for p in palabras],
        "n": notas["cluster"].value_counts().sort_index().values}))
    for c, p in zip(textos.index, palabras):
        print(f"{c:2d} ({(notas['cluster'] == c).sum():4d}): {', '.join(p)}")


if __name__ == "__main__":
    main()
