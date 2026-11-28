"""Reel v3: voz grabada por la autora + música sintetizada con golpes en sus palabras clave.

  python ensamblar_v3.py

Lee voz/propia/original.m4a y voz/propia/palabras.json (transcripción con tiempos por palabra),
limpia y nivela la voz, arma subtítulos corregidos, compone la música y escribe:
  remotion/public/mezcla_v3.wav  ·  remotion/src/tiemposV3.json
"""
import json, os, subprocess, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
SRC, PUB, TMP = os.path.join(AQUI, "remotion", "src"), os.path.join(AQUI, "remotion", "public"), os.path.join(AQUI, ".tmp")
os.makedirs(TMP, exist_ok=True)
VOZ = os.path.join(AQUI, "voz", "propia")
TOTAL = 58.0


def ff(*a):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)


# --- 1. palabras corregidas (Whisper oye "Hasera", "soft stack", "10.5"...) -------------------
def corregir(ws):
    out, i = [], 0
    while i < len(ws):
        w, nx = ws[i], ws[i + 1] if i + 1 < len(ws) else None
        t = w["w"]
        if nx and nx["w"] in (".000", ",000", ",000,"):
            out.append({**w, "w": t + "." + "000", "fin": nx["fin"]}); i += 2; continue
        if nx and t == "10" and nx["w"] == ".5":
            out += [{**w, "w": "10", "fin": nx["ini"]}, {**nx, "w": "medios"}]; i += 2; continue
        if nx and t == "el" and nx["w"].lower().startswith("hasera"):
            out.append({**w, "w": "Al Jazeera.", "fin": nx["fin"]}); i += 2; continue
        if nx and t == "a" and nx["w"] == "cierta":
            out.append({**w, "w": "acierta", "fin": nx["fin"]}); i += 2; continue
        if nx and t == "soft" and nx["w"] == "stack":
            out.append({**w, "w": "Substack,", "fin": nx["fin"]}); i += 2; continue
        fix = {"absolutamente": "Absolutamente", "día,": "día.", "sitio,": "sitio.", "quién": "¿Quién", "eso,": "eso?", "use": "Usé", "resumen": "resúmenes,", "Resultado": "Resultado:", "solo": "Solo", "un": "Un"}
        if t == "que" and nx and nx["w"].startswith("domina"):
            t = "qué"
        if t == "un" and i > 0 and ws[i - 1]["w"].endswith(","):
            t = "un"
        out.append({**w, "w": fix.get(t, t) if t != "un" else ("Un" if out and out[-1]["w"].endswith((",", ".")) and out[-1]["w"] == "sitio," else t)})
        i += 1
    return out


def subtitulos(ws):
    """Bloques de 1–3 palabras; se corta en puntuación o pausas."""
    bloques, actual = [], []
    for k, w in enumerate(ws):
        actual.append(w)
        corte = w["w"][-1] in ",.?:" or len(actual) >= 3 or (k + 1 < len(ws) and ws[k + 1]["ini"] - w["fin"] > 0.25)
        if corte:
            bloques.append({"ini": actual[0]["ini"], "fin": actual[-1]["fin"], "palabras": [{"w": x["w"], "ini": x["ini"]} for x in actual]})
            actual = []
    if actual:
        bloques.append({"ini": actual[0]["ini"], "fin": actual[-1]["fin"], "palabras": [{"w": x["w"], "ini": x["ini"]} for x in actual]})
    return bloques


