// Every choice of timeline and orientation looks up the same second of the day.
(() => {
  if (typeof PHOTOS === 'undefined' || typeof TIMELINES === 'undefined') return;
  const secondsOf = (value) => {
    const [h, m, s = 0] = value.split(':').map(Number);
    return h * 3600 + m * 60 + s;
  };
  const photosById = new Map(PHOTOS.map(p => [p.id, {
    ...p,
    title: p.title.toLowerCase(), place: p.place.toLowerCase(), alt: p.alt.toLowerCase(),
    start: secondsOf(p.at), kind: p.h > p.w ? 'phone' : 'desktop'
  }]));
  const worlds = Object.entries(TIMELINES).map(([id, source]) => {
    const all = source.trim().split(/\s+/).map(key => photosById.get(key))
      .filter(Boolean).sort((a, b) => a.start - b.start);
    return { id, name: id, all, desktop: all.filter(p => p.kind === 'desktop'), phone: all.filter(p => p.kind === 'phone') };
  }).filter(w => w.desktop.length && w.phone.length);
  if (!worlds.length) return;

  const portrait = matchMedia('(max-width: 900px) and (orientation: portrait)');
  const automatic = () => portrait.matches ? 'phone' : 'desktop';
  let preferred = null, world, format, photos, view, held, index;
  const select = (kind) => {
    format = kind;
    photos = world[kind];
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

  // Each last photo holds through midnight until the first one starts.
  const photoAt = (seconds, list = photos) => {
    let i = list.length - 1;
    while (i >= 0 && list[i].start > seconds) i--;
    return i < 0 ? list.length - 1 : i;
  };
  const stamp = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const directions = { desktop: 'horizontal', phone: 'vertical', all: 'all' };
  const address = (target, kind) => {
    const suffix = (kind ? '/' + directions[kind] : '') + (target === 'day' && held !== null ? '/' + stamp(held) : '');
    if (!suffix && world === worlds[0] && target === 'now') return '';
    if (!suffix && world === worlds[0] && target === 'day') return '#day';
    return '#' + world.id + '/' + target + suffix;
  };
  const currentAddress = () => view === 'day' ? address('day', format) :
    held === null ? address('now', preferred) : address(stamp(held), format);
  const keep = () => {
    try { history.replaceState(null, '', location.pathname + location.search + currentAddress()); }
    catch { /* Some local file previews disable history changes. */ }
  };
  const read = () => {
    let hash = '';
    try { hash = decodeURIComponent(location.hash.slice(1)); } catch { /* Follow the clock. */ }
    const parts = hash.split('/').filter(Boolean);
    const named = worlds.find(w => w.id === parts[0]);
    if (named) parts.shift();
    const [target, orientation] = parts;
    const parsed = Object.keys(directions).find(key => directions[key] === orientation);
    const gallery = target === 'day';
    // Keep every old #photo-id URL usable even when it lives outside moments.
    const containing = worlds.find(w => w.all.some(p => p.id === target));
    world = named || containing || worlds[0];
    const pinned = world.all.find(p => p.id === target);
    if (parsed && parsed !== 'all') preferred = parsed;
    else if (!parsed && !pinned) preferred = null;
    view = gallery ? 'day' : 'now';
    select(pinned?.kind || (gallery && parsed === 'all' ? 'all' : preferred || automatic()));
    const time = gallery ? parts[2] : target;
    const timed = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time);
    held = timed ? secondsOf(time) : pinned?.start ?? null;
    index = photoAt(held ?? clock());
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

    // Either image can appear first, even when the other request stalls.
    const layers = new Map();
    const error = $('image-error'), loading = $('loading');
    let request = 0, settle, timeout, waiting;

    const show = (p, scrub = false, retry = false) => {
      const token = ++request;
      clearTimeout(settle);
      clearTimeout(timeout);
      clearTimeout(waiting);
      error.hidden = loading.hidden = true;
      const current = () => request === token && view === 'now' && photos[index] === p;
      const layer = layers.get(p.id) || document.createElement('div');
      if (!layer.parentNode) stage.append(layer);
      layers.delete(p.id);
      layers.set(p.id, layer);
      let shown = false, failures = 0;
      const reveal = () => {
        if (!current() || shown) return;
        shown = true;
        clearTimeout(timeout);
        clearTimeout(waiting);
        loading.hidden = error.hidden = true;
        for (const other of layers.values()) other.classList.toggle('on', other === layer);
        for (const [id, old] of layers) {
          if (layers.size <= 7) break;
          layers.delete(id);
          old.remove();
        }
        scheduleNext();
      };
      const unavailable = () => {
        if (!current() || shown) return;
        clearTimeout(waiting);
        loading.hidden = true;
        error.hidden = false;
        stop();
      };
      const fetchImage = (full) => {
        if (!current()) return;
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.onload = () => {
          if (!current() || layer.dataset.large) return;
          if (full) layer.dataset.large = 'true';
          layer.replaceChildren(img);
          reveal();
          if (full && !navigator.connection?.saveData) {
            for (const d of [-1, 1]) new Image().src = large(photos[(index + d + photos.length) % photos.length]);
          }
        };
        img.onerror = () => { if (++failures === 2) unavailable(); };
        img.src = (full ? large(p) : small(p)) + (retry ? '?retry=' + Date.now() : '');
      };
      if (layer.firstChild) reveal();
      else {
        waiting = setTimeout(() => { if (current() && !shown) loading.hidden = false; }, 350);
        timeout = setTimeout(unavailable, 9000);
        fetchImage(false);
      }
      if (!layer.dataset.large) {
        if (scrub) settle = setTimeout(() => fetchImage(true), 120);
        else fetchImage(true);
      }
    };
    $('retry').addEventListener('click', () => show(photos[index], false, true));

    // Start the interval only once the selected photo is visible.
    const play = $('play'), duration = 5000;
    let playing = false, timer, progress;
    const clearPlayback = () => {
      clearTimeout(timer);
      timer = null;
      progress?.cancel();
    };
    const stop = () => {
      playing = false;
      clearPlayback();
      play.classList.remove('playing');
      play.title = 'play slideshow';
      play.setAttribute('aria-label', play.title);
    };
    const scheduleNext = () => {
      if (!playing || timer != null || document.hidden || view !== 'now') return;
      progress = play.querySelector('.progress').animate?.(
        [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration, easing: 'linear' }
      );
      timer = setTimeout(() => step(1), duration);
    };
    play.addEventListener('click', () => {
      if (playing) return stop();
      playing = true;
      play.classList.add('playing');
      play.title = 'pause slideshow';
      play.setAttribute('aria-label', play.title);
      step(1);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearPlayback();
      else if (playing && stage.querySelector('.on')) scheduleNext();
    });

    const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };

    const scale = $('scale'), marks = $('marks');
    const position = (seconds) => (seconds / 86400 * 100) + '%';
    const dots = new Map(Array.from(photosById.keys(), id => {
      const dot = document.createElement('i');
      dot.className = 'muted';
      marks.append(dot);
      return [id, dot];
    }));
    let marked, previousTime, sequence;
    const drawTime = (glide = false) => {
      const seconds = held ?? clock(), at = position(seconds), time = $('time');
      if (sequence !== photos) {
        const starts = new Map(photos.map(p => [p.id, p.start]));
        dots.forEach((dot, id) => {
          dot.classList.toggle('muted', !starts.has(id));
          if (starts.has(id)) dot.style.left = position(starts.get(id));
          dot.style.removeProperty('--lift');
        });
        sequence = photos;
      }
      const active = dots.get(photos[index].id);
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
    const hover = matchMedia('(hover: hover)');
    const lift = (x) => {
      const width = scale.clientWidth;
      for (const p of photos) {
        const distance = Math.abs(p.start / 86400 * width - x);
        const dot = dots.get(p.id);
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
    document.fonts?.ready.then(realign);

    // Share the displayed photograph, even when this tab is following the clock.
    const copy = $('copy');
    let feedback;
    copy.addEventListener('click', async () => {
      const url = new URL(document.querySelector('link[rel=canonical]').href);
      url.hash = address(stamp(held ?? clock()), format);
      try {
        await navigator.clipboard.writeText(url.href);
        set(copy, 'copied');
        clearTimeout(feedback);
        feedback = setTimeout(() => set(copy, 'copy link'), 1800);
      } catch {
        window.prompt('copy the link to this photograph', url.href);
      }
    });

    const drawNow = (glide) => {
      const p = photos[index];
      set(copy, 'copy link');
      set($('title'), p.title);
      set($('place'), p.place);
      set($('kind'), (p.approximate ? 'taken around ' : 'taken at ') + say(p.start));
      set($('size'), `${p.w} × ${p.h}, ${p.mb.toFixed(1)} mb`);
      stage.dataset.kind = p.kind;
      stage.setAttribute('aria-label', p.alt);
      save.href = `${DOWNLOADS}${p.id}.jpg`;
      $('original').href = save.href;
      save.download = save.pathname.split('/').pop();
      save.target = save.origin === location.origin ? '' : '_blank';   // browsers only save files from the same address
      save.setAttribute('aria-label', `download ${p.title}, ${p.mb.toFixed(1)} mb`);
      $('back').hidden = held === null;
      drawTime(glide);
      show(p, !glide && held !== null);
    };

    const markNow = () => {
      const now = photoAt(clock());
      photos.forEach((p, i) => set(grid.children[i].firstChild, say(p.start) + (i === now ? ', now' : '')));
    };
    const drawDay = () => {
      grid.dataset.show = format;
      grid.replaceChildren(...photos.map((p, i) => {
        const tile = document.createElement('a'), time = document.createElement('span'), img = new Image();
        tile.className = 'tile';
        tile.href = address(p.id, p.kind);
        tile.title = p.title + ', ' + p.place + (p.approximate ? ' · taken around ' : ' · taken at ') + say(p.start);
        tile.dataset.kind = p.kind;
        tile.style.setProperty('--bg', p.bg);
        tile.style.setProperty('--ink', p.ink);
        img.loading = i < 8 ? 'eager' : 'lazy';
        img.alt = p.title;
        img.width = p.w;
        img.height = p.h;
        thumbnail(img, p);
        tile.append(time, img);
        return tile;
      }));
      markNow();
    };

    const filters = $('filters');
    // The stack previews the active timeline and its neighbours at one instant.
    const trigger = $('theme-trigger'), menu = $('theme-menu'), choices = $('choices');
    const title = $('theme-name'), stack = $('stack');
    const neighbour = delta => worlds[(worlds.indexOf(world) + delta + worlds.length) % worlds.length];
    const preview = (w, seconds) => {
      const list = w[format === 'all' ? preferred || automatic() : format];
      return list[photoAt(seconds, list)];
    };
    const thumbnail = (img, p) => {
      if (img.dataset.id === p.id) return;
      img.dataset.id = p.id;
      img.style.backgroundColor = p.bg;
      img.onerror = () => { img.onerror = null; img.src = large(p); };
      img.src = small(p);
    };
    const options = worlds.map(w => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.theme = w.id;
      button.innerHTML = '<img alt=""><span></span><i aria-hidden="true"></i>';
      set(button.querySelector('span'), w.name);
      choices.append(button);
      button.addEventListener('click', () => {
        closeMenu(true);
        switchTo(w);
      });
      return { w, button, img: button.querySelector('img'), strip: button.querySelector('i') };
    });
    // The width of a colour is the length of time that photo is on screen.
    const spectrum = (list) => {
      const stops = [list[list.length - 1].bg + ' 0 ' + position(list[0].start)];
      list.forEach((p, i) => {
        stops.push(p.bg + ' ' + position(p.start) + ' ' + position(list[i + 1]?.start ?? 86400));
      });
      return 'linear-gradient(to right, ' + stops.join(',') + ')';
    };
    const renderMenu = (seconds) => {
      const kind = format === 'all' ? preferred || automatic() : format;
      set($('menu-time'), say(seconds));
      choices.style.setProperty('--at', position(seconds));
      for (const { w, button, img, strip } of options) {
        const p = preview(w, seconds);
        thumbnail(img, p);
        button.setAttribute('aria-pressed', w === world);
        button.title = w.name + ' · ' + p.title;
        if (strip.dataset.kind !== kind) {
          strip.dataset.kind = kind;
          strip.style.backgroundImage = spectrum(w[kind]);
        }
      }
    };
    let lastTheme;
    const drawStack = () => {
      const seconds = held ?? clock();
      const changed = world !== lastTheme;
      if (changed) {
        const sign = world === worlds[(worlds.indexOf(lastTheme) + worlds.length - 1) % worlds.length] ? -1 : 1;
        set(title, world.name);
        trigger.setAttribute('aria-label', 'timelines, ' + world.name);
        filters.dataset.theme = world.id;
        if (lastTheme) {
          title.animate?.([{ transform: 'translateY(' + sign * 9 + 'px)', opacity: .1 }, { transform: 'none', opacity: 1 }], {duration: 320, easing: 'ease-out'});
          stack.animate?.([{ transform: 'translateY(' + sign * 7 + 'px) rotate(' + sign * 9 + 'deg)' }, { transform: 'none' }], {duration: 440, easing: 'cubic-bezier(.2,.85,.25,1.3)'});
        }
        lastTheme = world;
      }
      [-1, 1, 0].forEach((delta, i) => thumbnail(stack.children[i], preview(neighbour(delta), seconds)));
      if (!menu.hidden) renderMenu(seconds);
    };
    const positionMenu = () => {
      if (menu.hidden) return;
      const box = trigger.getBoundingClientRect();
      const left = Math.max(10, Math.min(box.left, innerWidth - menu.offsetWidth - 10));
      const top = Math.max(10, Math.min(box.bottom + 10, innerHeight - menu.offsetHeight - 10));
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.transformOrigin = (box.left + box.width / 2 - left) + 'px 0';
    };
    const closeMenu = (focus = false) => {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (focus) trigger.focus({ preventScroll: true });
    };
    trigger.addEventListener('click', () => {
      if (!menu.hidden) return closeMenu();
      renderMenu(held ?? clock());
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      positionMenu();
      menu.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', e => {
      if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target)) closeMenu();
    });
    document.addEventListener('focusin', e => {
      if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target)) closeMenu();
    });
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, { passive: true });
    const switchTo = (w) => {
      if (w === world) return;
      world = w;
      changeSequence(format);
    };
    $('previous-theme').addEventListener('click', () => switchTo(neighbour(-1)));
    $('next-theme').addEventListener('click', () => switchTo(neighbour(1)));

    const orientation = filters.querySelector('[role="group"]');
    const alignIndicators = () => {
      const active = orientation.querySelector('[aria-pressed="true"]');
      if (!active) return;
      const rect = active.getBoundingClientRect();
      orientation.style.setProperty('--x', (rect.left - orientation.getBoundingClientRect().left) + 'px');
      orientation.style.setProperty('--w', rect.width + 'px');
    };
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(alignIndicators);
      [orientation, ...orientation.children].forEach(el => observer.observe(el));
    }
    window.addEventListener('resize', alignIndicators);
    document.fonts?.ready.then(alignIndicators);
    let filterState;
    const drawFilters = day => {
      const state = [view, format, world.id].join('/');
      if (state !== filterState) {
        filterState = state;
        const anchor = day ? $('bar').querySelector('h1') : $('intro');
        if (anchor.nextElementSibling !== filters) anchor.after(filters);
        for (const b of orientation.children) {
          b.setAttribute('aria-pressed', b.dataset.show === format);
          set(b.querySelector('[data-count]'), String(world[b.dataset.show].length));
        }
        alignIndicators();
      }
      drawStack();
    };
    set($('intro').querySelector('[data-count]'), String(photosById.size));

    const draw = (glide = true) => {
      const p = photos[index], day = view === 'day';
      if (day) { ++request; clearTimeout(settle); }
      paint(p);
      $('now').hidden = day;
      $('day').hidden = !day;
      document.title = day ? 'the whole day — hours by dennis mo' :
        held === null ? 'hours — wallpapers by dennis mo' : `${p.title} — hours by dennis mo`;
      $('back').href = $('bar').querySelector('a.end').href = address('now', preferred) || '#';
      document.querySelector('.controls a.end').href = address('day', format);
      drawFilters(day);
      if (day) drawDay(); else drawNow(glide);
    };

    // Links change the address, and the page follows it, so Back and shared links work.
    let dayTop = 0;
    try { history.scrollRestoration = 'manual'; } catch { /* Some embedded browsers own scrolling. */ }
    addEventListener('scroll', () => { if (view === 'day') dayTop = scrollY; }, { passive: true });
    const follow = () => {
      closeMenu();
      stop();
      const from = view;
      read();
      draw();
      if (view === from) return;
      scrollTo(0, view === 'day' ? dayTop : 0);
      $(view).querySelector('h1').focus({ preventScroll: true });
    };
    addEventListener('hashchange', follow);

    const step = (d) => {
      clearPlayback();
      index = (index + d + photos.length) % photos.length;
      held = photos[index].start;
      keep();
      draw();
    };

    const manualStep = (d) => { stop(); step(d); };
    $('earlier').addEventListener('click', () => manualStep(-1));
    $('later').addEventListener('click', () => manualStep(1));

    const seek = (seconds, glide) => {
      stop();
      held = seconds;
      index = photoAt(held);
      draw(glide);
    };

    // Map the pointer to the drawn scale. Native slider thumbs have different
    // widths across browsers and can land just before a photo's exact second.
    let drag;
    const seekAt = (clientX, snap) => {
      const { left, width } = scale.getBoundingClientRect();
      const x = Math.max(0, Math.min(width, clientX - left));
      let seconds = Math.min(86399, Math.round(x / width * 86400));
      if (snap) {
        let nearest = 6;
        for (const p of photos) {
          const distance = Math.abs(x - width * p.start / 86400);
          if (distance < nearest) { nearest = distance; seconds = p.start; }
        }
      }
      seek(seconds, snap);
    };
    range.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      range.focus({ preventScroll: true });
      range.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, moved: false };
      seekAt(e.clientX, true);
    });
    range.addEventListener('pointermove', (e) => {
      if (drag?.id !== e.pointerId) return;
      if (Math.abs(e.clientX - drag.x) > 3) drag.moved = true;
      if (drag.moved) seekAt(e.clientX, false);
    });
    range.addEventListener('lostpointercapture', (e) => {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      keep();
    });
    range.addEventListener('input', () => {
      // Touch browsers also generate a native input after pointerdown.
      if (drag) range.value = held;
      else seek(Number(range.value), false);
    });
    range.addEventListener('change', keep);

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        return closeMenu(true);
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        if (!menu.hidden) {
          const buttons = Array.from(choices.children);
          const i = buttons.indexOf(document.activeElement);
          buttons[(i + delta + buttons.length) % buttons.length].focus();
        } else switchTo(neighbour(delta));
        return;
      }
      if (!menu.hidden) return;
      if (view === 'now' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        manualStep(e.key === 'ArrowLeft' ? -1 : 1);
      }
      if (view === 'now' && e.key === ' ' && !e.target.closest('button, a, input')) {
        e.preventDefault();
        if (!e.repeat) play.click();
      }
      if (e.key === 'Escape') {
        stop();
        if (view === 'day') $('bar').querySelector('a.end').click();
      }
    });

    let from = null;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') from = [e.clientX, e.clientY]; });
    stage.addEventListener('pointercancel', () => { from = null; });
    stage.addEventListener('pointerup', (e) => {
      if (!from) return;
      const x = e.clientX - from[0], y = e.clientY - from[1];
      from = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) manualStep(x < 0 ? 1 : -1);
    });

    const changeSequence = kind => {
      select(kind);
      index = photoAt(held ?? clock());
      keep();
      if (view === 'day') { dayTop = 0; scrollTo(0, 0); }
      draw();
    };
    orientation.addEventListener('click', e => {
      const button = e.target.closest('[data-show]');
      if (!button || button.dataset.show === format) return;
      if (button.dataset.show !== 'all') preferred = button.dataset.show;
      changeSequence(button.dataset.show);
    });
    const adapt = () => {
      if (preferred === null && format !== 'all') changeSequence(automatic());
    };
    if (portrait.addEventListener) portrait.addEventListener('change', adapt);
    else portrait.addListener(adapt);

    // Follow the clock while the page stays open.
    const tick = () => {
      if (held === null) drawStack();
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
    $('startup').remove();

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
