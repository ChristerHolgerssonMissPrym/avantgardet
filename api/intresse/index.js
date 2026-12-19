// Intresseanmälan från den publika sidan: skickas som mejl till Miss Prym via Microsoft Graph.
// Kräver att appen har applikationsbehörigheten Mail.Send och att INTRESSE_FROM pekar på en brevlåda i tenanten.
const { send, graph, body } = require('../_shared/graph');

const TO = process.env.INTRESSE_TO || 'assistant@missprym.com';
const okMail = v => v.length < 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
const clip = (v, n) => String(v || '').trim().slice(0, n);

// Enkel spärr mot att samma avsändare skickar många gånger i rad (per instans).
const seen = new Map();
const tooMany = key => {
  const now = Date.now(), list = (seen.get(key) || []).filter(t => now - t < 36e5);
  list.push(now); seen.set(key, list);
  return list.length > 5;
};

module.exports = async function (context, req) {
  if (req.method === 'OPTIONS') return void (context.res = { status: 204, headers: send(req, 204, {}).headers });
  const from = process.env.INTRESSE_FROM;
  if (!from) return void (context.res = send(req, 503, { fel: 'INTRESSE_FROM saknas i serverns inställningar.' }));

  const b = body(req);
  if (clip(b.web, 200)) return void (context.res = send(req, 201, { ok: true })); // honungsfälla: botar fyller i det dolda fältet
  const name = clip(b.name, 120), org = clip(b.org, 160), mail = clip(b.mail, 200), tel = clip(b.tel, 60);
  const what = clip(b.what, 60), msg = clip(b.msg, 3000);
  if (!name) return void (context.res = send(req, 400, { fel: 'Skriv ditt namn.' }));
  if (!okMail(mail)) return void (context.res = send(req, 400, { fel: 'Ange en giltig e-postadress.' }));
  const ip = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-client-ip'])) || '').split(',')[0].trim();
  if (tooMany(mail.toLowerCase()) || (ip && tooMany(ip))) return void (context.res = send(req, 429, { fel: 'För många anmälningar på kort tid. Försök igen senare.' }));

  const text = [
    'Ny intresseanmälan från avantgardets webbplats.',
    '',
    'Namn: ' + name,
    'Företag: ' + (org || '-'),
    'E-post: ' + mail,
    'Telefon: ' + (tel || '-'),
    'Intresserad av: ' + (what || '-'),
    '',
    'Meddelande:',
    msg || '-'
  ].join('\n');

  try {
    await graph(`/users/${encodeURIComponent(from)}/sendMail`, {
      method: 'POST',
      body: JSON.stringify({
        message: {
          subject: `Intresseanmälan Avantgardet: ${what || 'kontor'}, ${name}${org ? ' (' + org + ')' : ''}`,
          body: { contentType: 'text', content: text },
          toRecipients: [{ emailAddress: { address: TO, name: 'Miss Prym' } }],
          replyTo: [{ emailAddress: { address: mail, name } }]
        },
        saveToSentItems: true
      })
    });
    context.res = send(req, 201, { ok: true });
  } catch (err) {
    context.log.error(err.message);
    context.res = send(req, 502, { fel: 'Anmälan kunde inte skickas.' });
  }
};
