const cfg = require('../config');
const t = require('./time');
const { query, one, randomToken, isUniqueViolation } = require('./db');
const { buildDays } = require('./availability');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const nowIso = () => new Date().toISOString();
const SLOT_TAKEN = 'Esse horário acabou de ser reservado. Escolha outro.';

function clean(s, max) {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function validateCustomer(input) {
  const name = clean(input.name, 80);
  const email = clean(input.email, 120).toLowerCase();
  const phoneDigits = String(input.phone ?? '').replace(/\D/g, '');
  const notes = String(input.notes ?? '').trim().slice(0, 500);
  if (name.length < 2) throw new HttpError(400, 'Informe seu nome.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Informe um e-mail válido.');
  if (phoneDigits.length < 10 || phoneDigits.length > 13) throw new HttpError(400, 'Informe um telefone válido com DDD.');
  return { name, email, phone: formatPhone(phoneDigits), notes };
}

function formatPhone(d) {
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

async function getService(id, { requireActive = true } = {}) {
  const n = Number(id);
  const s = Number.isInteger(n) ? await one('SELECT * FROM services WHERE id = $1', [n]) : null;
  if (!s || (requireActive && !s.active)) throw new HttpError(400, 'Escolha um serviço válido.');
  return s;
}

async function assertSlotAvailable(date, time, mode, excludeBookingId = null) {
  if (!t.isValidDate(date) || !t.isValidTime(time)) throw new HttpError(400, 'Data ou horário inválido.');
  const [day] = await buildDays(date, date, { mode, excludeBookingId });
  const slot = day.slots.find((s) => s.time === time);
  if (!slot) throw new HttpError(400, 'Horário inválido.');

  if (slot.status === 'booked') throw new HttpError(409, SLOT_TAKEN);
  if (slot.status === 'past') {
    throw new HttpError(400, mode === 'public'
      ? `Agendamentos precisam de pelo menos ${cfg.minAdvanceMinutes / 60}h de antecedência.`
      : 'Esse horário já passou.');
  }
  if (mode === 'public') {
    if (day.status !== 'open' || slot.status !== 'free') throw new HttpError(409, 'Esse horário não está disponível.');
  }
  return slot;
}

async function getBooking(id) {
  const n = Number(id);
  const b = Number.isInteger(n) ? await one('SELECT * FROM bookings WHERE id = $1', [n]) : null;
  if (!b) throw new HttpError(404, 'Agendamento não encontrado.');
  return b;
}

async function insertBooking(f) {
  try {
    const now = nowIso();
    return await one(`
      INSERT INTO bookings (public_id, service_id, service_name, date, time, name, email, phone, notes, source, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
      RETURNING *
    `, [randomToken(12), f.service.id, f.service.name, f.date, f.time, f.name, f.email, f.phone, f.notes, f.source, now]);
  } catch (e) {
    // O índice único do banco é a garantia final contra dois cliques no mesmo horário
    if (isUniqueViolation(e)) throw new HttpError(409, SLOT_TAKEN);
    throw e;
  }
}

async function createBooking(input, { mode = 'public' } = {}) {
  const customer = validateCustomer(input);
  const service = await getService(input.serviceId, { requireActive: mode === 'public' });
  await assertSlotAvailable(input.date, input.time, mode);
  return insertBooking({ ...customer, service, date: input.date, time: input.time, source: mode === 'public' ? 'site' : 'admin' });
}

async function updateBooking(id, input) {
  const b = await getBooking(id);
  if (b.status !== 'confirmed') throw new HttpError(400, 'Esse agendamento está cancelado.');
  const customer = validateCustomer({ ...b, ...input });
  const service = input.serviceId ? await getService(input.serviceId, { requireActive: false }) : { id: b.service_id, name: b.service_name };
  const date = input.date || b.date;
  const time = input.time || b.time;
  const moved = date !== b.date || time !== b.time;
  if (moved) await assertSlotAvailable(date, time, 'admin', b.id);

  let after;
  try {
    after = await one(`
      UPDATE bookings SET service_id = $1, service_name = $2, date = $3, time = $4, name = $5, email = $6, phone = $7, notes = $8,
        sequence = sequence + 1, updated_at = $9 WHERE id = $10
      RETURNING *
    `, [service.id, service.name, date, time, customer.name, customer.email, customer.phone, customer.notes, nowIso(), b.id]);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Esse horário já está ocupado.');
    throw e;
  }
  return { before: b, after, moved };
}

async function cancelBooking(id) {
  const b = await getBooking(id);
  if (b.status !== 'confirmed') throw new HttpError(400, 'Esse agendamento já está cancelado.');
  return one("UPDATE bookings SET status = 'cancelled', sequence = sequence + 1, updated_at = $1 WHERE id = $2 RETURNING *", [nowIso(), b.id]);
}

module.exports = { HttpError, createBooking, updateBooking, cancelBooking, getBooking, getService };
