// Shows the photo for the current time of day. The photos, their times and colors are in photos.js.
//
// Addresses:  (none)          follows the visitor's clock
//             #floating-gate  one photo, held in place
//             #day            all of them, midnight to midnight
(() => {
  const all = PHOTOS.map((p) => {
    const [h, m, s = 0] = p.at.split(':').map(Number);
    return { ...p, start: h * 3600 + m * 60 + s, kind: p.h > p.w ? 'phone' : 'desktop' };
  }).sort((a, b) => a.start - b.start);
  const portrait = matchMedia('(max-width: 900px) and (orientation: portrait)');
  const automatic = () => portrait.matches ? 'phone' : 'desktop';
  let preferred = null, weather = 'all', format, photos;

  // The clock, time scale, buttons, swipes and gallery all use the same sequence.
  const matchesWeather = (p) => weather === 'all' || p.weather === weather;
  const select = (kind) => {
    format = kind;
    photos = all.filter((p) => (format === 'all' || p.kind === format) && matchesWeather(p));
  };

  const small = (p) => `photos/small/${p.id}.webp`;
  const large = (p) => `photos/large/${p.id}.webp`;

  const clock = () => {
    const d = new Date();
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  };
  const say = (seconds) => {
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60;
    return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm');
  };

  // Keep second precision, since two photographs can share the same minute.
  const photoAt = (seconds) => {
    let i = photos.length - 1;
    while (i >= 0 && photos[i].start > seconds) i--;
    return i < 0 ? photos.length - 1 : i;
  };

  let view, held, index;   // 'now' or 'day'; the time being held, or null to follow the clock; the photo showing

  const read = () => {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { /* Unknown address. Follow the clock. */ }
    const pinned = all.find((p) => p.id === id);
    view = id === 'day' ? 'day' : 'now';
    // An explicit photo address always wins, even across devices.
    if (pinned && !matchesWeather(pinned)) weather = 'all';
    if (view === 'now' && !pinned && preferred === 'all') preferred = null;
    select(pinned?.kind ?? preferred ?? automatic());
    held = pinned?.start ?? null;
    index = pinned ? photos.indexOf(pinned) : photoAt(clock());
  };

  const paint = (p) => {
    const root = document.documentElement.style;
    root.setProperty('--bg', p.bg);
    root.setProperty('--ink', p.ink);
    document.querySelector('meta[name="theme-color"]').content = p.bg;
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="${p.bg}" d="M0 0h32v32H0z"/><path fill="${p.ink}" d="M8 0h24v24H8z"/></svg>`;
    document.querySelector('link[rel="icon"]').href = 'data:image/svg+xml,' + encodeURIComponent(icon);
  };

  read();
  paint(photos[index]);

  document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);
    const stage = $('photo'), save = $('save'), range = $('range'), grid = $('grid');

    // Photos fade over one another. Each opens with its small file, then the large one lands on top.
    const layers = new Map();
    let settle;

    const show = async (p) => {
      let layer = layers.get(p.id);
      if (!layer) {
        layer = document.createElement('div');
        layer.className = p.kind === 'phone' ? 'tall' : 'wide';
        const img = new Image();
        img.alt = '';
        img.src = small(p);
        layer.append(img);
        stage.append(layer);
      }
      layers.delete(p.id);
      layers.set(p.id, layer);

      try { await layer.firstChild.decode(); } catch { /* keep going: the large file may still load */ }
      if (photos[index] !== p || view !== 'now') return;
      for (const other of layers.values()) other.classList.toggle('on', other === layer);
      for (const [id, old] of layers) {
        if (layers.size <= 8) break;
        layers.delete(id);
        old.remove();
      }

      clearTimeout(settle);
      settle = setTimeout(async () => {
        if (view !== 'now' || photos[index] !== p) return;
        if (layer.childElementCount < 2) {
          const img = new Image();
          img.alt = '';
          img.src = large(p);
          try { await img.decode(); } catch { return; }
          if (layer.childElementCount < 2) layer.append(img);
        }
        if (!navigator.connection?.saveData && view === 'now' && photos[index] === p) [1, photos.length - 1].forEach((d) => { new Image().src = large(photos[(index + d) % photos.length]); });
      }, 120);
    };

    const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };

    const scale = $('scale'), marks = $('marks');
    const position = (seconds) => (seconds / 86400 * 100) + '%';
    const dots = new Map(all.map((photo) => {
      const dot = document.createElement('i');
      dot.style.left = position(photo.start);
      marks.append(dot);
      return [photo, dot];
    }));
    let marked, previousTime, sequence;
    const drawTime = (glide = false) => {
      const seconds = held ?? clock(), at = position(seconds), time = $('time');
      if (sequence !== photos) {
        const visible = new Set(photos);
        dots.forEach((dot, p) => dot.classList.toggle('muted', !visible.has(p)));
        sequence = photos;
      }
      const active = dots.get(photos[index]);
      if (marked !== active) {
        marked?.classList.remove('current');
        active.classList.add('current');
        marked = active;
      }
      // Never chase the pointer or sweep backwards across the entire day at midnight.
      scale.classList.toggle('glide', glide && Math.abs(seconds - previousTime) < 43200);
      previousTime = seconds;
      $('hand').style.left = at;
      set(time, say(seconds));
      const width = time.offsetWidth;
      time.style.left = 'clamp(0px, calc(' + at + ' - ' + width / 2 + 'px), calc(100% - ' + width + 'px))';
      range.value = seconds;
      range.setAttribute('aria-valuetext', say(seconds) + ', ' + photos[index].title);
    };

    // A small lift under the pointer makes the photo positions easier to find.
    const hover = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    const lift = (x) => {
      const width = scale.clientWidth;
      for (const p of photos) {
        const distance = Math.abs(p.start / 86400 * width - x);
        const dot = dots.get(p);
        if (distance < 32) dot.style.setProperty('--lift', (-5 * (1 - distance / 32)) + 'px');
        else dot.style.removeProperty('--lift');
      }
    };
    range.addEventListener('pointermove', (e) => {
      if (hover.matches) lift(e.clientX - scale.getBoundingClientRect().left);
    });
    range.addEventListener('pointerleave', () => lift(Infinity));
    const realign = () => { if (view === 'now') drawTime(); };
    window.addEventListener('resize', realign);
    document.fonts.ready.then(realign);

    // Share the displayed photograph, even when this tab is following the clock.
    const copy = $('copy');
    let feedback;
    copy.addEventListener('click', async () => {
      const url = new URL(document.querySelector('link[rel=canonical]').href);
      url.hash = photos[index].id;
      try {
        await navigator.clipboard.writeText(url.href);
        set(copy, 'Copied');
        clearTimeout(feedback);
        feedback = setTimeout(() => set(copy, 'Copy link'), 1800);
      } catch {
        window.prompt('Copy the link to this photograph', url.href);
      }
    });

    const drawNow = (glide) => {
      const p = photos[index];
      set(copy, 'Copy link');
      set($('title'), p.title);
      set($('place'), p.place);
      set($('kind'), (p.approximate ? 'Taken around ' : 'Taken at ') + say(p.start));
      set($('size'), `${p.w} × ${p.h}, ${p.mb.toFixed(1)} MB`);
      stage.dataset.kind = p.kind;
      stage.setAttribute('aria-label', p.alt);
      save.href = `${DOWNLOADS}${p.id}.jpg`;
      save.download = save.pathname.split('/').pop();
      save.target = save.origin === location.origin ? '' : '_blank';   // browsers only save files from the same address
      save.setAttribute('aria-label', `Download ${p.title}, ${p.mb.toFixed(1)} MB`);
      $('back').hidden = held === null;
      drawTime(glide);
      show(p);
    };

    const markNow = () => {
      const now = photos[photoAt(clock())];
      all.forEach((p, i) => {
        const label = (p.approximate ? '≈ ' : '') + say(p.start);
        set(grid.children[i].firstChild, label + (p === now ? ', now' : ''));
      });
    };

    const drawDay = () => {
      if (!grid.childElementCount) {
        grid.append(...all.map((p) => {
          const tile = document.createElement('a'), time = document.createElement('span'), img = new Image();
          tile.className = 'tile';
          tile.href = `#${p.id}`;
          tile.title = `${p.title}, ${p.place}`;
          tile.dataset.kind = p.kind;
          tile.style.setProperty('--bg', p.bg);
          tile.style.setProperty('--ink', p.ink);
          img.loading = 'lazy';
          img.alt = p.title;
          img.width = p.w;
          img.height = p.h;
          img.src = small(p);
          tile.append(time, img);
          return tile;
        }));
      }
      const visible = new Set(photos);
      all.forEach((p, i) => { grid.children[i].hidden = !visible.has(p); });
      grid.dataset.show = format;
      markNow();
    };

    const filters = $('filters');
    const groups = [...filters.children];
    const alignIndicators = () => {
      for (const group of groups) {
        const active = group.querySelector('[aria-pressed="true"]');
        const row = group.getBoundingClientRect();
        if (!active || !row.width) continue;
        const rect = active.getBoundingClientRect();
        // Keep the line short beneath compact, icon-only touch targets.
        const width = rect.width <= 44 ? Math.min(rect.width, 22) : rect.width;
        const left = rect.left - row.left + (rect.width - width) / 2;
        group.style.setProperty('--indicator', 'translateX(' + left + 'px) scaleX(' + width / row.width + ')');
      }
    };
    const indicatorObserver = new ResizeObserver(alignIndicators);
    filters.querySelectorAll('[role="group"], button').forEach(el => indicatorObserver.observe(el));
    let filterState;
    const drawFilters = (day) => {
      const state = [view, format, weather].join('/');
      if (state === filterState) return;
      filterState = state;
      const anchor = day ? $('bar').querySelector('h1') : $('intro');
      if (anchor.nextElementSibling !== filters) anchor.after(filters);
      for (const b of filters.querySelectorAll('button')) {
        const active = b.dataset.show ? b.dataset.show === format : b.dataset.weather === weather;
        b.setAttribute('aria-pressed', active);
      }
      if (day) {
        const available = all.filter(matchesWeather);
        for (const el of filters.querySelectorAll('[data-count]')) {
          const kind = el.dataset.count;
          set(el, String(kind === 'all' ? available.length : available.filter((p) => p.kind === kind).length));
        }
      }
      alignIndicators();
    };
    set($('intro').querySelector('[data-count]'), String(all.length));

    const draw = (glide = true) => {
      const p = photos[index], day = view === 'day';
      paint(p);
      $('now').hidden = day;
      $('day').hidden = !day;
      document.title = day ? 'The whole day — Hours by Dennis Mo' :
        held === null ? 'Hours — Wallpapers by Dennis Mo' : `${p.title} — Hours by Dennis Mo`;
      drawFilters(day);
      if (day) drawDay(); else drawNow(glide);
    };

    // Links change the address, and the page follows it, so Back and shared links work.
    let dayTop = 0;
    history.scrollRestoration = 'manual';
    addEventListener('scroll', () => { if (view === 'day') dayTop = scrollY; }, { passive: true });
    const follow = () => {
      const from = view;
      read();
      draw();
      if (view === from) return;
      scrollTo(0, view === 'day' ? dayTop : 0);
      $(view).querySelector('h1').focus({ preventScroll: true });
    };
    addEventListener('hashchange', follow);
    document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      if (location.hash) location.hash = ''; else follow();
    }));

    const keep = () => { try { history.replaceState(null, '', `#${photos[index].id}`); } catch { /* opened as a file */ } };
    const step = (d) => {
      index = (index + d + photos.length) % photos.length;
      held = photos[index].start;
      keep();
      draw();
    };

    $('earlier').addEventListener('click', () => step(-1));
    $('later').addEventListener('click', () => step(1));

    range.addEventListener('input', () => {
      held = Number(range.value);
      index = photoAt(held);
      draw(false);
    });
    range.addEventListener('change', keep);
    range.addEventListener('keydown', (e) => {
      const delta = { ArrowLeft: -60, ArrowRight: 60, ArrowUp: 60, ArrowDown: -60 }[e.key];
      if (!delta) return;
      e.preventDefault();
      held = Math.min(86399, Math.max(0, Number(range.value) + delta));
      index = photoAt(held);
      keep();
      draw();
    });

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.target === range) return;
      if (view === 'now' && e.key === 'ArrowLeft') step(-1);
      if (view === 'now' && e.key === 'ArrowRight') step(1);
      if (view === 'day' && e.key === 'Escape') location.hash = '';
    });

    let from = null;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') from = [e.clientX, e.clientY]; });
    stage.addEventListener('pointercancel', () => { from = null; });
    stage.addEventListener('pointerup', (e) => {
      if (!from) return;
      const x = e.clientX - from[0], y = e.clientY - from[1];
      from = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1);
    });

    const changeSequence = (kind) => {
      select(kind);
      index = photoAt(held ?? clock());
      if (held !== null) keep();
      if (view === 'day') { dayTop = 0; scrollTo(0, 0); }
      draw();
    };

    filters.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.getAttribute('aria-pressed') === 'true') return;
      if (button.dataset.show) preferred = button.dataset.show;
      if (button.dataset.weather) weather = button.dataset.weather;
      changeSequence(button.dataset.show || format);
    });
    portrait.addEventListener('change', () => {
      if (preferred === null && held === null) changeSequence(automatic());
    });

    // Follow the clock while the page stays open.
    const tick = () => {
      if (view === 'day') {
        const now = photoAt(clock());
        if (index !== now) { index = now; markNow(); }
        return;
      }
      if (held !== null) return;
      const i = photoAt(clock());
      if (i === index) return drawTime();
      index = i;
      draw();
    };
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

    draw(false);

    // Fetch the small files once the page is quiet, so dragging through the day is instant.
    addEventListener('load', () => setTimeout(() => {
      if (view !== 'now' || navigator.connection?.saveData) return;
      for (const p of photos) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = small(p);
      }
    }, 1500));
  });
})();
