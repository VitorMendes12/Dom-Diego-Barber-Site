// Geração de arquivos de calendário (.ics) e links do Google Agenda.
const cfg = require('../config');
const t = require('./time');

const UID_DOMAIN = 'barbearia-don-diego';

const icsDate = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function esc(s) {
  return String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/[;,]/g, (m) => '\\' + m);
}

// Quebra linhas em no máximo 75 bytes, como exige o padrão iCalendar.
function fold(line) {
  if (Buffer.byteLength(line) <= 75) return line;
  const parts = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const l = Buffer.byteLength(ch);
    const limit = parts.length ? 74 : 75;
    if (len + l > limit) { parts.push(cur); cur = ch; len = l; } else { cur += ch; len += l; }
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

function bookingTimes(b) {
  const start = t.zonedToUtc(b.date, b.time);
  const end = new Date(start.getTime() + cfg.slotMinutes * 60000);
  return { start, end };
}

function eventText(b, forOwner) {
  if (forOwner) {
    return {
      summary: `${b.service_name} - ${b.name}`,
      description: [
        `Cliente: ${b.name}`,
        `Telefone: ${b.phone}`,
        `E-mail: ${b.email}`,
        `Serviço: ${b.service_name}`,
        b.notes ? `Obs.: ${b.notes}` : '',
      ].filter(Boolean).join('\n'),
    };
  }
  return {
    summary: `${b.service_name} - ${cfg.shopName}`,
    description: [
      `Seu horário na ${cfg.shopName}.`,
      `Serviço: ${b.service_name}`,
      cfg.shopPhone ? `Contato: ${cfg.shopPhone}` : '',
    ].filter(Boolean).join('\n'),
  };
}

function eventLines(b, { forOwner = false, organizer = null, attendee = null, alarmMinutes = 60 } = {}) {
  const { start, end } = bookingTimes(b);
  const { summary, description } = eventText(b, forOwner);
  const cancelled = b.status === 'cancelled';
  const lines = [
    'BEGIN:VEVENT',
    `UID:${b.public_id}@${UID_DOMAIN}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SEQUENCE:${b.sequence}`,
    `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    `SUMMARY:${esc(cancelled ? `CANCELADO: ${summary}` : summary)}`,
    `DESCRIPTION:${esc(description)}`,
  ];
  if (cfg.shopAddress) lines.push(`LOCATION:${esc(cfg.shopAddress)}`);
  if (organizer) lines.push(`ORGANIZER;CN=${esc(cfg.shopName)}:mailto:${organizer}`);
  if (attendee) lines.push(`ATTENDEE;CN=${esc(attendee.name)};ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=FALSE:mailto:${attendee.email}`);
  if (!cancelled && alarmMinutes) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, `TRIGGER:-PT${alarmMinutes}M`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

function calendar(eventsLines, { method = 'PUBLISH', name = cfg.shopName, feed = false } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Barbearia Dom Diego//Agendamentos//PT-BR',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    `X-WR-CALNAME:${esc(name)}`,
    `X-WR-TIMEZONE:${cfg.timezone}`,
  ];
  if (feed) lines.push('REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M');
  for (const ev of eventsLines) lines.push(...ev);
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// .ics para o cliente baixar (iPhone, Outlook, Samsung etc.)
function customerIcs(b) {
  return calendar([eventLines(b)]);
}

// Convite enviado por e-mail (REQUEST cria/atualiza, CANCEL remove da agenda)
function inviteIcs(b, { forOwner, organizer, attendee }) {
  const method = b.status === 'cancelled' ? 'CANCEL' : 'REQUEST';
  return {
    method,
    content: calendar([eventLines(b, { forOwner, organizer, attendee, alarmMinutes: forOwner ? 15 : 60 })], { method }),
  };
}

// Feed de assinatura com todos os agendamentos (agenda do dono)
function ownerFeed(bookings) {
  return calendar(bookings.map((b) => eventLines(b, { forOwner: true, alarmMinutes: 15 })), {
    name: `${cfg.shopName} - Agendamentos`,
    feed: true,
  });
}

function googleCalendarLink(b) {
  const { start, end } = bookingTimes(b);
  const { summary, description } = eventText(b, false);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: `${icsDate(start)}/${icsDate(end)}`,
    details: description,
    ctz: cfg.timezone,
  });
  if (cfg.shopAddress) params.set('location', cfg.shopAddress);
  return `https://calendar.google.com/calendar/render?${params}`;
}

module.exports = { customerIcs, inviteIcs, ownerFeed, googleCalendarLink };
