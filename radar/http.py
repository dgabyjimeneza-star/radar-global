"""Cliente HTTP "educado": User-Agent honesto, robots.txt y máximo 1 petición
por segundo a cada sitio.

robots.txt se interpreta según RFC 9309:
- 2xx: se aplican las reglas.
- 4xx (incluido 403/404): no hay reglas -> se permite.
- 5xx o error de red: por prudencia, NO se permite.

Además del User-Agent propio, se pueden respetar reglas dirigidas a otros
agentes con la variable RADAR_AGENTES_EXTRA (separados por coma). Cuando el
recolector lo ejecuta un asistente de IA (por ejemplo Claude Code) hay que
poner RADAR_AGENTES_EXTRA="Claude-Code" para honrar los sitios que bloquean a
ese agente.
"""
from __future__ import annotations

import os
import time
import threading
from urllib import robotparser
from urllib.parse import urlsplit

import requests

USER_AGENT = os.environ.get(
    "RADAR_USER_AGENT",
    "RadarGlobal/0.1 (proyecto academico de semillero; +https://github.com/radar-global)",
)
AGENTES_EXTRA = [a.strip() for a in os.environ.get("RADAR_AGENTES_EXTRA", "").split(",") if a.strip()]
INTERVALO_MIN = float(os.environ.get("RADAR_INTERVALO", "1.0"))  # segundos por host

_sesion = requests.Session()
_sesion.headers.update({"User-Agent": USER_AGENT})
_robots: dict[str, robotparser.RobotFileParser | None | bool] = {}
_ultimo: dict[str, float] = {}
_lock = threading.Lock()


class NoPermitido(Exception):
    """robots.txt no permite esta URL."""


def _esperar_turno(host: str, intervalo: float) -> None:
    with _lock:
        ahora = time.monotonic()
        espera = _ultimo.get(host, 0) + intervalo - ahora
        _ultimo[host] = max(ahora, _ultimo.get(host, 0) + intervalo)
    if espera > 0:
        time.sleep(espera)


def _cargar_robots(base: str):
    if base in _robots:
        return _robots[base]
    host = urlsplit(base).netloc
    try:
        _esperar_turno(host, INTERVALO_MIN)
        r = _sesion.get(base + "/robots.txt", timeout=20)
        if r.status_code >= 500:
            res = False
        elif r.status_code >= 400:
            res = None  # sin reglas
        else:
            rp = robotparser.RobotFileParser()
            rp.parse(r.text.splitlines())
            res = rp
    except requests.RequestException:
        res = False
    _robots[base] = res
    return res


def permitido(url: str) -> bool:
    s = urlsplit(url)
    rp = _cargar_robots(f"{s.scheme}://{s.netloc}")
    if rp is False:
        return False
    if rp is None:
        return True
    return all(rp.can_fetch(a, url) for a in [USER_AGENT.split("/")[0], *AGENTES_EXTRA])


def get(url: str, params: dict | None = None, *, revisar_robots: bool = True,
        intervalo: float | None = None, intentos: int = 4, timeout: int = 45) -> requests.Response:
    """GET con robots.txt, ritmo por host y reintentos con espera creciente."""
    if revisar_robots and not permitido(url):
        raise NoPermitido(url)
    host = urlsplit(url).netloc
    ultimo_error: Exception | None = None
    for i in range(intentos):
        _esperar_turno(host, intervalo or INTERVALO_MIN)
        try:
            r = _sesion.get(url, params=params, timeout=timeout)
            if r.status_code in (429, 500, 502, 503, 504):
                ultimo_error = requests.HTTPError(f"{r.status_code} en {url}")
                time.sleep(5 * (i + 1))
                continue
            return r
        except requests.RequestException as e:
            ultimo_error = e
            time.sleep(3 * (i + 1))
    raise ultimo_error or RuntimeError(url)
