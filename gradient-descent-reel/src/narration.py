"""Generate narration clips with Kokoro (af_heart) and write their durations."""
import json, soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
VOICE = "af_heart"
LINES = [
 ("s1a", "How does an AI model know how to improve itself?", 1.0),
 ("s2a", "Imagine every possible combination of model parameters, forming a landscape of errors.", 1.05),
 ("s2b", "Higher means worse predictions. Lower means better.", 1.0),
 ("s3a", "The gradient tells the model which direction increases its error fastest.", 1.05),
 ("s3b", "So the model takes a step in the opposite direction.", 1.0),
 ("s4a", "But the size of each step matters.", 1.0),
 ("s4b", "Too small, and learning takes forever.", 1.0),
 ("s4c", "Too large, and it can overshoot, or even diverge.", 1.0),
 ("s4d", "The right learning rate helps the model converge efficiently.", 1.0),
 ("s5a", "Every step updates the model's parameters.", 1.0),
 ("s5b", "Predictions improve, errors shrink, and the model gradually learns from the data.", 1.0),
 ("s6a", "Predict.", 0.95), ("s6b", "Measure the error.", 0.95), ("s6c", "Calculate the gradient.", 0.95),
 ("s6d", "Update.", 0.95), ("s6e", "Repeat.", 0.95), ("s6f", "That's gradient descent.", 0.95),
 ("s7a", "Follow Curious Data Scientist to see machine learning differently.", 1.0),
]
k = Kokoro("models/kokoro-v1.0.onnx", "models/voices-v1.0.bin")
out = {}
for key, text, spd in LINES:
    s, sr = k.create(text, voice=VOICE, speed=spd, lang="en-us")
    s = np.asarray(s, dtype=np.float32)
    # trim leading/trailing silence
    a = np.abs(s); thr = 0.01 * a.max()
    nz = np.where(a > thr)[0]; s = s[max(0, nz[0]-240): nz[-1]+1200]
    sf.write(f"audio/vo_{key}.wav", s, sr)
    out[key] = {"text": text, "dur": round(len(s)/sr, 3)}
    print(key, out[key]["dur"], text)
json.dump(out, open("build/vo_durations.json", "w"), indent=1)
