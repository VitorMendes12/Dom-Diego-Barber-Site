// Envio de e-mails com convite de calendário anexado.
// Se o SMTP não estiver configurado no .env, os e-mails são apenas registrados no console.
const nodemailer = require('nodemailer');
const cfg = require('../config');
const t = require('./time');
const { inviteIcs, googleCalendarLink } = require('./ics');

const env = process.env;
let transporter = null;
if (env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    // limites de tempo: um e-mail que não sai nunca pode travar o agendamento
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });
}

const fromAddress = () => env.SMTP_FROM || env.SMTP_USER || '';
const fromEmail = () => (fromAddress().match(/<([^>]+)>/) || [null, fromAddress()])[1];
const ownerEmail = () => env.OWNER_EMAIL || '';
const ownerInvites = () => env.OWNER_CALENDAR_INVITES !== 'false';

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(title, bodyHtml) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#0a0a0a">
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#0a0a0a;color:#ffffff;padding:18px 24px;border-radius:10px 10px 0 0;font-size:18px;font-weight:bold;letter-spacing:.5px">${escHtml(cfg.shopName)}</div>
    <div style="background:#fff;padding:24px;border-radius:0 0 10px 10px">
      <h2 style="margin:0 0 16px;font-size:20px">${escHtml(title)}</h2>
      ${bodyHtml}
    </div>
  </div></body></html>`;
}

function detailsTable(b) {
  const rows = [
    ['Serviço', b.service_name],
    ['Data', t.formatDatePt(b.date)],
    ['Horário', `${b.time} às ${t.endTime(b.time)}`],
  ];
  if (cfg.shopAddress) rows.push(['Endereço', cfg.shopAddress]);
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 16px">${rows.map(([k, v]) =>
    `<tr><td style="padding:6px 0;color:#52525b;width:90px">${k}</td><td style="padding:6px 0;font-weight:bold">${escHtml(v)}</td></tr>`).join('')}</table>`;
}

function ownerTable(b) {
  const rows = [['Cliente', b.name], ['Telefone', b.phone], ['E-mail', b.email], ['Serviço', b.service_name],
    ['Data', t.formatDatePt(b.date)], ['Horário', `${b.time} às ${t.endTime(b.time)}`]];
  if (b.notes) rows.push(['Obs.', b.notes]);
  return `<table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) =>
    `<tr><td style="padding:6px 0;color:#52525b;width:90px">${k}</td><td style="padding:6px 0;font-weight:bold">${escHtml(v)}</td></tr>`).join('')}</table>`;
}

async function send({ to, subject, html, ics }) {
  if (!to) return;
  if (!transporter) {
    console.log(`[e-mail não enviado: SMTP não configurado] Para: ${to} | ${subject}`);
    return;
  }
  try {
    await transporter.sendMail({
      from: fromAddress(),
      to,
      subject,
      html,
      icalEvent: ics ? { method: ics.method, filename: 'agendamento.ics', content: ics.content } : undefined,
    });
  } catch (e) {
    console.error(`Falha ao enviar e-mail para ${to}:`, e.message);
  }
}

function toCustomer(b, kind) {
  const titles = {
    created: 'Seu horário está confirmado!',
    updated: 'Seu horário foi alterado',
    cancelled: 'Seu horário foi cancelado',
  };
  let body;
  if (kind === 'cancelled') {
    body = `<p>Olá, ${escHtml(b.name.split(' ')[0])}. O agendamento abaixo foi cancelado:</p>${detailsTable(b)}
      <p>Se quiser, é só agendar um novo horário pelo nosso site.</p>`;
  } else {
    body = `<p>Olá, ${escHtml(b.name.split(' ')[0])}! ${kind === 'updated' ? 'Atualizamos o seu horário. Confira os novos dados:' : 'Te esperamos aqui:'}</p>
      ${detailsTable(b)}
      <p>O convite em anexo adiciona o horário na sua agenda. Se preferir o Google Agenda:</p>
      <p><a href="${googleCalendarLink(b)}" style="display:inline-block;background:#0a0a0a;color:#ffffff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Adicionar ao Google Agenda</a></p>
      ${cfg.shopPhone ? `<p style="color:#52525b;font-size:13px">Precisa remarcar? Fale com a gente: ${escHtml(cfg.shopPhone)}</p>` : ''}`;
  }
  return send({
    to: b.email,
    subject: `${titles[kind]} - ${cfg.shopName}`,
    html: layout(titles[kind], body),
    ics: inviteIcs(b, { forOwner: false, organizer: fromEmail(), attendee: { name: b.name, email: b.email } }),
  });
}

function toOwner(b, kind) {
  const titles = { created: 'Novo agendamento', updated: 'Agendamento alterado', cancelled: 'Agendamento cancelado' };
  return send({
    to: ownerEmail(),
    subject: `${titles[kind]}: ${b.name} - ${b.date.split('-').reverse().join('/')} ${b.time}`,
    html: layout(titles[kind], ownerTable(b)),
    ics: ownerInvites() ? inviteIcs(b, { forOwner: true, organizer: fromEmail(), attendee: { name: cfg.shopName, email: ownerEmail() } }) : null,
  });
}

// kind: 'created' | 'updated' | 'cancelled'
function notify(b, kind, { customer = true, owner = true } = {}) {
  const jobs = [];
  if (customer) jobs.push(toCustomer(b, kind));
  if (owner) jobs.push(toOwner(b, kind));
  return Promise.all(jobs);
}

module.exports = { notify, emailEnabled: () => !!transporter, ownerEmail };
