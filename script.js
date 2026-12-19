(() => {
  'use strict';

  const doc = document.documentElement;
  doc.classList.remove('no-js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const header = document.getElementById('header');
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobile-menu');
  const scrollBar = document.getElementById('scrollBar');
  const hero = document.getElementById('hero');
  const heroCopy = document.querySelector('.hero-copy');
  const heroTitle = document.getElementById('heroTitle');
  const scene = document.getElementById('scene');
  const printer = document.getElementById('printer');
  const dockAnchor = document.querySelector('[data-dock]');
  const scrollHint = document.querySelector('.scroll-hint');

  /* mobile menu */

  function setMenu(open) {
    if (!burger || !mobileMenu) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileMenu.classList.toggle('is-open', open);
  }

  if (burger && mobileMenu) {
    burger.addEventListener('click', (event) => {
      event.stopPropagation();
      setMenu(burger.getAttribute('aria-expanded') !== 'true');
    });
    mobileMenu.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', (event) => {
      if (header && !header.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        burger.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  /* scroll progress, header state, scrollspy */

  const navLinks = Array.from(document.querySelectorAll('.nav a[data-nav]'));
  const sections = ['formats', 'specs', 'where']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function updateScrollUI() {
    const y = window.scrollY || 0;
    const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);

    if (scrollBar) scrollBar.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(4)})`;
    if (header) header.classList.toggle('is-scrolled', y > 12);
    if (scrollHint) scrollHint.classList.toggle('is-hidden', y > window.innerHeight * 0.35);

    let current = '';
    const probe = y + (header ? header.offsetHeight : 70) + 160;
    sections.forEach((section) => {
      if (section.offsetTop <= probe) current = section.id;
    });
    navLinks.forEach((link) => {
      const active = link.dataset.nav === current;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  window.addEventListener('scroll', updateScrollUI, { passive: true });
  window.addEventListener('resize', updateScrollUI);
  updateScrollUI();

  /* formats switcher */

  const formatItems = Array.from(document.querySelectorAll('.format-item'));
  const previewBody = document.getElementById('previewBody');
  const previewTitle = document.getElementById('pt');
  const previewText = document.getElementById('pd');
  let swapTimer = 0;

  formatItems.forEach((item) => {
    item.addEventListener('click', () => {
      if (item.classList.contains('active')) return;

      formatItems.forEach((other) => {
        const active = other === item;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      });

      if (!previewBody || !previewTitle || !previewText) return;
      previewBody.classList.add('is-swapping');
      window.clearTimeout(swapTimer);
      swapTimer = window.setTimeout(() => {
        previewTitle.textContent = item.dataset.t || '';
        previewText.textContent = item.dataset.d || '';
        previewBody.classList.remove('is-swapping');
      }, reduced ? 0 : 220);
    });
  });

  /* reveal on scroll + meters */

  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  if (reduced || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach((el) => revealObserver.observe(el));
  }

  /* spec counters */

  const counters = Array.from(document.querySelectorAll('.count'));
  let countersDone = false;

  function runCounters() {
    if (countersDone) return;
    countersDone = true;
    counters.forEach((el) => {
      const target = parseFloat(el.dataset.target || '0');
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      if (reduced) {
        el.textContent = target.toFixed(decimals);
        return;
      }
      const duration = 1500;
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - t, 4);
        el.textContent = (target * eased).toFixed(decimals);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  if (counters.length) {
    if (reduced) {
      runCounters();
    } else {
      counters.forEach((el) => {
        const decimals = parseInt(el.dataset.decimals || '0', 10);
        el.textContent = (0).toFixed(decimals);
      });
      const specList = document.querySelector('.spec-list');
      if (specList && 'IntersectionObserver' in window) {
        const counterObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              runCounters();
              counterObserver.disconnect();
            }
          });
        }, { threshold: 0.35 });
        counterObserver.observe(specList);
      } else {
        runCounters();
      }
    }
  }

  /* printer scene: rotates through the whole page */

  const layout = {
    vw: window.innerWidth,
    vh: window.innerHeight,
    mobile: window.innerWidth < 1024,
    heroEnd: 1,
    startX: 0,
    startY: 0,
    startS: 1,
    dockX: 0,
    dockY: 0,
    dockS: 0.96
  };

  function measureLayout() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < 1024;
    const heroHeight = hero ? hero.offsetHeight : vh;
    const copyBottom = hero && heroCopy ? heroCopy.offsetTop + heroCopy.offsetHeight : vh * 0.5;

    const hintSpace = mobile ? 68 : 30;
    const available = Math.max(vh - copyBottom - hintSpace, 120);
    const startS = clamp(available / 356, mobile ? 0.56 : 0.7, mobile ? 0.9 : 1.12);

    let dockX = vw - 52;
    let dockY = vh - 60;
    let dockS = 0.3;

    if (!mobile) {
      dockS = 0.96;
      dockY = vh * 0.5;
      if (dockAnchor) {
        const rect = dockAnchor.getBoundingClientRect();
        dockX = rect.left + rect.width / 2;
      } else {
        dockX = vw * 0.78;
      }
    }

    layout.vw = vw;
    layout.vh = vh;
    layout.mobile = mobile;
    layout.heroEnd = Math.max(heroHeight - vh, 1);
    layout.startX = vw / 2;
    layout.startS = startS;
    layout.startY = copyBottom + (mobile ? 26 : 28) + 212 * startS;
    layout.dockX = dockX;
    layout.dockY = dockY;
    layout.dockS = dockS;
  }

  const current = { x: 0, y: 0, s: 1, a: -28, rx: 10, print: 0.16 };
  let primed = false;
  let isMini = false;

  function renderScene() {
    if (!scene || !printer) return;

    const y = window.scrollY || 0;
    const maxScroll = Math.max(document.documentElement.scrollHeight - layout.vh, 1);
    const travel = easeInOut(clamp(y / layout.heroEnd, 0, 1));
    const progress = reduced ? 0 : clamp(y / maxScroll, 0, 1);

    const target = {
      x: lerp(layout.startX, layout.dockX, travel),
      y: lerp(layout.startY, layout.dockY, travel),
      s: lerp(layout.startS, layout.dockS, travel),
      a: -28 + progress * 388,
      rx: 10 + Math.sin(progress * Math.PI * 2) * 4,
      print: (reduced ? 0.72 : 0.16 + progress * 0.84)
    };

    if (!primed) {
      Object.assign(current, target);
      primed = true;
    }

    const k = reduced ? 1 : 0.13;
    current.x += (target.x - current.x) * k;
    current.y += (target.y - current.y) * k;
    current.s += (target.s - current.s) * k;
    current.a += (target.a - current.a) * k;
    current.rx += (target.rx - current.rx) * k;
    current.print += (target.print - current.print) * k;

    scene.style.setProperty('--tx', (current.x - layout.vw / 2).toFixed(2) + 'px');
    scene.style.setProperty('--ty', (current.y - layout.vh / 2).toFixed(2) + 'px');
    scene.style.setProperty('--s', current.s.toFixed(4));
    scene.style.setProperty('--print', current.print.toFixed(4));
    printer.style.transform = `rotateY(${current.a.toFixed(2)}deg) rotateX(${current.rx.toFixed(2)}deg)`;

    const mini = layout.mobile && travel > 0.5;
    if (mini !== isMini) {
      isMini = mini;
      scene.classList.toggle('is-mini', mini);
    }

    if (heroTitle && !reduced) {
      const hp = clamp(y / layout.heroEnd, 0, 1);
      heroTitle.style.transform = `translate3d(-50%, ${(hp * 96).toFixed(1)}px, 0) scale(${(1 + hp * 0.06).toFixed(3)})`;
      heroTitle.style.opacity = (1 - clamp((hp - 0.4) / 0.6, 0, 1)).toFixed(3);
    }
  }

  function sceneLoop() {
    renderScene();
    requestAnimationFrame(sceneLoop);
  }

  function remeasure() {
    measureLayout();
    renderScene();
  }

  measureLayout();
  renderScene();
  requestAnimationFrame(sceneLoop);
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(remeasure).catch(() => {});
  }

  /* particles */

  const canvas = document.getElementById('particles');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const pointer = { x: -9999, y: -9999 };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];

    function seedParticles() {
      const count = clamp(Math.round((width * height) / 24000), 14, 72);
      particles = Array.from({ length: count }, () => {
        const r = 0.7 + Math.random() * 1.6;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          a: 0.12 + Math.random() * 0.26,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -(0.04 + Math.random() * 0.16),
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.9,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.004,
          square: Math.random() < 0.14,
          accent: Math.random() < 0.18
        };
      });
    }

    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
      if (reduced) drawParticles(0);
    }

    function drawParticles(time) {
      ctx.clearRect(0, 0, width, height);
      const t = time * 0.001;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!reduced) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;

          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 0.1) {
            const force = (130 - dist) / 130 * 0.65;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        const twinkle = 0.62 + 0.38 * Math.sin(t * p.speed + p.phase);
        const alpha = p.a * twinkle;
        ctx.fillStyle = p.accent
          ? `rgba(196, 74, 30, ${alpha.toFixed(3)})`
          : `rgba(26, 26, 32, ${alpha.toFixed(3)})`;

        if (p.square) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + t * p.vr * 40);
          ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function particleLoop(time) {
      if (!reduced) drawParticles(time);
      requestAnimationFrame(particleLoop);
    }

    window.addEventListener('pointermove', (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }, { passive: true });
    window.addEventListener('pointerleave', () => {
      pointer.x = -9999;
      pointer.y = -9999;
    });
    window.addEventListener('resize', resizeCanvas);

    resizeCanvas();
    if (reduced) drawParticles(0);
    else requestAnimationFrame(particleLoop);
  }

  /* чат с администратором: заявка на модель уходит в Max */

  const MAX_URL = 'https://web.max.ru/72623204';
  const chatWidget = document.getElementById('adminChat');
  const chatOpenBtn = document.getElementById('chatOpen');
  const chatCloseBtn = document.getElementById('chatClose');
  const chatFormEl = document.getElementById('chatForm');
  const chatNameInput = document.getElementById('chatName');
  const chatTextInput = document.getElementById('chatText');
  const chatBodyEl = document.getElementById('chatBody');

  function setChat(open) {
    if (!chatWidget) return;
    chatWidget.classList.toggle('is-open', open);
    chatWidget.setAttribute('aria-hidden', String(!open));
    if (open && chatNameInput) {
      window.setTimeout(() => {
        if (chatNameInput.value.trim() && chatTextInput && !chatTextInput.value.trim()) chatTextInput.focus();
        else chatNameInput.focus();
      }, 60);
    }
  }

  if (chatWidget && chatOpenBtn) {
    chatOpenBtn.addEventListener('click', () => {
      setChat(!chatWidget.classList.contains('is-open'));
    });
  }

  if (chatWidget && chatCloseBtn) {
    chatCloseBtn.addEventListener('click', () => setChat(false));
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && chatWidget && chatWidget.classList.contains('is-open')) setChat(false);
  });

  Array.from(document.querySelectorAll('[data-open-find]')).forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      const findModal = document.getElementById('findModal');
      if (findModal) {
        findModal.classList.remove('is-open');
        findModal.setAttribute('aria-hidden', 'true');
      }
      setChat(true);
    });
  });

  function fallbackCopy(value) {
    try {
      const area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return !!ok;
    } catch (error) {
      return false;
    }
  }

  function copyToClipboard(value) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).then(() => true).catch(() => fallbackCopy(value));
    }
    return Promise.resolve(fallbackCopy(value));
  }

  function appendChatMessage(text, role) {
    if (!chatBodyEl) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg ' + role;
    if (role === 'admin') {
      const avatar = document.createElement('span');
      avatar.className = 'chat-avatar small';
      avatar.setAttribute('aria-hidden', 'true');
      msg.appendChild(avatar);
      msg.appendChild(document.createTextNode(' ' + text));
    } else {
      msg.textContent = text;
    }
    chatBodyEl.appendChild(msg);
    chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
  }

  function appendChatReply(message, copied, opened) {
    if (!chatBodyEl) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg admin';

    const avatar = document.createElement('span');
    avatar.className = 'chat-avatar small';
    avatar.setAttribute('aria-hidden', 'true');
    msg.appendChild(avatar);

    let text;
    if (opened && copied) text = ' Открыл чат в Max. Текст заявки уже скопирован — вставьте его в поле ввода (Ctrl+V) и отправьте.';
    else if (opened) text = ' Открыл чат в Max. Скопируйте текст заявки ниже и вставьте его в поле ввода:';
    else if (copied) text = ' Чат в Max не открылся автоматически. Текст заявки скопирован — откройте диалог по ссылке и вставьте его (Ctrl+V):';
    else text = ' Откройте диалог в Max по ссылке и отправьте текст заявки:';

    msg.appendChild(document.createTextNode(text));

    if (!copied) {
      const pre = document.createElement('pre');
      pre.className = 'chat-copytext';
      pre.textContent = message;
      msg.appendChild(pre);
    }

    const link = document.createElement('a');
    link.className = 'chat-link';
    link.href = MAX_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Открыть чат в Max';
    msg.appendChild(link);

    chatBodyEl.appendChild(msg);
    chatBodyEl.scrollTop = chatBodyEl.scrollHeight;
  }

  if (chatFormEl && chatNameInput && chatTextInput) {
    chatNameInput.addEventListener('input', () => {
      if (chatNameInput.value.trim().length >= 2) chatNameInput.removeAttribute('aria-invalid');
    });
    chatTextInput.addEventListener('input', () => {
      if (chatTextInput.value.trim().length >= 5) chatTextInput.removeAttribute('aria-invalid');
    });

    chatFormEl.addEventListener('submit', (event) => {
      event.preventDefault();

      const name = chatNameInput.value.trim();
      const text = chatTextInput.value.trim();

      if (name.length < 2) {
        chatNameInput.setAttribute('aria-invalid', 'true');
        chatNameInput.focus();
        return;
      }
      if (text.length < 5) {
        chatTextInput.setAttribute('aria-invalid', 'true');
        chatTextInput.focus();
        return;
      }

      const message = 'Заявка на 3D-модель\n' +
        'Имя: ' + name + '\n' +
        'Что нужно: ' + text + '\n' +
        'Сайт: https://wh1rooo.github.io/3d-models-stavropol/';

      appendChatMessage(message, 'user');

      const popup = window.open(MAX_URL, '_blank');
      const opened = !!popup;
      if (popup) {
        try { popup.opener = null; } catch (error) {}
      }

      copyToClipboard(message).then((copied) => {
        appendChatReply(message, copied, opened);
      });

      chatTextInput.value = '';
    });
  }
})();
