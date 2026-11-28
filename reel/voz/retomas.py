import os, sys, json, difflib, re, librosa, torch, unicodedata
os.environ.setdefault("COQUI_TOS_AGREED", "1")
from TTS.api import TTS
from transformers import WhisperProcessor, WhisperForConditionalGeneration
VOZ = "Claribel Dervla"
CAMBIOS = {
 1: "Adivina: por cada noticia sobre África, ¿cuántas hubo sobre Europa?",
 7: "Por eso armamos Radar Global. Tocas un país y ves quién habla de él, y cómo lo cuenta.",
 9: "No es para leer más noticias. Es para ver las que faltan. Esto es Radar Global, y el link está en la bio.",
}
def norm(s):
    s = unicodedata.normalize("NFD", s.lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]+", " ", s).split()
tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
proc = WhisperProcessor.from_pretrained("openai/whisper-small"); asr = WhisperForConditionalGeneration.from_pretrained("openai/whisper-small").eval()
seg = json.load(open("salida/segmentos.json"))
for i, txt in CAMBIOS.items():
    mejor = None
    for k in range(4):
        f = f"tomas/s{i}_{k}.wav"; os.makedirs("tomas", exist_ok=True)
        tts.tts_to_file(text=txt, speaker=VOZ, language="es", file_path=f)
        y, _ = librosa.load(f, sr=16000)
        with torch.no_grad():
            ids = asr.generate(proc(y, sampling_rate=16000, return_tensors="pt").input_features, language="es", task="transcribe")
        oido = proc.batch_decode(ids, skip_special_tokens=True)[0].strip()
        r = difflib.SequenceMatcher(None, norm(txt), norm(oido)).ratio()
        print(f"s{i} toma{k} {r:.3f} | {oido}", flush=True)
        if not mejor or r > mejor[0] or (r == mejor[0] and len(y) < mejor[2]): mejor = (r, f, len(y))
    os.system(f"cp {mejor[1]} salida/Claribel_Dervla/s{i}.wav")
    seg[i - 1] = txt
    print(f"  -> s{i}: {mejor[1]} ({mejor[0]:.3f})", flush=True)
json.dump(seg, open("salida/segmentos.json", "w"), ensure_ascii=False, indent=1)
