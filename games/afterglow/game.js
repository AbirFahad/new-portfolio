/* Afterglow: flip cards, match nine generative shapes, trigger power pairs. */
(() => {
  'use strict';

  /* ---------- Shapes (drawn in a 100 x 100 box, painted with the shared gradient) ---------- */
  const G = 'url(#ag-grad)';
  const pts = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(' ');
  const SHAPES = [
    { id: 'orbit', name: 'Orbit', svg: `<circle cx="50" cy="50" r="14" fill="${G}"/><ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(-22 50 50)" fill="none" stroke="${G}" stroke-width="3"/><circle cx="87" cy="35" r="5" fill="#FFB340"/>` },
    { id: 'tide', name: 'Tide', svg: [32, 50, 68].map((y, i) => `<path d="M8 ${y}q10.5-${12 - i * 2} 21 0t21 0 21 0 21 0" fill="none" stroke="${G}" stroke-width="${6 - i * 1.5}" stroke-linecap="round"/>`).join('') },
    { id: 'sunburst', name: 'Sunburst', svg: `<circle cx="50" cy="50" r="15" fill="${G}"/>` + pts(12, i => {
      const a = i * Math.PI / 6, r2 = i % 2 ? 34 : 42;
      return `<line x1="${50 + 22 * Math.cos(a)}" y1="${50 + 22 * Math.sin(a)}" x2="${50 + r2 * Math.cos(a)}" y2="${50 + r2 * Math.sin(a)}" stroke="${G}" stroke-width="3" stroke-linecap="round"/>`;
    }) },
    { id: 'grid', name: 'Grid', svg: pts(16, i => {
      const x = 13 + (i % 4) * 20, y = 13 + (i / 4 | 0) * 20, on = [0, 5, 10, 15, 3, 12].includes(i);
      return `<rect x="${x}" y="${y}" width="14" height="14" rx="2" ${on ? `fill="${G}"` : `fill="none" stroke="${G}" stroke-width="1.6"`}/>`;
    }) },
    { id: 'eclipse', name: 'Eclipse', svg: `<circle cx="44" cy="56" r="31" fill="${G}"/><circle cx="63" cy="41" r="25" fill="#1A1A1A"/><circle cx="63" cy="41" r="25" fill="none" stroke="#FFB340" stroke-width="1" stroke-dasharray="2 3"/>` },
    { id: 'prism', name: 'Prism', svg: `<path d="M50 14 86 80H14Z" fill="none" stroke="${G}" stroke-width="3.5" stroke-linejoin="round"/>` +
      `<path d="M2 54h30" stroke="#F5F5F5" stroke-width="2.5" stroke-linecap="round"/>` +
      ['#EE3F2C', '#FF6B35', '#FFB340'].map((c, i) => `<path d="M62 52 98 ${42 + i * 10}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`).join('') },
    { id: 'spiral', name: 'Spiral', svg: `<path d="M${Array.from({ length: 60 }, (_, i) => {
      const t = i / 59, a = t * 5.5 * Math.PI, r = 3 + 38 * t;
      return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
    }).join('L')}" fill="none" stroke="${G}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` },
    { id: 'bloom', name: 'Bloom', svg: pts(6, i => `<ellipse cx="50" cy="29" rx="9" ry="19" transform="rotate(${i * 60} 50 50)" fill="${G}" fill-opacity=".9"/>`) + `<circle cx="50" cy="50" r="8" fill="#101010" stroke="#FFB340" stroke-width="2"/>` },
    { id: 'peaks', name: 'Peaks', svg: `<circle cx="74" cy="25" r="8" fill="#F5F5F5"/><path d="M6 82 32 42 46 62 64 28 94 82Z" fill="${G}"/><path d="M6 88h88" stroke="${G}" stroke-width="2" stroke-linecap="round"/>` },
  ];
  const SHAPE = Object.fromEntries(SHAPES.map(s => [s.id, s]));
  const motif = s => `<svg class="motif" viewBox="0 0 100 100" aria-hidden="true">${s.svg}</svg>`;

  /* ---------- Powers ---------- */
  const POWERS = {
    lantern: { name: 'Lantern', desc: 'lights up a hidden pair for a moment', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>' },
    freeze: { name: 'Freeze', desc: 'stops the clock for 10 seconds', icon: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 3 3-3M9 20l3-3 3 3"/>' },
    echo: { name: 'Echo', desc: 'takes one round off your score', icon: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 3v4h4"/>' },
  };
  const powerIcon = k => `<span class="power" title="${POWERS[k].name}: ${POWERS[k].desc}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${POWERS[k].icon}</svg></span>`;

  const $ = id => document.getElementById(id);
  const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const shuffled = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('afterglow:' + k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('afterglow:' + k, JSON.stringify(v)); } catch { /* private mode: play without saving */ } },
  };

  const state = {
    muted: store.get('muted', false),
    deck: [], powers: {}, open: [], matched: new Set(), rounds: 0, busy: false,
    streak: 0, peeked: false, start: 0, elapsed: 0, frozen: false,
  };
  let pending = [];
  const later = (fn, ms) => pending.push(setTimeout(fn, ms));

  /* ---------- Sound: tiny Web Audio synth ---------- */
  const sfx = (() => {
    let ctx, noise;
    const ac = () => {
      if (state.muted) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    };
    const env = (c, peak, attack, decay, at = c.currentTime) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
      g.connect(c.destination);
      return g;
    };
    const notes = (freqs, { type = 'sine', gap = 0.05, peak = 0.07, decay = 1.1 } = {}) => {
      const c = ac(); if (!c) return;
      freqs.forEach((f, i) => {
        const at = c.currentTime + i * gap, o = c.createOscillator();
        o.type = type; o.frequency.value = f;
        o.connect(env(c, peak, 0.012, decay, at));
        o.start(at); o.stop(at + decay + 0.05);
      });
    };
    return {
      flip() {
        const c = ac(); if (!c) return;
        const s = c.createBufferSource(); s.buffer = noise;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
        f.frequency.setValueAtTime(1600, c.currentTime);
        f.frequency.exponentialRampToValueAtTime(3800, c.currentTime + 0.07);
        s.connect(f); f.connect(env(c, 0.16, 0.004, 0.08));
        s.start(); s.stop(c.currentTime + 0.12);
      },
      thud() {
        const c = ac(); if (!c) return;
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(150, c.currentTime);
        o.frequency.exponentialRampToValueAtTime(55, c.currentTime + 0.2);
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
        o.connect(f); f.connect(env(c, 0.22, 0.008, 0.24));
        o.start(); o.stop(c.currentTime + 0.3);
      },
      // each match in a streak rings a whole step higher
      chime(streak = 1) { const up = 2 ** (Math.min(streak - 1, 5) * 2 / 12); notes([523.25, 783.99, 1046.5].map(f => f * up), { gap: 0.045 }); },
      lantern() { notes([1046.5, 1318.5, 1568, 2093], { gap: 0.06, peak: 0.05, decay: 0.8 }); },
      freeze() { notes([1567.98, 2093, 2637], { type: 'triangle', gap: 0.02, peak: 0.04, decay: 1.6 }); },
      echo() { notes([987.77, 783.99, 659.25, 523.25], { gap: 0.08, peak: 0.06, decay: 0.7 }); },
      fanfare() { notes([392, 523.25, 659.25, 783.99, 1046.5], { gap: 0.09, peak: 0.06, decay: 1.4 }); },
    };
  })();

  /* ---------- Clock ---------- */
  let tick = null;
  const now = () => state.elapsed + (state.start ? Date.now() - state.start : 0);
  function startClock() {
    if (state.start || state.frozen) return;
    state.start = Date.now();
    tick = setInterval(() => { $('clock').textContent = fmtTime(now()); }, 500);
  }
  function stopClock() {
    state.elapsed = now(); state.start = 0;
    clearInterval(tick);
    $('clock').textContent = fmtTime(state.elapsed);
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(shape, text, tag) {
    $('toast').innerHTML = `<span class="toast-motif">${motif(shape)}</span><span><b>${shape.name}</b> <span class="toast-meta">· ${text}</span></span>` +
      (tag ? `<span class="toast-tag">${tag}</span>` : '');
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
  }

  /* ---------- Board ---------- */
  const board = $('board');
  const cardEl = i => board.children[i];

  function cardHTML(s, i) {
    const pw = state.powers[s.id];
    return `<button class="card${pw ? ' has-power' : ''}" type="button" data-i="${i}" aria-label="Card ${i + 1}, face down" style="--d:${i * 26}ms">` +
      `<span class="card-inner">` +
      `<span class="face back"><svg viewBox="0 0 100 140" aria-hidden="true"><use href="#ag-back"/></svg></span>` +
      `<span class="face front" aria-hidden="true">${pw ? powerIcon(pw) : ''}<i class="pip"></i>${motif(s)}<span class="label">${s.name}</span></span>` +
      `</span></button>`;
  }

  function deal() {
    pending.forEach(clearTimeout); pending = [];
    clearInterval(tick);
    const keys = Object.keys(POWERS);
    const powers = Object.fromEntries(shuffled(SHAPES).slice(0, keys.length).map((s, i) => [s.id, keys[i]]));
    Object.assign(state, {
      deck: shuffled(SHAPES.flatMap(s => [s, s])), powers,
      open: [], matched: new Set(), rounds: 0, busy: false, streak: 0, peeked: false, start: 0, elapsed: 0, frozen: false,
    });
    board.classList.remove('is-leaving');
    board.innerHTML = state.deck.map(cardHTML).join('');
    board.classList.add('is-dealing');
    later(() => board.classList.remove('is-dealing'), 1000);
    $('clock').textContent = '0:00';
    $('clock').classList.remove('frozen');
    $('peekBtn').disabled = false;
    updateStatus();
  }

  function shuffle() {
    $('win').hidden = true;
    if (!board.children.length) return deal();
    pending.forEach(clearTimeout); pending = [];
    state.busy = true;
    board.classList.remove('is-dealing');
    board.classList.add('is-leaving');
    later(deal, 480);
  }

  function updateStatus() {
    const n = state.rounds;
    $('roundsText').textContent = `${n} round${n === 1 ? '' : 's'}`;
    $('ringFill').style.strokeDashoffset = 47.12 * (1 - state.matched.size / (state.deck.length || 1));
  }

  const done = () => state.matched.size === state.deck.length;

  function flip(i) {
    const el = cardEl(i);
    if (!el || state.busy || board.classList.contains('is-leaving') || state.matched.has(i) || state.open.includes(i)) return;

    const s = state.deck[i];
    startClock();
    el.classList.add('is-flipped');
    el.setAttribute('aria-label', `Card ${i + 1}: ${s.name}${state.powers[s.id] ? `, ${POWERS[state.powers[s.id]].name} power` : ''}`);
    sfx.flip();
    state.open.push(i);
    if (state.open.length < 2) return;

    state.rounds++;
    state.busy = true;
    updateStatus();
    const [a, b] = state.open;

    if (state.deck[a].id === state.deck[b].id) {
      later(() => {
        const sign = Math.random() < 0.5 ? -1 : 1;
        [a, b].forEach((k, n) => {
          const c = cardEl(k);
          c.style.setProperty('--tilt', `${(sign * (n ? -1 : 1) * (1.4 + Math.random() * 1.6)).toFixed(2)}deg`);
          c.classList.replace('is-flipped', 'is-matched');
          c.classList.add('just-matched');
          c.setAttribute('aria-label', `Card ${k + 1}: ${s.name}, matched`);
          later(() => c.classList.remove('just-matched'), 750);
        });
        state.matched.add(a).add(b);
        state.streak++;
        collect(s.id);
        state.open = []; state.busy = false;
        const power = state.powers[s.id];
        if (power) usePower(power, s);
        else {
          sfx.chime(state.streak);
          toast(s, 'matched', state.streak > 1 ? `×${state.streak} streak` : '');
        }
        updateStatus();
        if (done()) { stopClock(); later(win, 900); }
      }, 520);
    } else {
      state.streak = 0;
      later(() => {
        sfx.thud();
        [a, b].forEach(k => {
          const c = cardEl(k);
          c.classList.remove('is-flipped');
          c.classList.add('is-seen');
          c.setAttribute('aria-label', `Card ${k + 1}, face down, seen before`);
        });
        state.open = []; state.busy = false;
      }, 950);
    }
  }

  /* ---------- Power pairs ---------- */
  function usePower(power, s) {
    const tag = POWERS[power].name;
    if (power === 'echo') {
      state.rounds = Math.max(0, state.rounds - 1);
      sfx.echo();
      toast(s, 'Echo took a round back', tag);
    } else if (power === 'freeze') {
      if (done()) { sfx.chime(state.streak); return toast(s, 'matched', tag); }
      stopClock();
      state.frozen = true;
      $('clock').classList.add('frozen');
      sfx.freeze();
      toast(s, 'clock frozen for 10s', tag);
      later(() => {
        state.frozen = false;
        $('clock').classList.remove('frozen');
        if (!done()) startClock();
      }, 10000);
    } else if (power === 'lantern') {
      // light up one pair that is still hidden, preferring cards the player hasn't seen
      const hidden = [...board.children].map((c, i) => i).filter(i => !state.matched.has(i));
      if (!hidden.length) { sfx.chime(state.streak); return toast(s, 'matched', tag); }
      const ids = [...new Set(hidden.map(i => state.deck[i].id))];
      const fresh = ids.filter(id => hidden.some(i => state.deck[i].id === id && !cardEl(i).classList.contains('is-seen')));
      const target = (fresh.length ? fresh : ids)[Math.random() * (fresh.length || ids.length) | 0];
      const pair = hidden.filter(i => state.deck[i].id === target);
      sfx.lantern();
      toast(s, 'Lantern lit a hidden pair', tag);
      state.busy = true;
      later(() => pair.forEach(i => cardEl(i).classList.add('is-flipped', 'is-lit')), 450);
      later(() => {
        pair.forEach(i => { const c = cardEl(i); c.classList.remove('is-flipped', 'is-lit'); c.classList.add('is-seen'); });
        sfx.flip();
        later(() => { state.busy = false; }, 450);
      }, 2000);
    }
  }

  board.addEventListener('click', e => {
    const el = e.target.closest('.card');
    if (el) flip(+el.dataset.i);
  });

  // arrow keys walk the grid; Enter/Space already click the focused card
  board.addEventListener('keydown', e => {
    const el = e.target.closest('.card');
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (!el || !step) return;
    e.preventDefault();
    const cols = getComputedStyle(board).gridTemplateColumns.split(' ').length;
    const n = +el.dataset.i + (step === 'up' ? -cols : step === 'down' ? cols : step);
    cardEl(Math.max(0, Math.min(state.deck.length - 1, n)))?.focus();
  });

  /* ---------- Peek: once per game, costs 2 rounds ---------- */
  function peek() {
    if (state.peeked || state.busy || board.classList.contains('is-leaving')) return;
    state.peeked = true; state.busy = true;
    state.rounds += 2;
    $('peekBtn').disabled = true;
    startClock(); updateStatus(); sfx.flip();
    const hidden = [...board.children].filter((c, i) => !state.matched.has(i) && !state.open.includes(i));
    hidden.forEach(c => c.classList.add('is-flipped'));
    later(() => {
      hidden.forEach(c => c.classList.remove('is-flipped'));
      sfx.flip();
      later(() => { state.busy = false; }, 500);
    }, 1100);
  }
  $('peekBtn').addEventListener('click', peek);

  /* ---------- Collection & stats ---------- */
  const collected = () => store.get('collected', []);
  function collect(id) {
    const list = collected();
    if (!list.includes(id)) { list.push(id); store.set('collected', list); }
    updateBadge();
  }
  function updateBadge() {
    const n = collected().length;
    $('deckCount').hidden = !n;
    $('deckCount').textContent = n;
  }

  function win() {
    const s = store.get('stats', { solved: 0, best: null, bestTime: null });
    const isBest = s.best === null || state.rounds < s.best;
    const isFast = s.bestTime == null || state.elapsed < s.bestTime;
    s.solved++;
    if (isBest) s.best = state.rounds;
    if (isFast) s.bestTime = state.elapsed;
    store.set('stats', s);
    lbOpen();
    $('winRounds').textContent = state.rounds;
    $('winMeta').textContent = `Time ${fmtTime(state.elapsed)}. ` + (
      isBest && isFast ? 'Best rounds and best time.' :
      isBest ? 'A new best for rounds.' :
      isFast ? 'Your fastest clear yet.' :
      `Best: ${s.best} rounds, ${fmtTime(s.bestTime)}.`);
    $('win').hidden = false;
    $('againBtn').focus();
    sfx.fanfare();
  }
  $('againBtn').addEventListener('click', shuffle);
  $('winDeckBtn').addEventListener('click', () => { $('win').hidden = true; openDrawer('deckDrawer'); });
  $('shuffleBtn').addEventListener('click', shuffle);
  $('scoresBtn').addEventListener('click', () => { openDrawer('menuDrawer'); $('menuDrawer').scrollTop = 0; });

  /* ---------- Leaderboard: the same Google script as Dune Rex, on its own list ---------- */
  const LB_URL = 'https://script.google.com/macros/s/AKfycbxVseAwNIT83ueStX3aTf6Utbpq3d2GEZL7WG4jgVlNRsKO8nEX9zpqAJfR2K-FBETQ/exec';
  // The script keeps the highest number, so fewest rounds (then fastest time) is stored as 1,000,000 minus rounds and seconds.
  const lbPack = (rounds, ms) => 1e6 - Math.min(rounds, 99) * 1e4 - Math.min(Math.floor(ms / 1000), 9999);
  const lbText = n => { const v = 1e6 - n; return `${Math.floor(v / 1e4)} rounds · ${fmtTime(v % 1e4 * 1000)}`; };
  const lbLists = () => [...document.querySelectorAll('.lb-list')];
  const lbNote = t => lbLists().forEach(ol => {
    const li = document.createElement('li'); li.className = 'none'; li.textContent = t; ol.replaceChildren(li);
  });
  function lbDraw(top, me) {
    if (!top.length) return lbNote('No scores yet. Be the first!');
    lbLists().forEach(ol => ol.replaceChildren(...top.map(([name, n]) => {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b');
      a.textContent = name; b.textContent = lbText(n); li.append(a, b);
      if (name === me) li.className = 'me';
      return li;
    })));
  }
  async function lbCall(query, opt) {
    const r = await fetch(LB_URL + query, { ...opt, signal: AbortSignal.timeout?.(15000) });
    const d = await r.json();
    if (d.error) throw d.error;
    if (d.game !== 'afterglow') throw new Error('no Afterglow list'); // never mix with the Dune Rex scores
    return d;
  }
  let lbAsk = 0;
  async function lbLoad() {
    const ask = ++lbAsk;
    if (lbLists().some(ol => !ol.querySelector('b'))) lbNote('Loading…');
    try { const d = await lbCall('?game=afterglow'); if (ask === lbAsk) lbDraw(d.top, store.get('name', '')); return true; }
    catch { if (ask === lbAsk && lbLists().some(ol => ol.querySelector('.none'))) lbNote('Could not load the leaderboard.'); return false; }
  }
  async function lbOpen() {
    const deck = state.deck;
    $('lb').hidden = true;
    $('lbForm').hidden = false; $('lbSave').disabled = false; $('lbMsg').textContent = '';
    $('lbName').value = store.get('name', '');
    if (await lbLoad() && deck === state.deck) $('lb').hidden = false;
  }
  $('lbForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('lbName').value.trim(), deck = state.deck;
    if (!name || $('lbSave').disabled) return;
    $('lbSave').disabled = true; $('lbName').blur(); $('lbMsg').textContent = 'Saving…';
    try {
      const d = await lbCall('', { method: 'POST', body: JSON.stringify({ game: 'afterglow', name, score: lbPack(state.rounds, state.elapsed) }) });
      store.set('name', d.name);
      lbAsk++; lbDraw(d.top, d.name);
      if (deck !== state.deck) return; // already on the next board
      $('lbForm').hidden = true;
      $('lbMsg').textContent = d.rank ? `Saved! ${d.name} is number ${d.rank}.` : 'Saved! Not in the top 50 yet.';
    } catch (err) {
      if (deck !== state.deck) return;
      $('lbSave').disabled = false;
      $('lbMsg').textContent = typeof err === 'string' ? err : 'Could not save. Try again.';
    }
  });

  /* ---------- Drawers ---------- */
  let openedFrom = null;
  function openDrawer(id) {
    closeDrawers(false);
    openedFrom = document.activeElement;
    if (id === 'deckDrawer') renderDeck(); else renderMenu();
    const d = $(id);
    d.classList.add('open');
    d.setAttribute('aria-hidden', 'false');
    $(id === 'deckDrawer' ? 'deckBtn' : 'menuBtn').setAttribute('aria-expanded', 'true');
    $('scrim').hidden = false;
    d.querySelector('[data-close]').focus();
  }
  function closeDrawers(restore = true) {
    document.querySelectorAll('.drawer.open').forEach(d => { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); });
    $('deckBtn').setAttribute('aria-expanded', 'false');
    $('menuBtn').setAttribute('aria-expanded', 'false');
    $('scrim').hidden = true;
    if (restore && openedFrom) openedFrom.focus();
  }
  $('deckBtn').addEventListener('click', () => openDrawer('deckDrawer'));
  $('menuBtn').addEventListener('click', () => openDrawer('menuDrawer'));
  $('scrim').addEventListener('click', () => closeDrawers());
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeDrawers()));

  function renderDeck() {
    const got = collected();
    $('deckSub').textContent = got.length
      ? `${got.length} of ${SHAPES.length} shapes collected.`
      : 'Nothing yet. Match a pair to collect its shape.';
    $('deckGrid').innerHTML = SHAPES.map(s => got.includes(s.id)
      ? `<div class="mini"><i class="pip"></i>${motif(s)}<span class="label">${s.name}</span></div>`
      : `<div class="mini locked" aria-label="Locked shape"><i class="pip" style="opacity:0"></i>${motif(s)}<span class="label">Locked</span></div>`
    ).join('');
  }

  function renderMenu() {
    $('powerList').innerHTML = Object.keys(POWERS).map(k => `<li>${powerIcon(k)}<span><b>${POWERS[k].name}</b> ${POWERS[k].desc}</span></li>`).join('');
    $('soundBtn').setAttribute('aria-pressed', String(!state.muted));
    $('soundText').textContent = state.muted ? 'Off' : 'On';
    const s = store.get('stats', { solved: 0, best: null, bestTime: null });
    $('stats').innerHTML = `<dt>Boards cleared</dt><dd>${s.solved}</dd>` +
      `<dt>Best rounds</dt><dd>${s.best ?? '·'}</dd>` +
      `<dt>Best time</dt><dd>${s.bestTime == null ? '·' : fmtTime(s.bestTime)}</dd>`;
    lbLoad();
    const r = $('resetBtn');
    r.textContent = 'Reset stats'; r.classList.remove('btn-danger'); r.dataset.armed = '';
  }
  $('soundBtn').addEventListener('click', () => {
    state.muted = !state.muted;
    store.set('muted', state.muted);
    renderMenu();
    sfx.flip();
  });
  $('resetBtn').addEventListener('click', () => {
    const r = $('resetBtn');
    if (!r.dataset.armed) { // two-step so a stray tap can't wipe progress
      r.dataset.armed = '1'; r.textContent = 'Tap again to clear stats and collection'; r.classList.add('btn-danger');
      return;
    }
    store.set('stats', { solved: 0, best: null, bestTime: null });
    store.set('collected', []);
    updateBadge(); renderMenu();
  });

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' && e.target.closest?.('#lbForm')) return; // typing a name
    if (e.key === 'Escape') {
      if (!$('scrim').hidden) closeDrawers();
      else if (!$('win').hidden) $('win').hidden = true;
      return;
    }
    if (!$('scrim').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'p' || e.key === 'P') peek();
    if (e.key === 's' || e.key === 'S') shuffle();
  });

  updateBadge();
  deal();
})();
