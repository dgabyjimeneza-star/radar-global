"""Traducción de titulares y resúmenes (español ↔ inglés) para la web.

Usa los modelos abiertos Helsinki-NLP/opus-mt (MarianMT), que corren en CPU sin
claves ni servicios externos. Guarda todo en data/traducciones.parquet:
cada texto se traduce una sola vez y las corridas siguientes solo procesan lo nuevo.

  python -m radar.traduccion      # traduce lo pendiente

La web muestra el titular en el idioma elegido y deja el original a mano.
"""
from __future__ import annotations

import hashlib
import logging
import re

import pandas as pd

from radar import db

log = logging.getLogger("traduccion")
RUTA = db.DATA / "traducciones.parquet"
MODELOS = {"en-es": "Helsinki-NLP/opus-mt-en-es", "es-en": "Helsinki-NLP/opus-mt-es-en"}

_ES = set("el la los las de del que y en un una por con para se su al lo como más pero sus le ya o fue este ha sí porque esta son entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto mí antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros tras tras dice dijo".split())
_EN = set("the of and to in a is that for on with as by at from it its be was were are this an or has have had not but which who after over says said will would new us than more about into up out amid".split())


def idioma(texto: str) -> str:
    """'es' o 'en' por conteo de palabras vacías (suficiente para titulares)."""
    w = re.findall(r"[a-záéíóúñü]+", (texto or "").lower())
    es, en = sum(x in _ES for x in w), sum(x in _EN for x in w)
    if es == en:
        return "es" if re.search(r"[áéíóúñ¿¡]", texto or "") else "en"
    return "es" if es > en else "en"


def clave(texto: str, direccion: str) -> str:
    return hashlib.sha1(f"{direccion}|{texto}".encode()).hexdigest()[:20]


def cargar() -> pd.DataFrame:
    if RUTA.exists():
        return pd.read_parquet(RUTA)
    return pd.DataFrame(columns=["k", "dir", "origen", "trad"])


def diccionario() -> dict[str, str]:
    t = cargar()
    return dict(zip(t["k"], t["trad"]))


def traducir_a(texto: str, destino: str, dic: dict[str, str]) -> str:
    """Traducción guardada de `texto` al idioma `destino`, o "" si ya está en ese idioma o falta."""
    if not texto:
        return ""
    o = idioma(texto)
    if o == destino:
        return ""
    return dic.get(clave(texto, f"{o}-{destino}"), "")


def _limpiar(origen: str, trad: str) -> str:
    trad = trad.strip()
    # los modelos a veces inventan una "firma" final ("· Global Voices", "- BBC News")
    trad = re.sub(r"\s*[·|]\s*[^·|]{2,40}$", "", trad) if not re.search(r"[·|]", origen) else trad
    if origen[:1].islower():  # títulos reconstruidos desde la URL vienen en minúscula
        trad = trad[:1].upper() + trad[1:]
    return trad


def traducir(textos: list[str], direccion: str, lote: int = 32) -> list[str]:
    from transformers import MarianMTModel, MarianTokenizer
    import torch

    torch.set_num_threads(max(1, torch.get_num_threads()))
    tok = MarianTokenizer.from_pretrained(MODELOS[direccion])
    mod = MarianMTModel.from_pretrained(MODELOS[direccion]).eval()
    out: list[str] = []
    orden = sorted(range(len(textos)), key=lambda i: len(textos[i]))  # lotes de largo parecido = menos relleno
    res: dict[int, str] = {}
    with torch.inference_mode():
        for a in range(0, len(orden), lote):
            idx = orden[a:a + lote]
            enc = tok([textos[i] for i in idx], return_tensors="pt", padding=True, truncation=True, max_length=256)
            gen = mod.generate(**enc, num_beams=2, max_new_tokens=200)
            for i, t in zip(idx, tok.batch_decode(gen, skip_special_tokens=True)):
                res[i] = _limpiar(textos[i], t)
            if (a // lote) % 20 == 0:
                log.info("%s: %d/%d", direccion, min(a + lote, len(orden)), len(orden))
    out = [res[i] for i in range(len(textos))]
    return out


def actualizar() -> int:
    """Traduce títulos de notas, títulos y resúmenes de historias que aún no estén en la caché."""
    notas = db.cargar_notas()
    textos = set(notas["titulo"].dropna())
    hist = db.cargar_tabla("historias")
    if len(hist):
        textos |= set(hist["titulo"].dropna()) | set(hist["resumen"].dropna())
    hecho = set(cargar()["k"])
    pendientes: dict[str, list[str]] = {"en-es": [], "es-en": []}
    for t in textos:
        t = str(t).strip()
        if not t or len(t) > 1200:
            continue
        d = "en-es" if idioma(t) == "en" else "es-en"
        if clave(t, d) not in hecho:
            pendientes[d].append(t)
    filas = []
    for d, lista in pendientes.items():
        if not lista:
            continue
        log.info("Traduciendo %d textos (%s)…", len(lista), d)
        for o, tr in zip(lista, traducir(lista, d)):
            filas.append({"k": clave(o, d), "dir": d, "origen": o, "trad": tr})
    if filas:
        t = pd.concat([cargar(), pd.DataFrame(filas)], ignore_index=True).drop_duplicates("k", keep="last")
        t.to_parquet(RUTA, index=False)
    log.info("Traducciones nuevas: %d", len(filas))
    return len(filas)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    actualizar()
