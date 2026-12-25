/* Site settings: fill these in before launch (see README.md) */
const CONFIG = {
  // Formspree endpoint, e.g. "https://formspree.io/f/abcdwxyz". Empty = form shows a friendly "not available" message.
  formEndpoint: '',
  // Official contact email. Empty = the email line stays hidden.
  email: 'predrag.radjenovic@gmail.com',
  // Two-page PDF deck, e.g. 'assets/Vukan-Radjenovic-prezentacija.pdf'. Empty = the download button stays hidden.
  brochure: ''
};

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Storage can throw (private mode, blocked cookies): never let it stop the page */
  const store = {
    get: (area, k) => { try { return window[area].getItem(k); } catch (e) { return null; } },
    set: (area, k, v) => { try { window[area].setItem(k, v); } catch (e) { /* ignore */ } }
  };

  /* Intro: about 1.1s on the first visit of a session, skipped afterwards */
  const intro = $('#intro');
  const introSeen = document.documentElement.classList.contains('no-intro');
  const hideIntro = () => intro.classList.add('is-done');
  if (reduce || introSeen) hideIntro(); else setTimeout(hideIntro, 1250);
  store.set('sessionStorage', 'introSeen', '1');
  const heroDelay = reduce || introSeen ? 0.1 : 1.1;

  /* Hero living portrait.
     Plays on every computer, at any window size, touchscreen laptops included.
     Phones and tablets keep the still (detected by device, not by pointer type: a touchscreen
     laptop reports pointer: coarse but is not a mobile device).
     Skipped with reduced motion or Data Saver. Loads after the page itself, so it never competes
     with the still (the LCP image). The still stays underneath as poster and fallback; the video
     fades in only once frames are actually playing.
     Sources are tried in order: MP4 by URL, MP4 as a blob, WebM by URL, WebM as a blob. The blob step
     covers hosts whose security policy allows media only from blob: URLs (e.g. the Claude preview).
     Every decision is logged to the console with the prefix [hero video]. */
  const splitMQ = matchMedia('(min-width: 601px) and (min-aspect-ratio: 1001/1000)');
  const heroVideo = $('.hero__video');
  const vlog = (...a) => console.info('[hero video]', ...a);
  const ua = navigator.userAgent || '';
  const isMobileDevice = !!((navigator.userAgentData && navigator.userAgentData.mobile)
    || /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)
    || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)); // iPadOS reports itself as a Mac
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const skipReason = () => reduce ? 'prefers-reduced-motion is on (OS setting), showing the still'
    : saveData ? 'Data Saver is on, showing the still'
    : isMobileDevice ? 'phone or tablet, showing the still'
    : '';
  const videoAllowed = () => !skipReason();
  let blobUrl = null;
  const loadVideo = () => {
    if (!heroVideo || heroVideo.dataset.loaded) return;
    if (!videoAllowed()) { vlog('skipped:', skipReason()); return; }
    heroVideo.dataset.loaded = '1';
    // Pick the file by the size the video is actually drawn at
    const big = heroVideo.getBoundingClientRect().width * (devicePixelRatio || 1) > 1500;
    const size = big ? 'Hd' : 'Sd';
    const tries = [];
    if (heroVideo.canPlayType('video/mp4; codecs="avc1.640028"')) tries.push(['url', heroVideo.dataset['src' + size]], ['blob', heroVideo.dataset['src' + size]]);
    if (heroVideo.canPlayType('video/webm; codecs="vp9"')) tries.push(['url', heroVideo.dataset['webm' + size]], ['blob', heroVideo.dataset['webm' + size]]);
    if (!tries.length) { vlog('skipped: this browser can play neither H.264 MP4 nor VP9 WebM'); return; }
    const still = $('.hero__still');
    heroVideo.poster = (still && still.currentSrc) || heroVideo.dataset.posterSd; // reuse the file the still already loaded
    heroVideo.muted = true; // autoplay policies check the property, not only the attribute

    let current = -1;
    const failed = new Set();
    const fail = (i, why) => {
      if (i !== current || failed.has(i)) return; // stale error from an earlier source, or already handled
      failed.add(i);
      vlog('source failed:', tries[i][0], tries[i][1], '-', why);
      next();
    };
    const next = async () => {
      const i = ++current;
      if (i >= tries.length) { vlog('no source could play, keeping the still'); return; }
      const [kind, url] = tries[i];
      try {
        if (kind === 'blob') {
          const res = await fetch(url);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          blobUrl = URL.createObjectURL(await res.blob());
          if (i !== current) return;
          heroVideo.src = blobUrl;
        } else {
          heroVideo.src = url;
        }
        await heroVideo.play();
      } catch (err) {
        const name = err && err.name;
        if (name === 'AbortError') return; // play() interrupted by a newer src or a pause
        if (name === 'NotAllowedError') { vlog('autoplay refused by the browser, keeping the still'); return; }
        fail(i, (err && (err.message || name)) || 'error');
      }
    };
    // Blocked by policy, 404 and decode errors arrive as media errors, not always through play()
    heroVideo.addEventListener('error', () => fail(current, 'media error ' + (heroVideo.error ? heroVideo.error.code : '')));
    heroVideo.addEventListener('playing', () => {
      if (heroVideo.classList.contains('is-playing')) return;
      heroVideo.classList.add('is-playing');
      vlog('playing', tries[current][0] === 'blob' ? '(as blob)' : '', tries[current][1]);
    });
    next();
  };
  if (heroVideo) {
    if (document.readyState === 'complete') setTimeout(loadVideo, 300);
    else addEventListener('load', () => setTimeout(loadVideo, 300), { once: true });
    /* Pause while the hero is off screen */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        if (!heroVideo.classList.contains('is-playing')) return;
        if (e.isIntersecting) heroVideo.play().catch(() => {}); else heroVideo.pause();
      }).observe(heroVideo.closest('.hero'));
    }
  }

  /* Lightbox elements (declared before setLang uses them) */
  const lb = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCap = $('#lbCap');
  const items = $$('.tile');
  let idx = 0;

  /* Language */
  let lang = store.get('localStorage', 'lang') === 'en' ? 'en' : 'sr';
  const setLang = (l) => {
    lang = l;
    document.documentElement.lang = l;
    $$('[data-' + l + ']').forEach((el) => {
      const val = el.dataset[l];
      if (el.tagName === 'META') el.setAttribute('content', val);
      else if (el.tagName === 'TITLE') document.title = val;
      else el.textContent = val;
    });
    const altKey = 'alt' + (l === 'en' ? 'En' : 'Sr');
    const ariaKey = 'aria' + (l === 'en' ? 'En' : 'Sr');
    $$('[data-alt-' + l + ']').forEach((el) => { el.alt = el.dataset[altKey]; });
    $$('[data-aria-' + l + ']').forEach((el) => el.setAttribute('aria-label', el.dataset[ariaKey]));
    $$('[data-lang-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langBtn === l)));
    store.set('localStorage', 'lang', l);
    $$('.field.is-invalid').forEach((f) => { const k = f.querySelector('[data-err]').dataset.err; f.querySelector('.err').textContent = msgs[k][lang]; });
    if (lb.open) showLb(idx);
  };
  $$('[data-lang-btn]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.langBtn)));

  /* Nav */
  const nav = $('#nav');
  const links = $('#navLinks');
  const burger = $('#burger');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const setMenu = (open, returnFocus) => {
    links.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (open) links.querySelector('a').focus({ preventScroll: true });
    else if (returnFocus) burger.focus();
  };
  burger.addEventListener('click', () => setMenu(!links.classList.contains('is-open')));
  $$('a', links).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && links.classList.contains('is-open')) setMenu(false, true);
  });
  addEventListener('click', (e) => {
    if (links.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false);
  });

  /* Contact email (hidden until CONFIG.email is set) */
  if (CONFIG.email) {
    const p = $('#contactEmail');
    const a = p.querySelector('a');
    a.href = 'mailto:' + CONFIG.email;
    a.textContent = CONFIG.email;
    p.hidden = false;
  }

  /* Brochure button (hidden until CONFIG.brochure is set) */
  if (CONFIG.brochure) { const b = $('#brochureLink'); b.href = CONFIG.brochure; b.hidden = false; }

  /* Motion: GSAP + ScrollTrigger (content stays visible and static if the scripts fail to load) */
  const startMotion = () => {
    if (reduce || !window.gsap) return;
    const { gsap } = window;
    const ST = window.ScrollTrigger;
    if (ST) gsap.registerPlugin(ST);

    /* Hero: as the VR mark fades, the portrait emerges from the black and settles; then the name rises */
    const tl = gsap.timeline({ delay: heroDelay });
    tl.from('.hero__frame', { opacity: 0, duration: 1.6, ease: 'power2.out' })
      .from('.hero__frame', { scale: 1.03, duration: 2.4, ease: 'power3.out', transformOrigin: '70% 40%' }, 0)
      .from('.hero__title .line > span', { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: 0.12 }, 0.35)
      .from('.hero__label, .hero__foot', { opacity: 0, y: 24, duration: 1, ease: 'power3.out', stagger: 0.12 }, 0.6);

    if (!ST) return;
    /* Gentle depth on scroll, only where the portrait sits behind the type */
    if (splitMQ.matches) gsap.to('.hero__media', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* Manifesto: the mask emerges from the dark and settles from 1.04 to 1 with the scroll; the copy follows in a stagger */
    gsap.from('.manifesto__media', { opacity: 0, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: '.manifesto__media', start: 'top 80%' } });
    gsap.fromTo('.manifesto__media img', { scale: 1.04 }, { scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'center center', scrub: 1 } });
    gsap.from('.manifesto__title, .manifesto__text', { opacity: 0, y: 30, duration: 1.1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: '.manifesto__copy', start: 'top 80%' } });
    gsap.from('.word', { yPercent: 100, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '.words', start: 'top 85%' } });

    /* Section headings: mask reveal */
    $$('.mono, .about__title').forEach((el) => {
      gsap.from(el, { clipPath: 'inset(-20% 0 100% 0)', y: 40, duration: 1.2, ease: 'power4.out', clearProps: 'clipPath',
        scrollTrigger: { trigger: el, start: 'top 85%' } });
    });

    /* About image: clip unveil, inner image settles */
    gsap.fromTo('.clip', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.4, ease: 'power4.inOut',
      scrollTrigger: { trigger: '.about__figure', start: 'top 80%' } });
    gsap.fromTo('.about__figure img', { scale: 1.05 }, { scale: 1, duration: 1.8, ease: 'power2.out',
      scrollTrigger: { trigger: '.about__figure', start: 'top 80%' } });
    gsap.from('.about__text > *:not(.label):not(.about__title)', { opacity: 0, y: 26, duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '.about__text', start: 'top 80%' } });

    /* Supporting photographs (Results final, Partnerships team): same unveil as the About photo */
    $$('.photo-reveal').forEach((el) => {
      gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: el, start: 'top 82%' } });
      gsap.fromTo(el.querySelector('img'), { scale: 1.05 }, { scale: 1, duration: 1.8, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 82%' } });
    });
    gsap.from('.final-shot__cap', { opacity: 0, y: 20, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.final-shot', start: 'top 82%' } });

    /* Medal: stroke-to-fill sweep */
    gsap.fromTo('.medal', { borderTopColor: 'rgba(191,195,201,0)' }, { borderTopColor: '#BFC3C9', duration: 1.2, ease: 'power2.out',
      scrollTrigger: { trigger: '.medal', start: 'top 80%' } });
    gsap.fromTo('.medal__word', { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 2.2, ease: 'power2.out',
      scrollTrigger: { trigger: '.medal', start: 'top 80%' } });
    gsap.from('.ledger li', { opacity: 0, x: -30, duration: 0.9, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.ledger', start: 'top 82%' } });

    /* Journey: tiles rise in row by row with a light stagger (no parallax, so no photo is cropped while scrolling) */
    gsap.set('.tile', { opacity: 0, y: 28 });
    ST.batch('.tile', { start: 'top 88%', once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', stagger: 0.1, overwrite: true }) });

    /* Partnerships */
    gsap.from('.tier', { opacity: 0, y: 28, duration: 1, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: { trigger: '.tiers', start: 'top 82%' } });

    /* Contact */
    gsap.from('.contact__intro > *, .form .field, .form__foot', { opacity: 0, y: 22, duration: 0.9, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: { trigger: '.contact', start: 'top 75%' } });

    addEventListener('load', () => ST.refresh(), { once: true });
  };
  startMotion();

  /* Lightbox */
  const showLb = (i) => {
    idx = (i + items.length) % items.length;
    const it = items[idx];
    lbImg.src = it.dataset.full;
    lbImg.alt = it.querySelector('img').alt;
    lbCap.textContent = it.dataset['caption' + (lang === 'en' ? 'En' : 'Sr')];
    // Warm the next image so arrow navigation feels instant
    const next = items[(idx + 1) % items.length];
    if (next) new Image().src = next.dataset.full;
  };
  items.forEach((it, i) => it.addEventListener('click', () => { showLb(i); lb.showModal(); }));
  lb.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lb]');
    const act = btn && btn.dataset.lb;
    if (act === 'close' || e.target === lb) lb.close();
    if (act === 'prev') showLb(idx - 1);
    if (act === 'next') showLb(idx + 1);
  });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showLb(idx - 1);
    if (e.key === 'ArrowRight') showLb(idx + 1);
  });
  lb.addEventListener('close', () => { const t = items[idx]; if (t) t.focus({ preventScroll: true }); });

  /* Form */
  const form = $('#partnerForm');
  const status = $('#formStatus');
  const msgs = {
    company: { sr: 'Unesite naziv kompanije.', en: 'Please enter your company name.' },
    name: { sr: 'Unesite ime kontakt osobe.', en: 'Please enter a contact name.' },
    email: { sr: 'Unesite ispravan poslovni mejl.', en: 'Please enter a valid business email.' },
    type: { sr: 'Izaberite vrstu partnerstva.', en: 'Please choose a partnership type.' },
    message: { sr: 'Napišite kratku poruku.', en: 'Please write a short message.' }
  };
  const text = {
    unavailable: { sr: 'Slanje preko forme trenutno nije dostupno. Pokušajte ponovo uskoro.', en: 'The form is not available right now. Please try again soon.' },
    sending: { sr: 'Šaljem…', en: 'Sending…' },
    sent: { sr: 'Hvala. Vaš upit je poslat.', en: 'Thank you. Your inquiry has been sent.' },
    error: { sr: 'Došlo je do greške. Pokušajte ponovo.', en: 'Something went wrong. Please try again.' }
  };
  const fields = ['company', 'name', 'email', 'type', 'message'];
  const check = (k) => {
    const input = form.elements[k];
    const val = input.value.trim();
    const bad = !val || (k === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val));
    const field = input.closest('.field');
    field.classList.toggle('is-invalid', bad);
    input.setAttribute('aria-invalid', String(bad));
    field.querySelector('.err').textContent = bad ? msgs[k][lang] : '';
    return !bad;
  };
  // Re-check a field once the user has been told it is wrong, so the error clears as they fix it
  fields.forEach((k) => form.elements[k].addEventListener('input', () => {
    if (form.elements[k].closest('.field').classList.contains('is-invalid')) check(k);
  }));
  const validate = () => {
    let first = null;
    fields.forEach((k) => { if (!check(k) && !first) first = form.elements[k]; });
    if (first) first.focus();
    return !first;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    if (form.elements.website.value) return;
    if (!validate()) return;
    if (!CONFIG.formEndpoint) { status.textContent = text.unavailable[lang]; return; }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.textContent = text.sending[lang];
    try {
      const res = await fetch(CONFIG.formEndpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      fields.forEach((k) => form.elements[k].removeAttribute('aria-invalid'));
      status.textContent = text.sent[lang];
    } catch (err) {
      status.textContent = text.error[lang];
    } finally {
      btn.disabled = false;
    }
  });

  setLang(lang);
})();
