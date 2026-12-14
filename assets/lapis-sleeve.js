/* Lapis Laptophoes — interactie (geen dependencies) */
(function () {
  document.documentElement.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 0. Altijd bovenaan beginnen: geen onthouden scrollpositie.
        Alleen met een anker in de URL (bijv. na aanmelden) springen we naar dat stuk. */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  var toTop = function () {
    if (location.hash && location.hash.length > 1 && document.getElementById(location.hash.slice(1))) return;
    var html = document.documentElement, prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    html.style.scrollBehavior = prev;
  };
  toTop();
  window.addEventListener('load', toTop);
  window.addEventListener('pageshow', function (e) { if (e.persisted) toTop(); });

  /* 1. Reveal bij scrollen */
  var reveals = document.querySelectorAll('.sx-reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* 2. Statement-regels lichten één voor één op */
  var lines = document.querySelectorAll('.sx-statement p');
  if (lines.length) {
    var lightUp = function () {
      var trigger = window.innerHeight * 0.68;
      lines.forEach(function (p) {
        p.classList.toggle('is-lit', reduce || p.getBoundingClientRect().top < trigger);
      });
    };
    window.addEventListener('scroll', lightUp, { passive: true });
    window.addEventListener('resize', lightUp);
    lightUp();
  }

  /* 3. Maat/variant-keuze */
  var money = function (cents, format) {
    var v = (cents / 100).toFixed(2).replace('.', ',').replace(',00', ',-');
    return (format || '€{{amount}}').replace(/\{\{\s*\w+\s*\}\}/, v);
  };
  document.querySelectorAll('[data-sx-product]').forEach(function (root) {
    var dataEl = root.querySelector('[data-sx-variants]');
    var variants = dataEl ? JSON.parse(dataEl.textContent) : [];
    var idInput = root.querySelector('input[name="id"]');
    var priceEl = root.querySelector('[data-sx-price]');
    var wasEl = root.querySelector('[data-sx-was]');
    var addBtn = root.querySelector('[data-sx-add]');
    var sizeLabel = root.querySelector('[data-sx-size-label]');
    var fmt = root.getAttribute('data-money-format');

    root.querySelectorAll('.sx-size').forEach(function (btn) {
      btn.addEventListener('click', function () {
        root.querySelectorAll('.sx-size').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        var id = btn.getAttribute('data-variant-id');
        if (idInput) idInput.value = id;
        if (sizeLabel) sizeLabel.textContent = btn.getAttribute('data-title');
        var v = variants.find(function (x) { return String(x.id) === String(id); });
        if (v) {
          if (priceEl) priceEl.textContent = money(v.price, fmt);
          if (wasEl) { wasEl.textContent = v.compare_at_price > v.price ? money(v.compare_at_price, fmt) : ''; }
          if (addBtn) addBtn.disabled = !v.available;
        }
        document.querySelectorAll('[data-sx-sticky-size]').forEach(function (el) { el.textContent = btn.getAttribute('data-title'); });
        if (priceEl) document.querySelectorAll('[data-sx-sticky-price]').forEach(function (el) { el.textContent = priceEl.textContent; });
        var u = new URL(window.location.href);
        if (u.protocol.indexOf('http') === 0 && !root.hasAttribute('data-preview')) {
          u.searchParams.set('variant', id); history.replaceState({}, '', u);
        }
      });
    });

    /* 4. In winkelmand via AJAX, met gewone form-submit als fallback */
    var form = root.querySelector('form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (root.hasAttribute('data-preview')) { toast('Toegevoegd aan je winkelmand (preview)'); return; }
        if (!window.fetch) { form.submit(); return; }
        addBtn && (addBtn.disabled = true);
        fetch((window.Shopify && Shopify.routes ? Shopify.routes.root : '/') + 'cart/add.js', {
          method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form)
        }).then(function (r) {
          if (!r.ok) throw r;
          toast(root.getAttribute('data-added-text') || 'Toegevoegd aan je winkelmand');
          document.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
          setTimeout(function () { if (root.getAttribute('data-goto-cart') === 'true') window.location.href = '/cart'; }, 900);
        }).catch(function () { form.submit(); })
          .finally(function () { addBtn && (addBtn.disabled = false); });
      });
    }
  });

  /* 5. Sticky koopbalk zichtbaar zodra de koopknop uit beeld is */
  var sticky = document.querySelector('.sx-sticky');
  var buy = document.querySelector('[data-sx-buy]');
  var cta = document.querySelector('.sx-cta');
  if (sticky && buy && 'IntersectionObserver' in window) {
    var buyVisible = true, ctaVisible = false;
    var update = function () { sticky.classList.toggle('is-visible', !buyVisible && !ctaVisible); };
    new IntersectionObserver(function (e) { buyVisible = e[0].isIntersecting || e[0].boundingClientRect.top > 0; update(); }).observe(buy);
    if (cta) new IntersectionObserver(function (e) { ctaVisible = e[0].isIntersecting; update(); }).observe(cta);
    var stickyBtn = sticky.querySelector('[data-sx-sticky-add]');
    if (stickyBtn) stickyBtn.addEventListener('click', function () {
      var f = document.querySelector('[data-sx-product] form');
      if (f) { f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); }
    });
  }

  /* 6. Coming soon: aftelklok */
  document.querySelectorAll('[data-sx-countdown]').forEach(function (el) {
    var t = new Date(el.getAttribute('data-sx-countdown')).getTime();
    if (isNaN(t)) { el.hidden = true; return; }
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    var tick = function () {
      var d = Math.max(0, t - Date.now());
      if (d === 0) { el.hidden = true; clearInterval(h); return; }
      el.querySelector('[data-d]').textContent = Math.floor(d / 864e5);
      el.querySelector('[data-h]').textContent = pad(Math.floor(d / 36e5) % 24);
      el.querySelector('[data-m]').textContent = pad(Math.floor(d / 6e4) % 60);
      el.querySelector('[data-s]').textContent = pad(Math.floor(d / 1e3) % 60);
    };
    var h = setInterval(tick, 1000); tick();
  });

  /* 7. Coming soon: knoppen naar het aanmeldformulier */
  document.querySelectorAll('[data-sx-focus-notify], a[href="#notify"]').forEach(function (a) {
    a.addEventListener('click', function (ev) {
      var box = document.querySelector('.sx-notify');
      var input = box && box.querySelector('input[type="email"]');
      if (!box) return;
      ev.preventDefault();
      box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      box.classList.remove('is-flash'); void box.offsetWidth; box.classList.add('is-flash');
      if (input) setTimeout(function () { input.focus({ preventScroll: true }); }, reduce ? 0 : 600);
    });
  });

  /* 8. Preview: aanmelden zonder Shopify */
  document.querySelectorAll('[data-preview] .sx-notify form').forEach(function (f) {
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      f.innerHTML = '<p class="sx-notify__ok" role="status"><span aria-hidden="true">✓</span> Je staat op de lijst. We mailen je zodra de laptophoes live gaat. (preview)</p>';
    });
  });

  /* Toast */
  function toast(msg) {
    var t = document.querySelector('.sx-toast');
    if (!t) { t = document.createElement('div'); t.className = 'sx-toast'; t.setAttribute('role', 'status'); (document.querySelector('.sx') || document.body).appendChild(t); }
    t.textContent = msg; t.classList.add('is-visible');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('is-visible'); }, 2600);
  }
})();
