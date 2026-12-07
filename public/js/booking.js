(() => {
  const $ = (s) => document.querySelector(s);
  const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const WD_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  const state = { config: null, service: null, date: null, time: null, days: [], next: null };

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
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || 'Sem conexão. Tente de novo.'); err.status = res.status; throw err; }
    return data;
  }

  const price = (cents) => cents == null ? '' : (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
  const shortDate = (s) => { const p = parseDate(s); return `${WD_LONG[p.wd]}, ${p.d} de ${MO[p.m - 1]}`; };

  // ---------- Vitrine: foto e próxima vaga ----------
  async function loadPhotos() {
    try {
      // Lista do servidor; se vier vazia (ex.: na Vercel), usa a lista estática public/img/fotos.json
      let photos = await api('/api/photos').catch(() => null);
      if (!photos || (!photos.hero && !photos.gallery?.length)) photos = await api('/img/fotos.json');
      const { hero, logo, gallery } = photos;
      if (hero) $('#glass-photo').style.backgroundImage = `url("${hero}")`;
      if (logo) {
        const img = el('img', { src: logo, alt: 'Barbearia Dom Diego, desde 2019', class: 'logo', width: 900, height: 400, decoding: 'async' });
        img.addEventListener('load', () => $('#footer-name').replaceChildren(img), { once: true });
      }
      if (gallery.length) {
        $('#galeria').replaceChildren(...gallery.map((src, i) =>
          el('figure', {}, el('img', { src, alt: '', loading: i > 1 ? 'lazy' : 'eager', decoding: 'async' }))));
        $('#fotos').hidden = false;
      }
    } catch { /* sem fotos: vidro escuro */ }
  }

  function nextLabel(n) {
    if (n.today) return `Hoje, ${n.time}`;
    if (n.tomorrow) return `Amanhã, ${n.time}`;
    const p = parseDate(n.date);
    return `${WD_LONG[p.wd][0].toUpperCase()}${WD_LONG[p.wd].slice(1)}, ${p.d}/${String(p.m).padStart(2, '0')}, ${n.time}`;
  }

  async function loadNext() {
    const link = $('#next-slot');
    try {
      state.next = await api('/api/next-slot');
      if (!state.next) {
        link.replaceWith(el('span', { class: 'sem' }, 'Agenda cheia por enquanto'));
        $('#cta-next').textContent = 'Ver a agenda';
        return;
      }
      link.textContent = nextLabel(state.next);
      $('#cta-next').textContent = state.next.today ? `Marcar hoje às ${state.next.time}` : 'Marcar esse horário';
    } catch {
      link.textContent = 'Ver horários livres';
    }
  }

  async function goToNext(ev) {
    if (!state.next) return;
    ev.preventDefault();
    await selectDate(state.next.date, state.next.time);
    $('#agendar').scrollIntoView({ behavior: 'smooth' });
    const target = state.service ? $('#f-name') : $('#service-options .choice');
    setTimeout(() => target?.focus({ preventScroll: true }), 500);
  }

  // ---------- Serviços ----------
  function renderServices() {
    const list = $('#services-list');
    const opts = $('#service-options');
    list.replaceChildren(...state.config.services.map((s) => el('li', {},
      el('div', { class: 'topo' },
        el('span', { class: 'nome' }, s.name),
        s.price_cents != null && el('span', { class: 'pontos', 'aria-hidden': 'true' }),
        s.price_cents != null && el('span', { class: 'valor' }, price(s.price_cents))),
      s.description && el('p', { class: 'desc' }, s.description))));

    opts.replaceChildren(...state.config.services.map((s) => el('button', {
      type: 'button', class: 'choice', 'aria-pressed': 'false', 'data-id': s.id,
      onclick: () => selectService(s),
    }, el('span', { class: 't' }, s.name), s.price_cents != null && el('span', { class: 's' }, price(s.price_cents)))));
  }

  function selectService(s) {
    state.service = s;
    document.querySelectorAll('#service-options .choice').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.id) === s.id)));
    updateResumo();
  }

  // ---------- Dias ----------
  async function loadDays() {
    state.days = await api('/api/days');
    renderDays();
  }

  function renderDays() {
    $('#day-strip').replaceChildren(...state.days.filter((d) => d.status !== 'out_of_range').map((d) => {
      const p = parseDate(d.date);
      const open = d.status === 'open';
      const tag = open ? `${d.freeCount} ${d.freeCount === 1 ? 'vaga' : 'vagas'}` : d.status === 'full' ? 'lotado' : 'fechado';
      return el('button', {
        type: 'button', class: 'day', disabled: !open, 'aria-pressed': String(state.date === d.date),
        'aria-label': `${shortDate(d.date)}, ${tag}`, onclick: () => selectDate(d.date),
      },
        el('div', { class: 'wd' }, WD[p.wd]),
        el('div', { class: 'dn' }, String(p.d)),
        el('div', { class: 'mo' }, MO[p.m - 1]),
        el('div', { class: 'tag' }, tag));
    }));
  }

  async function selectDate(date, time = null) {
    state.date = date;
    state.time = null;
    renderDays();
    await loadSlots(time);
    updateResumo();
  }

  // ---------- Horários: ocupado aparece como vaga reservada ----------
  async function loadSlots(preselect = null) {
    const grid = $('#slot-grid');
    const hint = $('#slot-hint');
    grid.replaceChildren(el('span', { class: 'spinner', role: 'status', 'aria-label': 'Carregando horários' }));
    hint.textContent = '';
    try {
      const data = await api(`/api/availability?date=${state.date}`);
      const free = data.slots.filter((s) => s.available);
      if (!free.length) { grid.replaceChildren(); hint.textContent = 'Nenhum horário livre neste dia. Escolha outro dia.'; return; }
      if (preselect && free.some((s) => s.time === preselect)) state.time = preselect;
      grid.replaceChildren(...data.slots.map((s) => el('button', {
        type: 'button', class: 'slot', disabled: !s.available, 'aria-pressed': String(state.time === s.time),
        'aria-label': s.available ? `${s.time} às ${s.end}` : `${s.time}, reservado`,
        'data-time': s.time, onclick: () => selectTime(s.time),
      }, s.time, !s.available && el('small', {}, 'reservado'))));
      hint.textContent = `Atendimento de 40 minutos. ${free.length} ${free.length === 1 ? 'horário livre' : 'horários livres'} neste dia.`;
    } catch (e) {
      grid.replaceChildren();
      hint.textContent = e.message;
    }
  }

  function selectTime(time) {
    state.time = time;
    document.querySelectorAll('#slot-grid .slot').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.time === time)));
    updateResumo();
  }

  // ---------- Resumo em uma frase ----------
  function updateResumo() {
    const r = $('#resumo');
    const parts = [];
    if (state.service) parts.push(state.service.name);
    if (state.date) parts.push(shortDate(state.date));
    if (state.time) parts.push(`às ${state.time}`);
    const missing = [!state.service && 'o serviço', !state.date && 'o dia', !state.time && 'o horário'].filter(Boolean);
    r.replaceChildren(
      parts.length ? parts.join(', ') + (missing.length ? '' : '.') : '',
      missing.length ? el('span', { class: 'falta' }, `${parts.length ? ' ' : ''}Falta escolher ${missing.join(', ').replace(/, ([^,]*)$/, ' e $1')}.`) : '');
  }

  // ---------- Formulário ----------
  function maskPhone(v) {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function showError(msg) { const b = $('#form-error'); b.textContent = msg; b.hidden = !msg; }

  async function submit(ev) {
    ev.preventDefault();
    showError('');
    const name = $('#f-name').value.trim();
    const email = $('#f-email').value.trim();
    const phone = $('#f-phone').value.trim();
    if (!state.service) return showError('Escolha o serviço no passo 1.');
    if (!state.date || !state.time) return showError('Escolha o dia e o horário nos passos 2 e 3.');
    if (name.length < 2) return showError('Escreva seu nome.');
    if (phone.replace(/\D/g, '').length < 10) return showError('Escreva o telefone com DDD, por exemplo (11) 99999-9999.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showError('Confira o e-mail: ele precisa ter @ e um domínio, como voce@email.com.');

    const btn = $('#submit-btn');
    btn.disabled = true;
    btn.replaceChildren(el('span', { class: 'spinner' }), 'Confirmando');
    try {
      const data = await api('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ serviceId: state.service.id, date: state.date, time: state.time, name, email, phone }),
      });
      showSuccess(data);
    } catch (e) {
      showError(e.status === 409 ? 'Alguém acabou de marcar esse horário. Escolha outro, a lista já foi atualizada.' : e.message);
      if (e.status === 409 || e.status === 400) { state.time = null; loadSlots(); loadDays(); loadNext(); updateResumo(); }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirmar horário';
    }
  }

  function showSuccess({ booking, links, emailSent }) {
    $('#booking-flow').hidden = true;
    const box = $('#booking-success');
    box.hidden = false;
    $('#success-when').textContent = `${booking.service}, ${shortDate(booking.date)}, das ${booking.time} às ${booking.end}.`;
    $('#success-msg').textContent = emailSent
      ? `A confirmação foi para ${booking.email}. Salve o horário na agenda do celular para receber o lembrete:`
      : 'Salve o horário na agenda do celular para receber o lembrete:';
    $('#btn-google').href = links.google;
    $('#btn-ics').href = links.ics;
    box.focus({ preventScroll: true });
    $('#agendar').scrollIntoView({ behavior: 'smooth' });
    loadNext();
  }

  function reset() {
    state.service = null; state.date = null; state.time = null;
    $('#step-form').reset();
    document.querySelectorAll('#service-options .choice').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('#slot-grid').replaceChildren();
    $('#slot-hint').textContent = 'Escolha um dia para ver os horários.';
    $('#booking-success').hidden = true;
    $('#booking-flow').hidden = false;
    updateResumo();
    loadDays();
  }

  // ---------- Rodapé: endereço com mapa e WhatsApp ----------
  const onlyDigits = (s) => String(s || '').replace(/\D/g, '');
  function formatBR(s) {
    let d = onlyDigits(s);
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return String(s);
  }

  function renderFooter({ shopAddress, shopPhone, shopWhatsapp }) {
    if (shopAddress) {
      const q = encodeURIComponent(shopAddress);
      $('#shop-address').textContent = shopAddress;
      $('#shop-route').href = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
      $('#shop-map').src = `https://www.google.com/maps?q=${q}&output=embed&hl=pt-BR`;
      $('#card-address').hidden = false;
      $('#card-map').hidden = false;
    }
    // O contato é só o WhatsApp: usa o número do WhatsApp ou, se não houver, o telefone
    const number = shopWhatsapp || shopPhone;
    const digits = onlyDigits(number);
    if (digits) {
      const link = $('#shop-phone');
      link.href = `https://wa.me/${digits.length <= 11 ? '55' + digits : digits}`;
      link.setAttribute('aria-label', `Conversar no WhatsApp: ${formatBR(number)}`);
      $('#shop-phone-text').textContent = formatBR(number);
      $('#card-phone').hidden = false;
    }
  }

  async function init() {
    $('#year').textContent = new Date().getFullYear();
    $('#f-phone').addEventListener('input', (e) => { e.target.value = maskPhone(e.target.value); });
    $('#step-form').addEventListener('submit', submit);
    $('#btn-again').addEventListener('click', reset);
    $('#next-slot').addEventListener('click', goToNext);
    $('#cta-next').addEventListener('click', goToNext);
    loadPhotos();
    loadNext();
    try {
      state.config = await api('/api/config');
      renderFooter(state.config);
      renderServices();
      updateResumo();
      await loadDays();
    } catch {
      $('#services-list').replaceChildren(el('li', {}, el('p', { class: 'desc' }, 'Os serviços não carregaram. Atualize a página.')));
      $('#service-options').replaceChildren(el('p', { class: 'alert alert-error' }, 'A agenda não carregou. Atualize a página; se continuar, chame a barbearia no WhatsApp.'));
    }
  }

  init();
})();
