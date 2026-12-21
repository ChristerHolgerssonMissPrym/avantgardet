// Skrivskyddad bokningslista för TV-dashboarden (avantgardet_tv). Samma svarsformat som /api/bokningar.
const { ROOMS, send, guardTv, events, body } = require('../_shared/graph');

module.exports = async function (context, req) {
  const stop = guardTv(req);
  if (stop) { context.res = stop; return; }
  try {
    const from = new Date(req.query.from || body(req).from || Date.now() - 864e5);
    const to = new Date(req.query.to || body(req).to || Date.now() + 14 * 864e5);
    if (isNaN(from) || isNaN(to) || to - from > 60 * 864e5) { context.res = send(req, 400, { fel: 'Ogiltigt intervall.' }); return; }
    const out = {};
    // repair=false: TV:n läser bara och ändrar aldrig något i kalendrarna.
    await Promise.all(Object.keys(ROOMS).map(async m => { out[m] = await events(m, from.toISOString(), to.toISOString(), false); }));
    context.res = send(req, 200, out);
  } catch (e) {
    context.log.error(e.message);
    context.res = send(req, 502, { fel: 'Kalendrarna kunde inte hämtas.' });
  }
};
