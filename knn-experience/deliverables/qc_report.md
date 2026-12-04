# Final QC report

## knn_experience_1080x1920_60fps.mp4

* video: h264 High, 1080x1920, yuv420p, 60.000 fps, 3268 frames, 54.467 s
* audio: aac 48000 Hz, 2 ch, 54.466 s
* container: 54.467 s, 70.1 MB, 10.3 Mbit/s
* loudness: -14.3 LUFS integrated, LRA 2.6 LU, true peak -1.5 dBFS

## knn_experience_2160x3840_60fps.mp4

* video: h264 High, 2160x3840, yuv420p, 60.000 fps, 3268 frames, 54.467 s
* audio: aac 48000 Hz, 2 ch, 54.466 s
* container: 54.467 s, 376.1 MB, 55.2 Mbit/s
* loudness: -14.3 LUFS integrated, LRA 2.6 LU, true peak -1.5 dBFS

## Loop seam

* last frame -> first frame: 0.83 (blurred mean abs difference, 0-255)
* a normal frame step over the first 0.5 s: 1.93
* verdict: seamless (the seam is smaller than a normal frame step)

## One-frame jumps

Median frame-to-frame change: 0.56. Jumps more than 2.2x the local median:

* 14.300 s: 5.91 vs 0.76 -> designed accent (neighbour 3 detected)
* 14.317 s: 3.00 vs 0.75 -> designed accent (neighbour 3 detected)
* 14.333 s: 2.94 vs 0.55 -> designed accent (neighbour 3 detected)
* 19.517 s: 14.00 vs 1.83 -> designed accent (BUT WAIT freeze)
* 19.533 s: 13.41 vs 3.21 -> designed accent (BUT WAIT freeze)
* 23.467 s: 7.02 vs 0.82 -> designed accent (K starts rolling)
* 24.967 s: 8.45 vs 3.39 -> designed accent (neighbour 7 detected)
* 44.467 s: 3.10 vs 0.18 -> designed accent (stored examples flash)
* 44.483 s: 3.17 vs 0.19 -> designed accent (stored examples flash)

## Scenes

`contact_sheet.jpg`: one frame from the middle of each of the 8 scenes.
