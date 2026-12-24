// Draws the demo pictures from scratch, so no third-party photo is used. Run: node scripts/make-demo-photos.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const W = 1600, H = 1200, GROUND = 760;
const SKY = {
  dusk: ["#2b3d57", "#6d7f97", "#e3b48d", "#f3cfa6"],
  day: ["#7fa9cc", "#b5cfe2", "#e4edf2", "#f4f5f2"],
  golden: ["#5f7fa0", "#a9b4bd", "#f0c594", "#f8dfb8"],
};
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rect = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

function tree(r, x, base, size, tone) {
  let s = `<path d="M${x} ${base} C${x - 4} ${base - size * 0.4} ${x + 6} ${base - size * 0.5} ${x} ${base - size * 0.8}" stroke="#2c2a22" stroke-width="${size * 0.035}" fill="none"/>`;
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * size * 0.36;
    const cx = x + Math.cos(a) * d * 1.15, cy = base - size * 0.82 + Math.sin(a) * d * 0.72;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${size * (0.06 + r() * 0.07)}" ry="${size * (0.04 + r() * 0.05)}" fill="${tone[Math.floor(r() * tone.length)]}" opacity="${0.75 + r() * 0.25}"/>`;
  }
  return s;
}
function shrubs(r, x0, x1, y, tone) {
  let s = "";
  for (let x = x0; x < x1; x += 13) s += `<ellipse cx="${x + r() * 10}" cy="${y - r() * 12}" rx="${14 + r() * 18}" ry="${10 + r() * 22}" fill="${tone[Math.floor(r() * tone.length)]}"/>`;
  return s;
}
/** Lit room behind glass: warm gradient, furniture, lamps, mullions and a faint sky reflection. */
function glass(r, x, y, w, h, panes) {
  let s = rect(x, y, w, h, "url(#room)");
  s += rect(x, y + h * 0.9, w, h * 0.1, "#8a5b34", 'opacity=".7"');
  for (let i = 0; i < Math.max(2, w / 110); i++) {
    const fx = x + 14 + r() * (w - 80), fw = 36 + r() * 60, fh = h * (0.1 + r() * 0.16);
    s += rect(fx, y + h * 0.92 - fh, Math.min(fw, x + w - fx - 6), fh, ["#5b3f2b", "#7b6550", "#3f4a45"][Math.floor(r() * 3)], 'rx="4" opacity=".75"');
  }
  for (let i = 0; i < Math.max(1, w / 170); i++) {
    const lx = x + 24 + r() * (w - 48);
    s += `<circle cx="${lx}" cy="${y + h * 0.2}" r="${h * 0.22}" fill="url(#lamp)"/><circle cx="${lx}" cy="${y + h * 0.2}" r="4" fill="#fffbe8"/>`;
  }
  s += rect(x, y, w, h, "url(#sheen)");
  for (let i = 0; i <= panes; i++) s += rect(x + (w * i) / panes - 2, y, 4, h, "#1d2321");
  return s + rect(x, y, w, 4, "#1d2321") + rect(x, y + h - 4, w, 4, "#1d2321");
}
const slab = (x, y, w, h) => rect(x, y, w, h, "url(#white)") + rect(x, y + h, w, 7, "#000", 'opacity=".28"');
const rail = (x, y, w, h) => rect(x, y, w, h, "#cfe0e4", 'opacity=".28"') + rect(x, y, w, 3, "#eef3f3", 'opacity=".85"');
const timber = (x, y, w, h) => { let s = rect(x, y, w, h, "#8d6242"); for (let i = x; i < x + w; i += 13) s += rect(i, y, 2, h, "#5d3d28", 'opacity=".55"'); return s; };

