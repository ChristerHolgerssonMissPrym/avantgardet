const { ROOMS, ALL, send, guard, graph, events, body } = require('../_shared/graph');

const okMail = v => typeof v === 'string' && v.length < 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

module.exports = async function (context, req) {
  const stop = guard(req);
  if (stop) { context.res = stop; return; }
  try {
    const b = body(req);
    const room = b.room, s = new Date(b.start), e = new Date(b.end), mail = String(b.mail || '').trim();
    const title = String(b.title || '').trim().slice(0, 120) || 'Bokning ' + (ROOMS[room] || '');
    if (!ROOMS[room]) return void (context.res = send(req, 400, { fel: 'Okänt rum.' }));
    if (!okMail(mail)) return void (context.res = send(req, 400, { fel: 'Ange en giltig e-postadress.' }));
    if (isNaN(s) || isNaN(e) || e <= s || e - s > 12 * 36e5) return void (context.res = send(req, 400, { fel: 'Ogiltig tid.' }));
    if (e < new Date(Date.now() - 9e5)) return void (context.res = send(req, 400, { fel: 'Tiden har redan passerat.' }));

    // Kontrollera krockar: rummet självt, samt Hela kontoret (och alla rum om det är Hela kontoret som bokas).
    const check = room === ALL ? Object.keys(ROOMS) : [room, ALL];
    for (const m of check) {
      const ev = await events(m, s.toISOString(), e.toISOString());
      const hit = ev.find(x => !x.a && new Date(x.s) < e && new Date(x.e) > s);
      if (hit) return void (context.res = send(req, 409, { fel: `${ROOMS[m]} är upptaget då.` }));
    }

    await graph(`/users/${encodeURIComponent(room)}/events`, {
      method: 'POST',
      body: JSON.stringify({
        subject: title,
        body: { contentType: 'text', content: 'Bokad via Avantgardets hyresgästsida av ' + mail },
        start: { dateTime: s.toISOString().slice(0, 19), timeZone: 'UTC' },
        end: { dateTime: e.toISOString().slice(0, 19), timeZone: 'UTC' },
        location: { displayName: ROOMS[room] + ', Norra Hamngatan 14' },
        attendees: [{ emailAddress: { address: mail }, type: 'required' }]
      })
    });
    context.res = send(req, 201, { ok: true });
  } catch (err) {
    context.log.error(err.message);
    context.res = send(req, 502, { fel: 'Bokningen kunde inte skapas.' });
  }
};
