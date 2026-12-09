// Line glyphs for the Workbench instruments and the Toolbox tools, each set in a viewfinder frame
// (corner brackets, as on satellite imagery). One stroke weight, the site's ice blue.
const G = {
  evidence: '<rect x="5" y="6" width="22" height="20" rx="1.5"/><path d="M5 12h22M5 18h22M12 6v20"/>',
  timeline: '<path d="M3 20h26M8 20v-4M16 20v-8M24 20v-6"/><circle cx="8" cy="14" r="1.6"/><circle cx="16" cy="10" r="1.6"/><circle cx="24" cy="12" r="1.6"/>',
  link: '<circle cx="7" cy="9" r="3"/><circle cx="25" cy="9" r="3"/><circle cx="16" cy="24" r="3"/><path d="M10 9h12M8.6 11.6l5.8 10M23.4 11.6l-5.8 10"/>',
  grid: '<rect x="5" y="5" width="22" height="22" rx="1.5"/><path d="M12.3 5v22M19.6 5v22M5 12.3h22M5 19.6h22"/><path d="M19.6 12.3h7.4v7.3h-7.4z" fill="currentColor" fill-opacity=".25"/>',
  sna: '<circle cx="16" cy="16" r="3.5"/><circle cx="6" cy="7" r="2"/><circle cx="26" cy="8" r="2"/><circle cx="6" cy="25" r="2"/><circle cx="27" cy="24" r="2"/><path d="M13.4 13.6 7.5 8.4M18.7 13.9l5.7-4.6M13.3 18.4l-5.8 5.2M18.8 18.3l6.5 4.6"/>',
  source: '<path d="M5 22a11 11 0 0 1 22 0"/><path d="M16 22l6-7"/><circle cx="16" cy="22" r="1.6"/><path d="M8 22h-3M27 22h-3M16 11v-3"/>',
  chart: '<path d="M5 27h22"/><path d="M8 27V17M14 27V10M20 27v-6M26 27V13"/>',
  ach: '<rect x="4" y="6" width="24" height="20" rx="1.5"/><path d="M4 12h24M12 6v20M20 6v20"/><path d="M14.5 17h3M22.5 17h3M23.9 15.6v2.8M6.5 21h3"/>',
  kac: '<path d="M6 9l2 2 3.5-4M6 17l2 2 3.5-4M6 25l2 2 3.5-4"/><path d="M15 9h12M15 17h12M15 25h8"/>',
  toulmin: '<rect x="10" y="4" width="12" height="7" rx="1"/><rect x="3" y="21" width="10" height="7" rx="1"/><rect x="19" y="21" width="10" height="7" rx="1"/><path d="M8 21v-5h16v5M16 16v-5"/>',
  dmatrix: '<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16Z"/><circle cx="16" cy="16" r="3.5"/><path d="M5 27 27 5"/>',
  abrief: '<path d="M8 4h12l5 5v19H8z"/><path d="M20 4v5h5M12 15h9M12 19h9M12 23h5"/>',
  brief: '<rect x="4" y="7" width="24" height="15" rx="1.5"/><path d="M14 11.5v6l5-3z" fill="currentColor"/><path d="M16 22v4M11 27h10"/>',
  study: '<rect x="9" y="8" width="18" height="13" rx="1.5"/><path d="M5 12v11a2 2 0 0 0 2 2h15"/><path d="M16 12.5a2.5 2.5 0 1 1 3 2.4V16M18 18.5v.1"/>',
  worldview: '<circle cx="16" cy="16" r="11"/><path d="M16 7l2.5 9L16 25l-2.5-9z"/><path d="M16 3v2M16 27v2M3 16h2M27 16h2"/>',
  narint: '<circle cx="16" cy="20" r="2"/><path d="M11 15a7 7 0 0 1 10 0M7.5 11.5a12 12 0 0 1 17 0M16 22v6"/>',
  youtube: '<rect x="4" y="7" width="24" height="18" rx="3"/><path d="M14 12v8l7-4z"/>',
  prompt: '<rect x="4" y="6" width="24" height="20" rx="1.5"/><path d="M9 13l4 3-4 3M15 20h7"/>',
  ingest: '<rect x="4" y="5" width="15" height="11" rx="1"/><rect x="8" y="9" width="15" height="11" rx="1"/><path d="M22 23h6M25 20l3 3-3 3"/>',
  review: '<circle cx="14" cy="14" r="8"/><path d="M20 20l7 7M10.5 14l2.5 2.5 4.5-5"/>',
  map: '<circle cx="16" cy="16" r="11"/><path d="M5 16h22M16 5c4 4 4 18 0 22M16 5c-4 4-4 18 0 22"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><circle cx="22" cy="21" r="1.6" fill="currentColor"/>'
};
const FALLBACK = '<rect x="6" y="6" width="20" height="20" rx="2"/><path d="M11 16h10M16 11v10"/>';

export function glyph(key) {
  return `<span class="ret" aria-hidden="true"><svg viewBox="0 0 32 32">${G[key] || FALLBACK}</svg></span>`;
}

// the faint satellite ground track behind a page heading (one amber pass with its satellite)
export const TRACK = `<svg class="track" viewBox="0 0 1320 220" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke-width="1.2">
<path d="M0 150 C 220 20, 440 20, 660 110 S 1100 200, 1320 60" stroke="rgba(143,211,255,.16)" stroke-dasharray="2 6"/>
<path d="M0 60 C 260 200, 520 190, 780 90 S 1160 10, 1320 140" stroke="rgba(79,134,198,.18)" stroke-dasharray="2 6"/>
<path class="track-pass" d="M760 96 C 900 40, 1000 30, 1110 80" stroke="rgba(255,179,71,.55)"/></g>
<circle class="track-sat" cx="1110" cy="80" r="3" fill="#ffb347"/><circle class="track-sat" cx="1110" cy="80" r="10" fill="none" stroke="rgba(255,179,71,.35)"/></svg>`;
