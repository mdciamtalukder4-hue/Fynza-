# Opening video sources (not shipped in the app)

`public/intro.mp4` was made from these files:

1. `intro2.html` + `render.cjs`: frame-by-frame render (Playwright, 30 fps, 720x1560). Needs `company.jpg` (the owner's company picture, same as `public/company.webp` at full size), `logo-f-color.png` (from `public/`) next to the html.
2. `make_sound.py`: synthesizes the soft FYNZA sound (numpy/scipy only), writes `fynza_intro.wav`. Timings are matched to the picture (logo hit 5.76 s, wordmark motif 6.85 s, "Connect. Share. Belong." 10.2/10.52/10.84 s, welcome chord 11.55 s).
3. Encode: `ffmpeg -framerate 30 -i frames/%04d.png -c:v libx264 -preset slow -crf 29 -profile:v main -level 4.0 -pix_fmt yuv420p -an intro2.mp4`, then mux:
   `ffmpeg -i intro2.mp4 -i fynza_intro.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 96k -af "afade=t=out:st=13.3:d=1.2" -t 14.5 -movflags +faststart public/intro.mp4`
