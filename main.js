// Page language: script messages in English or Spanish
const ES = document.documentElement.lang === 'es', L = (en, es) => ES ? es : en;

// Mobile menu
const btn = document.querySelector('.menu-btn'), nav = document.querySelector('.nav');
btn.addEventListener('click', () => {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', open); btn.setAttribute('aria-label', open ? L('Close menu', 'Cerrar menú') : L('Open menu', 'Abrir menú'));
  nav.classList.toggle('open', open);
  nav.style.top = open ? document.querySelector('.site-header').getBoundingClientRect().bottom + 'px' : '';  // clears the language bar
  document.body.style.overflow = open ? 'hidden' : '';
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && nav.classList.contains('open')) { btn.click(); btn.focus(); } });
document.getElementById('yr').textContent = new Date().getFullYear();

// Services dropdown (click/tap; hover handled in CSS on desktop)
const subBtn = document.querySelector('.sub-btn');
subBtn.addEventListener('click', ev => { ev.stopPropagation(); subBtn.setAttribute('aria-expanded', subBtn.getAttribute('aria-expanded') !== 'true'); });
document.addEventListener('click', ev => { if (!ev.target.closest('.has-sub') && !nav.classList.contains('open')) subBtn.setAttribute('aria-expanded', 'false'); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && subBtn.getAttribute('aria-expanded') === 'true') { subBtn.setAttribute('aria-expanded', 'false'); subBtn.focus(); } });

// Carousels (reviews, project photos): swipe on mobile, arrow buttons + counter. Desktop shows a grid, controls hidden by CSS.
// iOS Safari cancels smooth programmatic scrolls on scroll-snap containers, so snap is paused while an arrow scroll runs.
document.querySelectorAll('.car-track').forEach(track => {
  const btns = document.querySelectorAll(`.car-btn[aria-controls="${track.id}"]`), [prev, next] = btns;
  const count = prev.parentElement.querySelector('.car-count'), items = [...track.children];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pos = i => items[i].offsetLeft - items[0].offsetLeft;
  const nearest = () => items.reduce((best, _, k) => Math.abs(pos(k) - track.scrollLeft) < Math.abs(pos(best) - track.scrollLeft) ? k : best, 0);
  const atEnd = () => track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  let cur = 0, busy = false, timer;
  const render = () => { count.textContent = `${cur + 1} / ${items.length}`; prev.disabled = cur === 0; next.disabled = cur === items.length - 1 || (atEnd() && !busy); };
  const go = i => {
    cur = Math.max(0, Math.min(items.length - 1, i)); busy = true; render();
    track.style.scrollSnapType = 'none';
    track.scrollTo({left: pos(cur), behavior: reduce ? 'auto' : 'smooth'});
    clearTimeout(timer);
    timer = setTimeout(() => { track.style.scrollSnapType = ''; busy = false; render(); }, reduce ? 50 : 650);
  };
  btns.forEach(b => b.addEventListener('click', () => go(cur + +b.dataset.dir)));
  track.addEventListener('scroll', () => { if (!busy) requestAnimationFrame(() => { cur = atEnd() ? items.length - 1 : nearest(); render(); }); }, {passive: true});
  addEventListener('resize', render); render();
});

// Header shadow on scroll
const hdr = document.querySelector('.site-header');
addEventListener('scroll', () => hdr.classList.toggle('scrolled', scrollY > 8), {passive: true});

// Scroll reveal: progressive enhancement that can never leave content hidden.
// Checks positions on scroll/resize (works for jumps, anchors, restored scroll) so any way of reaching a section reveals it.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let els = [...document.querySelectorAll('.section h2, .section .lead, .bento .card, .cards .card, .mosaic figure, .gallery figure, .timeline li, .quote, .split > *, .path, .faq, .final-grid > *')]
    .filter(el => el.getBoundingClientRect().top > innerHeight);   // only animate what starts below the fold
  els.forEach((el, i) => { el.classList.add('rv'); el.style.transitionDelay = (i % 4) * 70 + 'ms'; });
  let ticking = false;
  const check = () => {
    ticking = false;
    els = els.filter(el => { if (el.getBoundingClientRect().top < innerHeight * 0.92) { el.classList.add('in'); return false; } return true; });
    if (!els.length) removeEventListener('scroll', onScroll);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
  addEventListener('scroll', onScroll, {passive: true}); addEventListener('resize', onScroll);
  addEventListener('load', check); check();
}

// Analytics: contact clicks -> dataLayer (GTM forwards to GA4 / Google Ads). No personal data is pushed.
window.dataLayer = window.dataLayer || [];
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="tel:"],a[href^="sms:"],a[href^="mailto:"],a[href^="https://wa.me/"]');
  if (a) dataLayer.push({event: a.href.startsWith('tel:') ? 'click_call' : a.href.startsWith('sms:') ? 'click_sms' : a.href.startsWith('mailto:') ? 'click_email' : 'click_whatsapp', click_location: a.dataset.ev || 'other'});
});

