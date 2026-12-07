const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const express = require('express');
const cfg = require('./config');
const t = require('./lib/time');
const { query, one, getSetting, setSetting, randomToken } = require('./lib/db');
const { buildDays, closureCovers } = require('./lib/availability');
const bookingsLib = require('./lib/bookings');
const { HttpError } = bookingsLib;
const ics = require('./lib/ics');
const mailer = require('./lib/mailer');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// Express 5 repassa erros de funções async para o tratador de erros no fim do arquivo.
const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
// Na Vercel o servidor pode ser desligado assim que responde: lá esperamos o e-mail terminar.
// No computador/servidor comum, o e-mail sai em segundo plano e o cliente não espera.
const notifyLater = (...args) => {
  const p = mailer.notify(...args).catch((e) => console.error(e));
  return process.env.VERCEL ? p : undefined;
};

function publicBooking(b) {
  return {
    id: b.public_id, service: b.service_name, date: b.date, time: b.time, end: t.endTime(b.time),
    name: b.name, email: b.email, phone: b.phone, status: b.status,
  };
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

app.get('/api/config', async (req, res) => {
  res.json({
    shopName: cfg.shopName,
    shopAddress: cfg.shopAddress,
    shopPhone: cfg.shopPhone,
    shopWhatsapp: cfg.shopWhatsapp,
    openWeekdays: cfg.openWeekdays,
    openTime: cfg.openTime,
    closeTime: cfg.closeTime,
    slotMinutes: cfg.slotMinutes,
    minAdvanceMinutes: cfg.minAdvanceMinutes,
    services: await query('SELECT id, name, description, price_cents FROM services WHERE active = 1 ORDER BY sort, id'),
  });
});

app.get('/api/days', async (req, res) => {
  const today = t.nowLocal().date;
  const days = await buildDays(today, t.addDays(today, cfg.maxDaysAhead), { mode: 'public' });
  res.json(days.map((d) => ({ date: d.date, weekday: d.weekday, status: d.status, freeCount: d.freeCount })));
});

// Próxima vaga livre (exibida na "porta" da vitrine)
app.get('/api/next-slot', async (req, res) => {
  const today = t.nowLocal().date;
  const days = await buildDays(today, t.addDays(today, cfg.maxDaysAhead), { mode: 'public' });
  for (const d of days) {
    if (d.status !== 'open') continue;
    const s = d.slots.find((x) => x.status === 'free');
    if (s) return res.json({ date: d.date, time: s.time, end: s.end, today: d.date === today, tomorrow: d.date === t.addDays(today, 1) });
  }
  res.json(null);
});

// Fotos reais colocadas pelo dono em public/img. "vitrine.*" vira o fundo do topo; as demais, a galeria.
const IMG_DIR = path.join(__dirname, 'public', 'img');
const IMG_RE = /\.(jpe?g|png|webp|avif)$/i;
app.get('/api/photos', (req, res) => {
  let files = [];
  try { files = fs.readdirSync(IMG_DIR).filter((f) => IMG_RE.test(f)).sort(); } catch { /* pasta ainda não existe */ }
  const url = (f) => (f ? `/img/${encodeURIComponent(f)}` : null);
  const logo = files.find((f) => /^logo\./i.test(f));
  const photos = files.filter((f) => f !== logo && !/^vitrine\./i.test(f));
  const hero = files.find((f) => /^vitrine\./i.test(f)) || photos[0];
  // A foto do topo não se repete na galeria
  res.json({ hero: url(hero), logo: url(logo), gallery: photos.filter((f) => f !== hero).slice(0, 12).map(url) });
});

app.get('/api/availability', async (req, res) => {
  const { date } = req.query;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const [day] = await buildDays(date, date, { mode: 'public' });
  res.json({
    date: day.date,
    status: day.status,
    slots: day.status === 'open' || day.status === 'full'
      ? day.slots.map((s) => ({ time: s.time, end: s.end, available: s.status === 'free' }))
      : [],
  });
});

app.post('/api/bookings', async (req, res) => {
  const b = await bookingsLib.createBooking(req.body || {}, { mode: 'public' });
  await notifyLater(b, 'created');
  res.status(201).json({
    booking: publicBooking(b),
    links: { google: ics.googleCalendarLink(b), ics: `/api/bookings/${b.public_id}.ics` },
    emailSent: mailer.emailEnabled(),
  });
});

app.get('/api/bookings/:pid.ics', async (req, res) => {
  const b = await one('SELECT * FROM bookings WHERE public_id = $1', [String(req.params.pid)]);
  if (!b) throw new HttpError(404, 'Agendamento não encontrado.');
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="agendamento-dom-diego.ics"');
  res.send(ics.customerIcs(b));
});

// Feed de calendário do dono (assinar no celular). O token na URL funciona como senha.
app.get('/agenda/:token.ics', async (req, res) => {
  const expected = Buffer.from(await getSetting('ics_token', () => randomToken()));
  const given = Buffer.from(String(req.params.token));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(404).send('Not found');
  }
  const since = t.addDays(t.nowLocal().date, -60);
  const rows = await query("SELECT * FROM bookings WHERE status = 'confirmed' AND date >= $1 ORDER BY date, time", [since]);
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Cache-Control', 'no-cache');
  res.send(ics.ownerFeed(rows));
});

