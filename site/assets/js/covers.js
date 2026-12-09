/* Cover drawings for the Toolbox and Workbench: instruments set in the cut foam of a field case.
   Drawn here so they work offline. An image in assets/covers/<key>.png (or .jpg, .webp) replaces the drawing. */

const HUE = { Analysis: "#8fd3ff", Products: "#ffb347", Learning: "#7fc8a0", Worldview: "#b99be8", Collection: "#e0735b", Prompts: "#d9a441", "Wiki work": "#4f86c6" };
const L = (d, x = "") => `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const M = `fill="url(#CID-m)" stroke="#6d8aa6" stroke-width="1.5"`;      // brushed metal
const D = `fill="#0c131c" stroke="#3a5067" stroke-width="1.5"`;          // dark body
const N = `stroke="var(--c)" stroke-width="2.5" filter="url(#CID-g)"`;    // neon line
const F = `fill="var(--c)" filter="url(#CID-g)"`;
const dot = (x, y, r = 4, k = "") => `<circle cx="${x}" cy="${y}" r="${r}" ${F} class="${k}"/>`;
const line = (a, b, c, d) => L(`M${a} ${b}L${c} ${d}`, N);

const ART = {
  ach: () => `<rect x="85" y="38" width="150" height="104" rx="6" ${D}/>` + [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => `<rect x="${95 + c * 34}" y="${46 + r * 23}" width="28" height="17" rx="2" ${(r * 3 + c * 2) % 5 === 0 ? `${F} class="cv-pulse"` : `fill="#1d2b3a"`}/>`).join("")).join(""),
  kac: () => `<rect x="90" y="110" width="140" height="28" rx="3" ${M}/><rect x="104" y="80" width="52" height="28" rx="3" ${M}/><rect x="162" y="80" width="54" height="28" rx="3" ${D}/><rect x="122" y="48" width="76" height="30" rx="3" ${M}/>` + L("M182 80L190 91L184 97L192 108", `${N} class="cv-pulse"`),
  grid: () => `<rect x="82" y="36" width="156" height="108" rx="4" ${D}/>` + [1, 2, 3, 4, 5].map(i => L(`M${82 + i * 26} 36V144`, `stroke="#2c4054"`)).join("") + [1, 2, 3, 4, 5].map(i => L(`M82 ${36 + i * 18}H238`, `stroke="#2c4054"`)).join("") + L("M86 128Q120 96 150 110T206 64L234 48", N) + dot(150, 110, 5, "cv-pulse") + dot(206, 64, 5, "cv-pulse"),
  evidence: () => `<path d="M112 44H208V142H112Z" ${D}/><rect x="112" y="44" width="96" height="16" fill="var(--c)" opacity=".75"/><rect x="126" y="74" width="68" height="50" rx="2" fill="#e8f1f8" opacity=".12"/>` + L("M134 86H186M134 98H178M134 110H182", N) + `<circle cx="160" cy="52" r="3" fill="#0c131c"/>`,
  sna: () => { const p = [[160, 90], [108, 58], [212, 56], [104, 124], [214, 126], [160, 40], [160, 142]]; return p.slice(1).map(q => line(160, 90, q[0], q[1] + .1)).join("") + line(108, 58, 160, 40) + line(214, 126, 160, 142) + p.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${i ? 9 : 17}" ${M}/>` + dot(q[0], q[1], i ? 3.5 : 7, i ? "" : "cv-pulse")).join(""); },
  link: () => `<rect x="84" y="36" width="152" height="108" rx="4" ${D}/>` + [[98, 48], [190, 46], [142, 100], [196, 104]].map(([x, y]) => `<rect x="${x}" y="${y}" width="32" height="26" rx="2" ${M}/>`).join("") + L("M114 56L206 54L158 108L114 56M158 108L212 112", `${N} class="cv-dash"`) + dot(114, 56) + dot(206, 54) + dot(158, 108) + dot(212, 112),
  timeline: () => `<rect x="70" y="80" width="180" height="22" rx="4" ${M}/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => L(`M${80 + i * 20} 80V${i % 2 ? 88 : 93}`, `stroke="#0c131c" stroke-width="2"`)).join("") + [[100, 54], [160, 130], [220, 54]].map(([x, y]) => L(`M${x} 91L${x + .1} ${y}`, N) + dot(x, y, 6, "cv-pulse")).join(""),
  source: () => `<circle cx="160" cy="92" r="52" ${M}/><circle cx="160" cy="92" r="42" ${D}/>` + L("M128 110A37 37 0 1 1 192 110", N) + `<g class="cv-needle" style="transform-origin:160px 92px">` + L("M160 92L184 66", `stroke="#e8f1f8" stroke-width="3"`) + `</g><circle cx="160" cy="92" r="5" fill="#e8f1f8"/><text x="160" y="124" class="cv-t">B2</text>`,
  toulmin: () => `<path d="M92 140V84A68 50 0 0 1 228 84V140H204V92A44 34 0 0 0 116 92V140Z" ${M}/><path d="M148 36H172L168 60H152Z" ${D}/>` + L("M148 36H172L168 60H152Z", `${N} class="cv-pulse"`) + L("M80 141L240 141.1", N),
  dmatrix: () => `<path d="M160 40C130 40 108 52 108 82C108 112 136 140 160 144Z" ${M}/><path d="M160 40C190 40 212 52 212 82C212 112 184 140 160 144Z" ${D}/>` + L("M124 82Q136 72 148 82Q136 90 124 82", `stroke="#0c131c" stroke-width="3"`) + L("M172 82Q184 72 196 82Q184 90 172 82", N) + L("M160 36L160.1 148", `${N} class="cv-dash"`),
  chart: () => `<rect x="84" y="36" width="152" height="108" rx="4" ${D}/>` + [[100, 40], [128, 62], [156, 34], [184, 78]].map(([x, h], i) => `<rect x="${x}" y="${134 - h}" width="18" height="${h}" ${i % 2 ? F : M} class="cv-grow" style="transform-origin:${x}px 134px"/>`).join("") + L("M94 134H226", `stroke="#6d8aa6" stroke-width="2"`),
  abrief: () => `<path d="M98 50H150L158 60H222V138H98Z" ${M}/><rect x="112" y="40" width="80" height="80" rx="2" fill="#0f1823" stroke="#3a5067"/>` + L("M122 50H180M122 60H172", N) + `<path d="M98 74H222V138H98Z" ${D}/>` + dot(160, 106, 7, "cv-pulse"),
  brief: () => `<rect x="84" y="70" width="80" height="54" rx="8" ${M}/><circle cx="148" cy="97" r="18" ${D}/><circle cx="148" cy="97" r="9" ${F} class="cv-pulse"/><path d="M166 90L240 44V150L166 104Z" fill="var(--c)" opacity=".16" class="cv-pulse"/>` + L("M240 40L240.1 154", N) + `<rect x="96" y="124" width="10" height="12" ${D}/><rect x="142" y="124" width="10" height="12" ${D}/>`,
  study: () => `<rect x="104" y="50" width="96" height="66" rx="6" ${D} transform="rotate(-10 150 90)"/><rect x="112" y="54" width="96" height="66" rx="6" ${M} transform="rotate(-2 160 90)"/><g class="cv-lift"><rect x="122" y="60" width="96" height="66" rx="6" fill="#0f1823" stroke="var(--c)" stroke-width="2" transform="rotate(7 170 92)"/><text x="168" y="106" class="cv-t big" transform="rotate(7 168 100)">?</text></g>`,
  worldview: () => `<circle cx="160" cy="94" r="54" ${M}/><circle cx="160" cy="94" r="44" ${D}/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M160 54V60" stroke="#9fb3c4" stroke-width="2" transform="rotate(${a} 160 94)"/>`).join("") + `<g class="cv-needle" style="transform-origin:160px 94px"><path d="M160 58L168 94H152Z" ${F}/><path d="M160 130L168 94H152Z" fill="#9fb3c4"/></g><path d="M150 20H170V40H150Z" ${M}/>` + L("M160 86V104M154 92H166", `stroke="#0c131c" stroke-width="3"`),
  narint: () => `<rect x="84" y="66" width="152" height="74" rx="8" ${M}/><rect x="96" y="78" width="78" height="50" rx="4" ${D}/>` + L("M100 103H112L118 88L126 118L134 84L142 112L148 103H170", `${N} class="cv-dash"`) + `<circle cx="206" cy="92" r="14" ${D}/><circle cx="206" cy="122" r="7" ${F} class="cv-pulse"/>` + L("M206 92L214 84", `stroke="#e8f1f8" stroke-width="2"`) + L("M220 66L238 34", `stroke="#9fb3c4" stroke-width="3"`) + L("M226 28A14 14 0 0 1 250 36M218 24A26 26 0 0 1 258 36", `${N} class="cv-pulse"`),
  prompt: () => `<rect x="80" y="88" width="160" height="54" rx="7" ${M}/>` + [0, 1, 2].map(r => [...Array(9 - r)].map((_, i) => `<rect x="${89 + r * 8 + i * 16}" y="${95 + r * 13}" width="12" height="9" rx="2" fill="#0c131c"/>`).join("")).join("") + `<rect x="100" y="36" width="120" height="44" rx="4" ${D}/>` + L("M112 50L122 58L112 66M130 66L150 66.1", N) + `<rect x="156" y="54" width="9" height="14" ${F} class="cv-blink"/>`,
  youtube: () => `<circle cx="124" cy="92" r="44" ${M}/>` + [0, 72, 144, 216, 288].map(a => `<circle cx="124" cy="66" r="10" fill="#0c131c" transform="rotate(${a} 124 92)"/>`).join("") + `<rect x="150" y="58" width="92" height="66" rx="8" ${D}/><path d="M184 70L212 87L184 104Z" ${F} class="cv-pulse"/>` + L("M158 114L234 114.1", N) + dot(184, 114, 4),
  ingest: () => `<rect x="84" y="96" width="152" height="42" rx="6" ${M}/><rect x="98" y="106" width="124" height="6" fill="#0c131c"/><g class="cv-lift"><rect x="118" y="34" width="84" height="70" rx="2" fill="#0f1823" stroke="#6d8aa6"/>` + L("M128 48H190M128 60H182M128 72H190", `stroke="#9fb3c4" stroke-width="2"`) + `</g>` + L("M100 109L220 109.1", `${N} class="cv-pulse"`) + dot(222, 126),
  review: () => `<rect x="96" y="36" width="90" height="108" rx="4" ${D}/>` + L("M108 54H172M108 68H164M108 82H172", `stroke="#4b6179" stroke-width="2"`) + `<circle cx="188" cy="96" r="34" fill="#16212d" fill-opacity=".85" stroke="#9fb3c4" stroke-width="6"/><path d="M212 122L236 148" stroke="#6d8aa6" stroke-width="10" stroke-linecap="round"/>` + L("M172 97L184 109L206 82", `${N} class="cv-pulse"`),
  map: () => `<circle cx="160" cy="88" r="52" ${D}/>` + L("M108 88H212M160 36V140M160 36C120 60 120 116 160 140M160 36C200 60 200 116 160 140M114 64H206M114 112H206", `stroke="#2f475f" stroke-width="1.5"`) + L("M128 64L174 76L196 112L140 116L128 64L160 40L174 76", `${N} class="cv-dash"`) + [[128, 64], [174, 76], [196, 112], [140, 116], [160, 40]].map(p => dot(p[0], p[1], 5, "cv-pulse")).join("") + `<path d="M124 152H196L184 142H136Z" ${M}/>`
};

