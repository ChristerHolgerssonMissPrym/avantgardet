const { ROOMS, send, guard, events } = require('../_shared/graph');

module.exports = async function (context, req) {
  const stop = guard(req);
  if (stop) { context.res = stop; return; }
  try {
    const from = new Date(req.query.from || Date.now() - 35 * 864e5);
    const to = new Date(req.query.to || Date.now() + 120 * 864e5);
    if (isNaN(from) || isNaN(to) || to - from > 200 * 864e5) { context.res = send(req, 400, { fel: 'Ogiltigt intervall.' }); return; }
    const out = {};
    await Promise.all(Object.keys(ROOMS).map(async m => { out[m] = await events(m, from.toISOString(), to.toISOString(), true); }));
    context.res = send(req, 200, out);
  } catch (e) {
    context.log.error(e.message);
    context.res = send(req, 502, { fel: 'Kalendrarna kunde inte hämtas.' });
  }
};
