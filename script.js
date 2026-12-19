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

  /* ---------- Three.js сцена: 3D-модели каталога ---------- */

  const $id = (id) => document.getElementById(id);
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const catalogEl = $id('catalog');
  const featuresEl = $id('features');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- кастомный курсор ---------- */

  if (finePointer && !reduced) {
    const cursorEl = $id('cursor');
    if (cursorEl) {
      doc.classList.add('has-cursor');
      let mx = window.innerWidth / 2;
      let my = window.innerHeight / 2;
      let cx = mx;
      let cy = my;
      let shown = false;

      window.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return;
        mx = event.clientX;
        my = event.clientY;
        if (!shown) {
          shown = true;
          cx = mx;
          cy = my;
          cursorEl.classList.add('is-visible');
        }
        cursorEl.classList.toggle('is-hover', Boolean(event.target.closest('a, button, input, .model-item')));
      }, { passive: true });

      const cursorLoop = () => {
        cx += (mx - cx) * 0.2;
        cy += (my - cy) * 0.2;
        cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
        requestAnimationFrame(cursorLoop);
      };
      requestAnimationFrame(cursorLoop);
    }
  }

  /* ---------- Three.js ---------- */

  let gl = null;

  function initGL() {
    const canvas = $id('gl');
    if (!window.THREE || !canvas) {
      doc.classList.add('no-gl');
      return null;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      doc.classList.add('no-gl');
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setClearColor(0x000000, 0);

    const threeScene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7.8);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x060607);

    const addPanel = (hex, mult, w, h, x, y, z, rx, ry) => {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(mult), side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx || 0, ry || 0, 0);
      envScene.add(mesh);
    };
    addPanel(0xffffff, 3.6, 10, 3, 0, 6.5, 1, -Math.PI / 2, 0);
    addPanel(0xffffff, 2.0, 2.4, 9, -7, 0.5, 1.5, 0, Math.PI / 2);
    addPanel(0xbfd4ff, 1.8, 1.8, 8, 6.6, 1, 0, 0, -Math.PI / 2);
    addPanel(0xff8a4c, 1.1, 4, 4, 0, 1, -7, 0, 0);
    addPanel(0x3b3d44, 0.45, 16, 10, 0, -5, 0, -Math.PI / 2, 0);

    try {
      threeScene.environment = pmrem.fromScene(envScene, 0.02).texture;
    } catch (err) {
      /* environment is optional */
    }
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(4, 6, 6);
    threeScene.add(key);
    const rim = new THREE.DirectionalLight(0xa9c4ff, 1.0);
    rim.position.set(-6, 2, -4);
    threeScene.add(rim);
    const warm = new THREE.PointLight(0xff6a2b, 0.9, 20);
    warm.position.set(2.5, -2.5, 4);
    threeScene.add(warm);
    threeScene.add(new THREE.AmbientLight(0xffffff, 0.12));

    const M = {
      porcelain: new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }),
      silver: new THREE.MeshStandardMaterial({ color: 0xd8d9de, roughness: 0.16, metalness: 1.0 }),
      gunmetal: new THREE.MeshStandardMaterial({ color: 0x646770, roughness: 0.28, metalness: 0.95 }),
      crystal: new THREE.MeshStandardMaterial({ color: 0xb4b7c0, roughness: 0.2, metalness: 0.92, flatShading: true }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.18, metalness: 0.9 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xff7a3a, roughness: 0.34, metalness: 0.55, emissive: 0xff4a12, emissiveIntensity: 0.25 }),
      edge: new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 })
    };

    const buildVase = () => {
      const g = new THREE.Group();
      const pts = [];
      const H = 3.0;
      pts.push(new THREE.Vector2(0.06, -H / 2));
      pts.push(new THREE.Vector2(0.48, -H / 2));
      for (let i = 1; i <= 56; i += 1) {
        const t = i / 56;
        const y = -H / 2 + t * H;
        const neck = smoothstep(0.55, 0.86, t);
        const r = 0.46 + 0.42 * Math.sin(Math.PI * Math.pow(t, 0.9)) * (1 - 0.28 * neck) + 0.22 * Math.pow(t, 6);
        pts.push(new THREE.Vector2(r, y));
      }
      const rTop = pts[pts.length - 1].x;
      pts.push(new THREE.Vector2(rTop - 0.08, H / 2));
      pts.push(new THREE.Vector2(rTop - 0.12, H / 2 - 0.28));

      const geo = new THREE.LatheGeometry(pts, 140);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const t = clamp((y + H / 2) / H, 0, 1);
        const ang = t * Math.PI * 1.32;
        const theta = Math.atan2(z, x);
        const fl = 0.055 * Math.sin(theta * 11 + t * 16) * Math.sin(Math.PI * t);
        const R = Math.hypot(x, z);
        const k = R > 0.001 ? (R + fl) / R : 1;
        const nx = Math.cos(ang) * x - Math.sin(ang) * z;
        const nz = Math.sin(ang) * x + Math.cos(ang) * z;
        pos.setXYZ(i, nx * k, y, nz * k);
      }
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, M.porcelain));
      return g;
    };

    const buildKnot = () => {
      const g = new THREE.Group();
      const geo = new THREE.TorusKnotGeometry(1.0, 0.32, 220, 36, 2, 3);
      const mesh = new THREE.Mesh(geo, M.silver);
      mesh.rotation.x = 0.35;
      g.add(mesh);
      return g;
    };

    const buildCrystal = () => {
      const g = new THREE.Group();
      const geo = new THREE.IcosahedronGeometry(1.45, 1);
      geo.scale(1, 1.14, 1);
      const mesh = new THREE.Mesh(geo, M.crystal);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 8), M.edge));
      g.add(mesh);
      return g;
    };

    const buildOrbit = () => {
      const g = new THREE.Group();
      const makeRing = (r, tube, mat) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 18, 120), mat);
      const outer = makeRing(1.34, 0.085, M.gunmetal);
      const mid = makeRing(1.06, 0.075, M.silver);
      const inner = makeRing(0.8, 0.065, M.amber);
      outer.rotation.x = 0.55;
      mid.rotation.set(1.2, 0.6, 0);
      inner.rotation.set(0.2, 0, 0.7);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.38, 40, 40), M.dark);
      g.add(outer, mid, inner, core);
      g.userData.tick = (dt) => {
        outer.rotation.y += dt * 0.35;
        outer.rotation.z += dt * 0.12;
        mid.rotation.z += dt * 0.5;
        mid.rotation.y -= dt * 0.22;
        inner.rotation.y += dt * 0.8;
        inner.rotation.x += dt * 0.3;
      };
      return g;
    };

    const builders = { vase: buildVase, knot: buildKnot, crystal: buildCrystal, orbit: buildOrbit };
    const world = new THREE.Group();
    threeScene.add(world);
    const fitGroup = new THREE.Group();
    world.add(fitGroup);
    const modelPivot = new THREE.Group();
    fitGroup.add(modelPivot);
    const shardsGroup = new THREE.Group();
    fitGroup.add(shardsGroup);

    const shapes = ['vase', 'knot', 'crystal', 'orbit'];
    const modelGroups = shapes.map((shape) => {
      const g = builders[shape]();
      g.visible = false;
      const box = new THREE.Box3().setFromObject(g);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      g.position.copy(center).multiplyScalar(-1);
      g.userData.size = size;
      modelPivot.add(g);
      return g;
    });

    const shardMats = [M.silver, M.gunmetal, M.amber, M.dark];
    const shardGeos = [
      new THREE.IcosahedronGeometry(0.1, 0),
      new THREE.OctahedronGeometry(0.12, 0),
      new THREE.TetrahedronGeometry(0.14, 0),
      new THREE.BoxGeometry(0.14, 0.14, 0.14)
    ];
    const shards = [];
    for (let i = 0; i < 7; i += 1) {
      const mesh = new THREE.Mesh(shardGeos[i % shardGeos.length], shardMats[i % shardMats.length]);
      const data = {
        mesh,
        radius: 1.55 + Math.random() * 0.5,
        angle: (i / 7) * Math.PI * 2 + Math.random() * 0.4,
        speed: (0.12 + Math.random() * 0.18) * (i % 2 ? 1 : -1),
        y: (Math.random() - 0.5) * 1.9,
        bob: 0.5 + Math.random() * 0.7,
        phase: Math.random() * 6.28,
        rx: 0.2 + Math.random() * 0.5,
        ry: 0.2 + Math.random() * 0.5,
        s: 0.7 + Math.random() * 0.7
      };
      mesh.scale.setScalar(data.s);
      shardsGroup.add(mesh);
      shards.push(data);
    }

    const state = {
      time: 0,
      shown: 0,
      target: 0,
      swapping: false,
      swap: 0,
      px: 0,
      py: 0,
      tx: 0,
      ty: 0,
      cur: { x: 0, y: 0, fit: 0.8, op: 1 }
    };

    const showModel = (index) => {
      modelGroups.forEach((g, i) => { g.visible = i === index; });
      state.shown = index;
      state.swapping = false;
      state.swap = 0;
    };
    showModel(0);

    const computeTargets = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 1024;
      const visH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
      const visW = visH * camera.aspect;
      const cTop = catalogEl ? catalogEl.getBoundingClientRect().top : vh * 2;
      const fTop = featuresEl ? featuresEl.getBoundingClientRect().top : vh * 2;

      const dock = mobile ? 0 : 1 - smoothstep(vh * 0.42, vh * 0.95, cTop);
      const heroX = vw * 0.5;
      const heroY = vh * (mobile ? 0.31 : 0.46);
      let dockX = vw * 0.76;
      let dockW = vw * 0.3;
      let dockY = vh * 0.5;
      if (dockAnchor) {
        const rect = dockAnchor.getBoundingClientRect();
        dockX = rect.left + rect.width / 2;
        dockW = rect.width || dockW;
      }

      const px = lerp(heroX, dockX, dock);
      const py = lerp(heroY, dockY, dock);

      const size = modelGroups[state.target].userData.size;
      const heroFit = Math.min(((mobile ? 0.33 : 0.5) * visH) / size.y, ((mobile ? 0.68 : 0.42) * visW) / size.x);
      const dockFit = Math.min((0.52 * visH) / size.y, ((dockW * 0.86) / vw) * visW / size.x);
      const fit = lerp(heroFit, mobile ? heroFit : dockFit, dock);

      const wx = (px / vw - 0.5) * visW;
      const wy = (0.5 - py / vh) * visH;

      let opacity = smoothstep(vh * 0.45, vh * 0.95, fTop);
      if (mobile) opacity = Math.min(opacity, smoothstep(vh * 0.45, vh * 0.9, cTop));
      opacity = clamp(opacity, 0, 1);

      return { x: wx, y: wy, fit, opacity };
    };

    let last = performance.now();

    const update = (dt, snap) => {
      const y = window.scrollY || 0;
      const target = computeTargets();
      const k = snap ? 1 : 1 - Math.exp(-dt * 7);

      state.px += ((reduced ? 0 : state.tx) - state.px) * k;
      state.py += ((reduced ? 0 : state.ty) - state.py) * k;

      state.cur.x += (target.x - state.cur.x) * k;
      state.cur.y += (target.y - state.cur.y) * k;
      state.cur.fit += (target.fit - state.cur.fit) * k;
      state.cur.op += (target.opacity - state.cur.op) * k;

      if (!reduced) state.time += dt;

      if (state.swapping) {
        if (snap) {
          showModel(state.target);
        } else {
          state.swap += dt * 4.2;
          if (state.swap >= 0.5 && state.shown !== state.target) {
            modelGroups[state.shown].visible = false;
            modelGroups[state.target].visible = true;
            state.shown = state.target;
          }
          if (state.swap >= 1) {
            state.swap = 0;
            state.swapping = false;
          }
        }
      }

      const swapScale = state.swapping ? 1 - 0.42 * Math.sin(Math.PI * clamp(state.swap, 0, 1)) : 1;

      world.position.set(state.cur.x, state.cur.y, 0);
      fitGroup.scale.setScalar(Math.max(state.cur.fit, 0.001));
      modelPivot.scale.setScalar(swapScale);

      const rotTargetY = -0.35 - (reduced ? 0 : (state.time * 0.05 + y * 0.0016)) + state.px * 0.35;
      const rotTargetX = state.py * 0.18 + (reduced ? 0 : Math.sin(state.time * 0.45) * 0.035);
      const rotTargetZ = state.px * -0.04;
      const rk = snap ? 1 : 1 - Math.exp(-dt * 6);
      world.rotation.y += (rotTargetY - world.rotation.y) * rk;
      world.rotation.x += (rotTargetX - world.rotation.x) * rk;
      world.rotation.z += (rotTargetZ - world.rotation.z) * rk;

      for (let i = 0; i < shards.length; i += 1) {
        const s = shards[i];
        const a = s.angle + state.time * s.speed;
        s.mesh.position.set(Math.cos(a) * s.radius, s.y + Math.sin(state.time * s.bob + s.phase) * 0.22, Math.sin(a) * s.radius);
        s.mesh.rotation.x = state.time * s.rx + s.phase;
        s.mesh.rotation.y = state.time * s.ry;
      }

      const active = modelGroups[state.shown];
      if (active && active.visible && active.userData.tick && !reduced) active.userData.tick(dt);

      canvas.style.opacity = state.cur.op.toFixed(3);
      renderer.render(threeScene, camera);
    };

    const loop = (now) => {
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now;
      update(dt, false);
      requestAnimationFrame(loop);
    };

    const resizeGL = () => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      update(0.016, true);
    };

    window.addEventListener('resize', resizeGL);
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      state.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      state.ty = (event.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      state.tx = 0;
      state.ty = 0;
    });

    update(0.016, true);
    if (!reduced) requestAnimationFrame(loop);

    return {
      select(index) {
        state.target = index;
        if (reduced || document.hidden) {
          showModel(index);
          update(0.016, true);
        } else {
          state.swapping = true;
          state.swap = 0;
        }
      },
      snap() {
        update(0.016, true);
      }
    };
  }

  const MODELS_INFO = [
    { name: 'Спираль', polys: '48 200', formats: 'STL · 3MF', desc: 'Витая ваза под сухоцветы. Стены от 1,4 мм, печатается без поддержек на FDM-принтере.' },
    { name: 'Узел', polys: '31 400', formats: 'STL · OBJ', desc: 'Абстрактная скульптура для интерьера и рендера. Гладкая поверхность, минимум поддержек.' },
    { name: 'Кристалл', polys: '12 800', formats: 'STL · 3MF', desc: 'Гранёный многогранник под свечу или LED-подсветку. Быстрая печать — около двух часов.' },
    { name: 'Орбита', polys: '22 600', formats: 'STL · OBJ · 3MF', desc: 'Настольный гироскоп из трёх колец и сферы. Собирается без клея после печати.' }
  ];

  function fillModelUI(index) {
    const model = MODELS_INFO[index];
    if (!model) return;
    const modelDesc = $id('modelDesc');
    const modelPolys = $id('modelPolys');
    const modelFormats = $id('modelFormats');
    const modelPrice = $id('modelPrice');
    const heroModelIdx = $id('heroModelIdx');
    const heroModelName = $id('heroModelName');
    const heroModelMeta = $id('heroModelMeta');
    if (modelDesc) modelDesc.textContent = model.desc;
    if (modelPolys) modelPolys.textContent = model.polys;
    if (modelFormats) modelFormats.textContent = model.formats;
    if (heroModelIdx) heroModelIdx.textContent = String(index + 1).padStart(2, '0');
    if (heroModelName) heroModelName.textContent = model.name;
    if (heroModelMeta) heroModelMeta.textContent = model.polys + ' полигонов · ' + model.formats;
  }

  gl = initGL();
  if (!gl) doc.classList.add('no-gl');
  fillModelUI(0);
  if (gl) gl.select(0);

  Array.from(document.querySelectorAll('.model-item')).forEach((btn, index) => {
    btn.addEventListener('click', () => {
      Array.from(document.querySelectorAll('.model-item')).forEach((other) => {
        const on = other === btn;
        other.classList.toggle('active', on);
        other.setAttribute('aria-pressed', String(on));
      });
      fillModelUI(index);
      if (gl) gl.select(index);
    });
  });

  window.addEventListener('resize', () => {
    if (gl && (document.hidden || reduced)) gl.snap();
  }, { passive: true });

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
