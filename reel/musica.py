"""Música original del reel, sintetizada por código (sin muestras ni derechos de terceros).

  python musica.py tiempos.json salida.wav

tiempos.json: {"duracion": 61.5, "revelacion": 7.2, "golpes": [12.3, 20.1, ...], "cierre": 55.0}
- 0 → revelación: tic-tac de cuenta regresiva + colchón grave + barrido que sube.
- revelación: golpe grande y entra el ritmo (bombo, palmas, platillos, bajo, arpegio).
- golpes: acentos suaves en cada cambio de escena.
- cierre: el ritmo se apaga y queda un acorde final.
Estilo: electrónica sobria con percusión tipo noticiero. 116 BPM, La menor.
"""
from __future__ import annotations

import json
import sys

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
BPM = 116
BEAT = 60 / BPM
rng = np.random.default_rng(7)


def nota(n: str) -> float:
    nombres = {"C": -9, "C#": -8, "D": -7, "D#": -6, "E": -5, "F": -4, "F#": -3, "G": -2, "G#": -1, "A": 0, "A#": 1, "B": 2}
    base, oct_ = n[:-1], int(n[-1])
    return 440.0 * 2 ** ((nombres[base] + 12 * (oct_ - 4)) / 12)


def t(dur):
    return np.arange(int(dur * SR)) / SR


def filtro(x, tipo, f, orden=2):
    sos = butter(orden, f, btype=tipo, fs=SR, output="sos")
    return sosfilt(sos, x)


def sierra(f, dur, max_h=7000):
    tt = t(dur)
    y = np.zeros_like(tt)
    for k in range(1, int(max_h / f) + 1):
        y += np.sin(2 * np.pi * k * f * tt + rng.uniform(0, 0.2)) / k
    return y * 0.55


def env(n, a=0.005, d=0.1, s=0.6, r=0.1, dur=None):
    tot = n / SR
    dur = dur or tot
    tt = np.arange(n) / SR
    e = np.where(tt < a, tt / a, np.where(tt < a + d, 1 - (1 - s) * (tt - a) / d, s))
    rel = np.clip((tt - (tot - r)) / r, 0, 1)
    return e * (1 - rel)


# ---------------------------------------------------------------- instrumentos
def bombo():
    tt = t(0.45)
    f = 45 + 95 * np.exp(-tt * 28)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7.5)
    y[:200] += rng.normal(0, 0.35, 200) * np.linspace(1, 0, 200)
    return y


def palmas():
    y = np.zeros(int(0.3 * SR))
    for k, off in enumerate([0, 0.011, 0.022]):
        i = int(off * SR)
        n = rng.normal(0, 1, len(y) - i) * np.exp(-np.arange(len(y) - i) / SR * (60 if k < 2 else 18))
        y[i:] += n
    return filtro(y, "bandpass", [900, 3800]) * 0.55


def platillo(abierto=False):
    dur = 0.32 if abierto else 0.06
    n = rng.normal(0, 1, int(dur * SR))
    return filtro(n, "highpass", 7500, 4) * np.exp(-t(dur) * (9 if abierto else 70)) * 0.32


def tic():
    tt = t(0.05)
    y = np.sin(2 * np.pi * 2100 * tt) * np.exp(-tt * 140) + filtro(rng.normal(0, 1, len(tt)), "highpass", 4000) * np.exp(-tt * 200) * 0.3
    return y * 0.5


def toc():
    tt = t(0.06)
    return np.sin(2 * np.pi * 1400 * tt) * np.exp(-tt * 120) * 0.45


