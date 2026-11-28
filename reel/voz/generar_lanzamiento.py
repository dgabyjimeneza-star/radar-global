"""Locución del reel de lanzamiento: 3 tomas por frase y se queda la que Whisper transcribe mejor."""
import os, json, difflib, re, unicodedata, librosa, torch, shutil
from TTS.api import TTS
from transformers import WhisperProcessor, WhisperForConditionalGeneration
VOZ = "Claribel Dervla"
SEG = [
 "Si estudias Estudios Globales o Ciencia Política, esto te va a sonar.",
 "Faltan diez minutos para clase. El profe va a preguntar qué pasó en Sudán. Y tú tienes cuarenta pestañas abiertas... y ninguna respuesta.",
 "Y no es solo falta de tiempo. La prensa mira poco y mira mal: por cada noticia sobre África, hay siete y media sobre Europa.",
 "Por eso hicimos Radar Global.",
 "Lee diez periódicos de seis regiones, cada seis horas, y te lo ordena por tema y por país.",
 "Tocas un país en el mapa, y ves qué se está diciendo de él.",
 "Abres una historia, y comparas cómo la tituló cada medio.",
 "¿Tienes cinco minutos? Te arma el briefing para clase.",
 "Y te muestra lo que casi nadie está cubriendo.",
 "Radar Global. Gratis, sin registrarte. El link está en la bio.",
]
def norm(s):
    s = unicodedata.normalize("NFD", s.lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("10", "diez").replace("40", "cuarenta").replace("6", "seis").replace("5", "cinco")
    return re.sub(r"[^a-z0-9 ]+", " ", s).split()
tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
proc = WhisperProcessor.from_pretrained("openai/whisper-small"); asr = WhisperForConditionalGeneration.from_pretrained("openai/whisper-small").eval()
os.makedirs("lanz/tomas", exist_ok=True); os.makedirs("lanz/final", exist_ok=True)
for i, txt in enumerate(SEG, 1):
    mejor = None
    for k in range(3):
        f = f"lanz/tomas/s{i}_{k}.wav"
        tts.tts_to_file(text=txt, speaker=VOZ, language="es", file_path=f)
        y, _ = librosa.load(f, sr=16000)
        with torch.no_grad():
            ids = asr.generate(proc(y, sampling_rate=16000, return_tensors="pt").input_features, language="es", task="transcribe")
        oido = proc.batch_decode(ids, skip_special_tokens=True)[0].strip()
        r = difflib.SequenceMatcher(None, norm(txt), norm(oido)).ratio()
        print(f"s{i} toma{k} {r:.3f} | {oido}", flush=True)
        if not mejor or r > mejor[0] or (r == mejor[0] and len(y) < mejor[2]): mejor = (r, f, len(y))
        if r >= 0.99: break
    shutil.copy(mejor[1], f"lanz/final/s{i}.wav"); print(f"  -> s{i} {mejor[0]:.3f}", flush=True)
json.dump(SEG, open("lanz/final/segmentos.json", "w"), ensure_ascii=False, indent=1)
print("LISTO")
