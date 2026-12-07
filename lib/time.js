// Utilitários de data/hora. Datas são 'YYYY-MM-DD' e horas 'HH:MM', sempre no fuso da barbearia.
const cfg = require('../config');

const pad = (n) => String(n).padStart(2, '0');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// Milissegundos "ingênuos": trata a data/hora local como se fosse UTC, útil para comparar e somar.
function naiveMs(date, time = '00:00') {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return Date.UTC(y, mo - 1, d, h, mi);
}

function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  return new Date(naiveMs(s)).toISOString().slice(0, 10) === s;
}

function isValidTime(s) {
  return typeof s === 'string' && TIME_RE.test(s);
}

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: cfg.timezone, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function partsInTz(d) {
  const o = {};
  for (const p of fmt.formatToParts(d)) o[p.type] = p.value;
  return o;
}

function nowLocal() {
  const o = partsInTz(new Date());
  const date = `${o.year}-${o.month}-${o.day}`;
  const time = `${o.hour}:${o.minute}`;
  return { date, time, ms: naiveMs(date, time) };
}

function tzOffsetMs(d) {
  const o = partsInTz(d);
  const asUtc = Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

// Converte data/hora local da barbearia em um Date (instante real, UTC).
function zonedToUtc(date, time) {
  const guess = naiveMs(date, time);
  const first = guess - tzOffsetMs(new Date(guess));
  return new Date(guess - tzOffsetMs(new Date(first)));
}

const weekday = (date) => new Date(naiveMs(date)).getUTCDay();
const addDays = (date, n) => new Date(naiveMs(date) + n * 86400000).toISOString().slice(0, 10);

function slotTimes() {
  const out = [];
  const close = toMin(cfg.closeTime);
  for (let m = toMin(cfg.openTime); m + cfg.slotMinutes <= close; m += cfg.slotMinutes) out.push(fromMin(m));
  return out;
}

const endTime = (t) => fromMin(toMin(t) + cfg.slotMinutes);

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
function formatDatePt(date) {
  const [y, m, d] = date.split('-');
  return `${WEEKDAYS[weekday(date)]}, ${d}/${m}/${y}`;
}

module.exports = {
  pad, naiveMs, isValidDate, isValidTime, toMin, fromMin, nowLocal,
  zonedToUtc, weekday, addDays, slotTimes, endTime, formatDatePt,
};
