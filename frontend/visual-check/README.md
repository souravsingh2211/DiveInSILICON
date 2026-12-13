# Thumbnail theme review

The images in this folder are browser screenshots of the Courses and Interview pages. The dark screenshots show the new static navy-blue thumbnails; the light screenshot shows the existing light set.

The 14 night assets are in `../public/course-thumbnails/glass-night/`. Each image was generated with the built-in imagegen tool by editing its corresponding image in `../public/course-thumbnails/glass/`. The generated CMOS image was used as the palette and lighting reference for the remaining 13 edits.

Generation prompt: Edit the supplied course thumbnail into a night-mode version of the same 3D electronics scene. Preserve the subject geometry, component arrangement, camera angle, scale and landscape framing. Replace pale studio background and ground with a clean deep midnight navy environment (`#0a0f1d` to `#111d3b`) and subtle blue radial light. Relight the object as translucent layered blue glass using dark navy silicon (`#27325a`), royal blue accents (`#2f5bff`), icy blue (`#cddeff`) and restrained white edge highlights. Keep the object readable and dimensional with soft studio shadows and restrained reflections. Avoid grey or pale rectangular backdrops, washed-out fog, intense neon, sparks, particles, rainbow colours, magenta, orange, labels, logos and text. Keep the original 16:9 composition and components; change only materials, palette, background and lighting.

Verification: production build passed. In a browser, all 14 course and 11 interview thumbnail elements loaded without broken images in both themes. Clicking the theme switch changed all 14 course sources to the night set. Reloading kept the night set active. Dark images had no CSS colour filter and used a navy fallback background.
