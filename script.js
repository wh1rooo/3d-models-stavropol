(() => {
  'use strict';

  const doc = document.documentElement;
  doc.classList.add('js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const money = (n) => `${n} ₽`;
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CONTACTS = {
    telegram: 'https://t.me/forma_models',
    email: 'hello@forma-models.ru',
    makerworld: 'https://makerworld.com/'
  };

  const MODELS = [
    {
      id: 'spiral', name: 'Спираль', cat: 'Декор · ваза', price: 490,
      polys: '48 200', formats: 'STL · 3MF', shape: 'vase',
      desc: 'Витая ваза под сухоцветы. Стены от 1,4 мм, печатается без поддержек на FDM-принтере.',
      tags: ['ваза', 'декор', 'сухоцветы', 'интерьер', 'подарок', 'цветы']
    },
    {
      id: 'knot', name: 'Узел', cat: 'Арт-объект', price: 690,
      polys: '31 400', formats: 'STL · OBJ', shape: 'knot',
      desc: 'Абстрактная скульптура для интерьера и рендера. Гладкая поверхность, минимум поддержек.',
      tags: ['арт', 'скульптура', 'интерьер', 'абстракция', 'декор', 'подарок']
    },
    {
      id: 'crystal', name: 'Кристалл', cat: 'Геометрия · ночник', price: 390,
      polys: '12 800', formats: 'STL · 3MF', shape: 'crystal',
      desc: 'Гранёный многогранник под свечу или LED-подсветку. Быстрая печать — около двух часов.',
      tags: ['кристалл', 'ночник', 'светильник', 'подсвечник', 'лампа', 'геометрия', 'подарок']
    },
    {
      id: 'orbit', name: 'Орбита', cat: 'Механика · гироскоп', price: 590,
      polys: '22 600', formats: 'STL · OBJ · 3MF', shape: 'orbit',
      desc: 'Настольный гироскоп из трёх колец и сферы. Собирается без клея после печати.',
      tags: ['гироскоп', 'механика', 'орбита', 'настольный', 'антистресс', 'подарок']
    }
  ];

  const $ = (id) => document.getElementById(id);
  const header = $('header');
  const burger = $('burger');
  const mobileMenu = $('mobileMenu');
  const navLinks = Array.from(document.querySelectorAll('.nav a[data-nav]'));
  const scrollBar = $('scrollBar');
  const scrollHint = document.querySelector('.scroll-hint');
  const heroWord = $('heroWord');
  const catalogEl = $('catalog');
  const featuresEl = $('features');
  const howEl = $('how');
  const dockAnchor = document.querySelector('[data-dock]');
  const toastEl = $('toast');

  let lenis = null;
  let menuOpen = false;
  let drawerOpen = false;
  let modalOpen = false;
  let findOpen = false;
  let lastFocus = null;

  /* ---------- scroll lock ---------- */

  function syncLock() {
    const locked = menuOpen || drawerOpen || modalOpen || findOpen;
    document.body.classList.toggle('is-locked', locked);
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
  }

  /* ---------- toast ---------- */

  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  /* ---------- mobile menu ---------- */

  function setMenu(open) {
    if (!burger || !mobileMenu) return;
    menuOpen = open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    syncLock();
  }

  function closeMenu() {
    if (menuOpen) setMenu(false);
  }

  if (burger && mobileMenu) {
    burger.addEventListener('click', () => setMenu(!menuOpen));
    mobileMenu.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeMenu();
    });
  }

  /* ---------- cart state ---------- */

  const CART_KEY = 'forma-cart-v1';
  const ORDERS_KEY = 'forma-orders-v1';
  const modelById = (id) => MODELS.find((m) => m.id === id);
  let cart = [];

  try {
    const stored = JSON.parse(window.localStorage.getItem(CART_KEY) || '[]');
    if (Array.isArray(stored)) {
      cart = stored.filter((item) => item && modelById(item.id) && item.qty > 0).map((item) => ({ id: item.id, qty: clamp(parseInt(item.qty, 10) || 1, 1, 99) }));
    }
  } catch (err) {
    cart = [];
  }

  function saveCart() {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* storage unavailable */
    }
  }

  const cartQty = () => cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSum = () => cart.reduce((sum, item) => sum + modelById(item.id).price * item.qty, 0);

  const cartBtn = $('cartOpen');
  const cartCountEl = $('cartCount');
  const mobileCartCount = $('mobileCartCount');
  const cartDrawer = $('cartDrawer');
  const drawerBackdrop = $('drawerBackdrop');
  const cartItemsEl = $('cartItems');
  const cartTitleCount = $('cartTitleCount');
  const cartTotalEl = $('cartTotal');
  const checkoutBtn = $('checkoutBtn');

  function renderCart() {
    const qty = cartQty();
    if (cartCountEl) cartCountEl.textContent = String(qty);
    if (mobileCartCount) mobileCartCount.textContent = String(qty);
    if (cartTitleCount) cartTitleCount.textContent = String(qty);
    if (cartBtn) cartBtn.classList.toggle('has-items', qty > 0);
    if (cartTotalEl) cartTotalEl.textContent = money(cartSum());
    if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;

    if (!cartItemsEl) return;
    if (cart.length === 0) {
      cartItemsEl.innerHTML = '<p class="cart-empty">Корзина пуста. Выберите модель в каталоге — она появится здесь, и её можно будет оформить.</p>';
      return;
    }

    cartItemsEl.innerHTML = cart.map((item) => {
      const model = modelById(item.id);
      return (
        '<div class="cart-item" data-id="' + model.id + '">' +
          '<div><span class="ci-name">' + model.name + '</span><span class="ci-cat">' + model.cat + ' · ' + model.formats + '</span></div>' +
          '<span class="ci-price">' + money(model.price * item.qty) + '</span>' +
          '<div class="ci-controls">' +
            '<span class="qty">' +
              '<button type="button" data-cart-action="minus" aria-label="Уменьшить количество">−</button>' +
              '<span>' + item.qty + '</span>' +
              '<button type="button" data-cart-action="plus" aria-label="Увеличить количество">+</button>' +
            '</span>' +
            '<button type="button" class="ci-remove" data-cart-action="remove">Удалить</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function addToCart(id) {
    const model = modelById(id);
    if (!model) return;
    const item = cart.find((entry) => entry.id === id);
    if (item) item.qty = clamp(item.qty + 1, 1, 99);
    else cart.push({ id, qty: 1 });
    saveCart();
    renderCart();
    toast('«' + model.name + '» в корзине');
    if (cartCountEl) {
      cartCountEl.classList.add('bump');
      window.setTimeout(() => cartCountEl.classList.remove('bump'), 260);
    }
  }

  if (cartItemsEl) {
    cartItemsEl.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-cart-action]');
      if (!btn) return;
      const row = btn.closest('.cart-item');
      if (!row) return;
      const id = row.dataset.id;
      const item = cart.find((entry) => entry.id === id);
      if (!item) return;
      const action = btn.dataset.cartAction;

      if (action === 'plus') item.qty = clamp(item.qty + 1, 1, 99);
      if (action === 'minus') item.qty -= 1;
      if (action === 'remove' || item.qty <= 0) cart = cart.filter((entry) => entry.id !== id);

      saveCart();
      renderCart();
    });
  }

  /* ---------- cart drawer ---------- */

  function openDrawer() {
    if (!cartDrawer) return;
    closeMenu();
    drawerOpen = true;
    cartDrawer.classList.add('is-open');
    if (drawerBackdrop) drawerBackdrop.classList.add('is-open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    syncLock();
    renderCart();
    const closeBtn = $('cartClose');
    if (closeBtn) closeBtn.focus();
  }

  function closeDrawer() {
    if (!drawerOpen) return;
    drawerOpen = false;
    if (cartDrawer) {
      cartDrawer.classList.remove('is-open');
      cartDrawer.setAttribute('aria-hidden', 'true');
    }
    if (drawerBackdrop) drawerBackdrop.classList.remove('is-open');
    syncLock();
  }

  if (cartBtn) cartBtn.addEventListener('click', openDrawer);
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);
  const cartCloseBtn = $('cartClose');
  if (cartCloseBtn) cartCloseBtn.addEventListener('click', closeDrawer);
  const footerCart = $('footerCart');
  if (footerCart) footerCart.addEventListener('click', openDrawer);
  const mobileCart = $('mobileCart');
  if (mobileCart) mobileCart.addEventListener('click', openDrawer);
  if (checkoutBtn) checkoutBtn.addEventListener('click', () => { if (cart.length) openModal(); });

  /* ---------- checkout modal ---------- */

  const modal = $('checkoutModal');
  const modalBody = $('modalBody');

  function orderRows() {
    return cart.map((item) => {
      const model = modelById(item.id);
      return '<div class="ms-row"><span>' + model.name + ' × ' + item.qty + '</span><b>' + money(model.price * item.qty) + '</b></div>';
    }).join('') + '<div class="ms-row ms-total"><span>Итого</span><b>' + money(cartSum()) + '</b></div>';
  }

  function renderCheckoutForm() {
    if (!modalBody) return;
    modalBody.innerHTML =
      '<p class="micro"><i>[ ORDER ]</i> — ОФОРМЛЕНИЕ</p>' +
      '<h3 id="modalTitle">Почти готово</h3>' +
      '<div class="modal-summary">' + orderRows() + '</div>' +
      '<form id="checkoutForm" novalidate>' +
        '<label class="field"><span>Как вас зовут</span>' +
          '<input type="text" id="orderName" name="name" autocomplete="name" placeholder="Иван" required aria-describedby="orderNameError">' +
          '<em class="field-error" id="orderNameError">Укажите имя — хотя бы две буквы.</em>' +
        '</label>' +
        '<label class="field"><span>Email или Telegram</span>' +
          '<input type="text" id="orderContact" name="contact" autocomplete="email" placeholder="you@mail.ru или @nickname" required aria-describedby="orderContactError">' +
          '<em class="field-error" id="orderContactError">Оставьте контакт для связи по заказу.</em>' +
        '</label>' +
        '<button class="btn btn-light btn-block" type="submit">Подтвердить заказ <span class="arrow" aria-hidden="true">→</span></button>' +
        '<p class="cart-note">Демо-режим: заказ сохранится только в этом браузере. Оплата и отправка файлов подключаются при запуске магазина.</p>' +
      '</form>';

    const form = $('checkoutForm');
    const nameInput = $('orderName');
    const contactInput = $('orderContact');
    if (!form || !nameInput || !contactInput) return;

    const clearError = (input, errorId, valid) => {
      if (valid) {
        input.setAttribute('aria-invalid', 'false');
        const err = $(errorId);
        if (err) err.classList.remove('is-visible');
      }
    };
    nameInput.addEventListener('input', () => clearError(nameInput, 'orderNameError', nameInput.value.trim().length >= 2));
    contactInput.addEventListener('input', () => clearError(contactInput, 'orderContactError', contactInput.value.trim().length >= 3));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const nameOk = nameInput.value.trim().length >= 2;
      const contactOk = contactInput.value.trim().length >= 3;
      nameInput.setAttribute('aria-invalid', nameOk ? 'false' : 'true');
      contactInput.setAttribute('aria-invalid', contactOk ? 'false' : 'true');
      $('orderNameError').classList.toggle('is-visible', !nameOk);
      $('orderContactError').classList.toggle('is-visible', !contactOk);
      if (!nameOk) { nameInput.focus(); return; }
      if (!contactOk) { contactInput.focus(); return; }
      if (!cart.length) { closeModal(); return; }

      const order = {
        code: 'F-' + (1000 + Math.floor(Math.random() * 9000)),
        items: cart.map((item) => ({ name: modelById(item.id).name, qty: item.qty, price: modelById(item.id).price })),
        total: cartSum(),
        name: nameInput.value.trim(),
        contact: contactInput.value.trim(),
        date: new Date().toISOString()
      };

      try {
        const prev = JSON.parse(window.localStorage.getItem(ORDERS_KEY) || '[]');
        const list = Array.isArray(prev) ? prev : [];
        list.push(order);
        window.localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(-20)));
      } catch (err) {
        /* storage unavailable */
      }

      cart = [];
      saveCart();
      renderCart();
      renderOrderSuccess(order);
      toast('Заказ ' + order.code + ' сохранён');
    });
  }

  function renderOrderSuccess(order) {
    if (!modalBody) return;
    modalBody.innerHTML =
      '<div class="modal-success">' +
        '<p class="micro"><i>[ ORDER ]</i> — ГОТОВО</p>' +
        '<h3>Заказ оформлен</h3>' +
        '<p>Спасибо, ' + escapeHtml(order.name) + '! Состав заказа сохранён, номер заказа:</p>' +
        '<span class="order-code">№ ' + order.code + ' · ' + money(order.total) + '</span>' +
        '<p>Демо-режим: данные остались в этом браузере. Оплата и отправка файлов подключаются после настройки магазина.</p>' +
        '<button class="btn btn-light btn-block" type="button" data-close-modal>Понятно</button>' +
      '</div>';
    const btn = modalBody.querySelector('[data-close-modal]');
    if (btn) {
      btn.addEventListener('click', closeModal);
      btn.focus();
    }
  }

  function openModal() {
    if (!modal || !modalBody || !cart.length) return;
    lastFocus = drawerOpen && cartBtn ? cartBtn : document.activeElement;
    closeDrawer();
    closeMenu();
    modalOpen = true;
    renderCheckoutForm();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    syncLock();
    const first = $('orderName');
    if (first) first.focus();
  }

  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    if (modal) {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    }
    syncLock();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-modal]')) closeModal();
    });
    const modalClose = $('modalClose');
    if (modalClose) modalClose.addEventListener('click', closeModal);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (findOpen) closeFindModal();
    else if (modalOpen) closeModal();
    else if (drawerOpen) closeDrawer();
    else if (menuOpen) { closeMenu(); if (burger) burger.focus(); }
  });

  /* ---------- smooth scroll (Lenis) + anchors ---------- */

  if (window.Lenis && !reduced) {
    try {
      lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    } catch (err) {
      lenis = null;
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash) return;
    const target = hash === '#top' ? document.body : document.querySelector(hash);
    if (!target) return;

    event.preventDefault();
    closeMenu();

    if (lenis) {
      if (hash === '#top') lenis.scrollTo(0, { duration: 1.5 });
      else lenis.scrollTo(target, { offset: -(header ? header.offsetHeight : 64) - 4, duration: 1.45 });
    } else {
      const top = hash === '#top' ? 0 : target.getBoundingClientRect().top + (window.scrollY || 0) - (header ? header.offsetHeight : 64) - 4;
      window.scrollTo({ top: Math.max(top, 0), behavior: reduced ? 'auto' : 'smooth' });
    }
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', hash === '#top' ? window.location.pathname + window.location.search : hash);
    }
  });

  /* ---------- custom cursor ---------- */

  if (finePointer && !reduced) {
    const cursor = $('cursor');
    if (cursor) {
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
          cursor.classList.add('is-visible');
        }
        cursor.classList.toggle('is-hover', Boolean(event.target.closest('a, button, input, .model-item')));
      }, { passive: true });

      const cursorLoop = () => {
        cx += (mx - cx) * 0.2;
        cy += (my - cy) * 0.2;
        cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
        requestAnimationFrame(cursorLoop);
      };
      requestAnimationFrame(cursorLoop);
    }
  }

  /* ---------- catalog UI ---------- */

  const modelButtons = Array.from(document.querySelectorAll('.model-item'));
  const detailEl = $('modelDetail');
  const modelDesc = $('modelDesc');
  const modelPolys = $('modelPolys');
  const modelFormats = $('modelFormats');
  const modelPrice = $('modelPrice');
  const heroModelIdx = $('heroModelIdx');
  const heroModelName = $('heroModelName');
  const heroModelMeta = $('heroModelMeta');
  const addToCartBtn = $('addToCart');
  let activeModel = 0;
  let detailTimer = 0;

  function fillModelUI(index) {
    const model = MODELS[index];
    if (!model) return;
    if (modelDesc) modelDesc.textContent = model.desc;
    if (modelPolys) modelPolys.textContent = model.polys;
    if (modelFormats) modelFormats.textContent = model.formats;
    if (modelPrice) modelPrice.textContent = money(model.price);
    if (heroModelIdx) heroModelIdx.textContent = String(index + 1).padStart(2, '0');
    if (heroModelName) heroModelName.textContent = model.name;
    if (heroModelMeta) heroModelMeta.textContent = model.polys + ' полигонов · ' + model.formats;
  }

  function selectModel(index, instant) {
    if (index === activeModel && !instant) return;
    const changed = index !== activeModel;
    activeModel = index;
    modelButtons.forEach((btn) => {
      const on = parseInt(btn.dataset.model, 10) === index;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (gl) gl.select(index);

    if (!changed) {
      fillModelUI(index);
      return;
    }

    if (reduced || instant || !detailEl) {
      fillModelUI(index);
      return;
    }

    detailEl.classList.add('is-swapping');
    window.clearTimeout(detailTimer);
    detailTimer = window.setTimeout(() => {
      fillModelUI(index);
      detailEl.classList.remove('is-swapping');
    }, 180);
  }

  modelButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectModel(parseInt(btn.dataset.model, 10)));
  });

  if (addToCartBtn) {
    addToCartBtn.addEventListener('click', () => addToCart(MODELS[activeModel].id));
  }

  /* ---------- search + custom model request ---------- */

  const searchInput = $('modelSearch');
  const searchClear = $('searchClear');
  const searchStatus = $('searchStatus');
  const searchEmpty = $('searchEmpty');
  const findModal = $('findModal');
  const findBody = $('findBody');
  let findOpenedAt = 0;

  const normalizeText = (value) => String(value).toLowerCase().replace(/ё/g, 'е').trim();

  function applySearch(raw) {
    const query = normalizeText(raw);
    const words = query ? query.split(/\s+/).filter(Boolean) : [];
    const visible = [];

    modelButtons.forEach((btn) => {
      const index = parseInt(btn.dataset.model, 10);
      const model = MODELS[index];
      if (!model) return;
      const haystack = normalizeText([model.name, model.cat, model.desc, (model.tags || []).join(' ')].join(' '));
      const match = !words.length || words.every((word) => haystack.includes(word));
      btn.hidden = !match;
      if (match) visible.push(index);
    });

    if (searchClear) searchClear.hidden = !raw;
    if (searchEmpty) searchEmpty.hidden = visible.length > 0;
    if (searchStatus) {
      if (!query) searchStatus.textContent = modelButtons.length + ' модели в подборке';
      else if (visible.length) searchStatus.textContent = 'Найдено: ' + visible.length + ' из ' + modelButtons.length;
      else searchStatus.textContent = 'Ничего не найдено';
    }

    if (visible.length && !visible.includes(activeModel)) selectModel(visible[0]);
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => applySearch(searchInput.value));
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && searchInput.value) {
        event.stopPropagation();
        searchInput.value = '';
        applySearch('');
      }
    });
  }
  if (searchClear && searchInput) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      applySearch('');
      searchInput.focus();
    });
  }

  function findText(data) {
    return 'Заявка на поиск 3D-модели\nИмя: ' + data.name + '\nКонтакт: ' + data.contact + '\nМодель: ' + data.query;
  }

  function setFindError(input, errorId, invalid) {
    if (input) input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    const err = $(errorId);
    if (err) err.classList.toggle('is-visible', !!invalid);
  }

  function renderFindForm(prefill) {
    if (!findBody) return;
    findBody.innerHTML =
      '<p class="micro"><i>[ FIND ]</i> — ПОИСК МОДЕЛИ</p>' +
      '<h3 id="findTitle">Какую модель ищете?</h3>' +
      '<p class="modal-lead">Опишите модель, назначение и размеры или пришлите ссылку — проверим файлы под печать и вернёмся с вариантами и ценой. Ссылку на MakerWorld тоже можно.</p>' +
      '<form id="findForm" novalidate>' +
        '<label class="field"><span>Как вас зовут</span><input type="text" id="findName" name="name" autocomplete="name" placeholder="Иван" required aria-describedby="findNameError"><em class="field-error" id="findNameError">Укажите имя — хотя бы две буквы.</em></label>' +
        '<label class="field"><span>Telegram, WhatsApp или email</span><input type="text" id="findContact" name="contact" autocomplete="email" placeholder="@nickname, +7… или you@mail.ru" required aria-describedby="findContactError"><em class="field-error" id="findContactError">Оставьте контакт для ответа — хотя бы 3 символа.</em></label>' +
        '<label class="field"><span>Что за модель</span><textarea id="findQuery" name="query" rows="4" placeholder="Например: ваза под сухоцветы высотой 20 см, или ссылка на модель с MakerWorld" required aria-describedby="findQueryError"></textarea><em class="field-error" id="findQueryError">Опишите модель или вставьте ссылку — хотя бы 5 символов.</em></label>' +
        '<div class="hp" aria-hidden="true"><label for="findCompany">Компания</label><input type="text" id="findCompany" name="company" tabindex="-1" autocomplete="off"></div>' +
        '<label class="consent"><input type="checkbox" id="findConsent" name="consent" required aria-describedby="findConsentError"><span>Согласен на обработку персональных данных. Без спама — только ответ по заявке.</span></label>' +
        '<em class="field-error" id="findConsentError">Без согласия не смогу принять заявку.</em>' +
        '<button class="btn btn-light btn-block" type="submit" id="findSubmit">Отправить заявку <span class="arrow" aria-hidden="true">→</span></button>' +
        '<p class="cart-note">Или напишите: <a href="' + CONTACTS.telegram + '" target="_blank" rel="noopener noreferrer">Telegram</a> · <a href="mailto:' + CONTACTS.email + '">' + CONTACTS.email + '</a> · <a href="' + CONTACTS.makerworld + '" target="_blank" rel="noopener noreferrer">MakerWorld ↗</a></p>' +
      '</form>';

    const form = $('findForm');
    const nameInput = $('findName');
    const contactInput = $('findContact');
    const queryInput = $('findQuery');
    const consentInput = $('findConsent');
    const honey = $('findCompany');
    if (!form || !nameInput || !contactInput || !queryInput || !consentInput) return;

    if (prefill) queryInput.value = prefill;

    const validName = () => nameInput.value.trim().length >= 2;
    const validContact = () => contactInput.value.trim().length >= 3;
    const validQuery = () => queryInput.value.trim().length >= 5;

    nameInput.addEventListener('input', () => { if (nameInput.getAttribute('aria-invalid') === 'true' && validName()) setFindError(nameInput, 'findNameError', false); });
    contactInput.addEventListener('input', () => { if (contactInput.getAttribute('aria-invalid') === 'true' && validContact()) setFindError(contactInput, 'findContactError', false); });
    queryInput.addEventListener('input', () => { if (queryInput.getAttribute('aria-invalid') === 'true' && validQuery()) setFindError(queryInput, 'findQueryError', false); });
    consentInput.addEventListener('change', () => { if (consentInput.checked) setFindError(consentInput, 'findConsentError', false); });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const okName = validName();
      const okContact = validContact();
      const okQuery = validQuery();
      const okConsent = consentInput.checked;

      setFindError(nameInput, 'findNameError', !okName);
      setFindError(contactInput, 'findContactError', !okContact);
      setFindError(queryInput, 'findQueryError', !okQuery);
      setFindError(consentInput, 'findConsentError', !okConsent);

      let firstInvalid = null;
      if (!okName) firstInvalid = nameInput;
      else if (!okContact) firstInvalid = contactInput;
      else if (!okQuery) firstInvalid = queryInput;
      else if (!okConsent) firstInvalid = consentInput;
      if (firstInvalid) { firstInvalid.focus(); return; }

      const data = {
        name: nameInput.value.trim(),
        contact: contactInput.value.trim(),
        query: queryInput.value.trim(),
        company: honey ? honey.value : '',
        consent: 'да',
        elapsed: Date.now() - findOpenedAt,
        page: window.location.href
      };

      if (data.company !== '') {
        renderFindSuccess(data);
        return;
      }

      const finish = (ok) => { if (ok) renderFindSuccess(data); else renderFindFallback(data); };

      if (window.location.protocol === 'file:' || !window.fetch) {
        finish(false);
        return;
      }

      const submit = $('findSubmit');
      if (submit) { submit.disabled = true; submit.textContent = 'Отправляю…'; }

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 10000) : 0;

      fetch('send.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          contact: data.contact,
          phone: '',
          problem: 'Поиск 3D-модели: ' + data.query,
          company: data.company,
          consent: data.consent,
          elapsed: data.elapsed,
          page: data.page
        }),
        signal: controller ? controller.signal : undefined
      }).then((response) => {
        if (timer) window.clearTimeout(timer);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then((json) => finish(!!(json && json.ok))).catch(() => {
        if (timer) window.clearTimeout(timer);
        finish(false);
      });
    });
  }

  function renderFindSuccess(data) {
    if (!findBody) return;
    findBody.innerHTML =
      '<div class="modal-success">' +
        '<span class="check-ok" aria-hidden="true">✓</span>' +
        '<p class="micro"><i>[ FIND ]</i> — ПРИНЯТО</p>' +
        '<h3>Заявка отправлена</h3>' +
        '<p>Спасибо, ' + escapeHtml(data.name) + '! Свяжусь с вами по контакту ' + escapeHtml(data.contact) + ', чтобы уточнить детали и предложить варианты моделей.</p>' +
        '<a class="btn btn-light btn-block" href="' + CONTACTS.makerworld + '" target="_blank" rel="noopener noreferrer">Пока посмотреть MakerWorld ↗</a>' +
        '<button class="btn btn-ghost btn-block" type="button" data-close-find>Понятно</button>' +
      '</div>';
    toast('Заявка на поиск отправлена');
  }

  function renderFindFallback(data) {
    if (!findBody) return;
    const text = findText(data);
    const tg = CONTACTS.telegram;
    const mail = 'mailto:' + CONTACTS.email + '?subject=' + encodeURIComponent('Поиск 3D-модели') + '&body=' + encodeURIComponent(text);
    findBody.innerHTML =
      '<div class="modal-success">' +
        '<p class="micro"><i>[ FIND ]</i> — ПОЧТИ ГОТОВО</p>' +
        '<h3>Отправьте заявку в один тап</h3>' +
        '<p>Автоматическая отправка сейчас недоступна. Текст заявки уже готов — выберите удобный способ:</p>' +
        '<div class="fallback-actions">' +
          '<a class="btn btn-light btn-block" href="' + tg + '" target="_blank" rel="noopener noreferrer">Открыть Telegram</a>' +
          '<a class="btn btn-ghost btn-block" href="' + mail + '">Отправить на почту</a>' +
          '<button class="btn btn-ghost btn-block" type="button" id="copyFind">Скопировать текст заявки</button>' +
        '</div>' +
        '<p class="modal-lead">Или поищите готовую модель на <a href="' + CONTACTS.makerworld + '" target="_blank" rel="noopener noreferrer">MakerWorld ↗</a>.</p>' +
        '<button class="btn btn-light btn-block" type="button" data-close-find>Закрыть</button>' +
      '</div>';
    const copyBtn = $('copyFind');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => {
            copyBtn.textContent = 'Текст скопирован';
            toast('Текст заявки скопирован');
          }).catch(() => { copyBtn.textContent = 'Выделите текст вручную'; });
        } else {
          copyBtn.textContent = 'Выделите текст вручную';
        }
      });
    }
  }

  function openFindModal(prefill) {
    if (!findModal || !findBody) return;
    lastFocus = document.activeElement;
    findOpenedAt = Date.now();
    closeMenu();
    findOpen = true;
    renderFindForm(typeof prefill === 'string' ? prefill : '');
    findModal.classList.add('is-open');
    findModal.setAttribute('aria-hidden', 'false');
    syncLock();
    const first = $('findName');
    if (first) first.focus();
  }

  function closeFindModal() {
    if (!findOpen) return;
    findOpen = false;
    if (findModal) {
      findModal.classList.remove('is-open');
      findModal.setAttribute('aria-hidden', 'true');
    }
    syncLock();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  document.querySelectorAll('[data-open-find]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prefill = searchInput && searchInput.value.trim() ? searchInput.value.trim() : '';
      openFindModal(prefill);
    });
  });

  if (findModal) {
    findModal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close-find]')) closeFindModal();
    });
    const findClose = $('findClose');
    if (findClose) findClose.addEventListener('click', closeFindModal);
  }

  /* ---------- reveal on scroll ---------- */

  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ---------- scroll UI ---------- */

  const navSections = ['catalog', 'features', 'how'].map((id) => document.getElementById(id)).filter(Boolean);

  function updateScrollUI() {
    const y = window.scrollY || 0;
    const vh = window.innerHeight || 1;
    const max = Math.max(document.documentElement.scrollHeight - vh, 1);
    const headerH = header ? header.offsetHeight : 64;

    if (scrollBar) scrollBar.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(4)})`;
    if (header) header.classList.toggle('is-scrolled', y > 16);

    if (howEl) {
      const r = howEl.getBoundingClientRect();
      const probe = headerH * 0.65;
      if (header) header.classList.toggle('is-light', r.top <= probe && r.bottom > probe);
    }

    let current = '';
    const line = y + headerH + 200;
    navSections.forEach((section) => {
      if (section.offsetTop <= line) current = section.id;
    });
    navLinks.forEach((link) => {
      const on = link.dataset.nav === current;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

    if (scrollHint) scrollHint.classList.toggle('is-hidden', y > vh * 0.22);

    if (heroWord && !reduced) {
      const hp = clamp(y / vh, 0, 1.7);
      heroWord.style.transform = `translateX(-50%) translate3d(0, ${(hp * 150).toFixed(1)}px, 0) scale(${(1 - hp * 0.05).toFixed(3)})`;
      heroWord.style.opacity = (1 - smoothstep(0.5, 1.05, hp)).toFixed(3);
    }
  }

  window.addEventListener('scroll', () => {
    updateScrollUI();
    if (gl && (document.hidden || reduced)) gl.snap();
  }, { passive: true });
  window.addEventListener('resize', () => {
    updateScrollUI();
    if (gl && (document.hidden || reduced)) gl.snap();
  });

  /* ---------- Three.js scene ---------- */

  let gl = null;

  function initGL() {
    const canvas = $('gl');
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

    const scene = new THREE.Scene();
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
      scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    } catch (err) {
      /* environment is optional */
    }
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(4, 6, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9c4ff, 1.0);
    rim.position.set(-6, 2, -4);
    scene.add(rim);
    const warm = new THREE.PointLight(0xff6a2b, 0.9, 20);
    warm.position.set(2.5, -2.5, 4);
    scene.add(warm);
    scene.add(new THREE.AmbientLight(0xffffff, 0.12));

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
    scene.add(world);
    const fitGroup = new THREE.Group();
    world.add(fitGroup);
    const modelPivot = new THREE.Group();
    fitGroup.add(modelPivot);
    const shardsGroup = new THREE.Group();
    fitGroup.add(shardsGroup);

    const modelGroups = MODELS.map((model) => {
      const g = builders[model.shape]();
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
      renderer.render(scene, camera);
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

  /* ---------- boot ---------- */

  gl = initGL();

  if (!gl) {
    doc.classList.add('no-gl');
  }

  renderCart();
  fillModelUI(0);
  if (gl) gl.select(0);
  updateScrollUI();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      updateScrollUI();
      if (document.hidden && gl) gl.snap();
    }).catch(() => {});
  }

  if (document.hidden && gl) gl.snap();
})();