def bajo(f, dur):
    y = sierra(f, dur, 2500)
    e = env(len(y), 0.004, 0.12, 0.7, 0.05)
    corte = 300 + 900 * np.exp(-t(dur) * 9)
    out = np.zeros_like(y)
    # filtro pasa bajos que se cierra (por bloques)
    bloques = 8
    for b in range(bloques):
        s0, s1 = b * len(y) // bloques, (b + 1) * len(y) // bloques
        out[s0:s1] = filtro(y, "lowpass", float(corte[(s0 + s1) // 2]))[s0:s1]
    return (out + 0.5 * np.sin(2 * np.pi * f * t(dur))) * e * 0.55


def pulsado(f, dur):
    y = sierra(f, dur, 6000) * np.exp(-t(dur) * 11)
    return filtro(y, "lowpass", 2600) * 0.32


def colchon(fs, dur):
    y = sum(sierra(f * d, dur, 3000) for f in fs for d in (0.997, 1.003))
    y = filtro(y, "lowpass", 900) * env(len(y), 0.8, 0.5, 0.8, 0.8)
    return y * 0.09


def barrido(dur):
    tt = t(dur)
    n = rng.normal(0, 1, len(tt))
    out = np.zeros_like(n)
    for b in range(16):
        s0, s1 = b * len(n) // 16, (b + 1) * len(n) // 16
        fc = 400 * (16 ** ((b + 0.5) / 16))
        out[s0:s1] = filtro(n, "bandpass", [fc * 0.7, min(fc * 1.4, 18000)])[s0:s1]
    tono = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (tt / dur * 2)) / SR) * 0.25
    return (out * 0.5 + tono) * (tt / dur) ** 2


def golpe(grande=True):
    dur = 2.4 if grande else 1.0
    tt = t(dur)
    sub = np.sin(2 * np.pi * np.cumsum(38 + 50 * np.exp(-tt * 6)) / SR) * np.exp(-tt * (1.6 if grande else 4))
    ruido = filtro(rng.normal(0, 1, len(tt)), "lowpass", 3000) * np.exp(-tt * 9)
    acorde = sum(sierra(nota(n), dur, 4000) for n in ("A3", "E4", "A4", "C5")) * np.exp(-tt * (2.2 if grande else 5))
    acorde = filtro(acorde, "lowpass", 2200)
    return (sub * 0.9 + ruido * 0.35 + acorde * 0.22) * (1.0 if grande else 0.55)


def toque():
    tt = t(0.08)
    return (np.sin(2 * np.pi * 950 * tt) * np.exp(-tt * 90) + filtro(rng.normal(0, 1, len(tt)), "bandpass", [2000, 6000]) * np.exp(-tt * 160) * 0.4) * 0.6


def ding(k=0):
    """Campanita de puntos: dos notas que suben (más agudas en cada acierto)."""
    y = np.zeros(int(0.9 * SR))
    for j, n in enumerate([("E6", "A6"), ("G6", "C7"), ("A6", "E7")][k % 3]):
        tt = t(0.9 - j * 0.09)
        f = nota(n)
        tono = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 6)
        i = int(j * 0.09 * SR); y[i:i + len(tono)] += tono
    return y * 0.32


def whoosh(dur=0.5):
    """Barrido de aire para los cortes: ruido filtrado que sube y cae."""
    tt = t(dur)
    n = rng.normal(0, 1, len(tt))
    out = np.zeros_like(n)
    for b in range(12):
        s0, s1 = b * len(n) // 12, (b + 1) * len(n) // 12
        x = (b + 0.5) / 12
        fc = 500 + 5500 * np.sin(np.pi * x) ** 2
        out[s0:s1] = filtro(n, "bandpass", [fc * 0.6, min(fc * 1.6, 18000)])[s0:s1]
    e = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2.5
    return out * e * 0.7


def boom():
    """Impacto: sub que cae + chasquido + cola de ruido."""
    tt = t(1.3)
    sub = np.sin(2 * np.pi * np.cumsum(32 + 120 * np.exp(-tt * 18)) / SR) * np.exp(-tt * 3.2)
    clic = filtro(rng.normal(0, 1, len(tt)), "highpass", 2500) * np.exp(-tt * 90)
    cuerpo = filtro(rng.normal(0, 1, len(tt)), "lowpass", 1800) * np.exp(-tt * 14)
    return np.tanh((sub * 1.1 + clic * 0.6 + cuerpo * 0.45) * 1.8) * 0.9


