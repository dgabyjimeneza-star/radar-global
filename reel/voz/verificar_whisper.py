import sys, json, os, librosa, torch
from transformers import WhisperProcessor, WhisperForConditionalGeneration
proc = WhisperProcessor.from_pretrained("openai/whisper-small")
mod = WhisperForConditionalGeneration.from_pretrained("openai/whisper-small").eval()
seg = json.load(open("salida/segmentos.json"))
carpeta = sys.argv[1]
for i, esperado in enumerate(seg, 1):
    y, _ = librosa.load(os.path.join(carpeta, f"s{i}.wav"), sr=16000)
    feats = proc(y, sampling_rate=16000, return_tensors="pt").input_features
    with torch.no_grad():
        ids = mod.generate(feats, language="es", task="transcribe", max_new_tokens=200)
    print(f"s{i} OÍDO : {proc.batch_decode(ids, skip_special_tokens=True)[0].strip()}\n   GUION: {esperado}\n", flush=True)