const HOUSES = {
  cantilever: (r) => rect(330, 560, 900, 200, "#6f7472") + glass(r, 470, 566, 540, 194, 6) + timber(1010, 560, 110, 200) + glass(r, 1120, 580, 150, 180, 2) +
    slab(250, 528, 1070, 34) + rect(330, 368, 880, 162, "#d8d8d4") + glass(r, 372, 374, 610, 156, 7) + timber(982, 368, 90, 162) + glass(r, 1072, 384, 130, 130, 2) +
    rail(256, 474, 720, 56) + slab(210, 326, 1090, 42) + rect(210, 318, 1090, 9, "#fff"),
  stacked: (r) => rect(420, 590, 760, 170, "#4d5452") + glass(r, 450, 596, 420, 164, 5) + timber(900, 590, 130, 170) + slab(360, 556, 930, 36) +
    rect(520, 420, 740, 138, "#e2e1dc") + glass(r, 560, 426, 420, 132, 5) + glass(r, 1050, 436, 170, 112, 2) + slab(470, 386, 860, 36) +
    rect(640, 268, 430, 120, "#cfd0cb") + glass(r, 664, 274, 380, 114, 4) + slab(590, 238, 540, 32) + rail(476, 502, 780, 54),
  pavilion: (r) => rect(250, 540, 1100, 220, "#8f8a80") + glass(r, 330, 520, 640, 240, 6) + timber(970, 520, 120, 240) + glass(r, 1130, 590, 170, 130, 2) +
    `<path d="M190 520 L760 380 L1420 520 L1420 548 L760 412 L190 548Z" fill="url(#white)"/><path d="M330 522 L760 416 L970 462 L970 522Z" fill="url(#room)"/><path d="M190 548 L760 412 L1420 548" stroke="#000" stroke-opacity=".3" stroke-width="7" fill="none"/>`,
  gable: (r) => `<path d="M430 760 V520 L690 330 L950 520 V760Z" fill="#f0eee8"/><path d="M400 536 L690 318 L980 536 L962 556 L690 352 L418 556Z" fill="#2f3835"/>` +
    glass(r, 520, 580, 340, 180, 4) + glass(r, 620, 430, 140, 100, 2) + rect(950, 560, 300, 200, "#e6e2d8") + `<path d="M940 562 L1000 480 H1230 L1270 562Z" fill="#38423f"/>` + glass(r, 1000, 610, 200, 110, 3) + rect(1110, 400, 44, 90, "#c9c2b4"),
  apartments: (r) => { let s = rect(400, 170, 800, 590, "#d9d8d3"); for (let f = 0; f < 5; f++) { const y = 186 + f * 115; s += glass(r, 424, y, 330, 88, 4) + timber(766, y, 70, 88) + glass(r, 848, y, 328, 88, 4) + rail(396, y + 48, 372, 42) + rail(838, y + 48, 368, 42) + slab(380, y + 88, 840, 18); } return s + slab(370, 146, 860, 30); },
  townhouses: (r) => { let s = ""; for (let i = 0; i < 3; i++) { const x = 250 + i * 370; s += rect(x, 390 + (i % 2) * 26, 350, 370, i % 2 ? "#5f6663" : "#e5e3dc") + glass(r, x + 28, 430 + (i % 2) * 26, 294, 120, 3) + glass(r, x + 28, 600, 190, 160, 3) + timber(x + 236, 600, 86, 160) + slab(x - 10, 364 + (i % 2) * 26, 370, 28) + slab(x + 6, 566, 338, 16); } return s; },
};

