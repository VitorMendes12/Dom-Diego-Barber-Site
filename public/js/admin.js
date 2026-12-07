(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const WD_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  const state = { config: null, services: [], date: null, tab: 'agenda' };

  // ---------- Utilitários ----------
  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null && c !== false) e.append(c);
    return e;
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error(data.error || 'Sessão expirada.'); }
    if (!res.ok) throw new Error(data.error || 'Erro de conexão.');
    return data;
  }

  let toastTimer;
  function toast(msg, isError = false) {
    document.querySelector('.toast')?.remove();
    const t = el('div', { class: `toast${isError ? ' error' : ''}`, role: 'status' }, msg);
    document.body.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 3500);
  }

  const pad = (n) => String(n).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const iso = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => iso(new Date(parse(s).getTime() + n * 86400000));
  const weekday = (s) => parse(s).getUTCDay();
  const br = (s) => s.split('-').reverse().join('/');
  const longDate = (s) => `${WD_LONG[weekday(s)]}, ${br(s)}`;
  const shortDate = (s) => `${WD_LONG[weekday(s)].slice(0, 3)} ${br(s).slice(0, 5)}`;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const todayLocal = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  };

  function slotTimes() {
    const c = state.config;
    const out = [];
    for (let m = toMin(c.openTime); m + c.slotMinutes <= toMin(c.closeTime); m += c.slotMinutes) out.push(fromMin(m));
    return out;
  }

  function whatsapp(phone) {
    let d = phone.replace(/\D/g, '');
    if (d.length <= 11) d = '55' + d;
    return `https://wa.me/${d}`;
  }

  function maskPhone(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  const closureLabel = (c) => {
    const days = c.start_date === c.end_date ? longDate(c.start_date) : `${br(c.start_date)} até ${br(c.end_date)}`;
    return c.start_time ? `${days}, das ${c.start_time} às ${c.end_time}` : `${days} (dia inteiro)`;
  };

  // ---------- Modal ----------
  function openModal(content) {
    const root = $('#modal-root');
    const backdrop = el('div', { class: 'modal-backdrop', onclick: (e) => { if (e.target === backdrop) closeModal(); } },
      el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, content));
    root.replaceChildren(backdrop);
    document.addEventListener('keydown', escClose);
    setTimeout(() => backdrop.querySelector('input, select, button')?.focus(), 30);
  }
  function closeModal() { $('#modal-root').replaceChildren(); document.removeEventListener('keydown', escClose); }
  function escClose(e) { if (e.key === 'Escape') closeModal(); }

  function confirmDialog({ title, text, confirmLabel = 'Confirmar', danger = false, notifyOption = false }) {
    return new Promise((resolve) => {
      const notify = el('input', { type: 'checkbox', checked: true });
      openModal([
        el('h3', {}, title),
        el('p', { class: 'hint', style: 'font-size:15px' }, text),
        notifyOption && el('label', { class: 'check-label', style: 'margin:12px 0' }, notify, 'Avisar o cliente por e-mail'),
        el('div', { class: 'foot' },
          el('button', { class: 'btn btn-ghost btn-sm', onclick: () => { closeModal(); resolve(null); } }, 'Voltar'),
          el('button', { class: `btn btn-sm ${danger ? 'btn-danger' : ''}`, onclick: () => { closeModal(); resolve({ notify: notify.checked }); } }, confirmLabel)),
      ]);
    });
  }

  // ---------- Modal de agendamento (criar / editar) ----------
  async function bookingModal({ booking = null, date = null, time = null } = {}) {
    const editing = !!booking;
    const svcSelect = el('select', { class: 'input', id: 'm-service', required: true },
      state.services.filter((s) => s.active || (booking && s.id === booking.service_id))
        .map((s) => el('option', { value: s.id, selected: booking ? s.id === booking.service_id : false }, s.name + (s.active ? '' : ' (inativo)'))),
      // serviço excluído: mantém a opção para não trocar o serviço sem querer ao editar
      booking && !state.services.some((s) => s.id === booking.service_id)
        && el('option', { value: booking.service_id, selected: true }, `${booking.service_name} (excluído)`));
    const dateInput = el('input', { class: 'input', type: 'date', id: 'm-date', value: booking?.date || date || state.date, required: true });
    const timeSelect = el('select', { class: 'input', id: 'm-time', required: true });
    const name = el('input', { class: 'input', id: 'm-name', value: booking?.name || '', maxlength: 80, required: true });
    const phone = el('input', { class: 'input', id: 'm-phone', type: 'tel', value: booking?.phone || '', required: true, oninput: (e) => { e.target.value = maskPhone(e.target.value); } });
    const email = el('input', { class: 'input', id: 'm-email', type: 'email', value: booking?.email || '', maxlength: 120, required: true });
    const notes = el('input', { class: 'input', id: 'm-notes', value: booking?.notes || '', maxlength: 500, placeholder: 'Opcional' });
    const notify = el('input', { type: 'checkbox', checked: true });
    const err = el('div', { class: 'alert alert-error', hidden: true });
    const saveBtn = el('button', { class: 'btn btn-sm', type: 'submit' }, editing ? 'Salvar alterações' : 'Agendar');

    async function loadTimes(selected) {
      timeSelect.replaceChildren(el('option', {}, 'Carregando...'));
      try {
        const q = new URLSearchParams({ date: dateInput.value });
        if (booking) q.set('exclude', booking.id);
        const slots = await api(`/api/admin/free-slots?${q}`);
        if (!slots.length) { timeSelect.replaceChildren(el('option', { value: '' }, 'Nenhum horário livre')); return; }
        timeSelect.replaceChildren(...slots.map((s) => el('option', { value: s.time, selected: s.time === selected },
          `${s.time} às ${s.end}${s.status === 'blocked' || s.status === 'closed' ? ' (agenda fechada)' : ''}`)));
      } catch (e) { timeSelect.replaceChildren(el('option', { value: '' }, e.message)); }
    }
    dateInput.addEventListener('change', () => loadTimes(null));

    const form = el('form', {
      onsubmit: async (ev) => {
        ev.preventDefault();
        err.hidden = true;
        if (!timeSelect.value) { err.textContent = 'Escolha um horário.'; err.hidden = false; return; }
        const body = {
          serviceId: Number(svcSelect.value), date: dateInput.value, time: timeSelect.value,
          name: name.value, phone: phone.value, email: email.value, notes: notes.value, notify: notify.checked,
        };
        saveBtn.disabled = true;
        try {
          if (editing) await api(`/api/admin/bookings/${booking.id}`, { method: 'PATCH', body });
          else await api('/api/admin/bookings', { method: 'POST', body });
          closeModal();
          toast(editing ? 'Agendamento atualizado.' : 'Agendamento criado.');
          refresh();
        } catch (e) { err.textContent = e.message; err.hidden = false; }
        finally { saveBtn.disabled = false; }
      },
    },
      el('h3', {}, editing ? 'Alterar agendamento' : 'Novo agendamento'),
      el('div', { class: 'field' }, el('label', { for: 'm-service' }, 'Serviço'), svcSelect),
      el('div', { class: 'row-2' },
        el('div', { class: 'field' }, el('label', { for: 'm-date' }, 'Data'), dateInput),
        el('div', { class: 'field' }, el('label', { for: 'm-time' }, 'Horário'), timeSelect)),
      el('div', { class: 'field' }, el('label', { for: 'm-name' }, 'Nome do cliente'), name),
      el('div', { class: 'row-2' },
        el('div', { class: 'field' }, el('label', { for: 'm-phone' }, 'Telefone'), phone),
        el('div', { class: 'field' }, el('label', { for: 'm-email' }, 'E-mail'), email)),
      el('div', { class: 'field' }, el('label', { for: 'm-notes' }, 'Observação'), notes),
      el('label', { class: 'check-label', style: 'margin-bottom:14px' }, notify, editing ? 'Avisar o cliente sobre a alteração por e-mail' : 'Enviar confirmação por e-mail ao cliente'),
      err,
      el('div', { class: 'foot' },
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: closeModal }, 'Fechar'),
        saveBtn));

    openModal(form);
    await loadTimes(booking?.time || time);
  }

  async function cancelBooking(b) {
    const ok = await confirmDialog({
      title: 'Cancelar agendamento?',
      text: `${b.name} · ${b.service_name} · ${longDate(b.date)} às ${b.time}. O horário fica livre para outros clientes.`,
      confirmLabel: 'Cancelar agendamento', danger: true, notifyOption: true,
    });
    if (!ok) return;
    try {
      await api(`/api/admin/bookings/${b.id}/cancel`, { method: 'POST', body: { notify: ok.notify } });
      toast('Agendamento cancelado.');
      refresh();
    } catch (e) { toast(e.message, true); }
  }

  // ---------- Aba: agenda do dia ----------
  async function loadSummary() {
    try {
      const s = await api('/api/admin/summary');
      const n = (c) => (c === 0 ? 'nenhum cliente' : `${c} ${c === 1 ? 'cliente' : 'clientes'}`);
      $('#st-today').textContent = n(s.todayCount);
      $('#st-tomorrow').textContent = n(s.tomorrowCount);
      $('#st-week').textContent = n(s.weekCount);
      $('#email-status').textContent = s.emailEnabled
        ? (s.ownerEmail ? `Ativo: os avisos vão para ${s.ownerEmail}.` : 'SMTP ativo, mas OWNER_EMAIL não foi definido.')
        : 'Desativado: o SMTP ainda não foi configurado no .env.';
    } catch { /* silencioso */ }
  }

  async function loadDay() {
    $('#day-input').value = state.date;
    $('#day-label').textContent = longDate(state.date);
    const list = $('#day-slots');
    list.replaceChildren(el('span', { class: 'spinner' }));
    let day;
    try { day = await api(`/api/admin/day?date=${state.date}`); } catch (e) { list.replaceChildren(el('p', { class: 'empty' }, e.message)); return; }

    const banner = $('#day-banner');
    banner.replaceChildren();
    if (day.fullClosure) {
      const c = day.fullClosure;
      banner.append(el('div', { class: 'banner banner-warn' },
        el('span', {}, `Agenda fechada${c.reason ? `: ${c.reason}` : ''} (${closureLabel(c)})`),
        el('button', { class: 'btn btn-ghost btn-sm', onclick: () => removeClosure(c) }, 'Reabrir')));
    } else if (!day.weekdayOpen) {
      banner.append(el('div', { class: 'banner banner-warn' }, el('span', {}, 'A barbearia não abre neste dia da semana. Clientes não podem agendar, mas você pode marcar manualmente.')));
    }

    list.replaceChildren(...day.slots.map((s) => slotRow(s)));
  }

  function slotRow(s) {
    const time = el('div', { class: 'time' }, s.time, el('small', {}, `até ${s.end}`));
    if (s.booking) {
      const b = s.booking;
      return el('div', { class: `slot-row booked ${s.status === 'past' ? 'past' : ''}` },
        time,
        el('div', {},
          el('div', { class: 'who' }, b.name, ' ', el('span', { class: 'pill pill-gold' }, b.service_name)),
          el('div', { class: 'sub' },
            el('a', { href: whatsapp(b.phone), target: '_blank', rel: 'noopener' }, b.phone),
            el('a', { href: `mailto:${b.email}` }, b.email),
            b.notes && el('span', {}, `Obs.: ${b.notes}`))),
        el('div', { class: 'actions' },
          el('a', { class: 'btn btn-ghost btn-sm', href: whatsapp(b.phone), target: '_blank', rel: 'noopener' }, 'WhatsApp'),
          el('button', { class: 'btn btn-ghost btn-sm', onclick: () => bookingModal({ booking: b }) }, 'Alterar'),
          el('button', { class: 'btn btn-danger btn-sm', onclick: () => cancelBooking(b) }, 'Cancelar')));
    }

    if (s.status === 'past') {
      return el('div', { class: 'slot-row past' }, time, el('div', { class: 'free' }, 'Horário passado'), el('div'));
    }

    if (s.status === 'blocked') {
      const c = s.closure;
      const single = c.start_date === c.end_date && c.start_time === s.time && c.end_time === s.end;
      return el('div', { class: 'slot-row blocked' }, time,
        el('div', {}, el('span', { class: 'pill pill-red' }, 'Fechado'), ' ', el('span', { class: 'free' }, c.reason || '')),
        el('div', { class: 'actions' },
          single
            ? el('button', { class: 'btn btn-ghost btn-sm', onclick: () => removeClosure(c, true) }, 'Liberar')
            : el('button', { class: 'btn btn-ghost btn-sm', onclick: () => switchTab('fechar') }, 'Ver fechamento'),
          el('button', { class: 'btn btn-ghost btn-sm', onclick: () => bookingModal({ date: state.date, time: s.time }) }, '+ Agendar')));
    }

    return el('div', { class: `slot-row ${s.status}` }, time,
      el('div', { class: 'free' }, s.status === 'closed' ? 'Fechado (dia sem expediente)' : 'Livre'),
      el('div', { class: 'actions' },
        el('button', { class: 'btn btn-ghost btn-sm', onclick: () => bookingModal({ date: state.date, time: s.time }) }, '+ Agendar'),
        s.status === 'free' && el('button', { class: 'btn btn-ghost btn-sm', onclick: () => blockSlot(s) }, 'Bloquear')));
  }

  async function blockSlot(s) {
    try {
      await api('/api/admin/closures', { method: 'POST', body: { start_date: state.date, end_date: state.date, start_time: s.time, end_time: s.end, reason: 'Bloqueado' } });
      toast(`Horário das ${s.time} bloqueado.`);
      loadDay();
    } catch (e) { toast(e.message, true); }
  }

  async function removeClosure(c, quiet = false) {
    if (!quiet) {
      const ok = await confirmDialog({ title: 'Reabrir agenda?', text: `Remover o fechamento: ${closureLabel(c)}. Os clientes voltarão a ver esses horários.`, confirmLabel: 'Reabrir' });
      if (!ok) return;
    }
    try {
      await api(`/api/admin/closures/${c.id}`, { method: 'DELETE' });
      toast('Agenda reaberta.');
      refresh();
    } catch (e) { toast(e.message, true); }
  }

  // ---------- Aba: lista ----------
  let listTimer;
  async function loadList() {
    const q = new URLSearchParams({ q: $('#f-q').value, from: $('#f-from').value, to: $('#f-to').value, status: $('#f-status').value });
    const list = $('#booking-list');
    try {
      const rows = await api(`/api/admin/bookings?${q}`);
      if (!rows.length) { list.replaceChildren(el('p', { class: 'empty' }, 'Nenhum agendamento encontrado.')); return; }
      list.replaceChildren(...rows.map((b) => el('div', { class: `b-card ${b.status}` },
        el('div', { class: 'when' }, `${br(b.date).slice(0, 5)} · ${b.time}`, el('small', {}, WD_LONG[weekday(b.date)])),
        el('div', {},
          el('div', { class: 'who' }, b.name, ' ',
            el('span', { class: 'pill pill-gold' }, b.service_name), ' ',
            b.status === 'cancelled' && el('span', { class: 'pill pill-red' }, 'cancelado'),
            b.source === 'admin' && el('span', { class: 'pill' }, 'marcado por você')),
          el('div', { class: 'sub' },
            el('a', { href: whatsapp(b.phone), target: '_blank', rel: 'noopener' }, b.phone),
            el('a', { href: `mailto:${b.email}` }, b.email))),
        b.status === 'confirmed'
          ? el('div', { class: 'actions' },
            el('button', { class: 'btn btn-ghost btn-sm', onclick: () => bookingModal({ booking: b }) }, 'Alterar'),
            el('button', { class: 'btn btn-danger btn-sm', onclick: () => cancelBooking(b) }, 'Cancelar'))
          : el('div'))));
    } catch (e) { list.replaceChildren(el('p', { class: 'empty' }, e.message)); }
  }

  // ---------- Aba: fechar agenda ----------
  let closureMode = 'days';
  function setupClosureForm() {
    const times = slotTimes();
    const ends = times.map((t) => fromMin(toMin(t) + state.config.slotMinutes));
    $('#c-st').replaceChildren(...times.map((t) => el('option', { value: t }, t)));
    $('#c-et').replaceChildren(...ends.map((t, i) => el('option', { value: t, selected: i === ends.length - 1 }, t)));
    $$('#closure-form .seg button').forEach((b) => b.addEventListener('click', () => {
      closureMode = b.dataset.mode;
      $$('#closure-form .seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('#c-hours').hidden = closureMode !== 'hours';
    }));
    $('#c-start').addEventListener('change', () => { if (!$('#c-end').value || $('#c-end').value < $('#c-start').value) $('#c-end').value = $('#c-start').value; });

    $('#closure-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const body = { start_date: $('#c-start').value, end_date: $('#c-end').value || $('#c-start').value, reason: $('#c-reason').value };
      if (closureMode === 'hours') { body.start_time = $('#c-st').value; body.end_time = $('#c-et').value; }
      try {
        const { affected } = await api('/api/admin/closures', { method: 'POST', body });
        toast('Agenda fechada.');
        $('#c-reason').value = '';
        renderAffected(affected);
        loadClosures();
        loadSummary();
      } catch (e) { toast(e.message, true); }
    });
  }

  function renderAffected(list) {
    const box = $('#closure-affected');
    if (!list.length) { box.replaceChildren(); return; }
    box.replaceChildren(el('div', { class: 'box box-attention' },
      el('h3', {}, `Atenção: ${list.length} cliente(s) já marcado(s) nesse período`),
      el('p', { class: 'hint', style: 'margin-top:0' }, 'Remarque ou cancele cada um (o cliente pode ser avisado por e-mail):'),
      ...list.map((b) => el('div', { class: 'closure-item' },
        el('div', {}, el('div', {}, `${shortDate(b.date)} ${b.time} · ${b.name}`), el('div', { class: 'r' }, `${b.service_name} · ${b.phone}`)),
        el('div', { style: 'display:flex;gap:6px' },
          el('button', { class: 'btn btn-ghost btn-sm', onclick: () => bookingModal({ booking: b }) }, 'Remarcar'),
          el('button', { class: 'btn btn-danger btn-sm', onclick: async () => { await cancelBooking(b); } }, 'Cancelar'))))));
  }

  async function loadClosures() {
    const box = $('#closure-list');
    try {
      const rows = await api('/api/admin/closures');
      if (!rows.length) { box.replaceChildren(el('p', { class: 'empty' }, 'Nenhum fechamento programado. A agenda está aberta.')); return; }
      box.replaceChildren(...rows.map((c) => el('div', { class: 'closure-item' },
        el('div', {}, el('div', {}, closureLabel(c)), c.reason && el('div', { class: 'r' }, c.reason)),
        el('button', { class: 'btn btn-ghost btn-sm', onclick: () => removeClosure(c) }, 'Reabrir'))));
    } catch (e) { box.replaceChildren(el('p', { class: 'empty' }, e.message)); }
  }

  // ---------- Aba: serviços ----------
  async function loadServices() {
    state.services = await api('/api/admin/services');
    renderServices();
  }

  // Aceita "45", "45,00", "45.50" ou "1.234,56". Retorna centavos, null (vazio) ou NaN (inválido).
  function parsePrice(v) {
    let raw = String(v).trim().replace(/^R\$\s*/i, '');
    if (raw === '') return null;
    raw = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
  }

  async function deleteService(s) {
    const ok = await confirmDialog({
      title: 'Excluir serviço?',
      text: `“${s.name}” deixa de aparecer no site e no painel. Agendamentos já feitos com esse serviço continuam valendo.`,
      confirmLabel: 'Excluir', danger: true,
    });
    if (!ok) return;
    try { await api(`/api/admin/services/${s.id}`, { method: 'DELETE' }); toast('Serviço excluído.'); loadServices(); }
    catch (e) { toast(e.message, true); }
  }

  function renderServices() {
    const box = $('#service-list');
    if (!state.services.length) { box.replaceChildren(el('p', { class: 'empty' }, 'Nenhum serviço cadastrado. Clique em “+ Novo serviço”.')); return; }
    box.replaceChildren(...state.services.map((s) => {
      const name = el('input', { class: 'input', value: s.name, 'aria-label': 'Nome' });
      const desc = el('input', { class: 'input', value: s.description || '', placeholder: 'Descrição', 'aria-label': 'Descrição' });
      const price = el('input', { class: 'input', value: s.price_cents == null ? '' : (s.price_cents / 100).toFixed(2).replace('.', ','), placeholder: 'R$', inputmode: 'decimal', 'aria-label': 'Preço' });
      const active = el('input', { type: 'checkbox', checked: !!s.active });
      return el('div', { class: 'svc-row' },
        name, el('div', { class: 'desc' }, desc), price,
        el('label', { class: 'check-label' }, active, 'Ativo'),
        el('div', { class: 'svc-actions' },
          el('button', {
            class: 'btn btn-ghost btn-sm', onclick: async () => {
              const cents = parsePrice(price.value);
              if (Number.isNaN(cents)) return toast('Preço inválido. Use por exemplo 45,00.', true);
              const body = { name: name.value, description: desc.value, active: active.checked, price_cents: cents };
              try { await api(`/api/admin/services/${s.id}`, { method: 'PATCH', body }); toast('Serviço salvo.'); loadServices(); } catch (e) { toast(e.message, true); }
            },
          }, 'Salvar'),
          el('button', { class: 'btn btn-danger btn-sm', 'aria-label': `Excluir ${s.name}`, onclick: () => deleteService(s) }, 'Excluir')));
    }));
  }

  function newService() {
    const name = el('input', { class: 'input', id: 's-name', maxlength: 60, required: true, placeholder: 'Ex.: Corte infantil' });
    const desc = el('input', { class: 'input', id: 's-desc', maxlength: 200, placeholder: 'Opcional' });
    const price = el('input', { class: 'input', id: 's-price', inputmode: 'decimal', placeholder: 'Ex.: 45,00 (opcional)' });
    const active = el('input', { type: 'checkbox', checked: true });
    const err = el('div', { class: 'alert alert-error', hidden: true });
    openModal(el('form', {
      onsubmit: async (ev) => {
        ev.preventDefault();
        err.hidden = true;
        const cents = parsePrice(price.value);
        if (!name.value.trim()) { err.textContent = 'Informe o nome do serviço.'; err.hidden = false; return; }
        if (Number.isNaN(cents)) { err.textContent = 'Preço inválido. Use por exemplo 45,00.'; err.hidden = false; return; }
        try {
          await api('/api/admin/services', { method: 'POST', body: { name: name.value, description: desc.value, price_cents: cents, active: active.checked } });
          closeModal();
          toast('Serviço adicionado.');
          loadServices();
        } catch (e) { err.textContent = e.message; err.hidden = false; }
      },
    },
      el('h3', {}, 'Novo serviço'),
      el('div', { class: 'field' }, el('label', { for: 's-name' }, 'Nome'), name),
      el('div', { class: 'field' }, el('label', { for: 's-desc' }, 'Descrição'), desc),
      el('div', { class: 'field' }, el('label', { for: 's-price' }, 'Preço (R$)'), price),
      el('label', { class: 'check-label', style: 'margin-bottom:14px' }, active, 'Já mostrar no site'),
      err,
      el('div', { class: 'foot' },
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: closeModal }, 'Fechar'),
        el('button', { class: 'btn btn-sm', type: 'submit' }, 'Adicionar'))));
  }

  // ---------- Aba: calendário ----------
  function setCalendar(links) {
    $('#cal-url').value = links.https;
    $('#cal-webcal').href = links.webcal;
  }
  async function loadCalendar() {
    try { setCalendar(await api('/api/admin/calendar')); } catch (e) { toast(e.message, true); }
  }

  // ---------- Navegação ----------
  function switchTab(tab) {
    state.tab = tab;
    $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    refresh();
  }

  function refresh() {
    loadSummary();
    if (state.tab === 'agenda') loadDay();
    if (state.tab === 'lista') loadList();
    if (state.tab === 'fechar') loadClosures();
    if (state.tab === 'servicos') loadServices();
    if (state.tab === 'calendario') loadCalendar();
  }

  function setDate(d) { state.date = d; loadDay(); }

  // ---------- Login ----------
  function showLogin() {
    $('#app-view').hidden = true;
    $('#login-view').hidden = false;
    $('#login-pass').focus();
  }

  let appBound = false;
  async function showApp() {
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;
    if (!appBound) {
      appBound = true;
      state.config = await api('/api/config');
      state.date = todayLocal();
      $('#f-from').value = state.date;
      $('#c-start').value = state.date;
      $('#c-end').value = state.date;
      setupClosureForm();
      $$('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
      $('#day-prev').addEventListener('click', () => setDate(addDays(state.date, -1)));
      $('#day-next').addEventListener('click', () => setDate(addDays(state.date, 1)));
      $('#day-today').addEventListener('click', () => setDate(todayLocal()));
      $('#day-input').addEventListener('change', (e) => e.target.value && setDate(e.target.value));
      $('#new-booking-btn').addEventListener('click', () => bookingModal({ date: todayLocal() }));
      $('#new-service-btn').addEventListener('click', newService);
      ['#f-from', '#f-to', '#f-status'].forEach((s) => $(s).addEventListener('change', loadList));
      $('#f-q').addEventListener('input', () => { clearTimeout(listTimer); listTimer = setTimeout(loadList, 250); });
      $('#cal-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText($('#cal-url').value); toast('Link copiado.'); }
        catch { $('#cal-url').select(); toast('Selecione e copie o link.'); }
      });
      $('#cal-regen').addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Gerar novo link?', text: 'O link antigo para de funcionar. Você vai precisar assinar a agenda de novo no celular.', confirmLabel: 'Gerar novo link', danger: true });
        if (!ok) return;
        try { setCalendar(await api('/api/admin/calendar/regenerate', { method: 'POST' })); toast('Novo link gerado.'); } catch (e) { toast(e.message, true); }
      });
      $('#logout-btn').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST' }).catch(() => {}); location.reload(); });
      // Atualiza a agenda a cada minuto para ver novos clientes.
      // Nunca atualiza onde há campos para preencher (serviços, fechar agenda, calendário), nem enquanto
      // a pessoa digita ou tem uma janela aberta: atualizar ali apagaria o que ainda não foi salvo.
      setInterval(() => {
        if (document.hidden || $('#modal-root').children.length) return;
        if (state.tab !== 'agenda' && state.tab !== 'lista') return;
        const a = document.activeElement;
        if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('main')) return;
        refresh();
      }, 60000);
    }
    await loadServices().catch(() => {});
    refresh();
  }

  $('#login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#login-error');
    err.hidden = true;
    try {
      await api('/api/admin/login', { method: 'POST', body: { password: $('#login-pass').value } });
      $('#login-pass').value = '';
      showApp();
    } catch (e) { err.textContent = e.message; err.hidden = false; }
  });

  api('/api/admin/me').then((r) => (r.loggedIn ? showApp() : showLogin())).catch(showLogin);
})();
