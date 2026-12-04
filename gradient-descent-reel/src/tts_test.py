import soundfile as sf, time, sys
from kokoro_onnx import Kokoro
k = Kokoro("models/kokoro-v1.0.onnx", "models/voices-v1.0.bin")
print(sorted(k.get_voices()))
t=time.time()
for v in ["af_heart","am_michael","bm_george","am_puck"]:
    s, sr = k.create("How does an AI model know how to improve itself?", voice=v, speed=1.0, lang="en-us")
    sf.write(f"build/test_{v}.wav", s, sr); print(v, len(s)/sr, sr)
print(time.time()-t)