// ---------------------------------------------------------------------------
// Autenticação do painel
// ---------------------------------------------------------------------------

const SESSION_COOKIE = 'dd_admin';
const SESSION_DAYS = 30;
const sessionSecret = async () => process.env.SESSION_SECRET || getSetting('session_secret', () => randomToken(32));
const sessionVersion = () => getSetting('session_version', () => '1');

async function sign(payload) {
  return crypto.createHmac('sha256', await sessionSecret()).update(payload).digest('base64url');
}

async function makeSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_DAYS * 86400000, v: await sessionVersion() })).toString('base64url');
  return `${payload}.${await sign(payload)}`;
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

async function isAdmin(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = Buffer.from(await sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() && data.v === await sessionVersion();
  } catch { return false; }
}

async function requireAdmin(req, res, next) {
  if (!(await isAdmin(req))) return res.status(401).json({ error: 'Faça login para continuar.' });
  next();
}

const loginAttempts = new Map();
app.post('/api/admin/login', async (req, res) => {
  const ip = req.ip;
  const rec = loginAttempts.get(ip) || { count: 0, until: 0 };
  if (rec.until > Date.now()) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos.');
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new HttpError(503, 'Defina ADMIN_PASSWORD no arquivo .env para acessar o painel.');

  const a = crypto.createHash('sha256').update(String(req.body?.password ?? '')).digest();
  const b = crypto.createHash('sha256').update(password).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    rec.count += 1;
    if (rec.count >= 5) { rec.until = Date.now() + 10 * 60000; rec.count = 0; }
    loginAttempts.set(ip, rec);
    throw new HttpError(401, 'Senha incorreta.');
  }
  loginAttempts.delete(ip);
  const secure = req.secure ? '; Secure' : '';
  res.set('Set-Cookie', `${SESSION_COOKIE}=${await makeSession()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`);
  res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  res.set('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/admin/me', async (req, res) => res.json({ loggedIn: await isAdmin(req) }));

// ---------------------------------------------------------------------------
// API do painel (todas exigem login)
// ---------------------------------------------------------------------------

const admin = express.Router();
admin.use(requireAdmin);

function adminBooking(b) {
  return { ...b, end: t.endTime(b.time) };
}

admin.get('/summary', async (req, res) => {
  const today = t.nowLocal().date;
  const count = async (from, to) =>
    (await one("SELECT COUNT(*)::int AS n FROM bookings WHERE status = 'confirmed' AND date BETWEEN $1 AND $2", [from, to])).n;
  const [todayCount, tomorrowCount, weekCount] = await Promise.all([
    count(today, today),
    count(t.addDays(today, 1), t.addDays(today, 1)),
    count(today, t.addDays(today, 6)),
  ]);
  res.json({ today, todayCount, tomorrowCount, weekCount, emailEnabled: mailer.emailEnabled(), ownerEmail: mailer.ownerEmail() });
});

admin.get('/day', async (req, res) => {
  const date = req.query.date;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const [day] = await buildDays(date, date, { mode: 'admin' });
  res.json({
    date: day.date,
    weekday: day.weekday,
    weekdayOpen: cfg.openWeekdays.includes(day.weekday),
    fullClosure: day.fullClosure,
    slots: day.slots.map((s) => ({ ...s, booking: s.booking && adminBooking(s.booking) })),
  });
});

// Horários livres para criar/remarcar (o dono pode ignorar fechamentos e a antecedência mínima)
admin.get('/free-slots', async (req, res) => {
  const { date } = req.query;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const exclude = req.query.exclude ? Number(req.query.exclude) : null;
  const [day] = await buildDays(date, date, { mode: 'admin', excludeBookingId: exclude });
  res.json(day.slots.filter((s) => s.status !== 'booked' && s.status !== 'past').map((s) => ({ time: s.time, end: s.end, status: s.status })));
});

admin.get('/bookings', async (req, res) => {
  const today = t.nowLocal().date;
  const from = t.isValidDate(req.query.from) ? req.query.from : today;
  const to = t.isValidDate(req.query.to) ? req.query.to : t.addDays(today, 365);
  const status = ['confirmed', 'cancelled', 'all'].includes(req.query.status) ? req.query.status : 'confirmed';
  const q = String(req.query.q || '').trim().toLowerCase();
  const params = [from, to];
  const p = (v) => { params.push(v); return `$${params.length}`; };
  let sql = 'SELECT * FROM bookings WHERE date BETWEEN $1 AND $2';
  if (status !== 'all') sql += ` AND status = ${p(status)}`;
  if (q) {
    const like = `%${q}%`;
    // só procura no telefone quando a busca é um número (sem letras, 3+ dígitos)
    const onlyDigits = q.replace(/\D/g, '');
    const digits = !/[a-zà-ú]/i.test(q) && onlyDigits.length >= 3 ? onlyDigits : '';
    sql += ` AND (lower(name) LIKE ${p(like)} OR lower(email) LIKE ${p(like)} OR lower(service_name) LIKE ${p(like)}
      OR REPLACE(REPLACE(REPLACE(REPLACE(phone, '(', ''), ')', ''), '-', ''), ' ', '') LIKE ${p(digits ? `%${digits}%` : like)})`;
  }
  sql += ' ORDER BY date, time LIMIT 500';
  res.json((await query(sql, params)).map(adminBooking));
});

admin.post('/bookings', async (req, res) => {
  const b = await bookingsLib.createBooking(req.body || {}, { mode: 'admin' });
  await notifyLater(b, 'created', { customer: req.body?.notify !== false });
  res.status(201).json(adminBooking(b));
});

admin.patch('/bookings/:id', async (req, res) => {
  const { after } = await bookingsLib.updateBooking(req.params.id, req.body || {});
  await notifyLater(after, 'updated', { customer: req.body?.notify !== false });
  res.json(adminBooking(after));
});

admin.post('/bookings/:id/cancel', async (req, res) => {
  const b = await bookingsLib.cancelBooking(req.params.id);
  await notifyLater(b, 'cancelled', { customer: req.body?.notify !== false });
  res.json(adminBooking(b));
});

// Fechamentos de agenda
admin.get('/closures', async (req, res) => {
  const today = t.nowLocal().date;
  res.json(await query('SELECT * FROM closures WHERE end_date >= $1 ORDER BY start_date, start_time', [today]));
});

admin.post('/closures', async (req, res) => {
  const body = req.body || {};
  const start_date = body.start_date;
  const end_date = body.end_date || body.start_date;
  if (!t.isValidDate(start_date) || !t.isValidDate(end_date)) throw new HttpError(400, 'Informe datas válidas.');
  if (end_date < start_date) throw new HttpError(400, 'A data final não pode ser antes da inicial.');
  const start_time = body.start_time || null;
  const end_time = body.end_time || null;
  if (start_time || end_time) {
    if (!t.isValidTime(start_time) || !t.isValidTime(end_time)) throw new HttpError(400, 'Informe os dois horários.');
    if (t.toMin(end_time) <= t.toMin(start_time)) throw new HttpError(400, 'O horário final precisa ser depois do inicial.');
  }
  const reason = String(body.reason || '').trim().slice(0, 200);
  const closure = await one(
    'INSERT INTO closures (start_date, end_date, start_time, end_time, reason, created_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [start_date, end_date, start_time, end_time, reason, new Date().toISOString()],
  );

  // Agendamentos já existentes que caem dentro do período fechado
  const affected = (await query("SELECT * FROM bookings WHERE status = 'confirmed' AND date BETWEEN $1 AND $2 ORDER BY date, time", [start_date, end_date]))
    .filter((b) => closureCovers(closure, b.date, b.time)).map(adminBooking);
  res.status(201).json({ closure, affected });
});

admin.delete('/closures/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isInteger(id)) await query('DELETE FROM closures WHERE id = $1', [id]);
  res.json({ ok: true });
});

