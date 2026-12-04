#!/usr/bin/env bash
# Concatenate rendered chunks, normalise audio to -14 LUFS, mux and export deliverables.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p deliverables
printf "file '%s'\n" "$PWD/build/chunks/c0.mp4" "$PWD/build/chunks/c1.mp4" "$PWD/build/chunks/c2.mp4" > build/chunks/list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i build/chunks/list.txt -c copy build/video_only.mp4

# two-pass loudness normalisation to the -14 LUFS streaming target
J=$(ffmpeg -hide_banner -i audio/mix_raw.wav -af loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json -f null - 2>&1 | sed -n '/{/,/}/p')
gv() { echo "$J" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -loglevel error -i audio/mix_raw.wav -af "loudnorm=I=-14:TP=-1.0:LRA=11:measured_I=$(gv input_i):measured_TP=$(gv input_tp):measured_LRA=$(gv input_lra):measured_thresh=$(gv input_thresh):offset=$(gv target_offset):linear=true,aresample=48000" -c:a pcm_s24le audio/mix.wav

ffmpeg -y -loglevel error -i build/video_only.mp4 -i audio/mix.wav \
  -map 0:v -map 1:a -c:v libx264 -preset slow -b:v 10M -maxrate 14M -bufsize 20M -profile:v high -level 4.2 -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -r 60 -g 120 \
  -c:a aac -b:a 256k -ar 48000 -ac 2 -shortest -movflags +faststart \
  -metadata title="How Gradient Descent Actually Works — Curious Data Scientist" \
  deliverables/gradient_descent_reel.mp4

ffmpeg -y -loglevel error -i build/video_only.mp4 -i deliverables/gradient_descent_reel.mp4 -map 0:v -map 1:a \
  -vf "subtitles=subtitles/gradient_descent.srt:force_style='Fontname=Inter,Bold=1,FontSize=8,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BackColour=&H90000000,BorderStyle=4,Outline=1,Shadow=0,MarginV=44,MarginL=20,MarginR=40'" \
  -c:v libx264 -preset slow -b:v 10M -maxrate 14M -bufsize 20M -profile:v high -level 4.2 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a copy -movflags +faststart \
  deliverables/gradient_descent_reel_captioned.mp4

cp audio/narration.wav deliverables/narration.wav
cp subtitles/gradient_descent.srt deliverables/gradient_descent.srt
echo "done"