def subida(dur):
    """Riser: ruido y tono que suben con un trémolo que se acelera."""
    tt = t(dur)
    base = barrido(dur)
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(4 + 22 * (tt / dur) ** 2) / SR)
    return base * trem * 1.3


def bombo_duro():
    return np.tanh(bombo() * 2.2) * 0.95


# ---------------------------------------------------------------- mezcla
def poner(pista, x, seg, gan=1.0, pan=0.0):
    i = int(seg * SR)
    if i >= pista.shape[1]:
        return
    j = min(pista.shape[1], i + len(x))
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    pista[0, i:j] += x[: j - i] * gan * l * 1.41
    pista[1, i:j] += x[: j - i] * gan * r * 1.41


def reverb(x, seg=1.4, mezcla=0.22):
    n = int(seg * SR)
    ir = rng.normal(0, 1, (2, n)) * np.exp(-np.arange(n) / SR * 4.5)
    ir = np.stack([filtro(ir[0], "lowpass", 5000), filtro(ir[1], "lowpass", 5000)])
    mojado = np.stack([fftconvolve(x[0], ir[0])[: x.shape[1]], fftconvolve(x[1], ir[1])[: x.shape[1]]])
    mojado /= np.max(np.abs(mojado)) + 1e-9
    return x + mojado * mezcla * np.max(np.abs(x))


