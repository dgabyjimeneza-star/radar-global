"""Recolector de Radar Global.

Uso:
  python recolectar.py                      # lo nuevo: RSS + APIs (cada 6 h)
  python recolectar.py --historico 2026-10-03 2026-11-28   # relleno inicial
  python recolectar.py --historico ... --solo guardian,al_jazeera
  python recolectar.py --gdelt 2026-10-03 2026-11-28        # respaldo GDELT

Quita duplicados por URL normalizada. Los casi-duplicados por similitud de
embeddings (mismo medio, títulos casi iguales) se marcan en procesar.py.
"""
from __future__ import annotations

import argparse
import logging
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

from radar import db, recolectores as rc
from radar.fuentes import FUENTES, GDELT_DOMINIOS, esta_activa

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("recolectar")


def fuentes_activas(solo: str | None) -> list[str]:
    claves = [k for k in FUENTES if esta_activa(k)] if not solo else [s.strip() for s in solo.split(",")]
    return [k for k in claves if k in FUENTES]


def recoleccion_diaria(claves: list[str]) -> list[dict]:
    notas: list[dict] = []
    hoy = date.today()
    # distintos sitios en paralelo; cada sitio va a ≤1 petición/s (radar.http)
    with ThreadPoolExecutor(max_workers=6) as ex:
        for res in ex.map(rc.leer_rss, [k for k in claves if FUENTES[k].get("rss")]):
            notas += res
    if "guardian" in claves:
        notas += rc.leer_guardian(hoy - timedelta(days=1), hoy)
    if "nyt" in claves:
        notas += rc.leer_nyt_api()
    return notas


def recoleccion_historica(claves: list[str], desde: date, hasta: date) -> list[dict]:
    tareas = [k for k in claves if FUENTES[k].get("sitemaps")]
    notas: list[dict] = []
    with ThreadPoolExecutor(max_workers=6) as ex:
        futuros = {k: ex.submit(rc.leer_sitemaps, k, desde, hasta) for k in tareas}
        if "guardian" in claves:
            futuros["guardian"] = ex.submit(rc.leer_guardian, desde, hasta)
        for k, f in futuros.items():
            try:
                res = f.result()
                log.info("%s: %d notas históricas", k, len(res))
                notas += res
            except Exception as e:
                log.warning("%s falló: %s", k, e)
    return notas


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--historico", nargs=2, metavar=("DESDE", "HASTA"))
    ap.add_argument("--gdelt", nargs=2, metavar=("DESDE", "HASTA"))
    ap.add_argument("--solo", help="lista de fuentes separadas por coma")
    ap.add_argument("--excluir", default="", help="fuentes a saltar, separadas por coma")
    a = ap.parse_args()

    claves = [k for k in fuentes_activas(a.solo) if k not in a.excluir.split(",")]
    if a.historico:
        d, h = (date.fromisoformat(x) for x in a.historico)
        nuevas = recoleccion_historica(claves, d, h)
    elif a.gdelt:
        d, h = (date.fromisoformat(x) for x in a.gdelt)
        nuevas = []
        for k in [k for k in claves if k in GDELT_DOMINIOS]:
            res = rc.leer_gdelt(k, d, h)
            log.info("GDELT %s: %d notas", k, len(res))
            nuevas += res
    else:
        nuevas = recoleccion_diaria(claves)

    log.info("Leídas %d notas: %s", len(nuevas), dict(Counter(n["medio"] for n in nuevas)))
    viejas = db.cargar_notas()
    todas, n_nuevas, meses = db.unir_notas(viejas, nuevas)
    db.guardar_notas(todas, meses)
    log.info("Guardadas %d notas nuevas (total %d).", n_nuevas, len(todas))


if __name__ == "__main__":
    main()
