"""Arma la pista de voz del reel, los tiempos de cada escena y la mezcla final.

  python ensamblar.py                      # usa reel/voz/segmentos y reel/voz/segmentos.json
  python ensamblar.py <carpeta_segmentos> <segmentos.json>

1. Recorta silencios de cada segmento y lo acelera un poco (atempo, sin cambiar el tono).
2. Los pone en fila con pausas y escribe remotion/public/voz.wav.
3. Calcula subtítulos (bloques de 2-4 palabras con tiempo proporcional a las letras).
4. Genera la música con golpes en cada cambio de escena (musica.py).
5. Mezcla voz + música con compresión lateral (la música baja cuando habla la voz)
   y escribe remotion/public/mezcla.wav y remotion/src/tiempos.json.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys

import numpy as np
from scipy.io import wavfile

AQUI = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(AQUI, "remotion", "public")
SRC = os.path.join(AQUI, "remotion", "src")
SR = 44100
TEMPO = 1.0
INICIO = 0.5
PAUSA = 0.5
PAUSA_LARGA = {2: 0.6, 3: 1.0, 4: 1.5, 5: 0.7, 9: 0.7}   # después del segmento n (silencio antes de la revelación)
COLA = 3.4
# desplazamiento (s) desde el inicio de cada escena para los efectos de sonido
TOQUES = {5: [0.0, 0.55, 1.1, 1.65], 6: [1.4], 8: [0.7, 1.75]}   # clics del cursor en el portal
DINGS: dict = {}


def ff(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)


def leer(ruta):
    sr, a = wavfile.read(ruta)
    a = a.astype(np.float32) / (32768 if a.dtype == np.int16 else 1)
    return a if a.ndim == 1 else a.mean(axis=1)


def bloques(texto: str, ini: float, fin: float) -> list[dict]:
    palabras = texto.replace("...", "…").split()
    grupos, actual = [], []
    for w in palabras:
        actual.append(w)
        corta = len(actual) >= 4 or (len(actual) >= 2 and re.search(r"[.?!,:…]$", w))
        if corta:
            grupos.append(actual); actual = []
    if actual:
        grupos.append(actual)
    peso = [sum(len(w) + 1 for w in g) + (6 if re.search(r"[.?!…]$", g[-1]) else 0) for g in grupos]
    tot, t, out = sum(peso), ini, []
    for g, p in zip(grupos, peso):
        d = (fin - ini) * p / tot
        out.append({"texto": " ".join(g), "ini": round(t, 3), "fin": round(t + d, 3)})
        t += d
    return out


def main():
    carpeta = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, "voz", "lanzamiento")
    seg_json = sys.argv[2] if len(sys.argv) > 2 else os.path.join(AQUI, "voz", "lanzamiento", "segmentos.json")
    textos = json.load(open(seg_json))
    tmp = os.path.join(AQUI, ".tmp"); os.makedirs(tmp, exist_ok=True)
    trozos, escenas, subt = [], [], []
    t = INICIO
    for i, texto in enumerate(textos, 1):
        salida = os.path.join(tmp, f"s{i}.wav")
        ff("-i", os.path.join(carpeta, f"s{i}.wav"), "-af",
           "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
           "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
           f"atempo={TEMPO},aresample={SR}", "-ac", "1", salida)
        a = leer(salida)
        d = len(a) / SR
        escenas.append({"n": i, "ini": round(t, 3), "fin": round(t + d, 3), "texto": texto})
        subt += bloques(texto.replace("Onu", "ONU"), t, t + d)
        trozos.append((t, a))
        t += d + PAUSA_LARGA.get(i, PAUSA)
    total = escenas[-1]["fin"] + COLA
    voz = np.zeros(int(total * SR), np.float32)
    for ini, a in trozos:
        i = int(ini * SR); voz[i:i + len(a)] += a
    voz /= np.max(np.abs(voz)) + 1e-9
    wavfile.write(os.path.join(tmp, "voz.wav"), SR, (voz * 0.95 * 32767).astype(np.int16))

    # lanzamiento: el golpe grande cae cuando aparece la marca (segmento 4)
    revelacion = round(escenas[3]["ini"], 3)
    mapa = json.load(open(os.path.join(SRC, "impactos.json")))
    impactos = sorted({round(e["ini"] + fr * (e["fin"] - e["ini"]), 3) for e in escenas for fr in mapa.get(str(e["n"]), [])})
    golpes = [x for x in impactos if abs(x - revelacion) > 0.05]
    cortes = [round(e["ini"] - 0.25, 3) for e in escenas[1:]]
    cfg = {"duracion": round(total, 3), "revelacion": revelacion,
           "golpes": golpes, "cortes": cortes, "tension": escenas[1]["ini"], "cierre": round(escenas[-1]["fin"] + 0.15, 3),
           "toques": [round(escenas[n - 1]["ini"] + o, 3) for n, os_ in TOQUES.items() for o in os_],
           "dings": [round(escenas[n - 1]["ini"] + o, 3) for n, os_ in DINGS.items() for o in os_]}
    json.dump(cfg, open(os.path.join(tmp, "musica.json"), "w"), indent=1)
    subprocess.run([sys.executable, os.path.join(AQUI, "musica.py"), os.path.join(tmp, "musica.json"), os.path.join(tmp, "musica.wav"), os.path.join(tmp, "golpes.wav")], check=True)

    # mezcla: la música baja ~8 dB cuando habla la voz
    ff("-i", os.path.join(tmp, "musica.wav"), "-i", os.path.join(tmp, "voz.wav"), "-i", os.path.join(tmp, "golpes.wav"), "-filter_complex",
       "[1:a]aresample=44100,pan=stereo|c0=c0|c1=c0,asplit=2[v1][v2];"
       "[0:a]volume=0.55[m];[m][v1]sidechaincompress=threshold=0.035:ratio=6:attack=20:release=380[md];"
       "[2:a]volume=0.62[g];"
       "[md][v2][g]amix=inputs=3:weights='1 1.25 1':normalize=0,alimiter=limit=0.93[out]",
       "-map", "[out]", "-ar", "44100", os.path.join(PUB, "mezcla.wav"))
    json.dump({"total": round(total, 3), "revelacion": revelacion, "impactos": impactos, "escenas": escenas, "subtitulos": subt,
               "toques": cfg["toques"], "dings": cfg["dings"]},
              open(os.path.join(SRC, "tiempos.json"), "w"), ensure_ascii=False, indent=1)
    print(f"total {total:.2f} s · revelación {revelacion:.2f} s · {len(subt)} subtítulos")
    for e in escenas:
        print(f"  escena {e['n']}: {e['ini']:6.2f} – {e['fin']:6.2f}")


if __name__ == "__main__":
    main()
