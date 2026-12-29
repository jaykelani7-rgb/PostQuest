const fixtures = [
  [
    'Liftoff',
    'Trip planner',
    'Pick a route',
    'Find my bus',
    '3 nearby buses',
    '1 nearby bus',
    'We started Daybreak to help riders choose between 3 campus buses.',
    'I missed the last one twice.',
    'Which stop should we add?',
    '#f8b838',
    'Central Park',
  ],
  [
    'Bug hunter',
    'Live arrivals',
    'Next departure',
    'Refresh times',
    '8 min away',
    '2 duplicate arrivals',
    'Our arrival board showed the same bus 2 times.',
    'We now match trips by vehicle ID.',
    'How would you test a delay?',
    '#ff7157',
    'North Gate',
  ],
  [
    'Bright idea',
    'Walking time',
    'Meet your bus',
    'Show shortcut',
    '4 min walk',
    'Walking time hidden',
    'We learned riders need walking time beside each stop.',
    'We put a 4 minute walk on the map.',
    'What helps you choose a stop?',
    '#9ed46a',
    'Museum Road',
  ],
  [
    'Victory lap',
    'Voice search',
    'Find a stop',
    'Speak now',
    '2 languages',
    'English only',
    'Daybreak understood our first Hindi search for a bus stop.',
    'We now test 2 languages on the same route.',
    'Which phrase should we try?',
    '#ac9cfd',
    'City Library',
  ],
  [
    'Code crafter',
    'Route alerts',
    'Plan ahead',
    'Set alert',
    '5 min reminder',
    'Alerts off',
    'We added a 5 minute warning before the last bus.',
    'Next we want to try quiet alerts.',
    'When would you want a reminder?',
    '#66d3ee',
    'Market Square',
  ],
  [
    'Team spirit',
    'Shared trips',
    'Ride together',
    'Invite a rider',
    '3 riders',
    'Solo trip',
    'Mira helped us put 3 passengers on one shared route.',
    'She caught a confusing invitation label.',
    'Who would you ride with?',
    '#f589c2',
    'Town Hall',
  ],
  [
    'Backstage',
    'Route replay',
    'Field notes',
    'Replay trip',
    '12 stops tested',
    'No stops saved',
    'Our first Daybreak test was a ride with 12 stops and a notebook.',
    'We turned the notes into a replay.',
    'What should we record next?',
    '#ffd361',
    'Garden Avenue',
  ],
  [
    'Finish line',
    'Demo route',
    'Try Daybreak',
    'Start demo',
    '8 min demo',
    'Demo locked',
    'Try our 8 minute Daybreak demo from campus to the station.',
    'We want to check if the transfer is clear.',
    'Where did you get stuck?',
    '#52dfba',
    'Railway Station',
  ],
]
function screen(i, after) {
  const [name, tab, title, button, current, old, , , , color, stop] = fixtures[i]
  const end = 120 + i * 24
  return `<!DOCTYPE html><style>*{box-sizing:border-box}body{margin:0;font:18px Arial;color:#12293a;background:#f9f7f0}header{background:#112a3a;color:white;height:76px;display:flex;gap:14px;align-items:center;padding:0 36px}header b{font-size:27px;letter-spacing:-1.3px}header i{width:34px;height:17px;border-radius:100px 100px 0 0;background:${color};border-bottom:3px solid #fff}header span{margin-left:auto;color:${color};font:bold 14px monospace}main{display:grid;grid-template-columns:48% 52%;height:444px}section{padding:42px 36px}label{font:700 15px monospace;color:#415c70;letter-spacing:1.5px}h1{font-size:43px;letter-spacing:-2px;margin:11px 0 26px}p{margin:13px 0;display:flex;align-items:center;gap:13px;font-weight:600}p i{display:inline-block;border:4px solid;width:16px;height:16px;border-radius:20px}p+p i{background:${color}}footer{background:${after ? color : '#e0e4e4'};color:#12293a;position:absolute;bottom:37px;left:36px;width:360px;height:62px;padding:18px 22px;border-radius:12px;font:bold 22px Arial}footer b{float:right}small{display:inline-block;background:#e2eae8;padding:8px 13px;margin-top:12px;border-radius:6px;font-weight:bold}svg{width:100%;height:100%;background:#e2eae5}text{font-family:Arial;font-weight:bold}</style>
 <header><i></i><b>daybreak</b> / &nbsp;${tab}<span>ROUTE 0${i + 1}  ·  08:${10 + i * 5}</span></header><main><section><label>CAMPUS TRANSIT &nbsp; / &nbsp; 0${i + 1}</label><h1>${title}</h1><p><i></i>University Circle</p><p><i></i>${stop}</p><small>${after ? current : old}</small><footer>${after ? button : 'View route'} <b>→</b></footer></section>
 <svg viewBox="0 0 480 444"><defs><pattern id="p" width="86" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(${7 + i * 2})"><rect width="76" height="63" rx="5" fill="#cddad6"/><path d="M0 65H81V0" stroke="white" stroke-width="6" fill="none"/></pattern></defs>
 <rect width="480" height="444" fill="url(#p)"/><path d="M460 -20Q320 190 423 290T340 480" fill="none" stroke="#9acfde" stroke-width="46"/>
 <path d="M-40 94L167 126 115 250 -60 212Z" fill="#afd6ae"/>
 ${['#142939', after ? color : '#9badb6'].map((c, k) => `<path d="M78 330L${end} 330L${end} 208 339 208 339 96" fill="none" stroke="${c}" stroke-width="${k ? 10 : 17}" stroke-linejoin="round"/>`).join('')}
 ${[
   [78, 330],
   [end, 208],
   [339, 208],
   [339, 96],
 ]
   .map(
     ([x, y]) =>
       `<circle cx="${x}" cy="${y}" r="10" fill="white" stroke="#112a3a" stroke-width="5"/>`,
   )
   .join('')}
 <rect x="213" y="35" width="235" height="44" rx="10" fill="#112a3a"/><text x="330" y="64" text-anchor="middle" font-size="20" fill="white">${stop}</text>
 ${after ? `<rect x="31" y="36" width="171" height="56" rx="10" fill="${color}" stroke="#112a3a" stroke-width="4"/><text x="116" y="71" font-size="19" text-anchor="middle" fill="#112a3a">${current}</text>` : ''}
 <rect x="33" y="353" width="214" height="44" rx="10" fill="white"/><text x="140" y="382" text-anchor="middle" font-size="20" fill="#112a3a">University Circle</text>
 <g transform="translate(${end - 25},240)"><rect width="50" height="54" rx="12" fill="#112a3a"/><rect x="8" y="8" width="34" height="24" rx="4" fill="${color}"/><circle cx="13" cy="41" r="4" fill="white"/><circle cx="37" cy="41" r="4" fill="white"/></g></svg></main>`
}
module.exports = { fixtures, screen }