// Serviços
admin.get('/services', async (req, res) => {
  res.json(await query('SELECT * FROM services WHERE archived = 0 ORDER BY sort, id'));
});

function parseService(body, partial = false) {
  const out = {};
  if (!partial || body.name !== undefined) {
    out.name = String(body.name || '').trim().slice(0, 60);
    if (!out.name) throw new HttpError(400, 'Informe o nome do serviço.');
  }
  if (body.description !== undefined) out.description = String(body.description || '').trim().slice(0, 200);
  if (body.price_cents !== undefined) {
    out.price_cents = body.price_cents === null || body.price_cents === '' ? null : Math.max(0, Math.round(Number(body.price_cents)));
    if (Number.isNaN(out.price_cents)) throw new HttpError(400, 'Preço inválido.');
  }
  if (body.active !== undefined) out.active = body.active ? 1 : 0;
  if (body.sort !== undefined) out.sort = Number(body.sort) || 0;
  return out;
}

admin.post('/services', async (req, res) => {
  const s = parseService(req.body || {});
  res.status(201).json(await one(
    'INSERT INTO services (name, description, price_cents, active, sort) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [s.name, s.description || '', s.price_cents ?? null, s.active ?? 1, s.sort ?? 99],
  ));
});

const SERVICE_COLUMNS = ['name', 'description', 'price_cents', 'active', 'sort']; // só colunas conhecidas entram no SQL
admin.patch('/services/:id', async (req, res) => {
  const svc = await bookingsLib.getService(req.params.id, { requireActive: false });
  const s = parseService(req.body || {}, true);
  const keys = Object.keys(s).filter((k) => SERVICE_COLUMNS.includes(k));
  if (keys.length) {
    await query(`UPDATE services SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1}`, [...keys.map((k) => s[k]), svc.id]);
  }
  res.json(await one('SELECT * FROM services WHERE id = $1', [svc.id]));
});

