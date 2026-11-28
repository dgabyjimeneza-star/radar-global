"""Genera la locución del reel con XTTS-v2 (licencia Coqui CPML aceptada por la usuaria; uso no comercial)."""
import json, os, sys, time
from TTS.api import TTS
SEG = [
 "Adivina. Por cada noticia sobre África... ¿cuántas hubo sobre Europa?",
 "¿Dos? ¿Tres? Más. Siete y media.",
 "Lo sabemos porque leímos diez mil noticias de diez periódicos. Durante ocho semanas.",
 "Nigeria tiene doscientos treinta millones de habitantes. Salió en veintiocho notas. Israel tiene diez millones. Salió en quinientas ochenta y siete.",
 "Asia del Sur. Ahí vive una de cada cuatro personas del planeta. Le tocaron tres de cada cien noticias.",
 "Y cuando algo sí sale, no se cuenta igual. Misma noticia, Costa Rica y una relatora de la Onu: un diario titula terrorismo. Otro, humillada.",
 "Por eso armamos Radar Global. Tocas un país y ves quién habla de él. Y cómo.",
 "Y sí, es un juego. Puntos, misiones, un pasaporte... que se llena con los países que nadie mira.",
 "No es para leer más noticias. Es para ver las que faltan. Radar Global. El link está en la bio.",
]
tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
out = sys.argv[1]; voces = sys.argv[2:]
os.makedirs(out, exist_ok=True)
for v in voces:
    d = os.path.join(out, v.replace(" ", "_")); os.makedirs(d, exist_ok=True)
    for i, s in enumerate(SEG, 1):
        t = time.time()
        tts.tts_to_file(text=s, speaker=v, language="es", file_path=os.path.join(d, f"s{i}.wav"))
        print(v, i, round(time.time() - t, 1), "s", flush=True)
json.dump(SEG, open(os.path.join(out, "segmentos.json"), "w"), ensure_ascii=False, indent=1)