let own = {};
export async function loadCovers() { try { const r = await fetch("/api/covers"); own = r.ok ? await r.json() : {}; } catch (e) { own = {}; } }
let n = 0;
export function cover(key, kind) {
  if (own[key]) return `<span class="cover"><img src="${encodeURI(own[key])}" alt="" loading="lazy"></span>`;
  const id = "cv" + (++n), c = HUE[kind] || HUE.Analysis, art = ART[key] ? ART[key]() : `<rect x="110" y="50" width="100" height="80" rx="8" ${M}/>`;
  return `<span class="cover" style="--c:${c}"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
    <pattern id="CID-f" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#141c26"/><circle cx="2" cy="2" r="1" fill="#0e151d"/><circle cx="6.5" cy="6" r="1.2" fill="#18222e"/></pattern>
    <linearGradient id="CID-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#51687f"/><stop offset=".45" stop-color="#2b3c4e"/><stop offset="1" stop-color="#1b2734"/></linearGradient>
    <radialGradient id="CID-r"><stop offset="0" stop-color="${c}" stop-opacity=".3"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <filter id="CID-g" filterUnits="userSpaceOnUse" x="0" y="0" width="320" height="180"><feGaussianBlur stdDeviation="0" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="320" height="180" fill="url(#CID-f)"/><rect x="46" y="14" width="228" height="152" rx="20" fill="#070b10"/><ellipse cx="160" cy="100" rx="120" ry="76" fill="url(#CID-r)"/>
    <rect x="46" y="14" width="228" height="152" rx="20" fill="none" stroke="${c}" stroke-opacity=".35" class="cv-rim"/>${art}</svg></span>`.replaceAll("CID-", id + "-");
}

