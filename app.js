(() => {
  const P = window.PRODUCTS || [];
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const $ = s => document.querySelector(s);
  const rub = n => n.toLocaleString('ru-RU') + ' ₽';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return (m === 1 && h !== 11) ? a : (m >= 2 && m <= 4 && (h < 10 || h >= 20)) ? b : c; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  const CAT_NAMES = { 'худи': 'Худи', 'олимпийка': 'Олимпийки', 'штаны': 'Штаны', 'джинсы': 'Джинсы', 'свитшот': 'Свитшоты', 'свитер': 'Свитеры', 'куртки_зимние': 'Куртки' };
  const ICON = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M4 12 20 4l-4 16-4-7-8-1z"/></svg>',
  };

  // ---------- состояние ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  let cart = store.get('nos_cart', {});        // id -> ростовок
  let orders = store.get('nos_orders', []);
  let cat = 'all';
  const packSum = p => p.price * p.packQty;
  const saveCart = () => { store.set('nos_cart', cart); renderCartbar(); renderGrid(); };

  // ---------- каталог ----------
  function renderCats() {
    const counts = P.reduce((a, p) => (a[p.cat] = (a[p.cat] || 0) + 1, a), {});
    const list = [['all', 'Все', P.length], ...Object.keys(CAT_NAMES).filter(k => counts[k]).map(k => [k, CAT_NAMES[k], counts[k]])];
    $('#cats').innerHTML = list.map(([k, n, c]) =>
      `<button class="cat${k === cat ? ' is-on' : ''}" data-cat="${k}" aria-pressed="${k === cat}">${n}<b>${c}</b></button>`).join('');
  }

  function renderGrid() {
    const list = P.filter(p => cat === 'all' || p.cat === cat);
    $('#grid').innerHTML = list.map((p, i) => {
      const n = cart[p.id] || 0;
      const badge = p.limited ? '<span class="badge hot">Мало</span>' : (i < 4 && cat === 'all' ? '<span class="badge">Новинка</span>' : '');
      return `<button class="card" data-open="${p.id}" aria-label="${esc(p.title)}, ${rub(p.price)} за штуку">
        <div class="card-ph">
          <img src="${p.photos[0]}" alt="" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async">
          ${badge}
          ${n ? `<span class="in-cart">×${n}</span>` : ''}
        </div>
        <div class="card-name">${esc(p.title)}</div>
        <div class="card-row">
          <span class="card-price">${rub(p.price)} <small>/шт</small></span>
          <span class="card-pack">${p.packQty} шт</span>
        </div>
      </button>`;
    }).join('');
  }

  // ---------- лист товара ----------
  let openId = null;
  function openProduct(id) {
    const p = byId[id]; if (!p) return;
    openId = id;
    $('#pGallery').innerHTML = p.photos.map(src => `<img src="${src}" alt="">`).join('');
    $('#pGallery').scrollLeft = 0;
    $('#pDots').innerHTML = p.photos.length > 1 ? p.photos.map((_, i) => `<span class="${i ? '' : 'on'}"></span>`).join('') : '';
    $('#pTags').innerHTML = [`<span class="tag">${CAT_NAMES[p.cat] || cap(p.cat)}</span>`, p.limited ? '<span class="tag hot">Количество ограничено</span>' : ''].join('');
    $('#pTitle').textContent = p.title;
    const specs = [['Материал', p.material], ['Сезон', p.season], ['Наполнитель', p.fill], ['Выложено', p.date && new Date(p.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })]].filter(r => r[1]);
    $('#pSpecs').innerHTML = specs.map(([k, v]) => `<dt>${k}</dt><dd>${esc(cap(v))}</dd>`).join('');
    $('#pPackQty').textContent = `${p.packQty} шт в ростовке`;
    $('#pSizes').innerHTML = p.sizes.map(s => `<span class="sz">${esc(s)}</span>`).join('');
    $('#pPrice').textContent = rub(p.price) + ' / шт';
    renderStep();
    openSheet('#pSheet');
  }
  function renderStep() {
    const p = byId[openId]; if (!p) return;
    const n = cart[p.id] || 0;
    $('#pPackPrice').textContent = n ? `${n} × ${rub(packSum(p))} = ${rub(n * packSum(p))}` : `Ростовка ${rub(packSum(p))}`;
    $('#pStep').outerHTML = n
      ? `<div class="step" id="pStep"><button data-dec aria-label="Меньше">${ICON.minus}</button><output aria-live="polite">${n}<small>${plural(n, 'ростовка', 'ростовки', 'ростовок')}</small></output><button data-inc aria-label="Больше" ${n >= 20 ? 'disabled' : ''}>${ICON.plus}</button></div>`
      : `<div id="pStep"><button class="add" data-inc>${ICON.plus} В заявку</button></div>`;
  }
  $('#pGallery').addEventListener('scroll', e => {
    const g = e.currentTarget, i = Math.round(g.scrollLeft / g.clientWidth);
    [...$('#pDots').children].forEach((d, k) => d.classList.toggle('on', k === i));
  }, { passive: true });

  // ---------- панель и заявка ----------
  function cartLines() { return Object.entries(cart).filter(([id, n]) => n > 0 && byId[id]).map(([id, n]) => ({ p: byId[id], n })); }
  function renderCartbar() {
    const lines = cartLines();
    const bar = $('#cartbar');
    if (!lines.length || mode !== 'buyer') { bar.hidden = true; return; }
    const packs = lines.reduce((a, l) => a + l.n, 0);
    const pcs = lines.reduce((a, l) => a + l.n * l.p.packQty, 0);
    const sum = lines.reduce((a, l) => a + l.n * packSum(l.p), 0);
    $('#cbCount').textContent = `${packs} ${plural(packs, 'ростовка', 'ростовки', 'ростовок')} · ${pcs} шт`;
    $('#cbSum').textContent = rub(sum);
    bar.hidden = false;
  }

  function openCart() {
    const lines = cartLines();
    const sum = lines.reduce((a, l) => a + l.n * packSum(l.p), 0);
    const saved = store.get('nos_buyer', { name: '', contact: '' });
    $('#cBody').innerHTML = `
      <h2 class="h2" id="cTitle">Ваша заявка</h2>
      <ul class="lines">${lines.map(({ p, n }) => `
        <li class="line"><img src="${p.photos[0]}" alt="">
          <div><div class="line-name">${esc(p.title)}</div><div class="line-meta">${n} × ${p.packQty} шт · ${p.sizes.join(' ')}</div></div>
          <div class="line-sum">${rub(n * packSum(p))}</div></li>`).join('')}
      </ul>
      <div class="total"><span>Итого</span><b>${rub(sum)}</b></div>
      <form id="orderForm" novalidate>
        <label class="field"><span>Как вас зовут</span><input name="name" autocomplete="name" value="${esc(saved.name)}" placeholder="Имя или название магазина"></label>
        <label class="field"><span>Телефон или ник в Telegram</span><input name="contact" autocomplete="tel" value="${esc(saved.contact)}" placeholder="+7 900 000-00-00 или @nick"></label>
        <label class="field"><span>Комментарий</span><textarea name="comment" placeholder="Город, ТК, пожелания по цветам"></textarea></label>
        <div class="err" id="formErr" hidden></div>
        <button class="primary dark" type="submit">${ICON.send} Отправить владельцу</button>
      </form>
      <p class="note">Наличие у поставщиков меняется, поэтому заявку владелец подтверждает вручную. Платить пока ничего не нужно.</p>`;
    openSheet('#cSheet');
  }

  function submitOrder(form) {
    const f = Object.fromEntries(new FormData(form));
    const err = $('#formErr');
    if (!f.name.trim()) { err.textContent = 'Напишите имя, чтобы владелец знал, кому отвечать.'; err.hidden = false; form.name.focus(); return; }
    if (f.contact.replace(/\D/g, '').length < 10 && !/^@\w{4,}/.test(f.contact.trim())) { err.textContent = 'Нужен телефон (10–11 цифр) или ник вида @nick.'; err.hidden = false; form.contact.focus(); return; }
    store.set('nos_buyer', { name: f.name.trim(), contact: f.contact.trim() });
    const no = 1040 + orders.length + 1;
    orders.unshift({ no, at: Date.now(), name: f.name.trim(), contact: f.contact.trim(), comment: f.comment.trim(), status: 'new',
      lines: cartLines().map(({ p, n }) => ({ id: p.id, n, ok: null })) });
    store.set('nos_orders', orders);
    cart = {}; saveCart();
    $('#petrDot').hidden = false;
    $('#cBody').innerHTML = `<div class="done">
      <div class="done-mark">${ICON.check}</div>
      <h2 class="h2">Заявка №${no}<br>у владельца</h2>
      <p>Владелец уточнит наличие у поставщиков и пришлёт подтверждённый состав и сумму сюда же.</p>
      <button class="primary" data-goto="petr">Посмотреть глазами владельца</button>
      <button class="ghost" data-close>Вернуться в каталог</button></div>`;
  }

  // ---------- экран владельца ----------
  function renderOrders() {
    const box = $('#orders');
    if (!orders.length) {
      box.innerHTML = `<div class="empty"><b>Заявок пока нет</b>Переключитесь на «Покупатель», соберите пару ростовок и отправьте заявку — она появится здесь.</div>`;
      return;
    }
    box.innerHTML = orders.map((o, oi) => {
      const all = o.lines.every(l => l.ok !== null);
      const okLines = o.lines.filter(l => l.ok);
      const sum = okLines.reduce((a, l) => a + l.n * packSum(byId[l.id]), 0);
      const reply = all ? (okLines.length
        ? `Здравствуйте, ${o.name}! По заявке №${o.no} в наличии ${okLines.length} из ${o.lines.length}:\n${okLines.map(l => `• ${byId[l.id].title} — ${l.n} ${plural(l.n, 'ростовка', 'ростовки', 'ростовок')}`).join('\n')}\nИтого ${rub(sum)}. Подтверждаете?`
        : `Здравствуйте, ${o.name}! К сожалению, по заявке №${o.no} сейчас ничего нет в наличии. Напишу, как появится.`) : '';
      return `<article class="order">
        <div class="order-head"><div><div class="order-no">№${o.no}</div><span class="order-status${o.status === 'sent' ? ' sent' : ''}">${o.status === 'sent' ? 'Ответ отправлен' : 'Новая'}</span></div>
          <div class="order-who">${esc(o.name)}<br>${esc(o.contact)}</div></div>
        <div class="order-body">${o.lines.map((l, li) => { const p = byId[l.id]; return `
          <div class="oline${l.ok === false ? ' is-no' : ''}"><img src="${p.photos[0]}" alt="">
            <div class="oline-txt"><div class="line-name">${esc(p.title)}</div><div class="line-meta">${l.n} × ${p.packQty} шт · ${rub(l.n * packSum(p))}</div></div>
            <div class="yn" role="group" aria-label="Наличие">
              <button class="y" data-yn="${oi}:${li}:1" aria-pressed="${l.ok === true}" aria-label="Есть">${ICON.check}</button>
              <button class="n" data-yn="${oi}:${li}:0" aria-pressed="${l.ok === false}" aria-label="Нет у поставщика">${ICON.x}</button>
            </div></div>`; }).join('')}
          ${o.comment ? `<p class="note">Комментарий: ${esc(o.comment)}</p>` : ''}
        </div>
        <div class="order-foot">
          ${all ? `<div class="bubble"><span class="bubble-who">Покупатель получит в Telegram:</span>${esc(reply)}</div>
            ${o.status === 'sent' ? '' : `<button class="primary" data-send="${oi}">${ICON.send} Отправить покупателю</button>`}`
            : `<p class="note">Отметьте каждую позицию: <b>есть</b> или <b>нет у поставщика</b>. Ответ покупателю соберётся сам.</p>`}
        </div></article>`;
    }).join('');
  }

  // ---------- режимы и листы ----------
  let mode = 'buyer';
  function setMode(m) {
    mode = m;
    document.querySelectorAll('.mode-btn').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    $('#buyer').hidden = m !== 'buyer';
    $('#petr').hidden = m !== 'petr';
    if (m === 'petr') { $('#petrDot').hidden = true; renderOrders(); }
    renderCartbar();
    window.scrollTo({ top: 0 });
  }
  let lastFocus = null;
  function openSheet(sel) {
    lastFocus = document.activeElement;
    const s = $(sel); s.classList.add('is-open'); s.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => s.querySelector('.sheet-x')?.focus({ preventScroll: true }), 50);
  }
  function closeSheets() {
    document.querySelectorAll('.sheet.is-open').forEach(s => { s.classList.remove('is-open'); s.setAttribute('aria-hidden', 'true'); });
    document.body.style.overflow = '';
    lastFocus?.focus?.({ preventScroll: true });
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('button,[data-close]'); if (!t) return;
    if (t.dataset.cat) {
      cat = t.dataset.cat; renderCats(); renderGrid();
      const nav = $('#cats');
      if (nav.classList.contains('is-stuck')) window.scrollTo({ top: $('#grid').getBoundingClientRect().top + scrollY - topH() - nav.offsetHeight - 8 });
      nav.querySelector('.is-on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (t.dataset.open) { openProduct(+t.dataset.open); return; }
    if (t.hasAttribute('data-inc')) { cart[openId] = Math.min(20, (cart[openId] || 0) + 1); saveCart(); renderStep(); return; }
    if (t.hasAttribute('data-dec')) { cart[openId] = Math.max(0, (cart[openId] || 0) - 1); if (!cart[openId]) delete cart[openId]; saveCart(); renderStep(); return; }
    if (t.dataset.mode) { setMode(t.dataset.mode); return; }
    if (t.id === 'cartbar' || t.closest('#cartbar')) { openCart(); return; }
    if (t.dataset.goto) { closeSheets(); setMode(t.dataset.goto); return; }
    if (t.dataset.yn) { const [oi, li, v] = t.dataset.yn.split(':').map(Number); const l = orders[oi].lines[li]; l.ok = (l.ok === !!v) ? null : !!v; store.set('nos_orders', orders); renderOrders(); return; }
    if (t.dataset.send) { orders[+t.dataset.send].status = 'sent'; store.set('nos_orders', orders); renderOrders(); return; }
    if (t.hasAttribute('data-close')) { closeSheets(); return; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'orderForm') { e.preventDefault(); submitOrder(e.target); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheets(); });

  // Telegram Mini App: если открыто внутри Telegram — растянуть окно
  try { window.Telegram?.WebApp?.ready(); window.Telegram?.WebApp?.expand(); } catch {}

  // липкие категории: высота шапки → CSS-переменная, тень, когда прилипли
  const topH = () => $('.top').offsetHeight;
  const syncTop = () => document.documentElement.style.setProperty('--top-h', topH() + 'px');
  new ResizeObserver(syncTop).observe($('.top')); syncTop();
  const syncStuck = () => { const n = $('#cats'); n.classList.toggle('is-stuck', mode === 'buyer' && n.getBoundingClientRect().top <= topH() + 0.5 && scrollY > 0); };
  addEventListener('scroll', syncStuck, { passive: true });

  renderCats(); renderGrid(); renderCartbar();
  if (orders.some(o => o.status === 'new')) $('#petrDot').hidden = false;
})();
