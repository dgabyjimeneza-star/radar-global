"""Validación de la clasificación por problema global contra etiquetas manuales.

Métrica principal ("acierto"): una nota cuenta como acertada si
- la etiqueta manual es "ninguna" y el modelo no asigna tema, o
- el tema principal del modelo (el de mayor puntaje) está entre los temas de
  la etiqueta manual.
También se reportan: coincidencia exacta del conjunto de temas y precisión /
cobertura (recall) por tema.
"""
from __future__ import annotations

import pandas as pd

from . import nlp


def _a_lista(x) -> list[str]:
    if isinstance(x, list):
        return x
    if not isinstance(x, str) or not x.strip():
        return []
    return [t.strip() for t in x.split(";") if t.strip()]


def evaluar(oro: pd.Series, pred: pd.Series) -> dict:
    oro = oro.map(_a_lista)
    pred = pred.map(_a_lista)
    ok = [(not o and not p) or (bool(p) and p[0] in o) for o, p in zip(oro, pred)]
    exacto = [set(o) == set(p) for o, p in zip(oro, pred)]
    return {"n": len(oro), "acierto": sum(ok) / len(ok), "exacto": sum(exacto) / len(exacto)}


def por_tema(oro: pd.Series, pred: pd.Series) -> pd.DataFrame:
    oro = oro.map(_a_lista)
    pred = pred.map(_a_lista)
    filas = []
    for t in list(nlp.TEMAS) + ["(ninguno)"]:
        if t == "(ninguno)":
            o = [not x for x in oro]
            p = [not x for x in pred]
        else:
            o = [t in x for x in oro]
            p = [t in x for x in pred]
        vp = sum(a and b for a, b in zip(o, p))
        prec = vp / sum(p) if sum(p) else float("nan")
        rec = vp / sum(o) if sum(o) else float("nan")
        filas.append(dict(tema=t, n_manual=sum(o), n_modelo=sum(p), precision=prec, cobertura=rec))
    return pd.DataFrame(filas)


def predecir(puntajes: pd.DataFrame, umbral: float, margen: float) -> pd.Series:
    return pd.Series(nlp.asignar_temas(puntajes[list(nlp.TEMAS)], umbral, margen), index=puntajes.index)
