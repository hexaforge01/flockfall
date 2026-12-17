const paths = {
  offline:'<rect x="3" y="6" width="18" height="14" rx="5"/><path d="M12 6V3m-5 9h.3m9.4 0h.3M9 16h6" stroke-width="2.8"/>',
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

// Small landscape illustrations for the shared map selector.
export function mapArt(id) {
  const skies={meadow:'#7cd8f2',winter:'#99beeb',farm:'#ffcb79',moon:'#352f69'};
  const hills={meadow:['#79bf58','#b2db4a'],winter:['#afd9f0','#f5fcff'],farm:['#e99842','#ffcf57'],moon:['#8077aa','#b2acd7']};
  const [far,near]=hills[id];
  const pine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 2h6v-12h-6" fill="#6c4553"/><path d="M0-47-15-20h6l-12 16h42L9-20h6Z" fill="#387975"/><path d="M0-47-14-22q9 3 12-2 8 6 16 2Z M-10-18-20-6Q-9-3-4-8 5-4 19-7L9-18Q0-14-10-18" fill="white"/></g>`;
  const art={
    meadow:'<path d="M0 47 115 40" stroke="#a85a38" stroke-width="6" stroke-dasharray="3 14"/><path d="M0 46 114 39" stroke="#fbd488" stroke-width="3"/><rect x="34" y="25" width="6" height="25" rx="2" fill="#a76532"/><g fill="#3d953f"><circle cx="26" cy="28" r="11"/><circle cx="42" cy="25" r="15"/></g><path d="M15 28a11 11 0 0 1 11-12A14 14 0 0 1 53 19Q36 27 15 28" fill="#88cd39"/><g fill="#fff7d9"><circle cx="15" cy="53" r="2"/><circle cx="66" cy="48" r="2"/><circle cx="84" cy="54" r="2"/></g>',
    winter:pine(12,40,.6)+pine(77,44,.78)+pine(47,50,1)+'<path d="M14 56q21-7 47 0" fill="#b9e7f7"/><g fill="white"><circle cx="13" cy="8" r="2"/><circle cx="33" cy="20" r="2"/><circle cx="60" cy="10" r="1.8"/><circle cx="93" cy="27" r="2.5"/></g>',
    farm:'<path d="M62 41V19q9-12 17 0v22" fill="#a96e59"/><path d="M60 20q10-18 21 0" fill="#74617a"/><path d="M18 47V26L38 9 58 26V47" fill="#d84732"/><path d="M14 28 23 14 38 7 53 14 63 28" stroke="#59343b" stroke-width="5" fill="none"/><path d="M26 46V30H47V46L26 30M47 30 26 46M17 27H59" stroke="#fff4cd" stroke-width="3" fill="none"/><path d="M0 54H100" stroke="#eb932f" stroke-width="6" stroke-dasharray="3 7"/>',
    moon:'<path d="M23 23 14 47M27 23 38 47" stroke="#f4ac60" stroke-width="4"/><rect x="16" y="18" width="21" height="19" rx="5" fill="#ffe4ac"/><rect x="20" y="20" width="13" height="7" rx="2" fill="#56bcdd"/><circle cx="68" cy="16" r="11" fill="#76cced"/><path d="M61 11q8 4 11-3l5 8-9 8Z" fill="#aee27d"/><g fill="#fff"><circle cx="9" cy="13" r="1.5"/><circle cx="48" cy="21" r="1.6"/><circle cx="35" cy="7" r="1.3"/><circle cx="90" cy="30" r="1.5"/></g><g fill="#79749d"><ellipse cx="59" cy="48" rx="12" ry="4"/><ellipse cx="90" cy="53" rx="6" ry="2"/></g>'
  };
  return `<svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="60" fill="${skies[id]}"/>${id==='moon'?'':'<circle cx="74" cy="13" r="9" fill="#fff4b5"/><path d="M-5 14Q9-2 25 14" fill="#fffbe4"/>'}<path d="M0 24Q23 18 54 35Q87 20 100 28V60H0Z" fill="${far}"/><path d="M0 34Q43 48 100 31V60H0Z" fill="${near}"/>${art[id]}</svg>`;
}

// Illustrated abilities use a thick silhouette so they still read under a thumb.
const abilities={
  whistle:`<g fill="none" stroke-width="4.4"><path d="m16 14-4-6M26 11l1-8M35 15l6-6"/></g>
    <g transform="rotate(-20 32 32)">
      <path fill="#eb5140" d="M21 17H59V32L41 34C41 60 6 61 5 36Q4 21 21 17Z"/>
      <path fill="#ff9975" stroke="none" d="M17 22Q11 24 9 33L16 30L56 27V20H17Z"/>
      <path fill="#563444" d="M25 17H37V24H25Z"/>
      <circle cx="23" cy="36" r="11.2" fill="#ff8061"/>
      <circle cx="23" cy="36" r="5.5" fill="#fffad9"/>
      <path fill="none" stroke="#fffadd" stroke-width="3" d="M44 22H54"/>
    </g>`,
  dog:`<path fill="#99472b" d="M16 29Q2 31 4 8Q6 0 24 14M48 29Q62 31 60 8Q58 0 40 14"/>
    <path fill="#f39638" d="M10 31Q11 9 32 9T54 31Q61 53 32 56Q3 53 10 31Z"/>
    <path fill="#fff4d6" stroke="none" d="M14 42Q13 35 24 33L28 15Q32 10 36 15L40 33Q51 35 50 42Q48 53 32 54Q16 53 14 42Z"/>
    <path fill="#f06370" d="M25 43V50Q25 62 32 62T39 50V43Z"/>
    <path fill="none" d="M20 41Q24 48 32 41Q40 48 44 41M32 34V41"/>
    <path fill="#352631" d="M26 33Q25 30 32 30T38 33Q32 42 26 33Z"/>
    <g fill="#342133" stroke="none"><ellipse cx="21" cy="27" rx="3.2" ry="4.3"/><ellipse cx="43" cy="27" rx="3.2" ry="4.3"/></g>
    <path d="M18 19L22 18M42 18L46 19" stroke="#ffe7ad" stroke-width="3.6"/>`,
  eat:`<path fill="#c63a45" d="M4 20Q8 7 32 7Q56 7 60 20L56 42Q52 56 32 56Q12 56 8 42Z"/>
    <path fill="#582339" d="M7 20Q32 13 57 20L52 41Q34 54 12 41Z"/>
    <path fill="#ff8991" d="M16 45Q20 33 32 37Q44 33 48 45Q32 55 16 45Z"/>
    <path fill="#fffbe4" d="M9 17Q32 23 55 17Q55 31 47 39L41 23L37 29L32 24L27 29L23 23L17 39Q9 31 9 17ZM14 45L20 37L25 49Q32 52 39 49L44 37L50 45Q32 60 14 45Z"/>
    <path fill="none" stroke="#fff9d0" stroke-width="2.6" d="M16 13L23 12"/>`
};
export function abilityIcon(key) {
  return `<svg class="ability-art" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#392532" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${abilities[key]}</g></svg>`;
}