// Keep Google Ads click IDs for 90 days so a lead submitted on a later visit is still attributed.
const qs = new URLSearchParams(location.search), KEYS = ['gclid', 'gbraid', 'wbraid'];
try {
  KEYS.forEach(k => { if (qs.get(k)) localStorage.setItem('nlf_' + k, JSON.stringify({v: qs.get(k), t: Date.now()})); });
} catch (_) {}
const clickId = k => { try { const o = JSON.parse(localStorage.getItem('nlf_' + k)); return o && Date.now() - o.t < 7776e6 ? o.v : ''; } catch (_) { return ''; } };

// Estimate form
document.querySelectorAll('.lead-form').forEach(form => {
  const status = form.querySelector('.form-status'), submit = form.querySelector('[type=submit]');
  const showErr = (el, msg) => {
    el.setAttribute('aria-invalid', 'true');
    let m = el.parentElement.querySelector('.err');
    if (!m) { m = document.createElement('span'); m.className = 'err'; m.id = el.id + '-err'; el.parentElement.append(m); el.setAttribute('aria-describedby', m.id); }
    m.textContent = msg;
  };
  const clearErr = el => { el.removeAttribute('aria-invalid'); el.parentElement.querySelector('.err')?.remove(); el.removeAttribute('aria-describedby'); };
  form.addEventListener('input', ev => { if (ev.target.getAttribute('aria-invalid')) clearErr(ev.target); });

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (form.dataset.sent) return;                 // one lead per page view: no duplicate conversions
    const f = form.elements; let first = null;
    [[f.name, v => v.trim().length > 1, L('Please enter your name.', 'Escribe tu nombre.')],
     [f.phone, v => v.replace(/\D/g, '').length >= 10, L('Please enter a valid phone number.', 'Escribe un teléfono válido.')],
     [f.email, v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), L('Please enter a valid email address.', 'Escribe un correo válido.')]]
      .forEach(([el, ok, msg]) => { clearErr(el); if (!ok(el.value)) { showErr(el, msg); first = first || el; } });
    if (first) { first.focus(); status.className = 'form-status bad'; status.textContent = L('Please check the highlighted fields.', 'Revisa los campos marcados.'); return; }
    if (f._gotcha.value) return;                   // honeypot: silently drop bots

    KEYS.forEach(k => f[k].value = clickId(k)); f.page.value = location.pathname;
    const endpoint = form.dataset.endpoint;
    if (!endpoint) {
      // No backend configured yet: open the visitor's email app. Not counted as a conversion.
      const d = new FormData(form), body = ['name', 'phone', 'email', 'service', 'project_type', 'message'].map(k => `${k}: ${d.get(k) || ''}`).join('\n');
      location.href = `mailto:newlifefurnituremfg@gmail.com?subject=${encodeURIComponent('Estimate request: ' + d.get('service'))}&body=${encodeURIComponent(body)}`;
      status.className = 'form-status'; status.textContent = 'Your email app should open with your request. Send it to complete, or call (954) 895-8504.';
      return;
    }
    submit.disabled = true; submit.textContent = L('Sending…', 'Enviando…'); status.className = 'form-status'; status.textContent = '';
    try {
      const d = new FormData(form); d.delete('_gotcha');
      d.append('_subject', 'New estimate request: ' + (f.service.value || 'website') + L('', ' (Spanish)')); d.append('_template', 'table'); d.append('_captcha', 'false');
      // ponytail: FormSubmit takes ~20-25s to answer; keepalive lets the request finish in the background,
      // and we confirm after 3s unless it already failed (offline/rejected). Switch backend if leads go missing.
      const req = fetch('https://formsubmit.co/ajax/' + endpoint, {method: 'POST', body: d, headers: {Accept: 'application/json'}, keepalive: true})
        .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || String(j.success) !== 'true') throw new Error(r.status); });
      await Promise.race([req, new Promise(ok => setTimeout(ok, 3000))]); req.catch(() => {});
      form.dataset.sent = '1';
      dataLayer.push({event: 'generate_lead', form_service: f.service.value, project_type: f.project_type.value}); // fired only after a confirmed submission
      form.reset(); submit.textContent = L('Sent', 'Enviado');
      status.className = 'form-status ok'; status.textContent = L('Thank you! Your request was received. We will contact you shortly.', '¡Gracias! Recibimos tu solicitud. Te contactaremos pronto.');
      status.focus?.();
    } catch (_) {
      submit.disabled = false; submit.textContent = L('Send request', 'Enviar solicitud');
      status.className = 'form-status bad'; status.textContent = L('Something went wrong. Please call or text (954) 895-8504.', 'Algo salió mal. Llama o envía un SMS al (954) 895-8504.');
    }
  });
});

// WhatsApp: show a short prompt bubble once per session after a few seconds
const waWrap = document.querySelector('.wa-wrap');
if (waWrap) {
  let seen = false; try { seen = sessionStorage.getItem('nlf_wa') === '1'; } catch (_) {}
  const hide = () => { waWrap.classList.remove('show-bubble'); try { sessionStorage.setItem('nlf_wa', '1'); } catch (_) {} };
  if (!seen) {
    setTimeout(() => waWrap.classList.add('show-bubble'), 4000);
    setTimeout(hide, 14000);
  }
  waWrap.querySelector('.wa-close').addEventListener('click', hide);
  waWrap.querySelector('.wa-float').addEventListener('click', hide);
}
