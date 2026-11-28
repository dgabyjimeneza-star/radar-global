"""Limpieza y normalización de textos y URLs."""
from __future__ import annotations

import hashlib
import html
import re
from datetime import datetime, timezone
from urllib.parse import unquote, urlsplit, urlunsplit

from unidecode import unidecode

_TAGS = re.compile(r"<[^>]+>")
_ESPACIOS = re.compile(r"\s+")


def limpiar_html(texto: str | None) -> str:
    if not texto:
        return ""
    t = html.unescape(_TAGS.sub(" ", texto))
    t = t.replace("\xa0", " ")
    return _ESPACIOS.sub(" ", t).strip()


def recortar(texto: str, max_chars: int = 400) -> str:
    """Los resúmenes del RSS se guardan cortos: nunca texto completo."""
    texto = texto.strip()
    if len(texto) <= max_chars:
        return texto
    corte = texto[:max_chars].rsplit(" ", 1)[0]
    return corte + "…"


def normalizar_url(url: str) -> str:
    s = urlsplit(url.strip())
    host = s.netloc.lower().removeprefix("www.").removeprefix("amp.")
    path = s.path.rstrip("/")
    path = re.sub(r"/amp$", "", path)
    path = re.sub(r"\.amp$", "", path)
    return urlunsplit(("https", host, path, "", ""))


def id_nota(url: str) -> str:
    return hashlib.sha1(normalizar_url(url).encode()).hexdigest()[:16]


def normalizar_para_comparar(texto: str) -> str:
    """minúsculas, sin tildes, sin signos: para diccionarios y duplicados."""
    t = unidecode(texto or "").lower()
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return _ESPACIOS.sub(" ", t).strip()


def titulo_desde_slug(url: str) -> str:
    """Reconstruye un titular aproximado a partir del final de la URL.

    Ej.: .../news/2026/11/27/kenyan-cult-leader-guilty-of-manslaughter
         -> "Kenyan cult leader guilty of manslaughter"
    """
    path = unquote(urlsplit(url).path).rstrip("/")
    partes = [p for p in path.split("/") if p]
    if not partes:
        return ""
    seg = partes[-1]
    if re.fullmatch(r"a-\d+", seg) and len(partes) > 1:  # DW: /es/slug/a-123
        seg = partes[-2]
    seg = re.sub(r"\.(html?|ece|shtml)$", "", seg)
    seg = re.sub(r"^\d{8}-", "", seg)  # France 24: 20261127-slug
    seg = re.sub(r"-\d+$", "", seg) if re.search(r"[a-z]-\d{1,3}$", seg) else seg
    palabras = seg.replace("_", "-").split("-")
    t = " ".join(w for w in palabras if w)
    return (t[:1].upper() + t[1:]) if t else ""


def fecha_desde_url(url: str) -> datetime | None:
    m = re.search(r"/(20\d{2})/(\d{2})/(\d{2})/", url)
    if not m:
        m = re.search(r"/(20\d{2})(\d{2})(\d{2})-", url)
    if not m:
        m = re.search(r"/(20\d{2})-(\d{2})-(\d{2})/", url)
    if m:
        try:
            return datetime(int(m[1]), int(m[2]), int(m[3]), 12, tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def dividir_frases(texto: str) -> list[str]:
    frases = re.split(r"(?<=[\.\!\?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡\"“])", texto or "")
    return [f.strip() for f in frases if len(f.strip()) > 25]


def ahora_utc() -> datetime:
    return datetime.now(timezone.utc)
