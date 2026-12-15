// Delad kod: rumslista, lösenordskontroll, CORS och Microsoft Graph.
const crypto = require('crypto');

const ROOMS = {
  'rum.entren@matictribe.com': 'Entrén',
  'rum.helakontoret@matictribe.com': 'Hela kontoret',
  'rum.koket@matictribe.com': 'Köket',
  'rum.lillakonferensen@matictribe.com': 'Lilla konferensen'
};
const ALL = 'rum.helakontoret@matictribe.com'; // krockar med alla andra rum

const ORIGINS = ['https://christerholgerssonmissprym.github.io', 'https://yellow-pebble-00ff8d403.8.azurestaticapps.net', 'http://localhost:8000'];

function cors(req) {
  const o = req.headers && (req.headers.origin || req.headers.Origin);
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Origin' };
  if (o && ORIGINS.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Headers'] = 'content-type,x-house-password';
    h['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
  }
  return h;
}
const send = (req, status, body) => ({ status, headers: cors(req), body: JSON.stringify(body) });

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
async function events(room, from, to) {
  const q = `?startDateTime=${encodeURIComponent(from)}&endDateTime=${encodeURIComponent(to)}&$top=500&$orderby=start/dateTime&$select=subject,start,end,isAllDay,isCancelled,showAs,organizer,bodyPreview`;
  const j = await graph(`/users/${encodeURIComponent(room)}/calendarView${q}`);
  return j.value.filter(e => !e.isCancelled && e.showAs !== 'free').map(e => ({
    s: e.isAllDay ? e.start.dateTime.slice(0, 10) : e.start.dateTime.replace(/\.\d+$/, '') + 'Z',
    e: e.isAllDay ? e.end.dateTime.slice(0, 10) : e.end.dateTime.replace(/\.\d+$/, '') + 'Z',
    a: !!e.isAllDay,
    t: e.subject || 'Upptaget',
    o: ((/Bokad via Avantgardets hyresgästsida av (\S+@\S+)/.exec(e.bodyPreview || '') || [])[1]) || (e.organizer && e.organizer.emailAddress && e.organizer.emailAddress.name) || ''
  }));
}

module.exports = { ROOMS, ALL, send, guard, graph, events, body };
