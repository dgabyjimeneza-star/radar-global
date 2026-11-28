"""Lectores de cada tipo de fuente: RSS, APIs (Guardian, NYT, GDELT) y sitemaps.

Todos devuelven una lista de diccionarios con el mismo esquema:
id, fuente, medio, pais_medio, idioma, fecha, titulo, resumen_rss, url,
texto, origen, titulo_reconstruido.

Nunca descargamos el cuerpo de las notas: solo título, resumen corto
(el que el propio medio publica en RSS/API) y enlace.
"""
from __future__ import annotations

import gzip
import logging
import os
import re
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import feedparser

from . import http
from .fuentes import FUENTES, GDELT_DOMINIOS
from .limpieza import (fecha_desde_url, id_nota, limpiar_html, recortar,
                       titulo_desde_slug)

log = logging.getLogger("radar.recolectores")
MESES_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]


def _nota(fuente: str, url: str, titulo: str, fecha: datetime | None, resumen: str = "",
          origen: str = "rss", reconstruido: bool = False) -> dict | None:
    if not url or not titulo:
        return None
    f = FUENTES[fuente]
    return dict(
        id=id_nota(url), fuente=fuente, medio=f["medio"], pais_medio=f["pais_medio"],
        idioma=f["idioma"], fecha=(fecha or datetime.now(timezone.utc)).astimezone(timezone.utc),
        titulo=limpiar_html(titulo)[:300], resumen_rss=recortar(limpiar_html(resumen)),
        url=url.strip(), texto="", origen=origen, titulo_reconstruido=reconstruido,
    )


def _fecha_entry(e) -> datetime | None:
    for campo in ("published_parsed", "updated_parsed"):
        v = e.get(campo)
        if v:
            return datetime(*v[:6], tzinfo=timezone.utc)
    for campo in ("published", "updated", "dc_date"):
        v = e.get(campo)
        if v:
            try:
                return parsedate_to_datetime(v).astimezone(timezone.utc)
            except Exception:
                try:
                    return datetime.fromisoformat(v.replace("Z", "+00:00")).astimezone(timezone.utc)
                except Exception:
                    pass
    return None


# ---------------------------------------------------------------- RSS
def leer_rss(fuente: str) -> list[dict]:
    notas = []
    for url in FUENTES[fuente].get("rss", []):
        try:
            r = http.get(url)
        except http.NoPermitido:
            log.warning("robots.txt no permite %s", url)
            continue
        except Exception as e:  # una fuente caída no detiene el resto
            log.warning("RSS falló %s: %s", url, e)
            continue
        feed = feedparser.parse(r.content)
        for e in feed.entries:
            n = _nota(fuente, e.get("link", ""), e.get("title", ""), _fecha_entry(e),
                      e.get("summary", "") or e.get("description", ""), "rss")
            if n:
                notas.append(n)
    return notas


# ---------------------------------------------------------------- Guardian
def leer_guardian(desde: date, hasta: date) -> list[dict]:
    """The Guardian Open Platform, sección World (requiere GUARDIAN_API_KEY,
    gratuita en open-platform.theguardian.com)."""
    clave = os.environ.get("GUARDIAN_API_KEY")
    if not clave:
        log.info("Sin GUARDIAN_API_KEY: The Guardian se lee solo por RSS.")
        return []
    notas, dia = [], desde
    while dia <= hasta:
        pagina = 1
        while True:
            params = {"api-key": clave, "section": "world", "from-date": dia.isoformat(),
                      "to-date": dia.isoformat(), "page-size": 50, "page": pagina,
                      "show-fields": "trailText", "order-by": "oldest"}
            try:
                r = http.get("https://content.guardianapis.com/search", params, revisar_robots=False)
                resp = r.json()["response"]
            except Exception as e:
                log.warning("Guardian falló %s p%s: %s", dia, pagina, e)
                break
            for it in resp.get("results", []):
                if it.get("type") not in ("article", "liveblog"):
                    continue
                f = datetime.fromisoformat(it["webPublicationDate"].replace("Z", "+00:00"))
                n = _nota("guardian", it["webUrl"], it["webTitle"], f,
                          (it.get("fields") or {}).get("trailText", ""), "api_guardian")
                if n:
                    notas.append(n)
            if pagina >= resp.get("pages", 1):
                break
            pagina += 1
        dia += timedelta(days=1)
    return notas


