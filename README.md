# Vukan Rađenović · personal site

One-page site for Vukan Rađenović, Serbian épée fencer and Youth Olympic silver medalist (Dakar 2026). Serbian by default, English on the SR/EN switch.

Plain HTML, CSS and JavaScript. No build step, no dependencies to install.

## Structure

```
index.html           page (Serbian text in the markup, English in data-en attributes)
css/style.css        all styles
js/main.js           language switch, menu, animations, gallery, form
js/vendor/           GSAP 3.12.5 + ScrollTrigger (free for commercial use, GSAP Standard License)
fonts/               Bebas Neue and Inter (SIL Open Font License), latin + latin-ext
assets/img/          photos as WebP in two or three sizes, logo, hero still (poster), mobile portrait crop, manifesto mask
assets/video/        hero living portrait: H.264 MP4 (1080p 435 KB, 720p 148 KB) + VP9 WebM fallback
assets/og-image.jpg  1200×630 preview for social sharing
assets/*.png         favicon and app icons
robots.txt
```

## Before launch

1. **Form.** Create a form at formspree.io and paste its endpoint into `CONFIG.formEndpoint` at the top of `js/main.js`.
2. **Email.** Put the official address into `CONFIG.email` in the same file. The line stays hidden while it is empty.
3. **Address.** Once the domain or GitHub Pages URL is known, replace `SITE_URL` in `index.html` (canonical and og:url) and `robots.txt`, uncomment them, and change `og:image` to the full URL, e.g. `https://example.com/assets/og-image.jpg`.
4. **Motivation paragraph.** Add Vukan's text where the `TODO (klijent)` comment is in `index.html`.
5. **Photo rights.** Confirm permission for every photo, and check with the federation whether IOC rules on Olympic marks apply to a sponsorship page.

## Run locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish on GitHub Pages

Push this folder to a repository, then Settings → Pages → Deploy from branch → `main` / root. All paths are relative, so the site also works from a project URL like `username.github.io/repo-name/`.

## Hero video

The hero plays a 5-second seamless loop on every computer at any window size, touchscreen laptops included. Phones and tablets get the static still instead: the full frame in landscape, a portrait crop in portrait. The video pauses when the hero scrolls out of view.

The video is deliberately skipped when the operating system asks for reduced motion (Windows: Settings → Accessibility → Visual effects → Animation effects off; macOS: Accessibility → Display → Reduce motion) or when Data Saver is on.

If the video does not play, open DevTools → Console and look for lines starting with `[hero video]`. They say why: skipped (and the reason), which source failed, or which source is playing. Sources are tried in order: MP4, MP4 as a blob, WebM, WebM as a blob. The blob step covers hosts whose security policy only allows `blob:` media.

The video's black was lifted to the page colour (#08090B) at encode time so the frame has no visible edge. To replace the video, re-encode with the same lift:

```
ffmpeg -i new.mp4 -vf "colorlevels=romin=0.03137:gomin=0.03529:bomin=0.04314,format=yuv420p" -c:v libx264 -profile:v high -preset veryslow -crf 19 -an -movflags +faststart assets/video/hero-1080.mp4
```

Regenerate `hero-poster-*.webp` (frame 0) and `hero-portrait-*.webp` from the same footage so the still and the first frame match.

## Editing text

Every visible string has a `data-sr` and a `data-en` attribute. Change both, and the text inside the tag to match the Serbian version.
