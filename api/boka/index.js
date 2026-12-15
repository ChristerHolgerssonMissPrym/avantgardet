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

    const text = 'Bokad via Avantgardets hyresgästsida av ' + mail;
    const when = { start: { dateTime: s.toISOString().slice(0, 19), timeZone: 'UTC' }, end: { dateTime: e.toISOString().slice(0, 19), timeZone: 'UTC' } };
    const loc = ROOMS[room] + ', Norra Hamngatan 14';

    // 1) Den som bokar blir arrangör: mötet skapas i bokarens kalender och rummet bjuds in som resurs.
    let organizer = 'booker';
    try {
      await graph(`/users/${encodeURIComponent(mail)}/events`, {
        method: 'POST',
        body: JSON.stringify({
          subject: title,
          body: { contentType: 'text', content: text },
          ...when,
          location: { displayName: loc, locationEmailAddress: room },
          attendees: [{ emailAddress: { address: room, name: ROOMS[room] }, type: 'resource' }]
        })
      });
    } catch (err) {
      // 2) Reserv om adressen saknar brevlåda hos oss (t.ex. extern hyresgäst): rummet är då arrangör
      //    och den som bokar bjuds in som deltagare.
      if (!/Graph (404|403|400)/.test(err.message)) throw err;
      organizer = 'room';
      await graph(`/users/${encodeURIComponent(room)}/events`, {
        method: 'POST',
        body: JSON.stringify({
          subject: title,
          body: { contentType: 'text', content: text },
          ...when,
          location: { displayName: loc },
          attendees: [{ emailAddress: { address: mail }, type: 'required' }]
        })
      });
    }
    // Rummets brevlåda byter ut ämnet mot arrangörens namn när den godkänner inbjudan.
    // Vänta in rummets kopia och sätt tillbaka titeln som angavs.
    if (organizer === 'booker') {
      const t0 = s.toISOString().slice(0, 19);
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 8; i++) {
        await sleep(2500);
        const q = `?startDateTime=${encodeURIComponent(s.toISOString())}&endDateTime=${encodeURIComponent(e.toISOString())}&$select=id,subject,start,end`;
        const j = await graph(`/users/${encodeURIComponent(room)}/calendarView${q}`);
        const mine = j.value.find(x => x.start.dateTime.startsWith(t0));
        if (!mine) continue;
        if (mine.subject !== title) {
          await graph(`/users/${encodeURIComponent(room)}/events/${mine.id}`, { method: 'PATCH', body: JSON.stringify({ subject: title }) });
        }
        break;
      }
    }
    context.res = send(req, 201, { ok: true, organizer });
  } catch (err) {
    context.log.error(err.message);
    context.res = send(req, 502, { fel: 'Bokningen kunde inte skapas.' });
  }
};
