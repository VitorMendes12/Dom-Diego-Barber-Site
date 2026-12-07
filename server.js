const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const express = require('express');
const cfg = require('./config');
const t = require('./lib/time');
const { db, getSetting, setSetting, randomToken } = require('./lib/db');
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

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const notifyLater = (...args) => mailer.notify(...args).catch((e) => console.error(e));

function publicBooking(b) {
  return {
    id: b.public_id, service: b.service_name, date: b.date, time: b.time, end: t.endTime(b.time),
    name: b.name, email: b.email, phone: b.phone, status: b.status,
  };
}

function publicServices() {
  return db.prepare('SELECT id, name, description, price_cents FROM services WHERE active = 1 ORDER BY sort, id').all();
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

app.get('/api/config', (req, res) => {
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
    services: publicServices(),
  });
});

app.get('/api/days', (req, res) => {
  const today = t.nowLocal().date;
  const days = buildDays(today, t.addDays(today, cfg.maxDaysAhead), { mode: 'public' });
  res.json(days.map((d) => ({ date: d.date, weekday: d.weekday, status: d.status, freeCount: d.freeCount })));
});

// Próxima vaga livre (exibida na "porta" da vitrine)
app.get('/api/next-slot', (req, res) => {
  const today = t.nowLocal().date;
  const days = buildDays(today, t.addDays(today, cfg.maxDaysAhead), { mode: 'public' });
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

app.get('/api/availability', (req, res) => {
  const { date } = req.query;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const [day] = buildDays(date, date, { mode: 'public' });
  res.json({
    date: day.date,
    status: day.status,
    slots: day.status === 'open' || day.status === 'full'
      ? day.slots.map((s) => ({ time: s.time, end: s.end, available: s.status === 'free' }))
      : [],
  });
});

app.post('/api/bookings', wrap(async (req, res) => {
  const b = bookingsLib.createBooking(req.body || {}, { mode: 'public' });
  notifyLater(b, 'created');
  res.status(201).json({
    booking: publicBooking(b),
    links: { google: ics.googleCalendarLink(b), ics: `/api/bookings/${b.public_id}.ics` },
    emailSent: mailer.emailEnabled(),
  });
}));

app.get('/api/bookings/:pid.ics', (req, res) => {
  const b = db.prepare('SELECT * FROM bookings WHERE public_id = ?').get(req.params.pid);
  if (!b) throw new HttpError(404, 'Agendamento não encontrado.');
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="agendamento-don-diego.ics"');
  res.send(ics.customerIcs(b));
});

// Feed de calendário do dono (assinar no celular). O token na URL funciona como senha.
app.get('/agenda/:token.ics', (req, res) => {
  const expected = Buffer.from(getSetting('ics_token', () => randomToken()));
  const given = Buffer.from(String(req.params.token));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(404).send('Not found');
  }
  const since = t.addDays(t.nowLocal().date, -60);
  const rows = db.prepare("SELECT * FROM bookings WHERE status = 'confirmed' AND date >= ? ORDER BY date, time").all(since);
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Cache-Control', 'no-cache');
  res.send(ics.ownerFeed(rows));
});

// ---------------------------------------------------------------------------
// Autenticação do painel
// ---------------------------------------------------------------------------

const SESSION_COOKIE = 'dd_admin';
const SESSION_DAYS = 30;
const sessionSecret = () => process.env.SESSION_SECRET || getSetting('session_secret', () => randomToken(32));

function sign(payload) {
  return crypto.createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
}

function makeSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_DAYS * 86400000, v: getSetting('session_version', () => '1') })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function isAdmin(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() && data.v === getSetting('session_version', () => '1');
  } catch { return false; }
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Faça login para continuar.' });
  next();
}

