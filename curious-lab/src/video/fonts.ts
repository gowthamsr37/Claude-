import { continueRender, delayRender, staticFile } from 'remotion';

/** Locally vendored variable fonts (SIL Open Font License) — no network needed at render time. */
const FILES = [
  ['Inter', 'Inter.woff2', '100 900'],
  ['Space Grotesk', 'SpaceGrotesk.woff2', '300 700'],
  ['JetBrains Mono', 'JetBrainsMono.woff2', '100 800'],
] as const;

if (typeof document !== 'undefined') {
  const handle = delayRender('Loading fonts');
  Promise.all(
    FILES.map(([family, file, weight]) => {
      const face = new FontFace(family, `url(${staticFile(`fonts/${file}`)}) format('woff2')`, { weight });
      return face.load().then((f) => document.fonts.add(f));
    }),
  )
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error(err);
      continueRender(handle);
    });
}

export const fonts = {
  body: "'Inter', system-ui, sans-serif",
  display: "'Space Grotesk', 'Inter', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
};
