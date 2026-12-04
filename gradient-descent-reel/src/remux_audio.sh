#!/usr/bin/env bash
# Re-normalise audio/mix_raw.wav to -14 LUFS and swap it into the finished videos
# without re-encoding the picture (use after changing only the sound).
set -euo pipefail
cd "$(dirname "$0")/.."
J=$(ffmpeg -hide_banner -i audio/mix_raw.wav -af loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
gv() { echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -loglevel error -i audio/mix_raw.wav -af "loudnorm=I=-14:TP=-1.0:LRA=11:measured_I=$(gv input_i):measured_TP=$(gv input_tp):measured_LRA=$(gv input_lra):measured_thresh=$(gv input_thresh):offset=$(gv target_offset):linear=true,aresample=48000" -c:a pcm_s24le audio/mix.wav
for f in gradient_descent_reel gradient_descent_reel_captioned; do
  ffmpeg -y -loglevel error -i deliverables/$f.mp4 -i audio/mix.wav -map 0:v -map 1:a -c:v copy \
    -c:a aac -b:a 256k -ar 48000 -ac 2 -shortest -movflags +faststart \
    -metadata title="How Gradient Descent Actually Works — Curious Data Scientist" build/$f.tmp.mp4
  mv build/$f.tmp.mp4 deliverables/$f.mp4
done
cp audio/narration.wav deliverables/narration.wav
echo "remuxed"