const loginAttempts = new Map();
app.post('/api/admin/login', (req, res) => {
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
  res.set('Set-Cookie', `${SESSION_COOKIE}=${makeSession()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`);
  res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  res.set('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/admin/me', (req, res) => res.json({ loggedIn: isAdmin(req) }));

// ---------------------------------------------------------------------------
// API do painel (todas exigem login)
// ---------------------------------------------------------------------------

const admin = express.Router();
admin.use(requireAdmin);

function adminBooking(b) {
  return { ...b, end: t.endTime(b.time) };
}

admin.get('/summary', (req, res) => {
  const today = t.nowLocal().date;
  const count = (from, to) => db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE status = 'confirmed' AND date BETWEEN ? AND ?").get(from, to).n;
  res.json({
    today,
    todayCount: count(today, today),
    tomorrowCount: count(t.addDays(today, 1), t.addDays(today, 1)),
    weekCount: count(today, t.addDays(today, 6)),
    emailEnabled: mailer.emailEnabled(),
    ownerEmail: mailer.ownerEmail(),
  });
});

admin.get('/day', (req, res) => {
  const date = req.query.date;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const [day] = buildDays(date, date, { mode: 'admin' });
  res.json({
    date: day.date,
    weekday: day.weekday,
    weekdayOpen: cfg.openWeekdays.includes(day.weekday),
    fullClosure: day.fullClosure,
    slots: day.slots.map((s) => ({ ...s, booking: s.booking && adminBooking(s.booking) })),
  });
});

// Horários livres para criar/remarcar (o dono pode ignorar fechamentos e a antecedência mínima)
admin.get('/free-slots', (req, res) => {
  const { date } = req.query;
  if (!t.isValidDate(date)) throw new HttpError(400, 'Data inválida.');
  const exclude = req.query.exclude ? Number(req.query.exclude) : null;
  const [day] = buildDays(date, date, { mode: 'admin', excludeBookingId: exclude });
  res.json(day.slots.filter((s) => s.status !== 'booked' && s.status !== 'past').map((s) => ({ time: s.time, end: s.end, status: s.status })));
});

admin.get('/bookings', (req, res) => {
  const today = t.nowLocal().date;
  const from = t.isValidDate(req.query.from) ? req.query.from : today;
  const to = t.isValidDate(req.query.to) ? req.query.to : t.addDays(today, 365);
  const status = ['confirmed', 'cancelled', 'all'].includes(req.query.status) ? req.query.status : 'confirmed';
  const q = String(req.query.q || '').trim().toLowerCase();
  let sql = 'SELECT * FROM bookings WHERE date BETWEEN ? AND ?';
  const params = [from, to];
  if (status !== 'all') { sql += ' AND status = ?'; params.push(status); }
  if (q) {
    const like = `%${q}%`;
    const digits = q.replace(/\D/g, '');
    sql += ` AND (lower(name) LIKE ? OR lower(email) LIKE ? OR lower(service_name) LIKE ?
      OR REPLACE(REPLACE(REPLACE(REPLACE(phone, '(', ''), ')', ''), '-', ''), ' ', '') LIKE ?)`;
    params.push(like, like, like, digits ? `%${digits}%` : like);
  }
  sql += ' ORDER BY date, time LIMIT 500';
  res.json(db.prepare(sql).all(...params).map(adminBooking));
});

admin.post('/bookings', (req, res) => {
  const b = bookingsLib.createBooking(req.body || {}, { mode: 'admin' });
  notifyLater(b, 'created', { customer: req.body?.notify !== false });
  res.status(201).json(adminBooking(b));
});

admin.patch('/bookings/:id', (req, res) => {
  const { after } = bookingsLib.updateBooking(req.params.id, req.body || {});
  notifyLater(after, 'updated', { customer: req.body?.notify !== false });
  res.json(adminBooking(after));
});

admin.post('/bookings/:id/cancel', (req, res) => {
  const b = bookingsLib.cancelBooking(req.params.id);
  notifyLater(b, 'cancelled', { customer: req.body?.notify !== false });
  res.json(adminBooking(b));
});

// Fechamentos de agenda
admin.get('/closures', (req, res) => {
  const today = t.nowLocal().date;
  res.json(db.prepare('SELECT * FROM closures WHERE end_date >= ? ORDER BY start_date, start_time').all(today));
});

admin.post('/closures', (req, res) => {
  const body = req.body || {};
  const start_date = body.start_date;
  const end_date = body.end_date || body.start_date;
  if (!t.isValidDate(start_date) || !t.isValidDate(end_date)) throw new HttpError(400, 'Informe datas válidas.');
  if (end_date < start_date) throw new HttpError(400, 'A data final não pode ser antes da inicial.');
  let start_time = body.start_time || null;
  let end_time = body.end_time || null;
  if (start_time || end_time) {
    if (!t.isValidTime(start_time) || !t.isValidTime(end_time)) throw new HttpError(400, 'Informe os dois horários.');
    if (t.toMin(end_time) <= t.toMin(start_time)) throw new HttpError(400, 'O horário final precisa ser depois do inicial.');
  }
  const reason = String(body.reason || '').trim().slice(0, 200);
  const r = db.prepare('INSERT INTO closures (start_date, end_date, start_time, end_time, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(start_date, end_date, start_time, end_time, reason, new Date().toISOString());
  const closure = db.prepare('SELECT * FROM closures WHERE id = ?').get(r.lastInsertRowid);

  // Agendamentos já existentes que caem dentro do período fechado
  const affected = db.prepare("SELECT * FROM bookings WHERE status = 'confirmed' AND date BETWEEN ? AND ? ORDER BY date, time")
    .all(start_date, end_date).filter((b) => closureCovers(closure, b.date, b.time)).map(adminBooking);
  res.status(201).json({ closure, affected });
});

admin.delete('/closures/:id', (req, res) => {
  db.prepare('DELETE FROM closures WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Serviços
admin.get('/services', (req, res) => {
  res.json(db.prepare('SELECT * FROM services WHERE archived = 0 ORDER BY sort, id').all());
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

admin.post('/services', (req, res) => {
  const s = parseService(req.body || {});
  const r = db.prepare('INSERT INTO services (name, description, price_cents, active, sort) VALUES (?, ?, ?, ?, ?)')
    .run(s.name, s.description || '', s.price_cents ?? null, s.active ?? 1, s.sort ?? 99);
  res.status(201).json(db.prepare('SELECT * FROM services WHERE id = ?').get(r.lastInsertRowid));
});

admin.patch('/services/:id', (req, res) => {
  const id = Number(req.params.id);
  bookingsLib.getService(id, { requireActive: false });
  const s = parseService(req.body || {}, true);
  const keys = Object.keys(s);
  if (keys.length) {
    db.prepare(`UPDATE services SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => s[k]), id);
  }
  res.json(db.prepare('SELECT * FROM services WHERE id = ?').get(id));
});

// Excluir serviço: some do site e do painel. Agendamentos já feitos continuam com o nome do serviço.
admin.delete('/services/:id', (req, res) => {
  const id = Number(req.params.id);
  bookingsLib.getService(id, { requireActive: false });
  const used = db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE service_id = ?').get(id).n;
  if (used) db.prepare('UPDATE services SET archived = 1, active = 0 WHERE id = ?').run(id);
  else db.prepare('DELETE FROM services WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Link de assinatura da agenda do dono
function calendarLinks(req) {
  const token = getSetting('ics_token', () => randomToken());
  const https = `${baseUrl(req)}/agenda/${token}.ics`;
  return { https, webcal: https.replace(/^https?:/, 'webcal:') };
}

admin.get('/calendar', (req, res) => res.json(calendarLinks(req)));

admin.post('/calendar/regenerate', (req, res) => {
  setSetting('ics_token', randomToken());
  res.json(calendarLinks(req));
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
    if (!process.env.ADMIN_PASSWORD) console.warn('ATENÇÃO: defina ADMIN_PASSWORD no .env para acessar o painel.');
    if (!mailer.emailEnabled()) console.warn('Aviso: SMTP não configurado; e-mails e convites de agenda não serão enviados.');
  });
}
