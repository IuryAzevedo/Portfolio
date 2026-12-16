/* =========================================================
   Cenas de rolagem, revelações e microinterações
   Sem dependências: tudo com requestAnimationFrame + IntersectionObserver
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;

  let vh = innerHeight;

  /** Progresso 0→1 de uma seção "grudada" (altura maior que a tela). */
  const sceneProgress = el => {
    const r = el.getBoundingClientRect();
    const total = r.height - vh;
    return total > 0 ? clamp(-r.top / total) : 0;
  };
  const inView = el => {
    const r = el.getBoundingClientRect();
    return r.bottom > -200 && r.top < vh + 200;
  };

  /* ---------- Divide o texto em palavras ---------- */
  $$('[data-words]').forEach(el => {
    const frag = document.createDocumentFragment();
    el.childNodes.forEach(node => {
      const extra = node.nodeType === 1 ? ' ' + node.className : '';
      node.textContent.split(/\s+/).filter(Boolean).forEach(word => {
        const s = document.createElement('span');
        s.className = 'w' + extra;
        s.textContent = word;
        frag.append(s, ' ');
      });
    });
    el.replaceChildren(frag);
  });

  /* ---------- Elementos ---------- */
  const bar = $('.progress-bar');
  const nav = $('.nav');
  const hero = $('.hero');
  const heroContent = $('.hero-content');
  const orbs = $$('.hero-orb');
  const cue = $('.scroll-cue');
  const statement = $('.statement');
  const words = $$('.statement .w');
  const stack = $('.stack');
  const layersWrap = $('.layers');
  const layers = $$('.layer');
  const stackItems = $$('.stack-list li');
  const projects = $('.projects');
  const track = $('.proj-track');
  const cards = $$('.proj-card');
  const mocks = cards.map(c => $('.mock', c));
  const timeline = $('.timeline');
  const fill = $('.timeline-fill');
  const tItems = $$('.t-item');
  const contact = $('.contact');
  const contactTitle = $('.contact-title');

  let mouseX = 0, mouseY = 0;      // posição alvo do mouse (-0.5 → 0.5)
  let smX = 0, smY = 0;            // posição suavizada

  /** A seção de projetos precisa de altura = distância horizontal + 1 tela. */
  const trackDistance = () => Math.max(0, track.scrollWidth - innerWidth);
  const sizeProjects = () => { projects.style.height = trackDistance() + vh + 'px'; };

  /* ---------- Loop de atualização ---------- */
  function update() {
    const y = scrollY;
    const docH = document.documentElement.scrollHeight - vh;
    bar.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;
    nav.classList.toggle('scrolled', y > 10);

    // HERO: encolhe, sobe e desfoca, como a abertura de uma página de produto
    if (inView(hero)) {
      const p = sceneProgress(hero);
      if (!reduce) {
        const e = easeInOut(clamp(p * 1.3));
        heroContent.style.transform = `translate3d(0, ${-e * 90}px, 0) scale(${1 - e * .2})`;
        heroContent.style.opacity = clamp(1 - p * 1.7);
        heroContent.style.filter = `blur(${clamp(p * 1.4) * 14}px)`;
        orbs.forEach((o, i) => {
          const d = (i + 1) * 36;
          const dir = i % 2 ? 1 : -1;
          o.style.transform = `translate3d(${smX * d}px, ${smY * d + dir * p * 220}px, 0) scale(${1 + p * .6})`;
        });
      }
      cue.style.opacity = clamp(1 - p * 8);
    }

    // STATEMENT: as palavras acendem conforme a rolagem
    if (inView(statement)) {
      const p = reduce ? 1 : sceneProgress(statement);
      const n = words.length;
      const head = p * (n + 8) - 4;
      for (let i = 0; i < n; i++) {
        words[i].style.opacity = .14 + .86 * clamp((head - i) / 4);
      }
    }

    // STACK: as camadas se separam e cada uma acende em sequência
    if (inView(stack)) {
      const p = reduce ? 1 : sceneProgress(stack);
      const spread = easeInOut(clamp(p / .28));
      const n = layers.length;
      const gap = innerWidth < 900 ? 42 : 105;
      layers.forEach((l, i) => {
        const z = ((n - 1) / 2 - i) * (14 + spread * gap);
        l.style.transform = `translateZ(${z}px)`;
      });
      layersWrap.style.transform =
        `rotateX(${58 - spread * 6}deg) rotateZ(${-40 + p * 28}deg) translateZ(${-spread * 40}px)`;
      const active = p < .28 ? -1 : Math.min(n - 1, Math.floor(((p - .28) / .72) * n));
      layersWrap.classList.toggle('has-active', active >= 0);
      layers.forEach((l, i) => l.classList.toggle('active', i === active));
      stackItems.forEach((li, i) => li.classList.toggle('active', active === -1 ? false : i === active));
    }

    // PROJETOS: rolagem vertical → movimento horizontal, com parallax nos mockups
    if (inView(projects)) {
      const p = sceneProgress(projects);
      track.style.transform = `translate3d(${-p * trackDistance()}px, 0, 0)`;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const off = (r.left + r.width / 2 - innerWidth / 2) / innerWidth;
        if (mocks[i]) mocks[i].style.transform = `translate3d(${off * -60}px, 0, 0) rotate(${off * -3}deg)`;
        if (r.left < innerWidth * .85) c.classList.add('seen');
      });
    }

    // LINHA DO TEMPO: a linha se desenha e os marcos acendem
    if (inView(timeline)) {
      const r = timeline.getBoundingClientRect();
      const line = vh * .6;
      fill.style.transform = `scaleY(${clamp((line - r.top) / r.height)})`;
      tItems.forEach(t => t.classList.toggle('lit', t.getBoundingClientRect().top + 12 < line));
    }

    // CONTATO: o título cresce ao entrar na tela
    if (inView(contact) && !reduce) {
      const r = contact.getBoundingClientRect();
      const p = easeOut(clamp((vh - r.top) / (vh * .8)));
      contactTitle.style.transform = `translate3d(0, ${(1 - p) * 60}px, 0) scale(${.78 + .22 * p})`;
      contactTitle.style.opacity = clamp(p * 1.3);
    }
  }

  /* ---------- Agendamento (no máximo 1 update por frame) ---------- */
  let ticking = false;
  const request = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  };

  // Suaviza o movimento dos orbs seguindo o mouse
  let mouseLoop = false;
  const followMouse = () => {
    smX += (mouseX - smX) * .06;
    smY += (mouseY - smY) * .06;
    update();
    if (Math.abs(mouseX - smX) > .001 || Math.abs(mouseY - smY) > .001) requestAnimationFrame(followMouse);
    else mouseLoop = false;
  };

  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { vh = innerHeight; sizeProjects(); request(); });
  if (canHover && !reduce) {
    addEventListener('mousemove', e => {
      mouseX = e.clientX / innerWidth - .5;
      mouseY = e.clientY / innerHeight - .5;
      if (!mouseLoop && scrollY < vh * 2) { mouseLoop = true; requestAnimationFrame(followMouse); }
    }, { passive: true });
  }

  /* ---------- Revelação ao entrar na tela ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: .15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- Contadores ---------- */
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      cio.unobserve(el);
      const end = +el.dataset.count;
      const suffix = el.dataset.suffix || '';
      if (reduce) { el.textContent = end + suffix; return; }
      const t0 = performance.now();
      const dur = 2000;
      const step = now => {
        const t = clamp((now - t0) / dur);
        const v = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        el.textContent = Math.round(end * v) + suffix;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  /* ---------- Botões magnéticos ---------- */
  if (canHover && !reduce) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        b.style.transform = `translate(${x * .25}px, ${y * .35}px) scale(1.04)`;
      });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });

    /* Cards com inclinação 3D + brilho que segue o mouse */
    cards.forEach(c => {
      c.addEventListener('mousemove', e => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `perspective(1200px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-6px)`;
        c.style.setProperty('--mx', `${(x + .5) * 100}%`);
        c.style.setProperty('--my', `${(y + .5) * 100}%`);
      });
      c.addEventListener('mouseleave', () => { c.style.transform = ''; });
    });
  }

  /* ---------- Vídeo de demo: toca só quando está na tela ----------
     Se o navegador recusar o vídeo (ex.: Safari no iPhone em Modo de Pouca Energia),
     troca pelo GIF, que anima mesmo assim. Até lá, a capa (poster) fica visível. */
  const useGif = v => {
    const fallback = v.querySelector('img');
    if (!fallback || !v.isConnected) return;
    vio.unobserve(v);
    const gif = document.createElement('img');
    gif.src = fallback.getAttribute('src');
    gif.alt = fallback.alt;
    v.replaceWith(gif);
  };
  const vio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        const p = v.play();
        if (p) p.catch(err => { if (err.name === 'NotAllowedError' || err.name === 'NotSupportedError') useGif(v); });
      } else v.pause();
    });
  }, { rootMargin: '0px 200px' });
  $$('.demo-video').forEach(v => {
    v.addEventListener('error', () => useGif(v), true); // erro ao carregar o <source>
    vio.observe(v);
  });

  /* ---------- Link ativo no menu ---------- */
  const links = $$('.nav-links a');
  const sio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
      }
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  $$('main section[id]').forEach(s => sio.observe(s));

  /* ---------- Início ---------- */
  $('#year').textContent = new Date().getFullYear();
  sizeProjects();
  update();
  document.fonts?.ready.then(() => { sizeProjects(); update(); });
  addEventListener('load', () => { sizeProjects(); update(); });
})();
