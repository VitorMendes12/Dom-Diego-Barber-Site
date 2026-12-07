const cfg = require('../config');
const t = require('./time');
const { query } = require('./db');

// Um fechamento cobre o dia inteiro quando não tem horário; senão cobre os horários que se sobrepõem.
function closureCovers(c, date, time) {
  if (date < c.start_date || date > c.end_date) return false;
  if (!c.start_time || !c.end_time) return true;
  if (time == null) return false;
  const s = t.toMin(time);
  const e = s + cfg.slotMinutes;
  return s < t.toMin(c.end_time) && e > t.toMin(c.start_time);
}

function fmt(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

// Horários de atendimento de um dia da semana, conforme cfg.schedule (respeita pausas).
function slotTimesFor(weekday) {
  const out = [];
  for (const [from, to] of cfg.schedule[weekday] || []) {
    for (let m = t.toMin(from); m + cfg.slotMinutes <= t.toMin(to); m += cfg.slotMinutes) out.push(fmt(m));
  }
  return out;
}

/**
 * Monta a agenda de um intervalo de datas.
 * mode 'public': aplica antecedência mínima, dias de funcionamento, fechamentos e limite de dias.
 * mode 'admin' : só considera horários já passados e conflitos; mostra tudo.
 */
async function buildDays(from, to, { mode = 'public', excludeBookingId = null } = {}) {
  const [bookings, closures] = await Promise.all([
    query("SELECT * FROM bookings WHERE status = 'confirmed' AND date BETWEEN $1 AND $2", [from, to]),
    query('SELECT * FROM closures WHERE start_date <= $1 AND end_date >= $2', [to, from]),
  ]);

  const byKey = new Map();
  for (const b of bookings) if (b.id !== excludeBookingId) byKey.set(`${b.date} ${b.time}`, b);

  const now = t.nowLocal();
  const minAdvance = mode === 'public' ? cfg.minAdvanceMinutes : 0;
  const lastDate = t.addDays(now.date, cfg.maxDaysAhead);

  const days = [];
  for (let d = from; d <= to; d = t.addDays(d, 1)) {
    const wd = t.weekday(d);
    const times = slotTimesFor(wd);
    const weekdayOpen = times.length > 0;
    const fullClosure = closures.find((c) => closureCovers(c, d, null)) || null;

    const slots = times.map((time) => {
      const booking = byKey.get(`${d} ${time}`) || null;
      const closure = closures.find((c) => closureCovers(c, d, time)) || null;
      const tooSoon = t.naiveMs(d, time) - now.ms < minAdvance * 60000;
      let status = 'free';
      if (booking) status = 'booked';
      else if (tooSoon) status = 'past';
      else if (closure) status = 'blocked';
      else if (!weekdayOpen) status = 'closed';
      return { time, end: t.endTime(time), status, booking, closure };
    });

    let status;
    if (!weekdayOpen) status = 'closed';
    else if (fullClosure) status = 'blocked';
    else if (mode === 'public' && (d > lastDate || d < now.date)) status = 'out_of_range';
    else status = slots.some((s) => s.status === 'free') ? 'open' : 'full';

    days.push({
      date: d,
      weekday: wd,
      status,
      fullClosure,
      freeCount: slots.filter((s) => s.status === 'free').length,
      slots,
    });
  }
  return days;
}

module.exports = { buildDays, closureCovers };