# ---------------------------------------------------------------- NYT (opcional)
def leer_nyt_api() -> list[dict]:
    clave = os.environ.get("NYT_API_KEY")
    if not clave:
        log.info("Sin NYT_API_KEY: el NYT se lee por RSS y sitemap.")
        return []
    try:
        r = http.get("https://api.nytimes.com/svc/topstories/v2/world.json", {"api-key": clave},
                     revisar_robots=False, intervalo=12)
        res = r.json().get("results", [])
    except Exception as e:
        log.warning("NYT API falló: %s", e)
        return []
    notas = []
    for it in res:
        f = datetime.fromisoformat(it["published_date"]).astimezone(timezone.utc)
        n = _nota("nyt", it["url"], it["title"], f, it.get("abstract", ""), "api_nyt")
        if n:
            notas.append(n)
    return notas


# ---------------------------------------------------------------- GDELT
def leer_gdelt(fuente: str, desde: date, hasta: date) -> list[dict]:
    """GDELT DOC 2.0: sin clave, pero exige >5 s entre peticiones. Solo trae
    título, URL y fecha. Se usa como respaldo para medios sin sitemap."""
    q = GDELT_DOMINIOS.get(fuente)
    if not q:
        return []
    notas, dia = [], desde
    while dia <= hasta:
        params = dict(query=q, mode="artlist", format="json", maxrecords=250,
                      startdatetime=dia.strftime("%Y%m%d000000"),
                      enddatetime=(dia + timedelta(days=1)).strftime("%Y%m%d000000"))
        try:
            r = http.get("https://api.gdeltproject.org/api/v2/doc/doc", params,
                         revisar_robots=False, intervalo=8, intentos=3, timeout=90)
            arts = r.json().get("articles", [])
        except Exception as e:
            log.warning("GDELT falló %s %s: %s", fuente, dia, str(e)[:120])
            arts = []
        for a in arts:
            f = datetime.strptime(a["seendate"], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
            n = _nota(fuente, a["url"], a.get("title", ""), f, "", "gdelt")
            if n:
                notas.append(n)
        dia += timedelta(days=1)
    return notas


# ---------------------------------------------------------------- Sitemaps
def _locs(xml: str) -> list[tuple[str, str]]:
    """Devuelve pares (loc, lastmod) de un sitemap."""
    pares = []
    for bloque in re.findall(r"<url>(.*?)</url>", xml, flags=re.S):
        loc = re.search(r"<loc>\s*(.*?)\s*</loc>", bloque, flags=re.S)
        lm = re.search(r"<lastmod>\s*(.*?)\s*</lastmod>", bloque, flags=re.S)
        if loc:
            pares.append((loc.group(1).replace("&amp;", "&"), lm.group(1) if lm else ""))
    return pares


def _bajar_sitemap(url: str) -> str:
    r = http.get(url, timeout=90)
    if r.status_code != 200:
        log.warning("Sitemap %s -> %s", url, r.status_code)
        return ""
    c = r.content
    if c[:2] == b"\x1f\x8b":
        c = gzip.decompress(c)
    return c.decode("utf-8", "ignore")


def leer_sitemaps(fuente: str, desde: date, hasta: date) -> list[dict]:
    """Histórico desde los sitemaps oficiales que el medio declara en su
    robots.txt. Guarda URL, fecha y un titular reconstruido del slug."""
    cfg = FUENTES[fuente].get("sitemaps")
    if not cfg:
        return []
    patron = re.compile(FUENTES[fuente].get("patron_url", "."))
    urls_sm: list[str] = []
    if cfg["tipo"] in ("mensual", "scmp"):
        mes = date(desde.year, desde.month, 1)
        while mes <= hasta:
            urls_sm.append(cfg["url"].format(yyyy=mes.year, mm=f"{mes.month:02d}", mon=MESES_EN[mes.month - 1]))
            mes = date(mes.year + (mes.month == 12), mes.month % 12 + 1, 1)
        if cfg.get("reciente"):
            urls_sm.append(cfg["reciente"])
    elif cfg["tipo"] == "diario":
        d = desde
        while d <= hasta:
            urls_sm.append(cfg["url"].format(yyyy=d.year, mm=f"{d.month:02d}", dd=f"{d.day:02d}"))
            d += timedelta(days=1)
    else:  # un único sitemap (DW)
        urls_sm.append(cfg["url"])

    notas = []
    for u in urls_sm:
        try:
            xml = _bajar_sitemap(u)
        except http.NoPermitido:
            log.warning("robots.txt no permite %s", u)
            continue
        except Exception as e:
            log.warning("Sitemap falló %s: %s", u, e)
            continue
        for loc, lastmod in _locs(xml):
            if not patron.search(loc):
                continue
            f = fecha_desde_url(loc)
            if f is None and lastmod:
                try:
                    f = datetime.fromisoformat(lastmod.replace("Z", "+00:00")).astimezone(timezone.utc)
                except ValueError:
                    f = None
            if f is None or not (desde <= f.date() <= hasta):
                continue
            n = _nota(fuente, loc, titulo_desde_slug(loc), f, "", "sitemap", reconstruido=True)
            if n:
                notas.append(n)
    return notas