def main():
    ws = corregir(json.load(open(os.path.join(VOZ, "palabras.json"))))
    t = lambda pal, desde=0.0: next(w["ini"] for w in ws if w["w"].lower().strip("¿?.,:").startswith(pal.lower()) and w["ini"] >= desde)

    # --- 2. momentos clave (s) ------------------------------------------------------------
    M = {
        "periodicos": t("10"), "semanas": t("8"), "noticias": t("10.000"), "mundo": t("mundo"), "quien": t("quién"),
        "absolutamente": t("absolutamente"), "nadie": t("nadie"), "poreso": t("por", 6.5), "radar": t("radar"),
        "lee": t("lee", 8), "ordena": t("ordena"), "pais": t("país"), "resume": t("resume"), "clase": t("clase"),
        "medios": t("usé"), "nyt": t("new"), "aj": t("al jazeera"), "solo": t("solo"), "reglas": t("respetando"),
        "programa": t("programa"), "modelo": t("modelo"), "temas": t("temas", 27), "junta": t("junta"), "laresume": t("resume", 31),
        "revisado": t("revisado"), "acierta": t("acierta"), "resultado": t("resultado"), "caben": t("caben"), "historias": t("7.000"),
        "diez_temas": t("10", 39), "mapa": t("mapa"), "domina": t("domina"), "guerra": t("guerra"), "mitad": t("mitad"),
        "eeuu": t("estados"), "rusia": t("rusia"), "china": t("china"), "probar": t("lo", 49), "substack": t("substack"),
        "explicando": t("explicándote"), "fin_voz": ws[-1]["fin"],
    }
    M = {k: round(v, 2) for k, v in M.items()}
    fuertes = ["periodicos", "noticias", "quien", "nadie", "ordena", "medios", "aj", "programa", "temas", "junta", "acierta",
               "resultado", "historias", "guerra", "mitad", "eeuu", "rusia", "china", "substack"]
    suaves = ["semanas", "mundo", "pais", "resume", "clase", "nyt", "solo", "reglas", "modelo", "laresume", "revisado", "caben",
              "diez_temas", "mapa", "domina", "probar"]
    rev = M["radar"]
    cortes = [M["poreso"], M["medios"] - 0.12, M["programa"] - 0.12, M["resultado"] - 0.12, M["probar"] - 0.12]

    # --- 3. voz: filtro de graves, compresión suave y nivel de -16 LUFS ------------------
    ff("-i", os.path.join(VOZ, "original.m4a"), "-af",
       "highpass=f=85,afftdn=nf=-70,acompressor=threshold=-26dB:ratio=3:attack=6:release=90:makeup=4,"
       "equalizer=f=3500:t=q:w=1.2:g=2,loudnorm=I=-16:TP=-1.5:LRA=7,apad=whole_dur=%.2f" % TOTAL,
       "-ac", "1", "-ar", "44100", os.path.join(TMP, "voz_v3.wav"))

    # --- 4. música -------------------------------------------------------------------------
    cfg = {"duracion": TOTAL, "revelacion": rev, "tension": 0.0, "hueco": round(rev - M["absolutamente"] + 0.08, 2),
           "golpes": [M[k] for k in fuertes], "golpes_suaves": [M[k] for k in suaves], "cortes": cortes,
           "cierre": round(M["fin_voz"] + 0.3, 2), "toques": [], "dings": []}
    json.dump(cfg, open(os.path.join(TMP, "musica_v3.json"), "w"), indent=1)
    subprocess.run([sys.executable, os.path.join(AQUI, "musica.py"), os.path.join(TMP, "musica_v3.json"),
                    os.path.join(TMP, "musica_v3.wav"), os.path.join(TMP, "golpes_v3.wav")], check=True)
    ff("-i", os.path.join(TMP, "musica_v3.wav"), "-i", os.path.join(TMP, "voz_v3.wav"), "-i", os.path.join(TMP, "golpes_v3.wav"), "-filter_complex",
       "[1:a]pan=stereo|c0=c0|c1=c0,asplit=2[v1][v2];"
       "[0:a]volume=0.5[m];[m][v1]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[md];"
       "[2:a]volume=0.55[g];"
       "[md][v2][g]amix=inputs=3:weights='1 1.15 1':normalize=0,alimiter=limit=0.93[out]",
       "-map", "[out]", "-ar", "44100", os.path.join(PUB, "mezcla_v3.wav"))

    impactos = sorted([{"t": M[k], "f": 1.0} for k in fuertes] + [{"t": M[k], "f": 0.45} for k in suaves] + [{"t": rev, "f": 1.6}], key=lambda x: x["t"])
    json.dump({"total": TOTAL, "revelacion": rev, "silencio": [round(rev - cfg["hueco"], 2), rev], "M": M, "impactos": impactos,
               "cortes": cortes, "subtitulos": subtitulos(ws)}, open(os.path.join(SRC, "tiemposV3.json"), "w"), ensure_ascii=False, indent=1)
    print("revelación", rev, "· silencio", cfg["hueco"], "s · fin voz", M["fin_voz"])
    print(" ".join(w["w"] for w in ws))


if __name__ == "__main__":
    main()