// The open lid of the field case, above the tools
export function caseLid() {
  return `<svg class="case-lid" viewBox="0 0 1200 190" preserveAspectRatio="none" aria-hidden="true"><defs>
    <linearGradient id="lidm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2836"/><stop offset=".5" stop-color="#121b26"/><stop offset="1" stop-color="#0b1119"/></linearGradient>
    <pattern id="lidf" width="46" height="24" patternUnits="userSpaceOnUse"><path d="M0 12Q11.5 0 23 12T46 12" fill="none" stroke="#1d2a38" stroke-width="5"/></pattern>
    <filter id="lidg" filterUnits="userSpaceOnUse" x="0" y="0" width="1200" height="190"><feGaussianBlur stdDeviation="0" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path d="M500 14V6A4 4 0 0 1 504 3H696A4 4 0 0 1 700 6V14" fill="none" stroke="#4b6179" stroke-width="7"/>
    <path d="M60 14H1140L1196 184H4Z" fill="url(#lidm)" stroke="#33485e" stroke-width="3"/><path d="M84 28H1116L1164 172H36Z" fill="url(#lidf)" stroke="#0a1017" stroke-width="4"/>
    <path d="M84 28H1116L1164 172H36Z" fill="#0b1119" opacity=".35"/>
    <path d="M88 34L1112 34.1" stroke="#8fd3ff" stroke-width="3" filter="url(#lidg)"/>
    <g fill="none" stroke="#3f576f" stroke-width="3"><path d="M130 160L160 70M150 160L176 76M120 160H156M236 74H300V156H236ZM246 90H290M246 104H282M246 118H290M900 152L940 78L980 152ZM940 78V152M1076 134L1104 160"/><circle cx="1050" cy="108" r="36"/><circle cx="1050" cy="108" r="25"/></g>
    <g fill="#4b6179" stroke="#0a1017"><rect x="180" y="176" width="80" height="14" rx="3"/><rect x="940" y="176" width="80" height="14" rx="3"/></g></svg>`;
}

