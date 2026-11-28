"""Synthesise the narration with Piper TTS and lay each line at its start time.

Usage: python3 scripts/make_voiceover.py <episode> <model>
  model = folder with kokoro-v1.0.onnx + voices-v1.0.bin (engine "kokoro"), or a Piper .onnx (engine "piper")
  e.g. python3 scripts/make_voiceover.py ep01-clt ~/piper/en_US-libritts_r-medium.onnx
Reads src/video/episodes/<episode>/narration.json (lines anchored to scenes),
writes public/audio/<episode>-voice.wav (48 kHz mono) and the measured line
durations to src/video/episodes/<episode>/voiceover-timing.json (used for captions).
Replace the voice file with a human recording at any time, then re-run make-audio.
"""
import json, subprocess, sys, tempfile, wave, os
import numpy as np

ep, model = sys.argv[1], sys.argv[2]
epdir = f'src/video/episodes/{ep}'
cfg = json.load(open(f'{epdir}/narration.json'))
times = json.loads(subprocess.run(['npx', 'tsx', 'scripts/scene-times.ts', ep], capture_output=True, check=True, text=True).stdout)
SR, TOTAL = 48000, times['total']
out = np.zeros(int(SR * TOTAL))
timing = []
tmp = tempfile.mkdtemp()

ENGINE = cfg['voice']['engine']
if ENGINE == 'kokoro':
    # Kokoro-82M (Apache-2.0) via kokoro-onnx; `model` is the folder holding
    # kokoro-v1.0.onnx and voices-v1.0.bin.
    from kokoro_onnx import Kokoro
    kok = Kokoro(os.path.join(model, 'kokoro-v1.0.onnx'), os.path.join(model, 'voices-v1.0.bin'))

def synth(text, ls):
    raw, res = os.path.join(tmp, 'r.wav'), os.path.join(tmp, 'o.wav')
    if ENGINE == 'kokoro':
        a, sr = kok.create(text, voice=cfg['voice']['voice'], speed=round(1 / ls, 3), lang='en-us')
        w = wave.open(raw, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
    else:
        subprocess.run(['python3', '-m', 'piper', '-m', model, '-s', str(cfg['voice']['speaker']),
                        '--length-scale', str(ls), '--sentence-silence', '0.18', '-f', raw],
                       input=text.encode(), check=True, capture_output=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw, '-ar', str(SR), '-ac', '1', res], check=True)
    w = wave.open(res)
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    nz = np.where(np.abs(x) > 0.01)[0]
    return x[max(0, nz[0] - 400): nz[-1] + 2400] if len(nz) else x

for line in cfg['lines']:
    ls = cfg['voice'].get('length_scale', 1.0)
    x = synth(line['text'], ls)
    while len(x) / SR > line['slot'] and ls > 0.84:
        ls = round(ls - 0.04, 2)
        x = synth(line['text'], ls)
    line['start'] = round(times['scenes'][line['scene']] + line['at'], 3)
    i = int(line['start'] * SR)
    out[i:i + len(x)] += x[: len(out) - i]
    timing.append({**line, 'duration': round(len(x) / SR, 2), 'length_scale': ls})
    print(f"{line['start']:5.2f}s  {len(x)/SR:4.2f}s / slot {line['slot']}  ls={ls}  {line['text']}")

out = out / max(1e-9, np.abs(out).max()) * 0.89
os.makedirs('public/audio', exist_ok=True)
w = wave.open(f'public/audio/{ep}-voice.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
json.dump([{'duration': t['duration']} for t in timing], open(f'{epdir}/voiceover-timing.json', 'w'), indent=2)
