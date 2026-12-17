const paths = {
  sound:'<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6m2.6-9a8.1 8.1 0 0 1 0 12"/>',
  mute:'<path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 10 5 5m0-5-5 5"/>',
  full:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" stroke-width="3.2"/>',
  exitfull:'<path d="M4 9h5V4m6 0v5h5M9 20v-5H4m11 5v-5h5" stroke-width="3.2"/>',
  close:'<path d="m6 6 12 12M18 6 6 18" stroke-width="3.6"/>',
  create:'<path d="M12 4v16M4 12h16" stroke-width="5"/>',
  join:'<path d="M13 3h6q2 0 2 2v14q0 2-2 2h-6M2 12h12m-5-5 5 5-5 5" stroke-width="3.1"/>',
  help:'<path d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14" stroke-width="2.4"/>',
  pencil:'<path d="m4 16-1 5 5-1L20 8q2-2-1-4t-4 1L4 16zM13 7l4 4M6 15l3 3" />',
  lock:'<rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 5v2"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
  copy:'<rect x="9" y="8" width="12" height="14" rx="3"/><path d="M5 16H4q-2 0-2-2V5q0-3 3-3h8q2 0 2 2v.5"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7" stroke-width="3"/>',
  play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',
  people:'<circle cx="9" cy="7" r="4"/><path d="M2 20v-2a7 6 0 0 1 14 0v2zM16 4q7 3 0 7m2 3q4 1 4 6"/>',
  dog:'<g fill="currentColor" stroke-width="1"><ellipse cx="4" cy="10" rx="2.2" ry="3"/><ellipse cx="9" cy="6" rx="2.3" ry="3.3"/><ellipse cx="15" cy="6" rx="2.3" ry="3.3"/><ellipse cx="20" cy="10" rx="2.2" ry="3"/><path d="M5 17Q12 5 19 17Q21 23 12 20Q3 23 5 17Z"/></g>',
  whistle:'<path d="M3 15a6 6 0 0 1 6-6h12v4l-6 2a6 6 0 0 1-12 0Z"/><circle cx="9" cy="15" r="1.3"/><path d="m12 5-1-3m5 3 2-2"/>',
  shoot:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  eat:'<path d="M2 6q10 4 20 0l-3 13-4-10H9L5 19z" fill="currentColor"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16" stroke-width="3"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="3.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  crown:'<path fill="#ffc744" d="m2 6 5 5 5-8 5 8 5-5-3 13H5Z"/>'
};
export const sheep = `<svg viewBox="0 0 52 52" aria-hidden="true"><g stroke="#392937" stroke-width="2.7" stroke-linejoin="round">
<path d="M9 24C1 24-2 35 5 35q8 1 10-10m28-1c8 0 11 11 4 11q-8 1-10-10" fill="#554452"/>
<path d="M11 24c-2 32 32 32 30 0Q26-1 11 24Z" fill="#594854"/>
<path d="M9 25C0 22 4 12 11 12Q11 5 20 7C24 0 34 3 35 9c6-3 9 3 8 5 11 3 5 14-4 11-4 6-10 3-12 1-5 5-13 3-13-2Z" fill="#fffbec"/></g><g fill="white"><ellipse cx="20" cy="34" rx="2" ry="3"/><ellipse cx="33" cy="34" rx="2" ry="3"/></g><path d="M24 39h5l-2 3q-1 1-3-3" fill="#ffb3a5"/></svg>`;
const shepherd = `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="#462c32" stroke-width="3" stroke-linejoin="round">
<path d="M10 29C5 56 25 61 32 61s26-5 22-31" fill="#9c512c"/><path d="M16 27C8 56 55 56 48 27" fill="#ffbf87"/>
<path d="M12 23Q14 3 30 6q20-4 22 19" fill="#ffbe43"/><path d="M14 15q14 4 36 0v10H14z" fill="#ca5245"/>
<ellipse cx="32" cy="26" rx="30" ry="6" fill="#ffcf61"/><path d="M25 37v2m14-2v2m-11 7q4-4 8 0" stroke-linecap="round"/></g></svg>`;
export function icon(name) {
  if (name === 'sheep') return sheep;
  if (name === 'shepherd') return shepherd;
  if (name === 'wolf') return '<img src="/icon.svg" alt="">';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

// Layer the same arched lettering for a chunky, bevelled title.
export function title() {
  const glyphs = [...'FLOCKFALL'];
  const widths = [66,62,81,72,76,65,76,62,62];
  const angles = [-10,-6,-4,-2,0,2,4,6,10];
  const row = (fill, gold, width, color, y) => {
    let x = 33;
    return '<g transform="translate(0 '+y+')" stroke="'+color+'" stroke-width="'+width+'">' + glyphs.map((letter,i) => {
      const dy = 135 + (i-4)**2 * 1.42;
      const w = widths[i];
      const s = `<text transform="translate(${x+w/2} ${dy}) rotate(${angles[i]})" text-anchor="middle" textLength="${w-2}" lengthAdjust="spacingAndGlyphs" fill="${i<5?fill:gold}">${letter}</text>`;
      x+=w;
      return s;
    }).join('') + '</g>';
  };
  return `<svg viewBox="-2 0 692 200" class="logo" aria-label="Flockfall" role="img">
    <defs>
      <linearGradient id="cream" x2="0" y2="1"><stop offset=".4" stop-color="#fffefa"/><stop offset="1" stop-color="#fff1c7"/></linearGradient>
      <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff48b"/><stop offset=".45" stop-color="#ffdc42"/><stop offset="1" stop-color="#ffb01f"/></linearGradient>
    </defs>
    <g stroke="#402436" stroke-width="8" stroke-linejoin="round">
      <path d="M346 56Q302 52 305 14Q343 11 346 56Z" fill="#98d343"/>
      <path d="M343 54Q345 5 395 9Q390 50 343 54Z" fill="#b9ed50"/>
    </g>
    <g font-family="Lilita, sans-serif" font-size="133" stroke-linejoin="round">
      ${row('#3f2132','#3f2132',23,'#402534',14)}
      ${row('#402534','#402534',23,'#402534',2)}
      ${row('#d79e67','#dd711d',4,'#402534',12)}
      ${row('#fff','#fff79d',2,'#402534',0)}
      ${row('url(#cream)','url(#gold)',0,'none',3)}
    </g>
  </svg>`;
}