// Excluir serviço: some do site e do painel. Agendamentos já feitos continuam com o nome do serviço.
admin.delete('/services/:id', async (req, res) => {
  const svc = await bookingsLib.getService(req.params.id, { requireActive: false });
  const { n } = await one('SELECT COUNT(*)::int AS n FROM bookings WHERE service_id = $1', [svc.id]);
  if (n) await query('UPDATE services SET archived = 1, active = 0 WHERE id = $1', [svc.id]);
  else await query('DELETE FROM services WHERE id = $1', [svc.id]);
  res.json({ ok: true });
});

// Link de assinatura da agenda do dono
async function calendarLinks(req) {
  const token = await getSetting('ics_token', () => randomToken());
  const https = `${baseUrl(req)}/agenda/${token}.ics`;
  return { https, webcal: https.replace(/^https?:/, 'webcal:') };
}

admin.get('/calendar', async (req, res) => res.json(await calendarLinks(req)));

admin.post('/calendar/regenerate', async (req, res) => {
  await setSetting('ics_token', randomToken());
  res.json(await calendarLinks(req));
});

app.use('/api/admin', admin);

// ---------------------------------------------------------------------------

app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Requisição inválida.' });
  console.error(err);
  res.status(500).json({ error: 'Erro interno. Tente novamente.' });
});

// Na Vercel o app é exportado e ela cuida das requisições; no computador/servidor, escuta uma porta.
module.exports = app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    console.log(`${cfg.shopName} rodando em http://localhost:${port}`);
    console.log(`Painel admin: http://localhost:${port}/admin`);
    if (!process.env.DATABASE_URL) console.warn('ATENÇÃO: defina DATABASE_URL no .env (connection string do Supabase).');
    if (!process.env.ADMIN_PASSWORD) console.warn('ATENÇÃO: defina ADMIN_PASSWORD no .env para acessar o painel.');
    if (!mailer.emailEnabled()) console.warn('Aviso: SMTP não configurado; e-mails e convites de agenda não serão enviados.');
  });
}