def componer(cfg: dict) -> np.ndarray:
    dur, rev, cierre = cfg["duracion"], cfg["revelacion"], cfg.get("cierre", cfg["duracion"] - 5)
    N = int((dur + 1) * SR)
    ritmo, armon, efx, imp = (np.zeros((2, N)) for _ in range(4))
    acordes = [("A2", ["A3", "C4", "E4"]), ("F2", ["F3", "A3", "C4"]), ("C3", ["C4", "E4", "G4"]), ("G2", ["G3", "B3", "D4"])]
    compas = 4 * BEAT

    tension = cfg.get("tension", rev)
    hueco = cfg.get("hueco", 0.55)  # silencio seco antes de la revelación
    # intro (escena 1): tic-tac de cuenta regresiva + colchón
    k = 0.0
    while k < tension - 0.05:
        poner(efx, tic() if int(k / (BEAT / 2)) % 2 == 0 else toc(), k, 0.8, -0.2 if int(k / (BEAT / 2)) % 2 else 0.2)
        k += BEAT / 2
    poner(armon, colchon([nota("A2"), nota("E3"), nota("A3")], rev - hueco), 0, 1.0)
    # tensión (escenas 2–3): bombo seco en negras, tic en corcheas, bajo pedal grave
    pos, b = tension, 0
    while pos < rev - hueco - 0.05:
        poner(ritmo, bombo_duro(), pos, 0.85)
        poner(efx, tic(), pos + BEAT / 2, 0.55, 0.3)
        if b % 2 == 1:
            poner(ritmo, palmas(), pos, 0.45, -0.1)
        poner(armon, bajo(nota("A1"), BEAT * 0.9), pos, 0.75)
        b += 1
        pos = tension + b * BEAT
    # subida de 2,6 s que se corta en seco; silencio; golpe gigante
    poner(efx, subida(2.6), rev - hueco - 2.6, 0.75)
    poner(efx, golpe(True), rev, 1.15)
    poner(imp, boom(), rev, 1.0)
    poner(efx, platillo(True) * 2.0, rev, 0.8)

    # groove desde la revelación hasta el cierre
    inicio = rev
    b = 0
    pos = inicio
    while pos < cierre:
        raiz, triada = acordes[(b // 4) % 4]
        # bombo 4/4, palmas en 2 y 4, platillos en semicorcheas
        if b % 4 == 0 and pos + compas <= cierre + 0.01:
            pass
        poner(ritmo, bombo_duro(), pos, 1.0)
        if b % 2 == 1:
            poner(ritmo, palmas(), pos, 0.75, 0.05)
        for s in range(4):
            poner(ritmo, platillo(abierto=(s == 2 and b % 2 == 1)), pos + s * BEAT / 4, 0.55 if s % 2 else 0.85, 0.25)
        # bajo en corcheas con salto de octava
        for s in range(2):
            f = nota(raiz) * (2 if (s == 1 and b % 2 == 1) else 1)
            poner(armon, bajo(f, BEAT / 2 * 0.92), pos + s * BEAT / 2, 0.9)
        # arpegio en semicorcheas (sube por la tríada)
        for s in range(4):
            f = nota(triada[(b * 4 + s) % 3]) * 2
            poner(armon, pulsado(f, BEAT / 4 * 1.6), pos + s * BEAT / 4, 0.75, -0.35 if s % 2 else 0.35)
        if b % 4 == 0:
            poner(armon, colchon([nota(n) for n in triada], compas * 0.98), pos, 0.9)
        b += 1
        pos = inicio + b * BEAT

    for g in cfg.get("golpes", []):
        poner(imp, boom(), g, 0.85)
        poner(efx, golpe(False), g, 0.5)
        poner(efx, platillo(True) * 1.4, g, 0.55, -0.3)
    for g in cfg.get("golpes_suaves", []):
        poner(efx, golpe(False), g, 0.45)
        poner(efx, toque(), g, 0.7, 0.2)
    for c in cfg.get("cortes", []):
        if abs(c - (rev - 0.25)) < 0.05:
            continue  # antes de la revelación va el silencio, no el whoosh
        poner(efx, whoosh(0.45), c - 0.2, 0.75, 0.35)
    poner(efx, golpe(True), cierre, 0.9)
    for x in cfg.get("toques", []):
        poner(efx, toque(), x, 0.9)
    for k, x in enumerate(cfg.get("dings", [])):
        poner(efx, ding(k), x, 0.8, 0.15)

    # bombeo (sidechain) del armónico contra el bombo
    bombeo = np.ones(N)
    pos = inicio
    while pos < cierre:
        i = int(pos * SR); j = min(N, i + int(0.22 * SR))
        bombeo[i:j] = np.minimum(bombeo[i:j], 0.55 + 0.45 * np.linspace(0, 1, j - i) ** 0.6)
        pos += BEAT
    armon *= bombeo

    mezcla = ritmo * 0.9 + reverb(armon, 1.6, 0.25) * 0.85 + reverb(efx, 1.2, 0.2) * 0.9
    mezcla = mezcla[:, : int(dur * SR)]
    i0, i1 = int((rev - hueco) * SR), int(rev * SR)
    caida = int(0.03 * SR)
    mezcla[:, i0:i0 + caida] *= np.linspace(1, 0, caida)
    mezcla[:, i0 + caida:i1] = 0
    # fundido final y masterizado suave
    fin = int(1.5 * SR)
    mezcla[:, -fin:] *= np.linspace(1, 0, fin) ** 1.5
    pico = np.max(np.abs(mezcla)) + 1e-9
    mezcla /= pico
    mezcla = np.tanh(mezcla * 1.6) / np.tanh(1.6)
    # golpes: pista aparte (no se agacha con la voz)
    imp = reverb(imp, 0.9, 0.15)[:, : int(dur * SR)]
    imp = np.tanh(imp / (np.max(np.abs(imp)) + 1e-9) * 1.3) / np.tanh(1.3)
    return (mezcla * 0.89).astype(np.float32), (imp * 0.89).astype(np.float32)


if __name__ == "__main__":
    from scipy.io import wavfile

    cfg = json.load(open(sys.argv[1]))
    audio, golpes = componer(cfg)
    wavfile.write(sys.argv[2], SR, (audio.T * 32767).astype(np.int16))
    if len(sys.argv) > 3:
        wavfile.write(sys.argv[3], SR, (golpes.T * 32767).astype(np.int16))
    print("música:", sys.argv[2], round(audio.shape[1] / SR, 2), "s")