function scene({ house, sky, seed, pool }) {
  const r = rng(seed), c = SKY[sky];
  const tone = sky === "day" ? ["#4f6b45", "#5f7d50", "#3d5638", "#6f8c5c"] : ["#24362b", "#2f4534", "#1b2a22", "#3b5139"];
  let hills = "";
  for (const [i, o] of [[0, 0.35], [1, 0.55]]) {
    let d = `M0 ${H}`; const base = 640 + i * 50;
    for (let x = 0; x <= W; x += 80) d += ` L${x} ${base - Math.sin(x / (210 + i * 60) + seed) * 46 - r() * 16}`;
    hills += `<path d="${d} L${W} ${H}Z" fill="${sky === "day" ? "#7d9490" : "#44545c"}" opacity="${o}" filter="url(#soft)"/>`;
  }
  const back = [120, 270, 1330, 1480].map((x) => tree(r, x + r() * 50, 740, 380 + r() * 170, tone)).join("");
  const body = back + `<g>${HOUSES[house](r)}</g>` + shrubs(r, 0, 330, 768, tone) + shrubs(r, 1290, W, 768, tone);
  const front = pool
    ? rect(0, GROUND, W, 60, "#b9b3a7") + rect(0, GROUND, W, 8, "#000", 'opacity=".25"') +
      `<clipPath id="water"><path d="M150 820 H1450 L1600 1110 V1200 H0 V1110Z"/></clipPath>` + rect(0, 810, W, 390, sky === "day" ? "#6d8a58" : "#33463a") +
      `<g clip-path="url(#water)">${rect(0, 800, W, 400, "url(#pool)")}<g transform="translate(0 1600) scale(1 -1)" opacity=".5" filter="url(#ripple)">${body}</g>${rect(0, 800, W, 400, "url(#pool)", 'opacity=".45"')}
       ${Array.from({ length: 26 }, () => rect(r() * W, 830 + r() * 350, 60 + r() * 190, 2, "#fff", `opacity="${0.05 + r() * 0.16}"`)).join("")}</g>` +
      `<path d="M150 820 H1450 L1600 1110" stroke="#e8e4da" stroke-width="7" fill="none"/><path d="M150 820 L0 1110" stroke="#e8e4da" stroke-width="7"/>`
    : rect(0, GROUND, W, 440, sky === "day" ? "url(#lawnDay)" : "url(#lawn)") + `<path d="M690 760 H900 L1130 1200 H520Z" fill="#c9c3b6"/>` +
      Array.from({ length: 7 }, (_, i) => rect(400, 790 + i * i * 9 + i * 14, 900, 3 + i, "#8d887c", 'opacity=".4" clip-path="url(#path)"')).join("") + `<clipPath id="path"><path d="M690 760 H900 L1130 1200 H520Z"/></clipPath>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>
  <linearGradient id="sky" x2="0" y2="1">${c.map((k, i) => `<stop offset="${[0, 0.35, 0.6, 0.72][i]}" stop-color="${k}"/>`).join("")}</linearGradient>
  <linearGradient id="room" x2="0" y2="1"><stop stop-color="#ffe2a8"/><stop offset=".55" stop-color="#eeb468"/><stop offset="1" stop-color="#b9793f"/></linearGradient>
  <linearGradient id="white" x2="0" y2="1"><stop stop-color="#fbfaf6"/><stop offset="1" stop-color="#d2d2cd"/></linearGradient>
  <linearGradient id="sheen" x2="1" y2="1"><stop stop-color="${c[0]}" stop-opacity=".42"/><stop offset=".45" stop-color="${c[1]}" stop-opacity=".04"/><stop offset="1" stop-color="${c[0]}" stop-opacity=".22"/></linearGradient>
  <linearGradient id="pool" x2="0" y2="1"><stop stop-color="${sky === "day" ? "#79b7c4" : "#3d7280"}"/><stop offset="1" stop-color="${sky === "day" ? "#2f7f93" : "#12333c"}"/></linearGradient>
  <linearGradient id="lawn" x2="0" y2="1"><stop stop-color="#4d6146"/><stop offset="1" stop-color="#22322a"/></linearGradient>
  <linearGradient id="lawnDay" x2="0" y2="1"><stop stop-color="#8fa86c"/><stop offset="1" stop-color="#52703f"/></linearGradient>
  <radialGradient id="lamp"><stop stop-color="#fff6d2" stop-opacity=".95"/><stop offset="1" stop-color="#ffdf9a" stop-opacity="0"/></radialGradient>
  <filter id="soft"><feGaussianBlur stdDeviation="5"/></filter><filter id="ripple"><feGaussianBlur stdDeviation="9 3"/></filter></defs>
  ${rect(0, 0, W, H, "url(#sky)")}${hills}${rect(0, 700, W, 100, tone[0])}${body}${front}</svg>`;
}

const SCENES = {
  "villa-dusk": { house: "cantilever", sky: "dusk", seed: 11, pool: true },
  "hilltop-golden": { house: "stacked", sky: "golden", seed: 29, pool: true },
  "pavilion-day": { house: "pavilion", sky: "day", seed: 47, pool: true },
  "cottage-day": { house: "gable", sky: "day", seed: 83, pool: false },
  "apartments-dusk": { house: "apartments", sky: "dusk", seed: 101, pool: false },
  "townhouses-golden": { house: "townhouses", sky: "golden", seed: 131, pool: false },
};
await mkdir("public/demo", { recursive: true });
await Promise.all(Object.entries(SCENES).map(([name, s]) => sharp(Buffer.from(scene(s))).webp({ quality: 80 }).toFile(`public/demo/${name}.webp`)));

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#17312d"/><g transform="translate(14 13) scale(1.5)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 11 12 2.5 22 11"/><path d="M5 9v13h14V9"/><path d="M8.5 11.5 12 18l3.5-6.5"/></g></svg>`;
for (const size of [192, 512]) await sharp(Buffer.from(icon), { density: 600 }).resize(size).png().toFile(`public/icon-${size}.png`);
console.log("Demo pictures written to public/demo");
