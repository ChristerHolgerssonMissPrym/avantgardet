// Delad kod: rumslista, lösenordskontroll, CORS och Microsoft Graph.
const crypto = require('crypto');

const ROOMS = {
  'rum.entren@matictribe.com': 'Entrén',
  'rum.helakontoret@matictribe.com': 'Hela kontoret',
  'rum.koket@matictribe.com': 'Köket',
  'rum.lillakonferensen@matictribe.com': 'Lilla konferensen'
};
const ALL = 'rum.helakontoret@matictribe.com'; // krockar med alla andra rum

const ORIGINS = ['https://christerholgerssonmissprym.github.io', 'https://yellow-pebble-00ff8d403.8.azurestaticapps.net', 'http://localhost:8000', 'http://localhost:8001']
  .concat((process.env.TV_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)); // TV-appens adress(er)

function cors(req) {
  const o = req.headers && (req.headers.origin || req.headers.Origin);
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
  if (o && ORIGINS.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Headers'] = 'content-type,x-house-password,x-tv-token';
    h['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
  }
  return h;
}
const send = (req, status, body) => ({ status, headers: cors(req), body: JSON.stringify(body) });

// Skrivskyddad åtkomst för TV:n: header X-TV-Token mot TV_TOKEN (skild från husets lösenord).
function guardTv(req) {
  if (req.method === 'OPTIONS') return { status: 204, headers: cors(req) };
  const want = process.env.TV_TOKEN;
  if (!want) return send(req, 503, { fel: 'TV_TOKEN saknas i serverns inställningar.' });
  // Token i body (text/plain) eller header. Azure SWA besvarar preflight själv utan CORS-headers,
  // så klienten ska skicka en "enkel" begäran: POST text/plain utan egna headers.
  const got = String(body(req).tok || (req.headers && (req.headers['x-tv-token'] || req.headers['X-TV-Token'])) || '');
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  if (!crypto.timingSafeEqual(a, b)) return send(req, 401, { fel: 'Fel token.' });
  return null;
}

// Klienten skickar JSON som text/plain, så att webbläsaren inte behöver något preflight-anrop.
function body(req) {
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  try { return JSON.parse(Buffer.isBuffer(b) ? b.toString('utf8') : String(b || '{}')); } catch (_) { return {}; }
}

// Returnerar ett svar om begäran ska stoppas, annars null.
function guard(req) {
  if (req.method === 'OPTIONS') return { status: 204, headers: cors(req) };
  const want = process.env.HOUSE_PASSWORD;
  if (!want) return send(req, 503, { fel: 'HOUSE_PASSWORD saknas i serverns inställningar.' });
  let got = String(body(req).pw || '');
  const a = crypto.createHash('sha256').update(got.normalize('NFC')).digest();
  const b = crypto.createHash('sha256').update(want.normalize('NFC')).digest();
  if (!crypto.timingSafeEqual(a, b)) return send(req, 401, { fel: 'Fel lösenord.' });
  return null;
}

let tok = { v: null, exp: 0 };
async function token() {
  if (tok.v && Date.now() < tok.exp) return tok.v;
  const { GRAPH_TENANT_ID: t, GRAPH_CLIENT_ID: c, GRAPH_CLIENT_SECRET: s } = process.env;
  const r = await fetch(`https://login.microsoftonline.com/${t}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c, client_secret: s, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' })
  });
  if (!r.ok) throw new Error('Graph-token: ' + r.status);
  const j = await r.json();
  tok = { v: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  return tok.v;
}
async function graph(path, opts = {}) {
  const r = await fetch('https://graph.microsoft.com/v1.0' + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json', Prefer: 'outlook.timezone="UTC"', ...(opts.headers || {}) }
  });
  if (!r.ok) throw new Error('Graph ' + r.status + ': ' + (await r.text()).slice(0, 300));
  return r.status === 204 ? null : r.json();
}

// Bokningar för ett rum i ett tidsintervall (ISO-strängar).
// Med repair=true återställs titlar som rummet bytt mot arrangörens namn: titeln hämtas ur arrangörens
// egen kalender (om mötet inte är markerat privat) och sätts tillbaka på rummets kopia.
async function events(room, from, to, repair = false) {
  const q = `?startDateTime=${encodeURIComponent(from)}&endDateTime=${encodeURIComponent(to)}&$top=500&$orderby=start/dateTime&$select=id,subject,start,end,isAllDay,isCancelled,showAs,organizer,bodyPreview`;
  const j = await graph(`/users/${encodeURIComponent(room)}/calendarView${q}`);
  const list = j.value.filter(e => !e.isCancelled && e.showAs !== 'free');

  if (repair) {
    const orgName = e => ((e.organizer && e.organizer.emailAddress && e.organizer.emailAddress.name) || '').trim();
    const todo = list.filter(e => !e.isAllDay && e.subject && orgName(e) && e.subject.trim() === orgName(e) &&
      /@/.test((e.organizer.emailAddress.address || ''))).slice(0, 20);
    await Promise.all(todo.map(async e => {
      try {
        const oa = e.organizer.emailAddress.address;
        const q2 = `?startDateTime=${encodeURIComponent(e.start.dateTime + 'Z')}&endDateTime=${encodeURIComponent(e.end.dateTime + 'Z')}&$select=subject,start,attendees,sensitivity`;
        const m = (await graph(`/users/${encodeURIComponent(oa)}/calendarView${q2}`)).value.find(x =>
          x.sensitivity !== 'private' && x.start.dateTime.slice(0, 16) === e.start.dateTime.slice(0, 16) &&
          (x.attendees || []).some(a => (a.emailAddress.address || '').toLowerCase() === room));
        if (m && m.subject && m.subject.trim() !== e.subject.trim()) {
          await graph(`/users/${encodeURIComponent(room)}/events/${e.id}`, { method: 'PATCH', body: JSON.stringify({ subject: m.subject }) });
          e.subject = m.subject;
        }
      } catch (_) { /* behåll rummets titel om något går fel */ }
    }));
  }

  return list.map(e => {
    const org = (e.organizer && e.organizer.emailAddress) || {};
    const addr = (org.address || '').toLowerCase();
    const marker = (/Bokad via Avantgardets hyresgästsida av (\S+@\S+)/.exec(e.bodyPreview || '') || [])[1] || '';
    const byRoom = !!ROOMS[addr]; // rummet är arrangör (reservläge): den som bokade står i bokningens text
    return {
      s: e.isAllDay ? e.start.dateTime.slice(0, 10) : e.start.dateTime.replace(/\.\d+$/, '') + 'Z',
      e: e.isAllDay ? e.end.dateTime.slice(0, 10) : e.end.dateTime.replace(/\.\d+$/, '') + 'Z',
      a: !!e.isAllDay,
      t: e.subject || 'Upptaget',
      o: byRoom ? marker : (org.name || '').trim(),      // vem som bokade
      om: byRoom ? '' : (org.address || '')              // bokarens e-post
    };
  });
}

module.exports = { ROOMS, ALL, send, guard, guardTv, graph, events, body };
