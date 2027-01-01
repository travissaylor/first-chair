// Draws the app icon and writes every size of it into public/.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const art = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fa9e0"/><stop offset="1" stop-color="#d5e8f6"/></linearGradient></defs>
<rect x="-60" y="-60" width="632" height="632" fill="url(#s)"/>
<path d="M-60 430L70 300l56 40 150-190 92 118 48-36L580 410v170H-60z" fill="#fff"/><path d="M276 150l92 118 48-36L580 410v170H330l-20-130-50-70 34-90z" fill="#9dbbe4"/><path d="M-60 470q150-70 330-20t310-20v150H-60z" fill="#f4f9ff"/>
<path d="M30 470l26-64 26 64zM92 482l20-50 20 50zM410 470l28-70 28 70zM470 480l18-46 18 46z" fill="#2f5f58"/>
<path d="M-60 118L580 28" stroke="#26325a" stroke-width="15" fill="none"/><g stroke="#26325a" stroke-linejoin="round" stroke-linecap="round"><path d="M268 74v118q0 30-30 30" stroke-width="17" fill="none"/><rect x="232" y="50" width="76" height="34" rx="14" fill="#26325a" stroke="none" transform="rotate(-8 270 67)"/>
<path d="M146 222h206q14 0 14 14v90q0 14-14 14H146q-14 0-14-14v-90q0-14 14-14z" fill="#d8362f" stroke-width="15"/><path d="M118 340h262q20 0 20 18t-20 18H118q-20 0-20-18t20-18z" fill="#f5c044" stroke-width="15"/><path d="M150 376v52h186v-52" stroke-width="13" fill="none"/><path d="M249 230v104" stroke-width="11"/></g><path d="M150 240h84" stroke="#ff8b7a" stroke-width="9" stroke-linecap="round"/><path d="M266 240h74" stroke="#ff8b7a" stroke-width="9" stroke-linecap="round"/>`;
const svg = (view, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"${extra}>${art}</svg>`;
writeFileSync(
  'public/icon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="110"/></clipPath><g clip-path="url(#c)">${art}</g></svg>`,
);
for (const [f, n, v] of [
  ['icon-180', 180, '0 0 512 512'],
  ['icon-192', 192, '0 0 512 512'],
  ['icon-512', 512, '0 0 512 512'],
  ['icon-mask', 512, '-56 -56 624 624'],
])
  await sharp(Buffer.from(svg(v)), { density: 200 })
    .resize(n, n)
    .flatten({ background: '#a9c9e8' })
    .png()
    .toFile(`public/${f}.png`);
