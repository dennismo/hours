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
    // Shared links survive a photo moving out of its original timeline.
    world = containing && !named?.all.some(p => p.id === target) ? containing : named || worlds[0];
    const pinned = world.all.find(p => p.id === target);
    if (pinned) preferred = pinned.kind;
    else if (parsed !== 'all') preferred = parsed || null;
    view = gallery ? 'day' : 'now';
    select(pinned?.kind || (gallery && parsed === 'all' ? 'all' : preferred || automatic()));
    const time = gallery ? parts[2] : target;
    const timed = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time);
    held = timed ? secondsOf(time) : pinned?.start ?? null;
    index = photoAt(held ?? clock());
  };

  // Hold sufficient contrast while a light scene gives way to a dark one.
  // The page, controls and open picker share a single colour change.
  const rgb = hex => hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const light = channels => {
    const [r, g, b] = channels.map(n => n <= 10 ? n / 3294.6 : ((n / 255 + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  };
  const contrast = (a, b) => Math.max(a / b, b / a);
  const readable = (bg, ink) => {
    const paper = light(bg) + .05;
    const enough = channels => contrast(paper, light(channels) + .05) >= 4.5;
    if (enough(ink)) return ink;
    const limit = paper > .229 ? [0, 0, 0] : [255, 255, 255];
    let low = 0, high = 1;
    for (let i = 0; i < 6; i++) {
      const middle = (low + high) / 2;
      if (enough(mix(ink, limit, middle))) high = middle;
      else low = middle;
    }
    return mix(ink, limit, high);
  };
  // Tinted buttons have less contrast than the paper behind them. Limit
  // the strongest tint (the 16% hover state) before it obscures the label.
  const wash = (bg, ink) => {
    const text = light(ink) + .05;
    const enough = strength => contrast(text, light(mix(bg, ink, .16 * strength)) + .05) >= 4.55;
    if (enough(1)) return 1;
    let low = 0, high = 1;
    for (let i = 0; i < 6; i++) {
      const middle = (low + high) / 2;
      if (enough(middle)) low = middle;
      else high = middle;
    }
    return low;
  };
  let palette, paletteFrame, painted;
  const paint = (p, ms = 0) => {
    if (painted === p) return;
    painted = p;
    cancelAnimationFrame(paletteFrame);
    const root = document.documentElement.style;
    const from = palette, to = [rgb(p.bg), rgb(p.ink)];
    const start = performance.now();
    const update = now => {
      const fraction = ms && from ? Math.max(0, (now - start) / ms) : 1;
      if (fraction >= 1) {
        palette = to;
        root.setProperty('--bg', p.bg);
        root.setProperty('--ink', p.ink);
        root.setProperty('--wash', wash(...to));
        return;
      }
      const t = .5 - .5 * Math.cos(Math.PI * fraction);
      const bg = mix(from[0], to[0], t);
      const ink = readable(bg, mix(from[1], to[1], t));
      palette = [bg, ink];
      root.setProperty('--bg', 'rgb(' + bg.join(',') + ')');
      root.setProperty('--ink', 'rgb(' + ink.join(',') + ')');
      root.setProperty('--wash', wash(bg, ink));
      paletteFrame = requestAnimationFrame(update);
    };
    update(start);
    document.querySelector('meta[name="theme-color"]').content = p.bg;
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="${p.bg}" d="M0 0h32v32H0z"/><path fill="${p.ink}" d="M8 0h24v24H8z"/></svg>`;
    document.querySelector('link[rel="icon"]').href = 'data:image/svg+xml,' + encodeURIComponent(icon);
  };

  read();
  paint(photos[index]);

  document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);
    const stage = $('photo'), save = $('save'), range = $('range'), grid = $('grid');
    // Keep the startup image underneath the first decoded layer. It is
    // retired by the same code as any other outgoing photograph.
    const first = $('first-photo');
    if (view === 'now' && first?.dataset.id === photos[index].id) stage.prepend(first);

    // A decoded frame covers the old one. Fading both would wash the
    // photograph with the page colour, especially on dark-to-light cuts.
    const error = $('image-error'), loading = $('loading');
    let request = 0, settle, timeout, waiting, warm, requested, displayed;
    const clearRequests = () => {
      ++request;
      requested = null;
      [settle, timeout, waiting, warm].forEach(clearTimeout);
      loading.hidden = error.hidden = true;
    };
    const isLarge = (img, p) => img?.naturalWidth && img.getAttribute('src').startsWith(large(p));
    const reveal = (p, img, scrub) => {
      const previous = stage.querySelector('.on');
      if (previous && displayed === p) {
        if (previous.firstChild.src !== img.src) previous.replaceChildren(img);
        scheduleNext();
        return;
      }
      // Keep a loaded neighbour at the same resolution if the viewer
      // immediately reverses direction, even during the dissolve.
      if (previous && !document.hidden && !navigator.connection?.saveData &&
          keepAdjacent().includes(displayed) && isLarge(previous.firstChild, displayed)) {
        const copy = previous.firstChild.cloneNode(false);
        ready.set(displayed, { img: copy, decoded: true });
      }
      const layer = document.createElement('div');
      layer.className = 'on';
      layer.append(img);
      previous?.classList.remove('on');
      stage.append(layer);
      displayed = p;
      if (!previous) drawStack();

      const retire = () => {
        if (!layer.isConnected) return;
        while (layer.previousElementSibling) layer.previousElementSibling.remove();
      };
      // Bound overlapping transitions during very fast scrubs.
      while (stage.childElementCount > 4) stage.firstElementChild.nextElementSibling.remove();
      if (layer.animate && !img.classList.contains('ready')) {
        const duration = !previous ? 230 : scrub ? 145 : playing ? 760 : 540;
        const animation = layer.animate(
          [{ opacity: previous || first?.isConnected ? 0 : .68 }, { opacity: 1 }],
          { duration, easing: scrub ? 'ease-out' : 'cubic-bezier(.36,0,.18,1)' }
        );
        animation.onfinish = retire;
      } else retire();
      scheduleNext();
    };

    // Decode only the two adjacent photos while the current print is resting.
    // An immediate step can then start its fade on the very next frame.
    const ready = new Map();
    const keepAdjacent = () => {
      const adjacent = [1, -1].map(d => photos[(index + d + photos.length) % photos.length]);
      for (const p of ready.keys()) if (!adjacent.includes(p)) ready.delete(p);
      return adjacent;
    };
    const canPrefetch = () => {
      const network = navigator.connection;
      return view === 'now' && !document.hidden && !network?.saveData &&
        !['slow-2g', '2g', '3g'].includes(network?.effectiveType);
    };
    let browsing = false;
    const warmNeighbours = () => {
      if (!browsing || !canPrefetch()) return;
      for (const p of keepAdjacent()) {
        if (ready.has(p)) continue;
        const img = new Image();
        img.alt = '';
        img.fetchPriority = 'low';
        img.decoding = 'async';
        img.src = large(p);
        if (!img.decode) continue;
        const entry = { img, decoded: false };
        ready.set(p, entry);
        img.decode().then(() => { entry.decoded = !!img.naturalWidth; }, () => {
          if (ready.get(p) === entry) ready.delete(p);
        });
      }
    };
    const show = (p, scrub = false, retry = false) => {
      if (requested === p && !retry && error.hidden) {
        if (displayed === p) scheduleNext();
        return;
      }
      clearRequests();
      requested = p;
      // Going back to a photo we still have must never swap a sharp
      // image for a thumbnail while the browser repeats the request.
      if (!retry && displayed === p && isLarge(stage.querySelector('.on img'), p)) {
        scheduleNext();
        warm = setTimeout(warmNeighbours, 240);
        return;
      }
      const cached = ready.get(p);
      ready.delete(p);
      if (!retry && cached?.decoded && cached.img.complete && cached.img.naturalWidth) {
        reveal(p, cached.img, scrub);
        warm = setTimeout(warmNeighbours, 240);
        return;
      }
      const token = request;
      const current = () => token === request && view === 'now' && photos[index] === p;
      let shown = false, fullSize = false, failures = 0;
      const unavailable = () => {
        if (!current() || shown) return;
        clearTimeout(timeout);
        clearTimeout(waiting);
        loading.hidden = true;
        error.hidden = false;
        stop();
      };
      const fetchImage = (full) => {
        if (!current()) return;
        // Reuse the actual request started in the HTML, including cache hits
        // that finished before this script and errors that need the large copy.
        const opening = !full && !retry && first?.isConnected && first.dataset.id === p.id
          ? first.querySelector('.initial') : null;
        const img = opening || new Image();
        img.alt = '';
        img.decoding = 'async';
        if (!full) img.fetchPriority = 'high';
        img.onload = async () => {
          img.onload = img.onerror = null;
          if (!current() || fullSize) return;
          try { await img.decode(); } catch { /* A loaded image can still be painted. */ }
          if (!current() || fullSize || !img.naturalWidth) return;
          fullSize = full;
          clearTimeout(timeout);
          clearTimeout(waiting);
          loading.hidden = error.hidden = true;
          if (shown) {
            stage.lastElementChild.replaceChildren(img);
          } else {
            shown = true;
            reveal(p, img, scrub);
          }
          if (full) warm = setTimeout(warmNeighbours, 240);
        };
        img.onerror = () => { if (++failures === 2) unavailable(); };
        if (!opening) img.src = (full ? large(p) : small(p)) + (retry ? '?retry=' + Date.now() : '');
        else if (img.complete) (img.naturalWidth ? img.onload : img.onerror)();
      };
      // Start from the exact, already decoded tile. It can remain on screen
      // through a slow download or a failure of the larger copy.
      const thumb = dayFocus?.dataset.id === p.id ? dayFocus.lastElementChild : null;
      if (!retry && thumb?.naturalWidth) {
        tiles.delete(p.id);
        thumb.alt = '';
        thumb.loading = 'eager';
        thumb.style.removeProperty('background-color');
        shown = true;
        reveal(p, thumb, true);
        fetchImage(true);
        return;
      }
      waiting = setTimeout(() => { if (current() && !shown) loading.hidden = false; }, first?.isConnected ? 1800 : 500);
      timeout = setTimeout(unavailable, 9000);
      fetchImage(false);
      if (scrub) settle = setTimeout(() => fetchImage(true), 115);
      else fetchImage(true);
    };
    $('retry').addEventListener('click', () => show(photos[index], false, true));

    // Start the interval only once the selected photo is visible.
    const play = $('play'), duration = 5000;
    let playing = false, timer, progress, deadline, remaining = duration;
    const clearPlayback = () => {
      clearTimeout(timer);
      timer = null;
      progress?.cancel();
      progress = null;
      remaining = duration;
    };
    const stop = () => {
      if (!playing) return;
      playing = false;
      clearPlayback();
      play.classList.remove('playing');
      play.title = 'play slideshow';
      play.setAttribute('aria-label', play.title);
    };
    const scheduleNext = () => {
      if (!playing || timer != null || document.hidden || view !== 'now') return;
      if (progress) progress.play();
      else progress = play.querySelector('.progress').animate?.(
        [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration, easing: 'linear', fill: 'forwards' }
      );
      deadline = performance.now() + remaining;
      timer = setTimeout(() => step(1), remaining);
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
      if (document.hidden) ready.clear();
      if (document.hidden && timer != null) {
        remaining = Math.max(0, deadline - performance.now());
        clearTimeout(timer);
        timer = null;
        progress?.pause();
      } else if (!document.hidden && displayed === photos[index]) {
        scheduleNext();
      }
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
    // Stack closely timed exposures vertically, keeping the true x positions.
    let marked, previousTime, sequence, measuredScale;
    const spaceDots = width => {
      const rows = [];
      for (const p of photos) {
        const x = width * p.start / 86400;
        let row = 0;
        while (row < rows.length && x - rows[row] < 4.5) row++;
        rows[row] = x;
        dots.get(p.id).style.setProperty('--row', -4 * row + 'px');
      }
      measuredScale = width;
    };
    let measuredLabel, labelWidth;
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
        measuredScale = 0;
      }
      if (!measuredScale) spaceDots(scale.clientWidth);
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
      const label = say(seconds);
      if (measuredLabel !== label) {
        set(time, label);
        measuredLabel = label;
        labelWidth = time.offsetWidth;
      }
      const width = labelWidth;
      time.style.left = 'clamp(0px, calc(' + at + ' - ' + width / 2 + 'px), calc(100% - ' + width + 'px))';
      range.value = seconds;
      range.setAttribute('aria-valuetext', label + ', ' + photos[index].title);
    };

    // Hover and click share the same snap point, including at either midnight.
    const timeAt = (x, width, snap) => {
      let seconds = Math.max(0, Math.min(86399, Math.round(x / width * 86400)));
      if (snap) {
        let nearest = 6;
        for (const p of photos) {
          const distance = Math.abs(x - width * p.start / 86400);
          if (distance < nearest) { nearest = distance; seconds = p.start; }
        }
      }
      return seconds;
    };

    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    const peek = $('peek'), print = peek.firstElementChild;
    const controls = document.querySelector('.controls');
    let peekTimer, peekFrame, peekX, peeking, peekPhoto;
    const hidePeek = () => {
      clearTimeout(peekTimer);
      cancelAnimationFrame(peekFrame);
      peekFrame = peekTimer = 0;
      if (peekX == null) return;
      peekX = peeking = null;
      peek.classList.remove('active');
      controls.classList.remove('near-start', 'near-end');
      for (const p of photos) dots.get(p.id).style.removeProperty('--lift');
    };
    const drawPeek = () => {
      peekFrame = 0;
      const { left, width } = scale.getBoundingClientRect();
      const back = $('back').hidden ? $('later') : $('back');
      const start = back.getBoundingClientRect().right - left + 68;
      const end = controls.lastElementChild.getBoundingClientRect().left - left - 68;
      const x = Math.max(0, Math.min(width, peekX - left));
      for (const p of photos) {
        const distance = Math.abs(p.start / 86400 * width - x);
        const dot = dots.get(p.id);
        if (distance < 32) dot.style.setProperty('--lift', (-5 * (1 - distance / 32)) + 'px');
        else dot.style.removeProperty('--lift');
      }
      if (!peeking) return;
      const seconds = timeAt(x, width, true);
      const p = photos[photoAt(seconds)];
      peek.style.setProperty('--at', position(seconds));
      set(print.lastElementChild, say(seconds));
      controls.classList.toggle('near-start', x < start);
      controls.classList.toggle('near-end', x > end);
      peek.classList.toggle('near-hand', Math.abs(seconds - previousTime) / 86400 * width < 112);
      if (peekPhoto !== p) {
        peekPhoto = p;
        const img = print.firstElementChild;
        img.onload = () => { if (peeking) peek.classList.add('active'); };
        peek.classList.toggle('portrait', p.kind === 'phone');
        thumbnail(img, p);
      }
      const img = print.firstElementChild;
      peek.classList.toggle('active', img.complete && img.naturalWidth > 0);
    };
    range.addEventListener('pointermove', (e) => {
      if (!hover.matches || e.pointerType !== 'mouse' || e.buttons || drag) return;
      peekX = e.clientX;
      if (!peekFrame) peekFrame = requestAnimationFrame(drawPeek);
      if (!peeking && !peekTimer) {
        peekTimer = setTimeout(() => { peeking = true; drawPeek(); }, 150);
      }
    });
    range.addEventListener('pointerleave', hidePeek);
    document.addEventListener('focusin', hidePeek);
    document.addEventListener('keydown', hidePeek);
    window.addEventListener('blur', hidePeek);
    window.addEventListener('scroll', hidePeek, { passive: true });
    const realign = () => {
      measuredLabel = measuredScale = null;
      hidePeek();
      if (view === 'now') drawTime();
    };
    window.addEventListener('resize', realign);
    document.fonts?.ready.then(realign);

    // Share the displayed photograph, even when this tab is following the clock.
    const copy = $('copy');
    let feedback;
    const resetCopy = () => {
      clearTimeout(feedback);
      copy.classList.remove('done');
      set(copy, 'copy link');
    };
    copy.addEventListener('click', async () => {
      const current = photos[index];
      const url = new URL(document.querySelector('link[rel=canonical]').href);
      url.hash = address(stamp(held ?? clock()), format);
      try {
        await navigator.clipboard.writeText(url.href);
        if (photos[index] !== current) return;
        set(copy, 'copied');
        copy.classList.add('done');
        clearTimeout(feedback);
        feedback = setTimeout(resetCopy, 1800);
      } catch {
        window.prompt('copy the link to this photograph', url.href);
      }
    });

    const caption = document.querySelector('.caption [aria-live]');
    const details = document.querySelector('.details');
    let captionPhoto;
    const drawNow = (glide) => {
      const p = photos[index];
      resetCopy();
      if (captionPhoto !== p && glide) {
        for (const text of [caption, details]) {
          text.animate?.([{ transform: 'translateY(4px)' }, { transform: 'none' }],
            { duration: text === caption ? 310 : 390, easing: 'cubic-bezier(.22,.78,.22,1)' });
        }
      }
      captionPhoto = p;
      set($('title'), p.title);
      set($('place'), p.place);
      set($('kind'), (p.approximate ? 'taken around ' : 'taken at ') + say(p.start));
      set($('size'), `${p.w} × ${p.h}, ${p.mb.toFixed(1)} mb`);
      stage.setAttribute('aria-label', p.alt);
      save.href = `${DOWNLOADS}${p.id}.jpg`;
      $('original').href = save.href;
      save.download = save.pathname.split('/').pop();
      save.target = save.origin === location.origin ? '' : '_blank';   // browsers only save files from the same address
      save.setAttribute('aria-label', `download ${p.title}, ${p.mb.toFixed(1)} mb`);
      $('back').hidden = held === null;
      drawTime(glide);
      show(p, !glide && held !== null && !!displayed);
    };

    const tiles = new Map();
    let lastNow;
    const markNow = () => {
      const now = photoAt(clock());
      lastNow = now;
      photos.forEach((p, i) => {
        const tile = tiles.get(p.id);
        set(tile.firstElementChild.firstElementChild, say(p.start) + (i === now ? ', now' : ''));
        const selected = held === null ? i === now : i === index;
        if (selected) tile.setAttribute('aria-current', 'true');
        else tile.removeAttribute('aria-current');
      });
    };
    const makeTile = p => {
      const tile = document.createElement('a');
      tile.className = 'tile';
      tile.dataset.id = p.id;
      tile.dataset.kind = p.kind;
      tile.style.setProperty('--bg', p.bg);
      tile.style.setProperty('--ink', p.ink);
      tile.innerHTML = '<span class="tile-label"><span></span><span></span></span>';
      set(tile.firstChild.lastChild, p.title);
      const label = p.title + ', ' + p.place + (p.approximate ? ' · taken around ' : ' · taken at ') + say(p.start);
      tile.setAttribute('aria-label', label);
      const img = new Image();
      img.alt = p.title;
      img.width = p.w;
      img.height = p.h;
      img.loading = 'lazy';
      thumbnail(img, p);
      tile.append(img);
      tiles.set(p.id, tile);
      return tile;
    };
    const drawDay = () => {
      grid.dataset.show = format;
      grid.replaceChildren(...photos.map((p, i) => {
        const tile = tiles.get(p.id) || makeTile(p);
        tile.href = address(p.id, p.kind);
        if (i < 8) tile.lastElementChild.loading = 'eager';
        tile.style.setProperty('--order', Math.min(9, i));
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
    // On an adjacent switch the same print travels out of the fan.
    const cards = Array.from(stack.children);
    let lastTheme, titleMotion;
    const drawStack = () => {
      const seconds = held ?? clock();
      const changed = world !== lastTheme;
      if (changed) {
        const backward = lastTheme === neighbour(1);
        if (lastTheme) {
          if (backward) cards.push(cards.shift());
          else cards.unshift(cards.pop());
          titleMotion?.cancel();
          titleMotion = title.animate?.([
            { transform: 'translateY(' + (backward ? -7 : 7) + 'px)', opacity: .35 },
            { transform: 'none', opacity: 1 }
          ], {duration: 310, easing: 'cubic-bezier(.22,.74,.18,1)'});
        }
        set(title, world.name);
        trigger.setAttribute('aria-label', 'timelines, ' + world.name);
        filters.dataset.theme = world.id;
        lastTheme = world;
      }
      [-1, 1, 0].forEach((delta, i) => {
        if (changed) cards[i].dataset.side = delta;
        const card = cards[i], p = preview(neighbour(delta), seconds);
        // On the first visit, show the two paper colours until the photograph
        // is visible. Even low-priority transfers can share its bandwidth.
        if (delta && !displayed && view === 'now') {
          card.style.backgroundColor = p.bg;
          return;
        }
        card.fetchPriority = delta ? 'low' : 'auto';
        thumbnail(card, p);
      });
      if (!menu.hidden) renderMenu(seconds);
    };
    const positionMenu = () => {
      if (menu.hidden) return;
      const box = trigger.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return closeMenu();
      const left = Math.max(10, Math.min(box.left, innerWidth - menu.offsetWidth - 10));
      const above = box.bottom + menu.offsetHeight + 20 > innerHeight && box.top > menu.offsetHeight + 20;
      const top = above ? box.top - menu.offsetHeight - 10 :
        Math.max(10, Math.min(box.bottom + 10, innerHeight - menu.offsetHeight - 10));
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.transformOrigin = (box.left + box.width / 2 - left) + (above ? 'px 100%' : 'px 0');
    };
    const closeMenu = (focus = false) => {
      menu.inert = true;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (focus) trigger.focus({ preventScroll: true });
    };
    trigger.addEventListener('click', () => {
      if (!menu.hidden) return closeMenu();
      renderMenu(held ?? clock());
      menu.hidden = false;
      menu.inert = false;
      trigger.setAttribute('aria-expanded', 'true');
      positionMenu();
      const active = menu.querySelector('[aria-pressed=true]');
      menu.scrollTop = Math.max(0, active.offsetTop + (active.offsetHeight - menu.clientHeight) / 2);
      active.focus({ preventScroll: true });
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
    // Clip a second ink colour to the sliding pill. As the edge crosses
    // a glyph, each side stays legible against its own background.
    const buttons = Array.from(orientation.children);
    for (const button of buttons) {
      const inside = document.createElement('span');
      inside.className = 'inverse';
      inside.setAttribute('aria-hidden', 'true');
      inside.append(...Array.from(button.childNodes, node => node.cloneNode(true)));
      button.append(inside);
    }
    const alignIndicators = () => {
      const active = orientation.querySelector('[aria-pressed="true"]');
      if (!active) return;
      const left = orientation.getBoundingClientRect().left;
      const rects = buttons.map(button => button.getBoundingClientRect());
      const rect = rects[buttons.indexOf(active)];
      buttons.forEach((button, i) => button.style.setProperty('--offset', rects[i].left - left + 'px'));
      orientation.style.setProperty('--x', rect.left - left + 'px');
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
        if (anchor.nextElementSibling !== filters) {
          orientation.classList.remove('sliding');
          anchor.after(filters);
        }
        for (const b of buttons) {
          b.setAttribute('aria-pressed', b.dataset.show === format);
          for (const count of b.querySelectorAll('[data-count]')) set(count, String(world[b.dataset.show].length));
        }
        alignIndicators();
      }
    };
    set($('intro').querySelector('[data-count]'), String(photosById.size));

    const draw = (glide = true) => {
      hidePeek();
      finishFlight();
      const p = photos[index], day = view === 'day';
      if (day) {
        clearRequests();
        ready.clear();
      } else {
        // Size the hidden frame before measuring the gallery transition.
        stage.dataset.kind = p.kind;
      }
      paint(p, glide ? 560 : 155);
      $('now').hidden = day;
      $('day').hidden = !day;
      document.title = day ? 'the whole day — hours by dennis mo' :
        held === null ? 'hours — wallpapers by dennis mo' : `${p.title} — hours by dennis mo`;
      $('back').href = $('bar').querySelector('a.end').href = address('now', preferred) || '#';
      document.querySelector('.controls a.end').href = address('day', format);
      drawFilters(day);
      if (day) drawDay(); else drawNow(glide);
      // Queue the selected photograph before the decorative timeline previews.
      drawStack();
    };

    // Fit the photograph itself between views, ignoring its letterbox margins.
    const bounds = (element, p) => {
      const rect = element.getBoundingClientRect();
      const scale = Math.min(rect.width / p.w, rect.height / p.h);
      const w = p.w * scale, h = p.h * scale;
      const x = rect.x + (rect.width - w) / 2, y = rect.y + (rect.height - h) / 2;
      if (!w || !h || y + h * .6 < 0 || y + h * .4 > innerHeight) return;
      return { x, y, w, h };
    };
    let flight;
    const finishFlight = () => {
      if (!flight) return;
      flight.target.classList.remove('receiving');
      flight.image.remove();
      flight = null;
    };
    const movePhoto = (source, target, p) => {
      if (!source || !target || !target.animate) return;
      target.classList.add('receiving');
      if (target.matches('.tile img')) target.getAnimations?.().forEach(anim => {
        if (anim.animationName === 'develop') anim.finish();
      });
      const dest = bounds(target, p);
      if (!dest) return target.classList.remove('receiving');
      const { rect, image } = source;
      const dx = rect.x - dest.x, dy = rect.y - dest.y;
      const start = 'translate(' + dx + 'px,' + dy + 'px) scale(' + rect.w / dest.w + ')';
      image.className = 'travel';
      image.loading = 'eager';
      image.alt = '';
      image.setAttribute('aria-hidden', 'true');
      Object.assign(image.style, {
        left: dest.x + 'px', top: dest.y + 'px', width: dest.w + 'px', height: dest.h + 'px'
      });
      (viewer.open ? viewer : document.body).append(image);
      flight = { target, image, top: scrollY };
      const motion = image.animate([{ transform: start }, { transform: 'none' }],
        { duration: 465, easing: 'cubic-bezier(.28,.7,.17,1)' });
      motion.onfinish = () => { if (flight?.image === image) finishFlight(); };
    };
    const snapshot = (img, p) => {
      if (!img?.naturalWidth || !p) return;
      const rect = bounds(img, p);
      if (rect) return { rect, image: img.cloneNode(false), id: p.id };
    };
    addEventListener('resize', finishFlight);

    addEventListener('scroll', () => {
      if (flight && Math.abs(scrollY - flight.top) > 1) finishFlight();
    }, { passive: true });

    // Each visit to the gallery owns its position. Back may cross several
    // visits to the very same URL with different tiles selected.
    let dayFocus, savePosition;
    try { history.scrollRestoration = 'manual'; } catch { /* Some embedded browsers own scrolling. */ }
    const rememberDay = () => {
      clearTimeout(savePosition);
      if (view !== 'day') return;
      const link = document.activeElement.closest('.tile');
      try {
        history.replaceState({ dayTop: scrollY, tile: dayFocus?.dataset.id || link?.dataset.id }, '');
      } catch { /* Local previews can disable history changes. */ }
    };
    addEventListener('scroll', () => {
      if (view !== 'day') return;
      clearTimeout(savePosition);
      savePosition = setTimeout(rememberDay, 160);
    }, { passive: true });
    $('day').addEventListener('click', e => {
      if (!e.target.closest('a') || e.metaKey || e.ctrlKey || e.shiftKey) return;
      dayFocus = e.target.closest('.tile');
      rememberDay();
    });
    // Links update the address. Follow them on navigation, including Back.
    const follow = () => {
      if (viewer.open) viewPhoto(false, false);
      closeMenu();
      stop();
      finishFlight();
      const from = view;
      const source = from === 'day' ?
        snapshot(dayFocus?.lastElementChild, photosById.get(dayFocus?.dataset.id)) :
        snapshot(stage.querySelector('.on img'), displayed);
      read();
      const p = photos[index];
      draw();
      if (view === from) return;
      const day = view === 'day';
      dayFocus = null;
      const state = day && history.state;
      const tileToFocus = state && tiles.get(state.tile);
      scrollTo(0, state?.dayTop || 0);
      const focus = tileToFocus?.isConnected ? tileToFocus : $(view).querySelector('h1');
      focus.focus({ preventScroll: true });
      if (day && source) {
        const tile = tiles.get(source.id);
        if (tile?.isConnected) movePhoto(source, tile.lastElementChild, photosById.get(source.id));
      } else if (!day && held !== null && source?.id === p.id) {
        movePhoto(source, stage, p);
      }
    };
    addEventListener('hashchange', follow);

    const step = (d) => {
      browsing = true;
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
      const next = photoAt(seconds);
      const same = held !== null && next === index;
      held = seconds;
      index = next;
      if (same) {
        drawTime(glide);
        drawStack();
        document.querySelector('.controls a.end').href = address('day', format);
      } else draw(glide);
    };

    // Map the pointer to the drawn scale. Native slider thumbs have different
    // widths across browsers and can land just before a photo's exact second.
    let drag, seekFrame, lastTap;
    const seekDrag = () => {
      seekFrame = 0;
      seek(timeAt(drag.x - drag.left, drag.width, false), false);
    };
    range.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      hidePeek();
      range.focus({ preventScroll: true });
      range.setPointerCapture(e.pointerId);
      const { left, width } = scale.getBoundingClientRect();
      const touch = e.pointerType === 'touch';
      drag = { id: e.pointerId, first: e.clientX, y: e.clientY, x: e.clientX, left, width, moved: false, touch };
      // On a phone, a contact here may just be the start of a page scroll.
      if (!touch) seek(timeAt(e.clientX - left, width, true), true);
    });
    range.addEventListener('pointermove', (e) => {
      if (drag?.id !== e.pointerId) return;
      drag.x = e.clientX;
      const dx = Math.abs(drag.x - drag.first);
      if (dx > 3 && (!drag.touch || dx > Math.abs(e.clientY - drag.y))) drag.moved = true;
      if (drag.moved && !seekFrame) seekFrame = requestAnimationFrame(seekDrag);
    });
    range.addEventListener('pointerup', (e) => {
      if (drag?.id !== e.pointerId || !drag.touch || drag.moved || Math.abs(e.clientY - drag.y) > 8) return;
      const { first, left, width } = drag;
      const point = timeAt(first - left, width, true);
      let seconds = point;
      // Several exposures can occupy one screen pixel. Tap the same spot
      // again to advance through its stack without moving their timestamps.
      if (lastTap?.list === photos && lastTap.point === point && lastTap.at === held) {
        const nearby = photos.filter(p => Math.abs(p.start - point) * width / 86400 < 4.5);
        const i = nearby.indexOf(photos[index]);
        if (i >= 0 && held === photos[index].start) seconds = nearby[(i + 1) % nearby.length].start;
      }
      lastTap = { list: photos, point, at: seconds };
      seek(seconds, true);
      drag.tapped = true;
    });
    range.addEventListener('lostpointercapture', (e) => {
      if (drag?.id !== e.pointerId) return;
      if (seekFrame) {
        cancelAnimationFrame(seekFrame);
        seekDrag();
      }
      if (!drag.touch || drag.moved || drag.tapped) keep();
      drag = null;
    });
    range.addEventListener('input', () => {
      // Touch browsers also generate native input while the pointer is held.
      if (drag) range.value = held ?? clock();
      else seek(Number(range.value), false);
    });
    range.addEventListener('change', () => { if (!drag) keep(); });

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key === 'Escape' && viewer.open) {
        e.preventDefault();
        return viewPhoto(false);
      }
      if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        return closeMenu(true);
      }
      if (!menu.hidden && ['Home', 'End'].includes(e.key)) {
        e.preventDefault();
        (e.key === 'Home' ? choices.firstElementChild : choices.lastElementChild).focus();
        return;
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

    const viewer = $('viewer'), enlarge = $('enlarge');
    const frame = stage.parentElement, slot = frame.parentElement;
    const viewPhoto = (open, animate = true, pointer = false) => {
      if (open === viewer.open || (open && (!displayed || !error.hidden))) return;
      finishFlight();
      hidePeek();
      const source = animate && snapshot(stage.querySelector('.on img'), displayed);
      if (open) {
        slot.style.height = slot.offsetHeight + 'px';
        viewer.append(frame);
        enlarge.removeAttribute('aria-haspopup');
        enlarge.setAttribute('aria-label', 'close photograph');
        viewer.showModal();
        if (pointer) stage.focus({ preventScroll: true });
      } else {
        viewer.close();
        slot.append(frame);
        slot.style.removeProperty('height');
        enlarge.setAttribute('aria-label', 'view photograph larger');
        enlarge.setAttribute('aria-haspopup', 'dialog');
        if (animate && !pointer) requestAnimationFrame(() => {
          if (!viewer.open && view === 'now') enlarge.focus({ preventScroll: true });
        });
      }
      if (source) movePhoto(source, stage, displayed);
    };
    if (viewer.showModal) {
      enlarge.addEventListener('click', e => viewPhoto(!viewer.open, true, e.detail > 0));
      viewer.addEventListener('cancel', e => { e.preventDefault(); viewPhoto(false); });
      stage.addEventListener('click', () => { if (!swiped) viewPhoto(!viewer.open, true, true); });
    } else enlarge.hidden = true;

    // A short, resisted movement previews a horizontal swipe. Vertical
    // touches and two-finger zoom still belong to the browser.
    let swipe, swiped = false;
    const release = () => {
      stage.classList.remove('swiping');
      stage.style.removeProperty('--pull');
      swipe = null;
    };
    stage.addEventListener('pointerdown', e => {
      swiped = !e.isPrimary;
      if (swiped) return release();
      if (e.pointerType !== 'mouse') swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    stage.addEventListener('pointermove', e => {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - swipe.y)) return;
      swiped = true;
      stage.style.setProperty('--pull', 32 * Math.tanh(dx / 155) + 'px');
      stage.classList.add('swiping');
    });
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('pointerup', e => {
      if (swipe?.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      release();
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped = true;
        manualStep(dx < 0 ? 1 : -1);
      }
    });

    const changeSequence = kind => {
      select(kind);
      index = photoAt(held ?? clock());
      keep();
      if (view === 'day') { dayFocus = null; scrollTo(0, 0); }
      draw();
    };
    orientation.addEventListener('click', e => {
      const button = e.target.closest('[data-show]');
      if (!button || button.dataset.show === format) return;
      if (button.dataset.show !== 'all') preferred = button.dataset.show;
      orientation.classList.add('sliding');
      changeSequence(button.dataset.show);
    });
    orientation.addEventListener('transitionend', e => {
      if (e.propertyName === 'clip-path' && e.target.closest('[aria-pressed="true"]')) {
        orientation.classList.remove('sliding');
      }
    });
    const adapt = () => {
      if (preferred === null && format !== 'all') changeSequence(automatic());
    };
    if (portrait.addEventListener) portrait.addEventListener('change', adapt);
    else portrait.addListener(adapt);

    // Follow the clock while the page stays open.
    const tick = () => {
      if (document.hidden) return;
      if (held === null) drawStack();
      if (view === 'day') {
        const now = photoAt(clock());
        if (held === null && index !== now) {
          index = now;
          paint(photos[index], 560);
          markNow();
        } else if (held !== null && now !== lastNow) markNow();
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

    // A single visit needs one print. Prepare its neighbours when the
    // viewer approaches navigation and the thumbnails when they use the scale.
    const prepareSteps = () => {
      browsing = true;
      if (displayed === photos[index] && isLarge(stage.querySelector('.on img'), displayed)) warmNeighbours();
    };
    controls.addEventListener('pointerenter', prepareSteps);
    controls.addEventListener('focusin', prepareSteps);

    const warmed = new WeakSet();
    const prepareScale = () => {
      if (warmed.has(photos) || !canPrefetch()) return;
      warmed.add(photos);
      for (const p of photos) {
        if (p === requested) continue;
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = small(p);
      }
    };
    range.addEventListener('pointerenter', prepareScale);
    range.addEventListener('focus', prepareScale);
  });
})();
