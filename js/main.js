/* Home page features. Each numbered part does one job. */
const $ = id => document.getElementById(id);
const root = document.documentElement;
/* The scroll position, kept up to date by the first scroll listener. Effects read this instead of window.scrollY:
   reading scrollY right after a style change makes the browser redo its styles and layout on the spot,
   and the scroll effects did that many times a frame. */
let SY = scrollY;
/* "calm" = the device asks for less motion, so animations are skipped */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 0b. Smooth scroll (Lenis): the mouse wheel glides instead of jumping. Phones keep their own touch scroll.
   It drives itself each frame (autoRaf). Links to #parts glide too and stop below the menu bar (scroll-margin-top in CSS).
   Boxes that scroll on their own (lists, pop-ups) still scroll. With "less motion" on, Lenis turns its smoothing off. */
const lenis = window.Lenis ? new Lenis({ autoRaf: true, anchors: true, allowNestedScroll: true, stopInertiaOnNavigate: true }) : null;
// registered after Lenis's own listener, so Lenis already knows the new position and nothing is read from the page
addEventListener('scroll', () => { SY = lenis ? lenis.animatedScroll : scrollY; }, { passive: true });
// one way to glide the page: to a number (px from the top) or an element
function glide(to, offset = 0) {
  if (lenis) return lenis.scrollTo(to, { offset, immediate: calm });
  const y = typeof to === 'number' ? to : to.getBoundingClientRect().top + scrollY;
  scrollTo({ top: y + offset, behavior: calm ? 'auto' : 'smooth' });
}
// a pop-up is open: the page behind stays still until it closes
function holdPage(dlg) {
  if (!lenis) return;
  lenis.stop();
  // watch the pop-up's "open" mark: it goes away however it closes (×, Esc, a tap outside)
  const watch = new MutationObserver(() => { if (!dlg.open) { watch.disconnect(); lenis.start(); } });
  watch.observe(dlg, { attributes: true, attributeFilter: ['open'] });
}

/* 0. Missing pictures: show a soft grey box instead of a broken image */
document.querySelectorAll('img').forEach(img => {
  img.addEventListener('error', () => img.classList.add('missing'), { once: true });
});

/* 1. Theme: dark by default, sun/moon button switches (label says what it will do) */
const themeBtn = $('theme');
if (themeBtn) themeBtn.onclick = () => {
  const light = root.classList.toggle('light');
  themeBtn.querySelector('span').textContent = light ? '☾' : '☀';
  themeBtn.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
};

/* 2. Phone menu: the burger opens/closes the small drop-down card */
const nav = document.querySelector('.nav'), burger = $('burger');
function menu(open) {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', open);
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
if (burger) {
  burger.onclick = () => menu(!nav.classList.contains('open'));
  document.querySelectorAll('#menu a').forEach(a => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });
  // tapping anywhere outside the menu closes it
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !nav.contains(e.target)) menu(false); });
}

/* 3. Red top bar grows as you scroll */
const bar = $('topbar');
// the page height is stored when it changes, not read on every scroll frame (that forced a layout each time),
// and the bar grows with a transform, which needs no layout at all
let barMax = 0;
const barSize = () => { barMax = document.body.scrollHeight - innerHeight; topbar(); };
function topbar() {
  if (bar) bar.style.transform = 'scaleX(' + (barMax > 0 ? Math.min(1, SY / barMax) : 0).toFixed(4) + ')';
}
if ('ResizeObserver' in window) new ResizeObserver(barSize).observe(document.body);   // also used by the section titles
addEventListener('resize', barSize); barSize();

/* 4. Loader: red counter 0 → 100, then the cover slides away */
// once per visit: on later pages (or coming back) it is skipped (the "seen" class, set in each page's head, hides it at once)
const phone = innerWidth <= 700 || matchMedia('(hover: none)').matches;  // phones and tablets get lighter effects
// phones skip it, so the page shows straight away
const seen = phone || document.documentElement.classList.contains('seen');
if (seen) $('loader')?.remove();
try { sessionStorage.seen = 1; } catch (e) { /* private mode: it just shows each time */ }
const loader = seen ? null : $('loader');
if (loader) {
  if (calm) loader.remove();
  else {
    let n = 0;
    const tick = setInterval(() => {
      n = Math.min(100, n + Math.ceil(Math.random() * 9));
      $('loader-n').textContent = n;
      loader.style.setProperty('--p', n + '%');
      if (n >= 100) {
        clearInterval(tick);
        loader.classList.add('hide');
        setTimeout(() => loader.remove(), 1100);
      }
    }, 28);
  }
}

/* 5. Roles under the name: each one rolls up into view letter by letter, waits, then rolls up and out
   as the next one rolls in (the look is in the CSS, "role roll") */
const roles = ['Supply Chain Executive', 'AI Automation Builder', 'Website Builder', 'Motion Video Maker'];
const typed = $('typed');
if (typed) {
  if (calm) typed.textContent = roles[0];
  else {
    let r = 0;
    const show = () => {
      const word = roles[r];
      // a plain span may not carry aria-label, so the full role sits in hidden text for screen readers and AI agents
      typed.innerHTML = '<span class="vh">' + word.replace(/&/g, '&amp;') + '</span>' + [...word].map((ch, k) => ch === ' ' ? ' ' : '<i aria-hidden="true" style="--k:' + k + '">' + (ch === '&' ? '&amp;' : ch) + '</i>').join('');
      typed.className = 'pre';
      typed.offsetWidth;  // let the browser see the start position before rolling in
      typed.className = '';
      setTimeout(() => {
        typed.className = 'out';
        r = (r + 1) % roles.length;
        setTimeout(show, 450 + word.length * 22);
      }, 2800);
    };
    show();
  }
}

/* 5b. After the loader my name types itself in: a soft red block, the size of one letter, slides along
   and each letter appears inside it (the look is in the CSS, "name typing"). Then the "Right now" note types itself in. */
const nameEl = document.querySelector('.hero .name'), noteT = $('note-t');
const startAt = loader ? 1200 : 200;
let noteAt = startAt;
if (nameEl && !calm) {
  const spans = [...nameEl.querySelectorAll('span')], words = spans.map(s => s.textContent), chars = [];
  nameEl.setAttribute('aria-label', words.join(' '));
  nameEl.classList.add('typing');
  spans.forEach(s => {
    s.setAttribute('aria-hidden', 'true');
    // letters in their own boxes so they can rise in; spaces stay plain so lines still wrap normally
    s.innerHTML = [...s.textContent].map(c => c === ' ' ? ' ' : '<i class="off">' + c + '</i>').join('');
    chars.push(...s.querySelectorAll('i'));
    // the orange name keeps one smooth gradient: each letter shows its own slice of it
    if (s.classList.contains('red')) s.querySelectorAll('i').forEach(i => {
      i.style.backgroundSize = s.offsetWidth + 'px 100%';
      i.style.backgroundPosition = -i.offsetLeft + 'px 0';  // offsets are measured inside the line
    });
  });
  const caret = document.createElement('span');
  caret.className = 'ncaret'; caret.setAttribute('aria-hidden', 'true');
  nameEl.append(caret);
  let lastTop = null;
  const put = (ch, end) => {
    const n = nameEl.getBoundingClientRect(), r = ch.getBoundingClientRect(), top = ch.parentNode.offsetTop + ch.offsetTop;
    caret.style.transition = lastTop === null || top !== lastTop ? 'none' : '';  // no glide when it moves to the next line
    lastTop = top;
    caret.style.translate = r.left - n.left + 'px ' + (top + ch.offsetHeight / 2) + 'px';
    caret.style.width = r.width + 'px';
  };
  put(chars[0], false);
  let c = 0, total = 0;
  const gaps = chars.map((ch, k) => k && chars[k - 1].parentNode !== ch.parentNode ? 260 : 62 + (k * 37 % 5) * 7);  // a short pause between the lines
  setTimeout(function step() {
    chars[c].classList.remove('off'); chars[c].classList.add('hot');
    if (c) chars[c - 1].classList.remove('hot');  // the letter inside the block shows white so it reads on the red
    put(chars[c], true);
    if (++c < chars.length) setTimeout(step, gaps[c]);
    else setTimeout(() => {
      // the block steps past the full stop into the empty space after the name, blinks, then fades
      const last = chars[c - 1], n = nameEl.getBoundingClientRect(), r = last.getBoundingClientRect();
      last.classList.remove('hot');
      caret.style.translate = r.right - n.left + r.height * .06 + 'px ' + caret.style.translate.split(' ')[1];
      caret.style.width = r.height * .42 + 'px';
      caret.classList.add('idle');
      // after a moment the caret fades and the name goes back to plain text
      setTimeout(() => { caret.classList.add('gone'); spans.forEach((s, k) => s.textContent = words[k]); nameEl.classList.remove('typing'); }, 1500);
      setTimeout(() => caret.remove(), 1950);
    }, 120);
  }, startAt);
  gaps.forEach(g => total += g);
  noteAt = startAt + total + 300;
}
if (noteT && !calm) {
  const full = noteT.dataset.text;
  let c = 0;
  noteT.textContent = ''; noteT.classList.add('typing');
  setTimeout(function step() {
    noteT.textContent = full.slice(0, ++c);
    if (c < full.length) setTimeout(step, 32);
    else setTimeout(() => noteT.classList.remove('typing'), 1800);
  }, noteAt);
}

/* 5c. Blog: cards (built before part 6 so they fade in like everything else) and filter buttons come from the list in js/posts.js.
   The home page shows the newest 3 the same way. */
if (typeof POSTS !== 'undefined') {
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const out = l => /^https?:/.test(l) ? ' target="_blank" rel="noopener"' : '';
  const slug = c => c.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const own = POSTS.filter(p => !/^https?:/.test(p.link));  // only posts on this site, LinkedIn links stay hidden
  const list = $('blog-list');
  if (list) {
    list.innerHTML = own.map(p => '<a class="bpost reveal" data-cat="' + slug(p.cat) + '" href="' + esc(p.link) + '"' + out(p.link) + '>'
      + '<span class="bp-img"><img src="' + esc(p.img) + '" alt="" loading="lazy" decoding="async"></span>'
      + '<span class="bp-meta"><span>' + "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z\"/><path pathLength=\"1\" d=\"M16 2v4\"/><path pathLength=\"1\" d=\"M8 2v4\"/><path pathLength=\"1\" d=\"M3 10h18\"/></svg>" + esc(p.date) + '</span><span>' + "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\"/><path pathLength=\"1\" d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path pathLength=\"1\" d=\"M12 11h4M12 16h4M8 11h.01M8 16h.01\"/></svg>" + esc(p.cat) + '</span></span>'
      + '<h2>' + esc(p.title) + '</h2><p>' + esc(p.text) + '</p><span class="bp-more">Keep reading <i>→</i></span></a>').join('');
    const cats = [...new Set(own.map(p => p.cat))];
    $('blog-filters').innerHTML = '<button class="on" data-f="all" aria-pressed="true">All</button>'
      + cats.map(c => '<button data-f="' + slug(c) + '" aria-pressed="false">' + esc(c) + '</button>').join('');
  }
  const home = document.querySelector('.posts .post-grid');
  if (home) home.innerHTML = own.filter(p => !location.pathname.endsWith(p.link)).slice(0, 3).map(  // on a post page, skip the post you are reading
   p => '<a class="post reveal" href="' + esc(p.link) + '"' + out(p.link) + '>'
    + '<img src="' + esc(p.img) + '" alt="" width="600" height="400" loading="lazy" decoding="async">'
    + '<div class="post-b"><small>' + esc(p.cat) + ' · ' + esc(p.date) + '</small><h3>' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p><span>Read the blog →</span></div></a>').join('');
}

/* 6. Reveal: boxes fade up the first time they come on screen */
const reveals = document.querySelectorAll('.reveal');
if (calm || !('IntersectionObserver' in window)) reveals.forEach(el => el.classList.add('in'));
else {
  const io = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .15 });
  reveals.forEach(el => io.observe(el));
}

/* 7. Giant grey words slide sideways as you scroll (the ribbon follows your scroll speed, part 28a) */
const ghosts = document.querySelectorAll('.slide');
function slide() {
  if (calm) return;
  const vh = innerHeight, rs = [...ghosts].map(g => g.getBoundingClientRect());   // measure all, then move all
  ghosts.forEach((g, k) => {
    const r = rs[k];
    if (r.bottom < 0 || r.top > vh) return;
    g.style.transform = 'translateX(' + ((r.top - vh / 2) * .4) + 'px)';
  });
}

/* 8. "My day job" text: the words light up one by one as you scroll through it, like subtitles; numbers turn red */
const lit = document.querySelector('#lit span');
let litWords = [];
if (lit) {
  const words = lit.textContent.trim().split(/\s+/);
  lit.textContent = '';
  words.forEach((w, k) => {
    const s = document.createElement('span');
    s.className = 'lw' + (/\d/.test(w) ? ' num' : '');
    s.textContent = w;
    lit.append(s, k < words.length - 1 ? ' ' : '');
  });
  litWords = [...lit.querySelectorAll('.lw')];
}
// footer: while the footer comes into view, its content starts higher (hidden under the page) and settles into place
const ftEl = document.querySelector('.ft2');
function footerLift() {
  if (!ftEl || calm) return;
  const r = ftEl.getBoundingClientRect();
  if (r.top > innerHeight) return;
  const seen = Math.min(1, Math.max(0, (innerHeight - r.top) / Math.min(r.height, innerHeight)));
  ftEl.style.setProperty('--fl', ((1 - seen) * -Math.min(r.height, innerHeight) * .45).toFixed(1) + 'px');
}
function light() {
  if (!lit) return;
  const r = lit.parentNode.getBoundingClientRect();
  const done = calm ? 1 : Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .35)));
  const n = Math.round(done * litWords.length);
  litWords.forEach((w, k) => w.classList.toggle('on', k < n));
}

/* 8b. Background: a flat grid of barely visible dots behind the page. The dots stay put; a circle of them around the cursor (or finger)
   is revealed, see-through in the middle, then fades out slowly. The grid drifts up slower than the page. Section headings fill in as you scroll. */
const heads = document.querySelectorAll('.head h2');
const net = document.createElement('canvas'), nc = net.getContext('2d');
net.className = 'bgnet'; net.setAttribute('aria-hidden', 'true');
const PAR = phone ? 0 : calm ? 1 : .4;  // how fast the grid moves compared with the page
const REACH = 190;          // how far from the cursor dots light up
let aim = null, litDots = new Map(), running = false;  // litDots: how lit each dot is, 0 to 1
// a phone's address bar sliding away counts as a resize: only react when the width really changes
function onWidth(fn) { let w = innerWidth; addEventListener('resize', () => { if (!phone || innerWidth !== w) { w = innerWidth; fn(); } }); }
let netW = innerWidth, netH = innerHeight;   // stored: reading the window size every frame can force a layout
function buildNet() {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  netW = innerWidth; netH = innerHeight;
  net.width = netW * dpr; net.height = netH * dpr; nc.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawNet();
}
// the dot colour is read once (reading styles every frame forced the browser to restyle the page every frame)
let netInk = '', netLight = root.classList.contains('light');
new MutationObserver(() => {   // the page's own classes change while scrolling too: only a theme switch matters here
  const l = root.classList.contains('light'); if (l === netLight) return;
  netLight = l; netInk = ''; if (net.width) drawNet();
}).observe(root, { attributes: true, attributeFilter: ['class'] });
function drawNet() {
  const W = netW, Hh = netH, gap = W < 700 ? 26 : 30, sy = SY * PAR, next = new Map(), lit = [];
  nc.clearRect(0, 0, W, Hh);
  nc.fillStyle = netInk || (netInk = getComputedStyle(root).getPropertyValue('--ac').trim());
  // all the resting dots go in one path and one fill; only the lit ones are drawn one by one
  nc.globalAlpha = .05; nc.beginPath();
  for (let r = Math.floor(sy / gap), y = r * gap - sy; y < Hh + gap; r++, y += gap) {
    for (let c = 0, x = gap / 2; x < W; c++, x += gap) {
      const id = r * 1000 + c, q = aim ? Math.hypot(x - aim.x, y - aim.y) / REACH : 1;
      const near = q < 1 ? Math.sin(Math.PI * q ** 1.4) : 0;  // nothing in the middle, strongest on the circle, nothing at the edge
      const old = litDots.get(id) || 0, k = Math.max(old * .95, old + (near - old) * .2);
      if (k > .01) { next.set(id, k); lit.push(x, y, k); }
      else { nc.moveTo(x + 1.2, y); nc.arc(x, y, 1.2, 0, 7); }
    }
  }
  nc.fill();
  for (let i = 0; i < lit.length; i += 3) {
    const k = lit[i + 2];
    nc.globalAlpha = .05 + .6 * k;
    nc.beginPath(); nc.arc(lit[i], lit[i + 1], 1.2 + 1.3 * k, 0, 7); nc.fill();
  }
  nc.globalAlpha = 1;
  litDots = next;
}
// keeps redrawing only while some dots are lit
function glowLoop() {
  drawNet();
  if (aim || litDots.size) requestAnimationFrame(glowLoop); else running = false;
}
if (document.querySelector('main')) {
  document.body.prepend(net);
  buildNet();
  onWidth(buildNet);
  if (!calm && !phone) {
    const glow = (x, y) => { aim = { x, y }; if (!running) { running = true; requestAnimationFrame(glowLoop); } };
    const finger = e => glow(e.touches[0].clientX, e.touches[0].clientY), off = () => { aim = null; };
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') glow(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('mouseleave', off);
    addEventListener('touchstart', finger, { passive: true });
    addEventListener('touchmove', finger, { passive: true });
    addEventListener('touchend', off, { passive: true });
    addEventListener('touchcancel', off, { passive: true });
  }
}
/* 8c. Phones: a title that would wrap onto two lines shrinks until it fits on one (never below 18px) */
const titles = document.querySelectorAll('.head h2, .ptitle');
function fitTitles() {
  titles.forEach(t => {
    t.style.fontSize = ''; t.style.whiteSpace = '';
    if (innerWidth > 600) return;
    t.style.whiteSpace = 'nowrap';
    const size = parseFloat(getComputedStyle(t).fontSize), fit = size * t.clientWidth / t.scrollWidth * .98;
    if (fit >= size) return;
    if (fit < 18) t.style.whiteSpace = '';  // too long for one line: let it wrap instead of shrinking to unreadable
    else t.style.fontSize = fit + 'px';
  });
}
fitTitles();
onWidth(fitTitles);
if (document.fonts) document.fonts.ready.then(fitTitles);

function draw() {
  if (!running && !phone) drawNet();
  const end = SY >= barMax - 4;  // at the very bottom every title is full
  // measure every title first, then write: alternating the two made the browser re-lay out the page per title
  const rs = [...heads].map(h => h.getBoundingClientRect());
  heads.forEach((h, k) => {
    const r = rs[k];
    if (r.bottom < -innerHeight || r.top > innerHeight * 1.2) return;
    h.style.setProperty('--f', (calm || end ? 100 : Math.min(1, Math.max(0, (innerHeight * .9 - r.top) / (innerHeight * .45))) * 100) + '%');
  });
}

/* 8d. Round 2 scroll picks
   N2 a red circle grows from the middle of the screen and fills the "My day job" section
   N6 big word rows in that section slide against each other as you scroll
   N3 projects page (computers): the cards ride sideways while you scroll down
   N8 experience page: the big year rolls to the year of the story in the middle of the screen;
      on computers the stories turn on a 3D wheel while the section stays pinned
   N5 the 4 numbers under "My day job" roll once like a car meter */
const what = document.querySelector('.what'), wrows = [...document.querySelectorAll('.wrow')];
function wipe() {
  if (!what) return;
  const r = what.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const p = calm ? 1 : Math.min(1, Math.max(0, (innerHeight * .95 - r.top) / (innerHeight * .95)));
  const cy = Math.min(r.height, Math.max(0, innerHeight / 2 - r.top)), full = Math.hypot(r.width / 2, Math.max(cy, r.height - cy));
  what.style.setProperty('--cy', cy + 'px');
  what.style.setProperty('--r', Math.pow(p, 1.6) * full + 'px');
  if (calm) return;
  const q = (innerHeight - r.top) / (innerHeight + r.height);  // 0 → 1 while the section passes
  wrows.forEach(w => w.style.transform = 'translateX(' + (w.dataset.d < 0 ? -q * 30 : (q - 1) * 30) + '%)');
}

const pjGrid = document.querySelector('.pj-grid');
let pjRide = null, pjStage = null, pjBar = null;
if (pjGrid && !calm) {
  pjRide = document.createElement('div'); pjRide.className = 'pj-ride';
  pjStage = document.createElement('div'); pjStage.className = 'pj-stage';
  pjBar = document.createElement('div'); pjBar.className = 'pj-prog'; pjBar.innerHTML = '<i></i>';
  pjGrid.before(pjRide); pjStage.append(pjGrid, pjBar); pjRide.append(pjStage);
  const fit = () => {
    const on = innerWidth > 900;
    pjRide.classList.toggle('on', on);
    pjGrid.style.transform = '';
    pjRide.style.height = on ? pjGrid.scrollWidth - innerWidth + innerHeight + 'px' : '';
  };
  fit(); onWidth(fit); addEventListener('load', fit);
}
function ride() {
  if (!pjRide || !pjRide.classList.contains('on')) return;
  const r = pjRide.getBoundingClientRect(), far = pjGrid.scrollWidth - innerWidth;
  const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
  pjGrid.style.transform = 'translateX(' + (-p * far) + 'px)';
  pjBar.firstChild.style.width = p * 100 + '%';
}

const yy = document.querySelector('.yy'), yyItems = document.querySelectorAll('.yy-it');
let yyPick = null, yyOn = null;
if (yyItems.length) {
  const roll = document.querySelector('.yy-yr div'), now = document.querySelector('.yy-now');
  const pick = yyPick = it => {
    if (it === yyOn) return;
    yyOn = it;
    yyItems.forEach(x => x.classList.toggle('on', x === it));
    roll.style.translate = '0 ' + (-it.dataset.y) + 'em';
    now.textContent = it.querySelector('time').textContent + ' · ' + it.dataset.t;
  };
  pick(yyItems[0]);
  const yyIO = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && !yy.classList.contains('wheel') && pick(e.target)), { rootMargin: '-45% 0px -50% 0px' });
  yyItems.forEach(x => yyIO.observe(x));
  yy.style.setProperty('--n', yyItems.length - 1);
  const fit = () => {
    yy.classList.toggle('wheel', !calm && innerWidth > 900 && innerHeight > 520);
    yyItems.forEach(x => x.style.cssText = '');
  };
  fit(); addEventListener('resize', fit);
}
function wheel() {
  if (!yy || !yy.classList.contains('wheel')) return;
  const r = yy.getBoundingClientRect();
  if (r.bottom < -200 || r.top > innerHeight + 200) return;
  const last = yyItems.length - 1, p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
  const raw = p * last, k = Math.floor(raw), t = raw - k;
  const at = k + t * t * t * (t * (t * 6 - 15) + 10);   // lingers on each story, then rolls to the next
  yyItems.forEach((x, i) => {
    const d = i - at, far = Math.abs(d);
    x.style.visibility = far > 3.4 ? 'hidden' : '';
    if (far > 3.4) return;
    x.style.opacity = Math.max(0, far < 1 ? 1 - far * .68 : .32 - (far - 1) * .135);
    x.style.transform = far < .004 ? 'translateY(-50%)' : 'translateY(-50%) translateZ(-400px) rotateX(' + (-d * 23) + 'deg) translateZ(400px)';
  });
  yy.style.setProperty('--p', p);
  yyPick(yyItems[Math.round(at)]);
}

if (!calm) document.querySelectorAll('.disc [data-count]').forEach(b => {
  const n = b.dataset.count;
  b.removeAttribute('data-count');  // part 19's count-up skips it
  // a plain <b> may not carry aria-label, so the real number sits in hidden text for screen readers and AI agents
  b.innerHTML = '<span class="vh">' + n + '</span>' + [...n].map((d, k) => '<span class="odo" aria-hidden="true"><i style="transition-delay:' + (k * .15 + .2) + 's">'
    + '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span><span>' + d + '</span></i></span>').join('');
});

/* All scroll effects run together, at most once per screen refresh */
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { slide(); light(); fillLines(); draw(); footerLift(); wipe(); ride(); wheel(); topbar(); ticking = false; });   // topbar only writes, so it goes last
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* 10. Recommendations: word for word from LinkedIn */
const people = [
  { name: 'Md Rafiqul Islam', role: 'B2B & Corporate Sales Professional, EdTech & IT Expert', tag: 'My manager · Creative IT & AgentX (NetCom)', date: 'Dec 2026', img: 'rafiqul', org: 'Creative IT',
    q: ['I’ve worked alongside Fahad at both Creative IT and AgentX (NetCom), and he is the kind of teammate every organization values having on board.',
        'What sets Fahad apart is his strong work ethic and sense of ownership. Rather than simply checking off tasks, he takes full responsibility for outcomes, brings genuine energy to his work, and consistently strives for quality.'] },
  { name: 'Halima Akter', role: 'Executive, Inside Dhaka Operation, Pathao', tag: 'Teammate · Pathao', date: 'Dec 2026', img: 'halima', org: 'Pathao',
    q: ['I had the pleasure of working with Abdullah Al Fahad at Pathao. During our time working together, he demonstrated strong technical skills, a willingness to learn.',
        'Beyond his technical abilities, his positive attitude and commitment to delivering quality work made him a valuable member of the team. Wish him all the best in his future endeavors.'] },
  { name: 'Fardin Rahman Khan Raafi', role: 'Marketing Executive, Augmex Technologies', tag: 'Studied together · BUBT', date: 'Nov 2026', img: 'raafi', org: 'BUBT',
    q: ['I studied BBA with Abdullah Al Fahad at BUBT, and having worked together on several university projects, started our own blog website, and teamed up for case competitions and global championships, I got to see his hard work firsthand from day one.',
        'Fahad is the definition of guts and taking action. While most people overthink, he actually steps up and makes things happen.'] },
  { name: 'Syeda Anika Ferdose', role: 'Senior Executive, Courier Operation, Pathao Ltd.', tag: 'My mentor · Pathao', date: 'Nov 2026', img: 'anika', org: 'Pathao',
    q: ['Had the pleasure of having Abdullah Al Fahad on the team during his internship. Super quick learner, solid technical instincts and someone who doesn\'t just pick things up fast he actually delivers results ahead of schedule.',
        'He brought great energy to our team every day and I\'d definitely have him on my team again in a heartbeat!'] },
  { name: 'MD Ataur Rahman Mridha', role: 'Sales Coordinator & CX Executive, Linde Bangladesh · ex-Pathao', tag: 'Teammate · Pathao', date: 'Oct 2026', img: 'ataur', org: 'Pathao',
    q: ['I had the pleasure of working with Abdullah during our time at Pathao Ltd., and I can confidently say he is one of the most hardworking and positively curious people I\'ve met.',
        'Abdullah has a genuine hunger to learn. Whenever an opportunity to pick up a new skill or deepen his knowledge appears, he grabs it without hesitation.'] }
];
const card = $('card'), dots = $('faces');
let i = 0, timer;

function fill(n) {
  const p = people[n];
  $('r-img').src = 'img/people/' + p.img + '.jpg';
  $('r-img').alt = p.name;
  $('r-name').textContent = p.name;
  $('r-role').textContent = p.role;
  $('r-tag').textContent = p.tag;
  $('r-date').textContent = p.date;
  $('r-org').textContent = p.org;
  $('r-quote').innerHTML = '';
  p.q.forEach(t => { const el = document.createElement('p'); el.textContent = t; $('r-quote').append(el); });
  [...dots.children].forEach((d, k) => d.setAttribute('aria-selected', k === n));
}
function show(n) {
  i = (n + people.length) % people.length;
  if (calm) return fill(i);
  card.classList.add('out');
  setTimeout(() => { fill(i); card.classList.remove('out'); }, 350);
}
function auto() { clearInterval(timer); if (!calm) timer = setInterval(() => show(i + 1), 7000); }

if (card) {
  people.forEach((p, k) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', p.name);
    b.innerHTML = '<img src="img/people/' + p.img + '.jpg" alt="" width="64" height="64" loading="lazy"><span class="face-tag">' + p.name.split(' ').slice(0, 2).join(' ') + '</span>';
    b.onclick = () => { show(k); auto(); };
    dots.append(b);
  });
  // a mouse resting on the card pauses it; a tap on a phone does not (phones never send the "left" event, so it stuck)
  card.onpointerenter = e => { if (e.pointerType === 'mouse') clearInterval(timer); };
  card.onpointerleave = e => { if (e.pointerType === 'mouse') auto(); };
  fill(0); auto();
}

/* 10b. Posts on phones and tablets: the swipe row moves on by itself, one post at a time, while it is on screen;
   arrow buttons step back and forth; a touch pauses it for a few seconds */
document.querySelectorAll('.post-grid').forEach(g => {
  const nav = document.createElement('div');
  nav.className = 'pg-nav';
  nav.innerHTML = '<button type="button" aria-label="Previous post">←</button><button type="button" aria-label="Next post">→</button>';
  g.after(nav);
  let seen = false, touched = 0;
  const go = d => {
    const w = g.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(g).columnGap || 0), b = calm ? 'auto' : 'smooth';
    // wrapping round from the last post to the first (or back) jumps straight there: a long smooth glide gets cut short by the snapping
    if (d > 0 && g.scrollLeft + g.clientWidth >= g.scrollWidth - 4) g.scrollTo({ left: 0 });
    else if (d < 0 && g.scrollLeft <= 4) g.scrollTo({ left: g.scrollWidth });
    else g.scrollBy({ left: d * w, behavior: b });
  };
  nav.children[0].onclick = () => { touched = Date.now(); go(-1); };
  nav.children[1].onclick = () => { touched = Date.now(); go(1); };
  g.addEventListener('pointerdown', () => touched = Date.now(), { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => seen = es[0].isIntersecting, { threshold: .5 }).observe(g);
  if (!calm) setInterval(() => {
    if (seen && Date.now() - touched > 6000 && getComputedStyle(nav).display !== 'none') go(1);
  }, 3500);
});

/* 10b. The Dhaka map pulls in a lot of Google code, so it only loads when you scroll near it (keeps phones fast) */
const mapFrame = document.querySelector('iframe[data-src]');
if (mapFrame && !phone) {  // phones show a light drawn one instead
  const load = () => { mapFrame.src = mapFrame.dataset.src; mapFrame.removeAttribute('data-src'); };
  if ('IntersectionObserver' in window) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); load(); } }, { rootMargin: '300px' }).observe(mapFrame);
  else load();
}

/* 11. Live Dhaka time in the résumé map card and the footer */
function clock() {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date());
  if ($('clock')) $('clock').textContent = t;
  document.querySelectorAll('.ft-time').forEach(e => e.textContent = t);
  if ($('clock-box')) $('clock-box').textContent = t + ' in Dhaka';
}
clock(); setInterval(clock, 30000);

/* 12. Back to top: smooth glide up (instant when motion is reduced) */
const back = $('back');
if (back) back.onclick = e => {
  e.preventDefault();
  glide(0);
};

/* ===== Inner pages. Each part checks its section exists, so every page can load this one file. ===== */

/* 13. Page titles drop in letter by letter after the loader; the Experience
   route line draws itself; timelines fill red as you scroll (fillLines() runs in part 8) */
document.querySelectorAll('[data-split]').forEach(el => {
  el.setAttribute('aria-label', el.textContent.trim());
  const hid = el.querySelector('.vh');   // words for search engines and screen readers only: kept whole, not dropped in
  if (hid) hid.remove();
  let n = 0;
  // each word stays in one piece (class "w"), so a long title wraps between words, never mid-word
  el.innerHTML = el.textContent.split(' ').map(w => '<span class="w">' + [...w].map(c =>
    '<span class="ch" aria-hidden="true" style="--i:' + n + ';--r:' + (n++ % 2 ? -12 : 10) + 'deg">' + c + '</span>').join('') + '</span>').join(' ');
  if (hid) el.append(hid);
});
setTimeout(() => document.querySelectorAll('[data-split], .route').forEach(el => el.classList.add('go')), calm || !loader ? 0 : 1100);

/* Timelines (.tl on Experience, .tline in the short version): the line is measured so it starts at
   the middle of the first dot and stops at the middle of the last one, right through every dot,
   however the text wraps. It fills red as you scroll, and each dot lights up as the red reaches it. */
const tlines = [...document.querySelectorAll('.tl, .tline')];
function placeLines() {
  tlines.forEach(l => {
    const lis = [...l.children];
    if (!lis.length) return;
    const mid = li => { const d = getComputedStyle(li, '::before'); return { x: li.offsetLeft + parseFloat(d.left) + parseFloat(d.width) / 2, y: li.offsetTop + parseFloat(d.top) + parseFloat(d.height) / 2 }; };
    const a = mid(lis[0]), b = mid(lis[lis.length - 1]);
    l.style.setProperty('--lx', a.x + 'px');
    l.style.setProperty('--lt', a.y + 'px');
    l.style.setProperty('--lb', (l.clientHeight - b.y) + 'px');
    l._dots = lis.map(li => mid(li).y);
  });
  fillLines();
}
function fillLines() {
  tlines.forEach(l => {
    if (!l._dots) return;
    const r = l.getBoundingClientRect(), top = l._dots[0], len = l._dots[l._dots.length - 1] - top;
    const f = len > 0 ? Math.min(1, Math.max(0, (innerHeight * .65 - r.top - top) / len)) : 1;
    l.style.setProperty('--fill', f);
    [...l.children].forEach((li, i) => li.classList.toggle('tl-on', l._dots[i] - top <= f * len + 1));
  });
}
placeLines();
onWidth(placeLines);
addEventListener('load', placeLines);
if (document.fonts) document.fonts.ready.then(placeLines);

/* 14. Filter buttons (Skills tiles, Gallery photos): show only the chosen group */
document.querySelectorAll('.filters').forEach(group => {
  const items = document.querySelectorAll('.g-item, .bpost, .vd');
  group.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    group.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    let i = 0;
    items.forEach(it => {
      it.hidden = b.dataset.f !== 'all' && it.dataset.cat !== b.dataset.f;
      if (it.hidden) return;
      it.classList.add('in');
      it.classList.remove('pop'); void it.offsetWidth; // restart the pop-in
      it.style.setProperty('--i', i++); it.classList.add('pop');
    });
  });
});

/* 15. Certificate vault: pick one from the index, it shows big in the viewer */
const vItems = [...document.querySelectorAll('.vi-item')];
if (vItems.length) {
  const img = $('vv-img');
  let at = 0;
  function showCert(k, scroll) {
    at = (k + vItems.length) % vItems.length;
    const b = vItems[at], d = b.dataset, title = b.querySelector('b').textContent;
    vItems.forEach(x => { x.classList.toggle('on', x === b); x.toggleAttribute('aria-current', x === b); });
    img.classList.add('out');
    setTimeout(() => {
      img.onload = () => img.classList.remove('out');
      img.srcset = 'images/thumbs/certs/' + d.slug + '.webp 640w, images/certs/' + d.slug + '.jpg 1400w';
      img.src = 'images/certs/' + d.slug + '.jpg';
      img.alt = 'Certificate: ' + title;
    }, calm ? 0 : 180);
    $('vv-cat').textContent = d.cat;
    $('vv-title').textContent = title;
    $('vv-issuer').textContent = b.querySelector('small').textContent;
    $('vv-date').textContent = d.date || '';
    $('vv-badge').textContent = d.badge;
    $('vv-badge').hidden = !d.badge;
    $('vv-count').textContent = (at + 1) + ' / ' + vItems.length;
    const vv = $('vv'); vv.classList.remove('swap'); void vv.offsetWidth; vv.classList.add('swap'); // restart the text animation
    const row = b.closest('ol'); // phones: slide the chosen card into view in its swipe row (sideways only)
    if (innerWidth <= 1050) row.scrollBy({ left: b.getBoundingClientRect().left - row.getBoundingClientRect().left - 2, behavior: calm ? 'auto' : 'smooth' });
    $('vv-open').href = 'images/certs/' + d.slug + '.jpg';
    // on phones the viewer sits above the list, so bring it into view
    if (scroll && innerWidth <= 1050) glide($('vv'), -90);
  }
  vItems.forEach((b, k) => b.onclick = () => showCert(k, true));
  $('vv-prev').onclick = () => showCert(at - 1);
  $('vv-next').onclick = () => showCert(at + 1);
}

/* 16. Gallery big view: tap a photo; arrows or left/right keys move, Esc or a tap outside closes */
const lb = $('lb');
if (lb) {
  const tiles = [...document.querySelectorAll('.g-item')];
  let list = [], at = 0;
  function showPhoto(k) {
    at = (k + list.length) % list.length;
    const t = list[at], d = t.dataset, alt = t.querySelector('img').alt;
    $('lb-img').src = d.full;
    $('lb-img').alt = alt;
    $('lb-cap').textContent = alt;
    $('lb-meta').textContent = [d.date, d.place].filter(Boolean).join(' · ');
    $('lb-n').textContent = (at + 1) + ' / ' + list.length;
  }
  tiles.forEach(t => t.onclick = () => {
    list = tiles.filter(x => !x.hidden);
    showPhoto(list.indexOf(t));
    lb.showModal(); holdPage(lb);
  });
  $('lb-prev').onclick = () => showPhoto(at - 1);
  $('lb-next').onclick = () => showPhoto(at + 1);
  $('lb-x').onclick = () => lb.close();
  // phones: swipe left or right
  let sx = 0, sy = 0;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - sx; if (!e.touches.length && Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(t.clientY - sy)) showPhoto(at + (dx < 0 ? 1 : -1)); }, { passive: true });
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') showPhoto(at - 1);
    if (e.key === 'ArrowRight') showPhoto(at + 1);
  });
}

/* 17. Dhaka day route (Contact): big time, time-of-day badge, truck at the current hour */
const day = $('day');
if (day) {
  const names = { morning: "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M12 2v8\"/><path pathLength=\"1\" d=\"M4.9 10.9l1.4 1.4M2 18h2M20 18h2M19.1 10.9l-1.4 1.4M22 22H2\"/><path pathLength=\"1\" d=\"M8 6l4-4 4 4\"/><path pathLength=\"1\" d=\"M16 18a4 4 0 0 0-8 0\"/></svg> Morning in Dhaka", afternoon: "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8\"/><path pathLength=\"1\" d=\"M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4\"/></svg> Afternoon in Dhaka", evening: "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M12 10V2\"/><path pathLength=\"1\" d=\"M4.9 10.9l1.4 1.4M2 18h2M20 18h2M19.1 10.9l-1.4 1.4M22 22H2\"/><path pathLength=\"1\" d=\"M16 6l-4 4-4-4\"/><path pathLength=\"1\" d=\"M16 18a4 4 0 0 0-8 0\"/></svg> Evening in Dhaka", night: "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/></svg> Night in Dhaka" };
  function dayTick() {
    const now = new Date();
    const time = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
    const [h, m] = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hour12: false }).split(':').map(Number);
    const hr = h % 24;
    const phase = hr >= 5 && hr < 12 ? 'morning' : hr >= 12 && hr < 17 ? 'afternoon' : hr >= 17 && hr < 20 ? 'evening' : 'night';
    day.dataset.phase = phase;
    day.style.setProperty('--t', ((hr * 60 + m) / 1440 * 100).toFixed(2) + '%');
    $('day-time').textContent = time;
    $('day-badge').innerHTML = names[phase];
    $('day-line').textContent = 'It’s ' + time + ' here, ' + phase + ' in Dhaka.';
    $('day-date').textContent = 'Dhaka, Bangladesh · ' + now.toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', weekday: 'long', day: 'numeric', month: 'short' });
  }
  dayTick(); setInterval(dayTick, 15000);
}

/* 18. Contact form: the meter and the "Track your message" steps fill as you
   type; Send opens the visitor's email app with the message (nothing is stored) */
const form = $('ct-form');
if (form) {
  const f = form.elements, steps = document.querySelectorAll('#track li');
  const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  function ready() {
    const parts = [!!form.querySelector('[name=topic]:checked'), f.name.value.trim() !== '', okMail(f.email.value.trim()), f.message.value.trim() !== ''];
    const done = parts.filter(Boolean).length;
    $('ct-bar').style.width = done * 25 + '%';
    $('ct-pct').textContent = done * 25 + '% ready';
    $('ct-count').textContent = f.message.value.length + ' / 1500';
    steps.forEach((s, k) => s.classList.toggle('on', k < done));
  }
  // the service buttons open contact?for=website (or video, automation): pick that topic
  const want = [...form.querySelectorAll('[data-for]')].find(r => r.dataset.for === new URLSearchParams(location.search).get('for'));
  if (want) want.checked = true;
  form.addEventListener('input', ready);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = f.name.value.trim(), email = f.email.value.trim(), msg = f.message.value.trim();
    const err = !name ? 'Please add your name.' : !okMail(email) ? 'Please add a valid email address.' : !msg ? 'Please write a message.' : '';
    $('ct-error').textContent = err;
    $('ct-ok').textContent = '';
    if (err) return;
    const topic = form.querySelector('[name=topic]:checked');
    const subject = (topic ? '[' + topic.value + '] ' : '') + (f.subject.value.trim() || 'Hello from your portfolio');
    location.href = 'mailto:abirfahad2003@gmail.com?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(msg + '\n\n' + name + '\n' + email);
    $('ct-ok').textContent = 'Your email app should open with the message ready. Press send there. Nothing opened? Email me at abirfahad2003@gmail.com.';
  });
  ready();
}
/* Copy buttons (email on Contact) */
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
  const say = t => { b.textContent = t; setTimeout(() => b.textContent = 'Copy', 1800); };
  // some browsers block copying (or have no clipboard at all): say so instead of failing silently
  Promise.resolve().then(() => navigator.clipboard.writeText(b.dataset.copy)).then(() => say('Copied ✓'), () => say('Copy failed'));
});

/* Email addresses (hero + footer): a click copies the address instead of opening the mail app;
   a gold tick pops in on its right for a moment, and a hidden status tells screen readers */
const mcSay = document.createElement('span');
mcSay.className = 'vh'; mcSay.setAttribute('role', 'status'); document.body.append(mcSay);
document.addEventListener('click', e => {
  const a = e.target.closest('.mail-copy');
  if (!a) return;
  e.preventDefault();
  Promise.resolve().then(() => navigator.clipboard.writeText(a.dataset.mail)).then(() => {
    a.classList.add('done'); mcSay.textContent = 'Copied ' + a.dataset.mail;
    clearTimeout(a.t); a.t = setTimeout(() => { a.classList.remove('done'); mcSay.textContent = ''; }, 1600);
  }, () => { location.href = a.href; }); // no clipboard: fall back to opening the mail app
});

/* 19. Experience: side menu lights up the part you're reading; Print button.
   Certificates: the fact numbers count up from 0 */
const cvLinks = document.querySelectorAll('#cv-nav a');
if (cvLinks.length) {
  const spy = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) cvLinks.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
  }), { rootMargin: '-40% 0px -55% 0px' });
  cvLinks.forEach(a => spy.observe(document.querySelector(a.hash)));
  $('cv-print').onclick = () => print();
}
document.querySelectorAll('[data-count]').forEach(el => {
  if (calm) return;
  const to = +el.dataset.count;
  el.textContent = 0;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    (function step(t) {
      const p = Math.min(1, (t - t0) / 1200);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  });
  io.observe(el);
});

/* 20. Newsletter email box: checks the address, then signs the visitor up on
   Kit (kit.com) without leaving the page. Until the real Kit form ID replaces
   YOUR_FORM_ID in index.html, it opens the visitor's email app instead. */
document.querySelectorAll('form.mailbox').forEach(f => f.addEventListener('submit', e => {
  e.preventDefault();
  // find the box by type, so an older cached copy of the page (field named "email") still works
  const input = f.querySelector('input[type=email]');
  input.name = 'email_address';
  const v = input.value.trim(), btn = f.querySelector('button');
  const msg = f.parentNode.parentNode.querySelector('.mb-msg');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    msg.textContent = 'Please enter a valid email address.';
    input.focus();
    return;
  }
  if (!f.getAttribute('action') || f.action.includes('YOUR_FORM_ID')) {
    msg.textContent = 'Opening your email app…';
    location.href = 'mailto:abirfahad2003@gmail.com?subject=' + encodeURIComponent(f.dataset.subject) +
      '&body=' + encodeURIComponent('Please add me to SCM Daily Drop: ' + v);
    return;
  }
  btn.disabled = true;
  msg.textContent = 'Signing you up…';
  fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
    // Kit answers 200 even when a sign-up fails, so read its "status" field
    .then(r => r.json())
    .then(d => {
      if (d.status !== 'success') throw d;
      msg.textContent = "You're in! Check your inbox to confirm your subscription.";
      f.reset();
    })
    .catch(() => { msg.textContent = 'The sign-up didn’t go through. Please try again, or email me and I’ll add you.'; })
    .finally(() => { btn.disabled = false; });
}));

/* 21. Hover extras on computers with a mouse: a soft red light follows the
   cursor inside cards, and round buttons lean towards the cursor (magnet) */
if (!calm && matchMedia('(hover: hover)').matches) {
  let spotR = new WeakMap();
  const spotReset = () => { spotR = new WeakMap(); };
  addEventListener('scroll', spotReset, { passive: true }); addEventListener('resize', spotReset);
  addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.box, .post, .card');
    if (!c) return;
    let r = spotR.get(c);   // measured once per hover, not on every move
    if (!r) { r = c.getBoundingClientRect(); spotR.set(c, r); }
    c.style.setProperty('--mx', e.clientX - r.left + 'px');
    c.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
  document.querySelectorAll('.btn, .mb-btn, .fcar-btn, .ft-icons a, .theme').forEach(b => {
    // big red buttons pull harder and their words move a little extra (a layered, magnetic feel)
    const big = b.matches('.btn, .mb-btn'), pull = big ? .35 : .25;
    let words = null;
    if (big) {
      words = document.createElement('span');
      words.className = 'mag-t';
      words.append(...b.childNodes);
      b.append(words);
    }
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      b.classList.remove('mag-back');
      b.style.translate = x * pull + 'px ' + y * pull + 'px';
      if (words) words.style.translate = x * .15 + 'px ' + y * .15 + 'px';
    });
    b.addEventListener('pointerleave', () => {
      b.classList.add('mag-back');  // springs back with a small wobble (CSS)
      b.style.translate = '';
      if (words) words.style.translate = '';
    });
  });
}

/* 21b. Cursor: on computers the mouse arrow is swapped for a red dot inside a ring.
   The dot sits right on the mouse and blinks while the mouse rests; the ring trails behind and
   grows over links and buttons, spins a dashed gold ring over cards and becomes a red lens over writing. On computers and phones, every click or tap sends out a red ripple. */
if (!calm) {
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const ring = document.createElement('div'), dot = document.createElement('div');
    ring.className = 'cring off'; dot.className = 'cdot off idle';
    ring.setAttribute('aria-hidden', 'true'); dot.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    document.documentElement.classList.add('cur');
    let x = 0, y = 0, rx = 0, ry = 0, run = false, rest;
    const follow = () => {
      rx += (x - rx) * .22; ry += (y - ry) * .22;
      ring.style.translate = rx + 'px ' + ry + 'px';
      run = Math.abs(x - rx) + Math.abs(y - ry) > .3;
      if (run) requestAnimationFrame(follow);
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (ring.classList.contains('off')) { rx = e.clientX; ry = e.clientY; ring.classList.remove('off'); dot.classList.remove('off'); }
      x = e.clientX; y = e.clientY;
      dot.style.translate = x + 'px ' + y + 'px';
      dot.classList.remove('idle'); clearTimeout(rest);
      rest = setTimeout(() => dot.classList.add('idle'), 500);
      // one look at a time: clickable > text > card
      const t = e.target.closest ? e.target : document.body;
      const big = !!t.closest('a, button, input, textarea, select, label, summary, [role="button"]');
      const txt = !big && !!t.closest('p, h1, h2, h3, h4, li, blockquote, figcaption');
      ring.classList.toggle('big', big);
      ring.classList.toggle('txt', txt);
      ring.classList.toggle('crd', !big && !txt && !!t.closest('.box, .post, .card'));
      if (!run) { run = true; requestAnimationFrame(follow); }
    }, { passive: true });
    document.addEventListener('mouseleave', () => { ring.classList.add('off'); dot.classList.add('off'); });
    addEventListener('pointerdown', () => ring.classList.add('press'));
    addEventListener('pointerup', () => ring.classList.remove('press'));
  }
  addEventListener('pointerdown', e => {
    const t = document.createElement('span');
    t.className = 'ctap'; t.setAttribute('aria-hidden', 'true');
    t.style.left = e.clientX + 'px'; t.style.top = e.clientY + 'px';
    document.body.append(t);
    t.addEventListener('animationend', () => t.remove());
  }, { passive: true });
}

/* 21c. The "Join free!" shine and the section-title shine only run while it is on screen (saves battery) */
if ('IntersectionObserver' in window) {
  const gio = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('rest', !e.isIntersecting)));
  document.querySelectorAll('.glow-word, .head h2').forEach(g => gio.observe(g));
}

/* 22. CV: clicking any CV link first asks for an email.
   CV_FORM = the Kit form that emails the CV (Kit form > Settings > Incentive email, with cv.pdf as the download).
   Until that ID is filled in, the email joins SCM Daily Drop and the CV downloads right away
   (and someone who already gave an email gets it straight away next time).
   Once it is filled in, the CV only ever goes by email, so every request shows up in Kit. */
const CV_FORM = '10282872';
const NEWS_FORM = '10276311';
// CV is email-only: links carry data-cv and point to Contact if this script doesn't run
const cvLink = document.querySelector('a[data-cv]');
if (cvLink) {
  const cvUrl = cvLink.href;
  const dlg = document.createElement('dialog');
  dlg.className = 'cvd';
  dlg.setAttribute('aria-labelledby', 'cvd-h');
  dlg.innerHTML = '<button class="cvd-x" type="button" aria-label="Close">×</button>'
    + '<span class="tag">Free download</span>'
    + '<h3 id="cvd-h">' + (CV_FORM ? 'Get my CV in your inbox.' : 'Get my CV.') + '</h3>'
    + '<p>' + (CV_FORM ? 'Type your email and I’ll send the CV there.' : 'Type your email and the CV downloads right away.')
    + '</p>'
    + '<form class="mailbox" novalidate><input type="email" name="email_address" placeholder="Your email address" aria-label="Your email address" autocomplete="email" required>'
    + '<button class="mb-btn" type="submit">' + (CV_FORM ? 'Send it' : 'Get CV') + '</button></form>'
    + '<p class="mb-msg" role="status"></p>';
  document.body.append(dlg);
  const form = dlg.querySelector('form'), input = form.querySelector('input'), msg = dlg.querySelector('.mb-msg'), btn = form.querySelector('button');
  const download = () => { const a = document.createElement('a'); a.href = cvUrl; a.download = 'Abdullah-Al-Fahad-CV.pdf'; document.body.append(a); a.click(); a.remove(); };
  dlg.querySelector('.cvd-x').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-cv]');
    if (!a || (!CV_FORM && localStorage.getItem('cvEmail'))) return;
    e.preventDefault();
    msg.textContent = '';
    dlg.showModal(); holdPage(dlg);
    input.focus();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg.textContent = 'Please enter a valid email address.'; input.focus(); return; }
    btn.disabled = true;
    msg.textContent = CV_FORM ? 'Sending…' : 'One moment…';
    fetch('https://app.kit.com/forms/' + (CV_FORM || NEWS_FORM) + '/subscriptions', { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(r => r.json())
      .then(d => {
        if (d.status !== 'success') throw d;
        localStorage.setItem('cvEmail', '1');
        if (CV_FORM) msg.textContent = 'Sent! Check your inbox (and spam) for the CV.';
        else { msg.textContent = 'Thanks! Your CV is downloading.'; download(); setTimeout(() => dlg.close(), 2200); }
        form.reset();
      })
      // if the sign-up fails, never block the CV
      .catch(() => {
        if (CV_FORM) msg.textContent = 'That didn’t go through. Please try again in a moment.';
        else msg.innerHTML = 'The sign-up didn’t go through. <a href="' + cvUrl + '" download>Download the CV here</a>.';
      })
      .finally(() => { btn.disabled = false; });
  });
}

/* 23. Videos page: filters show once there are cards; a card opens its YouTube video in a pop-up
   (the player only loads on click, so the page stays fast) */
const vdF = document.getElementById('vd-filters');
if (vdF) vdF.hidden = !document.querySelector('.vd');
document.addEventListener('click', e => {
  const b = e.target.closest('.vd-play');
  if (!b) return;
  let d = document.querySelector('.vd-dlg');
  if (!d) {
    d = document.createElement('dialog');
    d.className = 'lb vd-dlg';
    d.innerHTML = '<button class="lb-x" type="button" aria-label="Close video">✕</button><div class="vd-frame"></div>';
    document.body.append(d);
    d.querySelector('.lb-x').onclick = () => d.close();
    d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
    d.addEventListener('close', () => { d.querySelector('.vd-frame').innerHTML = ''; }); // stops the sound
  }
  d.querySelector('.vd-frame').innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(b.dataset.yt)
    + '?autoplay=1&rel=0" title="' + b.getAttribute('aria-label').replace(/"/g, '&quot;') + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
  d.showModal(); holdPage(d);
});

/* 24. Footer copyright year stays current */
document.querySelectorAll('.copy').forEach(p => { p.textContent = p.textContent.replace(/\d{4}/, new Date().getFullYear()); });

/* 25. Services: the cards stack with CSS (sticky). Here: each one lies back as it comes up the screen and stands up as it lands */
const stack = $('sv-stack');
if (stack) {
  const items = [...stack.children];
  let wait = false;
  function pileCards() {
    wait = false;
    const box = stack.getBoundingClientRect();
    if (box.top > innerHeight * 1.5 || box.bottom < -innerHeight) return;  // far off screen: nothing to do
    // 1 = still near the bottom of the screen, 0 = landed on the pile
    const tilt = items.map(el => Math.min(1, Math.max(0, (el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)) / (innerHeight * .8))));
    let over = 0;
    for (let k = items.length - 1; k >= 0; k--) {
      items[k].style.setProperty('--tilt', k ? tilt[k] : 0);
      items[k].style.setProperty('--d', over);
      over += 1 - tilt[k];
    }
    // which card sits on top of the pile now, for the side list (desktop) and the title bar (phones)
    setOn(Math.max(0, tilt.filter((t, k) => !k || t < .5).length - 1));
    if (now) now.classList.toggle('show', svHead.getBoundingClientRect().bottom < 90 && box.bottom > innerHeight * .75);
  }
  /* The title stays with the cards while they pile up: on desktop it sits on the left
     with a list of the four services that follows the top card; on phones a small
     pill floats at the bottom of the screen with the title, dots and a 1/4 counter. */
  const sv = stack.closest('.sv'), svHead = sv.querySelector('.head'), names = items.map(el => el.querySelector('h3').textContent);
  const two = n => String(n).padStart(2, '0');
  const side = document.createElement('div');
  side.className = 'sv-side';
  side.setAttribute('aria-hidden', 'true');
  side.innerHTML = '<p class="sv-count"><b class="sv-n">01</b><span>/ ' + two(items.length) + '</span></p><ol class="sv-list">' + names.map(n => '<li><span>' + [...n].map((c, k) => c === ' ' ? ' ' : '<i style="--k:' + k + '">' + c.replace('&', '&amp;') + '</i>').join('') + '</span></li>').join('') + '</ol>';
  sv.querySelector('.sv-hd').append(side);
  const now = document.createElement('div');
  now.className = 'sv-now';
  now.setAttribute('aria-hidden', 'true');
  now.innerHTML = '<span>' + sv.querySelector('#sv-h').textContent + '</span><i>' + items.map(() => '<u></u>').join('') + '</i><b>1/' + items.length + '</b>';
  stack.after(now);
  const dots = [...now.querySelectorAll('u')];
  const lis = [...side.querySelectorAll('li')], num = side.querySelector('.sv-n'), list = side.querySelector('.sv-list');
  let on = -1;
  function setOn(k) {
    if (k === on) return;
    on = k;
    lis.forEach((li, i) => { li.classList.toggle('on', i === k); li.classList.toggle('past', i < k); });
    list.style.setProperty('--p', items.length > 1 ? k / (items.length - 1) : 1);
    num.textContent = two(k + 1);
    num.classList.remove('flip'); void num.offsetWidth; num.classList.add('flip');
    now.lastChild.textContent = (k + 1) + '/' + items.length;
    dots.forEach((d, i) => d.classList.toggle('on', i <= k));
  }
  const later = () => { if (!wait) { wait = true; requestAnimationFrame(pileCards); } };
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  pileCards();
  // Tab key lands on a button of a covered card: scroll back to that card
  function showCard(k) {
    const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
    let y = stack.getBoundingClientRect().top + scrollY;
    for (let i = 0; i < k; i++) y += items[i].offsetHeight + parseFloat(getComputedStyle(items[i]).marginBottom) + gap;
    glide(y - parseFloat(getComputedStyle(items[k]).top));
  }
  items.forEach((el, k) => el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) showCard(k); }));
  // the video only loads and plays while it's on screen
  const vid = stack.querySelector('video');
  if (vid && !calm && !navigator.connection?.saveData) new IntersectionObserver(es => { es[0].isIntersecting ? vid.play().catch(() => {}) : vid.pause(); }).observe(vid);
}

/* 26. Wins: liquid window cards.
   Scroll: each orange card starts as an empty dark tank and fills with orange as it rises into view
   (wave on top, bubbles inside, the surface sloshes with scroll speed). Once full it stays full.
   Hover: white pours in from where the mouse enters and drains out where it leaves; a dark drop trails the
   mouse and merges with the dark disc under the arrow. The card leans toward the mouse and springs back.
   The middle card counts up the numbers and filters the others */
const wl = $('wl');
if (wl) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const mk = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent.append(d); return d; };
  const fine = !phone && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cells = [...wl.querySelectorAll('.wl-cell')];

  // count-up
  const nums = [...wl.querySelectorAll('.wl-num')];
  const fmt = (n, v) => v.toFixed(+n.dataset.decimals || 0) + (n.dataset.suffix || '');
  const countUp = () => nums.forEach((n, i) => {
    const to = +n.dataset.to, t0 = performance.now() + i * 120;
    const step = now => { const t = clamp((now - t0) / 1500); n.textContent = fmt(n, to * (1 - Math.pow(1 - t, 4))); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });

  // scroll: the tanks fill
  const tanks = [...wl.querySelectorAll('.wl-card.liquid')].map(card => {
    const tank = mk('wl-tank', card); card.prepend(tank);
    const liquid = mk('wl-liquid', tank);
    mk('wl-wave back', liquid); mk('wl-wave', liquid);
    for (let i = 0; i < 5; i++) {
      const b = mk('wl-bub', liquid), size = 5 + Math.random() * 7;
      b.style.cssText = `width:${size}px;height:${size}px;left:${12 + Math.random() * 76}%;--t:${2 + Math.random() * 1.6}s;--dl:${-Math.random() * 3}s`;
    }
    return { card, cell: card.closest('.wl-cell'), full: false };
  });
  const statCell = wl.querySelector('.g-stat');
  let counted = false;
  const startCount = () => { if (counted) return; counted = true; wl.classList.add('is-done'); countUp(); };

  if (calm) {
    wl.classList.add('is-done');
    tanks.forEach(t => { t.full = true; t.card.classList.add('is-full'); t.card.style.setProperty('--fill', 1); });
    nums.forEach(n => n.textContent = fmt(n, +n.dataset.to));
  } else {
    tanks.forEach(t => t.card.style.setProperty('--fill', 0));
    let ticking = false, lastY = scrollY, lastT = performance.now(), slosh = 0, sloshV = 0, sloshTo = 0, sloshRaf = 0;
    const allFull = () => tanks.every(t => t.full);
    const sloshTick = () => {   // the surface tilts with scroll speed, then wobbles flat
      sloshTo *= 0.9; sloshV += (sloshTo - slosh) * 0.12; sloshV *= 0.82; slosh += sloshV;
      wl.style.setProperty('--slosh', slosh.toFixed(2) + 'deg');
      const still = Math.abs(slosh) < 0.02 && Math.abs(sloshV) < 0.02 && Math.abs(sloshTo) < 0.02;
      sloshRaf = still || allFull() ? 0 : requestAnimationFrame(sloshTick);
    };
    const update = () => {
      ticking = false;
      const vh = innerHeight, now = performance.now(), v = (SY - lastY) / Math.max(16, now - lastT);
      lastY = SY; lastT = now;
      if (!allFull()) { sloshTo = clamp(-v * 5, -7, 7); if (!sloshRaf) sloshRaf = requestAnimationFrame(sloshTick); }
      tanks.forEach(t => {
        if (t.full) return;
        const raw = clamp((vh * 0.98 - t.cell.getBoundingClientRect().top) / (vh * 0.53));   // empty as it enters, full at 45% up the screen
        t.card.style.setProperty('--fill', (raw < 1 ? raw * (2 - raw) * 0.97 : 1).toFixed(4));
        t.cell.style.transform = `translateY(${((1 - easeOut(clamp(raw * 1.4))) * 50).toFixed(1)}px)`;
        if (raw >= 1) { t.full = true; t.card.classList.add('is-full'); t.cell.style.transform = ''; }
      });
      const sr = statCell.getBoundingClientRect();
      statCell.style.transform = counted ? '' : `translateY(${((1 - easeOut(clamp((vh * 0.98 - sr.top) / (vh * 0.4)))) * 50).toFixed(1)}px)`;
      if (sr.top < vh * 0.6) startCount();
      if (allFull() && counted) { removeEventListener('scroll', onWlScroll); removeEventListener('resize', onWlScroll); }
    };
    const onWlScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    update();
    addEventListener('scroll', onWlScroll, { passive: true });
    addEventListener('resize', onWlScroll);
  }

  // hover: the white pour, the dark drop and the magnetic lean
  const BASE = 100;   // px size of the main blob before scaling
  wl.querySelectorAll('.wl-card.liquid').forEach(card => {
    const flood = mk('wl-flood', card), ink = mk('wl-ink', card);
    card.prepend(ink); card.prepend(flood);
    const main = mk('wl-blob', flood);
    main.style.width = main.style.height = BASE + 'px';
    const trail = [0.2, 0.15, 0.11, 0.08].map((k, i) => {
      const el = mk('wl-blob', flood), size = 74 - i * 13;
      el.style.width = el.style.height = size + 'px';
      return { el, k, size, x: 0, y: 0, s: 0 };
    });
    const drop = mk('wl-drop', ink); drop.style.width = drop.style.height = '30px';
    const disc = mk('wl-disc', ink); disc.style.width = disc.style.height = '48px';
    const go = card.querySelector('.wl-go'), cell = card.closest('.wl-cell');
    const waves = [...card.querySelectorAll('.wl-label, .wl-title, .wl-sub, .wl-desc, .wl-list li, .wl-ic')];
    waves.forEach(w => w.classList.add('wl-w'));
    const S = { active: false, raf: 0, w: 0, h: 0, mouse: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, m: { x: 0, y: 0, s: 0 }, d: { x: 0, y: 0, s: 0 }, disc: 0,
      sp: { wx: [0, 0, 0], wy: [0, 0, 0], cx: [0, 0, 0], cy: [0, 0, 0], ax: [0, 0, 0], ay: [0, 0, 0] } };   // springs: [position, speed, target]
    // measured once per hover (and again after a scroll or resize), not on every mouse move: reading layout
    // right after the springs write styles made the browser restyle the page several times a frame
    let R = null;
    const measure = () => {
      const r = card.getBoundingClientRect(), c = cell.getBoundingClientRect();
      R = { l: r.left - S.sp.wx[0], t: r.top - S.sp.wy[0], cx: c.left + c.width / 2, cy: c.top + c.height / 2,
        gx: go.offsetLeft + go.offsetWidth / 2, gy: go.offsetTop + go.offsetHeight / 2 };
      S.w = r.width; S.h = r.height;
    };
    addEventListener('scroll', () => { R = null; }, { passive: true });
    addEventListener('resize', () => { R = null; }, { passive: true });
    const local = e => { if (!R) measure(); return { x: e.clientX - R.l - S.sp.wx[0], y: e.clientY - R.t - S.sp.wy[0] }; };
    const cover = (x, y) => (Math.max(Math.hypot(x, y), Math.hypot(S.w - x, y), Math.hypot(x, S.h - y), Math.hypot(S.w - x, S.h - y)) * 2 + 60) / BASE;
    // text flips as the white reaches it, and flips back in reverse as it drains
    const ripple = (pt, draining) => {
      const r = card.getBoundingClientRect();
      const ds = waves.map(w => { const b = w.getBoundingClientRect(); return Math.hypot(b.left + b.width / 2 - r.left - pt.x, b.top + b.height / 2 - r.top - pt.y); });
      const max = Math.max(...ds);
      waves.forEach((w, i) => w.style.setProperty('--dly', calm ? '0ms' : Math.min(draining ? 220 : 420, draining ? (max - ds[i]) / 2.4 : ds[i] / 1.5).toFixed(0) + 'ms'));
    };
    let last = 0;
    const tick = now => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;   // same feel at any frame rate
      const ease = (a, b, k) => calm ? b : a + (b - a) * (1 - Math.pow(1 - k, dt * 60));
      const tgt = S.active ? S.mouse : S.exit;
      S.m.x = ease(S.m.x, tgt.x, S.active ? 0.08 : 0.14);
      S.m.y = ease(S.m.y, tgt.y, S.active ? 0.08 : 0.14);
      S.m.s = ease(S.m.s, S.active ? cover(S.m.x, S.m.y) : 0, S.active ? 0.13 : 0.12);
      main.style.transform = `translate(${S.m.x - BASE / 2}px,${S.m.y - BASE / 2}px) scale(${S.m.s.toFixed(3)})`;
      let lead = S.active ? S.mouse : S.m;   // droplets chase each other: a stretchy liquid tail
      trail.forEach(t => {
        t.x = ease(t.x, lead.x, t.k); t.y = ease(t.y, lead.y, t.k); t.s = ease(t.s, S.active ? 1 : 0, S.active ? 0.12 : 0.2);
        t.el.style.transform = `translate(${t.x - t.size / 2}px,${t.y - t.size / 2}px) scale(${t.s.toFixed(3)})`;
        lead = t;
      });
      S.d.x = ease(S.d.x, S.mouse.x, 0.2); S.d.y = ease(S.d.y, S.mouse.y, 0.2);
      if (!R) measure();
      const gx = R.gx + S.sp.ax[0], gy = R.gy + S.sp.ay[0];
      const near = clamp(1 - Math.hypot(S.d.x - gx, S.d.y - gy) / 160);
      S.d.s = ease(S.d.s, S.active ? 0.8 + near * 0.5 : 0, 0.15);
      drop.style.transform = `translate(${S.d.x - 15}px,${S.d.y - 15}px) scale(${S.d.s.toFixed(3)})`;
      S.disc = ease(S.disc, S.active ? 1 + near * 0.12 : 0, 0.14);
      disc.style.transform = `translate(${gx - 24}px,${gy - 24}px) scale(${S.disc.toFixed(3)})`;
      let moving = false;
      const steps = Math.max(1, Math.round(dt * 60));
      for (const k in S.sp) {
        const c = S.sp[k];
        for (let n = 0; n < steps; n++) { c[1] += (c[2] - c[0]) * 0.09; c[1] *= 0.8; c[0] += c[1]; }
        if (Math.abs(c[2] - c[0]) > 0.02 || Math.abs(c[1]) > 0.02) moving = true;
        card.style.setProperty('--' + k, c[0].toFixed(2) + 'px');
      }
      card.style.setProperty('--wrot', clamp(S.sp.wx[1] * 0.6, -3, 3).toFixed(2) + 'deg');   // a little jelly tilt from sideways speed
      const settled = !S.active && S.m.s < 0.01 && S.d.s < 0.01 && S.disc < 0.01 && trail.every(t => t.s < 0.01) && !moving;
      if (settled) { S.raf = 0; last = 0; card.classList.remove('pouring'); [main, drop, disc, ...trail.map(t => t.el)].forEach(el => { el.style.transform = ''; }); }   // at rest: back to the stylesheet's scale(0), no GPU layers kept
      else S.raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!S.raf) { card.classList.add('pouring'); S.raf = requestAnimationFrame(tick); } };
    const enter = pt => {
      S.active = true; S.mouse = pt;
      if (S.m.s < 0.05) { S.m.x = S.d.x = pt.x; S.m.y = S.d.y = pt.y; trail.forEach(t => { t.x = pt.x; t.y = pt.y; }); }
      ripple(pt); card.classList.add('is-wet'); kick();
    };
    const leave = pt => {
      S.active = false;
      S.exit = { x: pt.x + (pt.x - S.w / 2) * 0.35, y: pt.y + (pt.y - S.h / 2) * 0.35 };   // drains a bit past the edge you left by
      for (const k in S.sp) S.sp[k][2] = 0;
      ripple(pt, true); card.classList.remove('is-wet'); kick();
    };
    card.addEventListener('pointerenter', e => { R = null; enter(local(e)); });
    card.addEventListener('pointerleave', e => leave(local(e)));
    card.addEventListener('pointermove', e => {
      const pt = local(e); S.mouse = pt;
      if (fine && !calm) {
        const dx = e.clientX - R.cx, dy = e.clientY - R.cy;   // from the cell's middle, which doesn't move
        S.sp.wx[2] = clamp(dx * 0.09, -28, 28); S.sp.wy[2] = clamp(dy * 0.12, -20, 20);
        S.sp.cx[2] = clamp(dx * 0.035, -12, 12); S.sp.cy[2] = clamp(dy * 0.05, -9, 9);
        const adx = pt.x - R.gx, ady = pt.y - R.gy, pull = clamp(1 - Math.hypot(adx, ady) / 200);
        S.sp.ax[2] = adx * 0.55 * pull; S.sp.ay[2] = ady * 0.55 * pull;
      }
      kick();
    });
    // keyboard: the same pour, from the middle
    card.addEventListener('focus', () => { if (card.matches(':focus-visible')) { R = null; local({ clientX: 0, clientY: 0 }); enter({ x: S.w / 2, y: S.h / 2 }); } });
    card.addEventListener('blur', () => { if (card.classList.contains('is-wet')) leave({ x: S.w / 2, y: S.h + 40 }); });
  });

  // filter chips
  const chips = [...wl.querySelectorAll('.wl-chip')];
  chips.forEach(chip => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach(c => c.setAttribute('aria-pressed', c === chip));
    cells.forEach(c => { if (c.dataset.tags) c.classList.toggle('is-dim', f !== 'all' && !c.dataset.tags.split(' ').includes(f)); });
  }));
}

/* 26b. The short version: the boxes get the same liquid feel as the Wins cards, in their own colours.
   Scroll: an orange wave rises through each box as it comes into view, then fades away.
   Hover: orange pours in from where the mouse enters and drains where it leaves, the words lift
   one by one as it reaches them, and the box leans toward the mouse and springs back. */
document.querySelectorAll('.rbento .box').forEach(box => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mk = (cls, parent) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); parent.prepend(d); return d; };
  // scroll: the rising wave
  if (!calm) {
    const tank = mk('bx-tank', box), liquid = document.createElement('div');
    liquid.className = 'bx-liquid'; tank.append(liquid);
    liquid.innerHTML = '<i class="bx-wave back"></i><i class="bx-wave"></i>' + Array.from({ length: 4 }, () => '<i class="bx-bub" style="left:' + (12 + Math.random() * 76).toFixed(0) + '%;--t:' + (2 + Math.random() * 1.6).toFixed(2) + 's;--dl:' + (-Math.random() * 3).toFixed(2) + 's"></i>').join('');
    box.style.setProperty('--fill', 0);
    let wait = false;
    const fill = () => {
      wait = false;
      const raw = clamp((innerHeight * .98 - box.getBoundingClientRect().top) / (innerHeight * .55));
      box.style.setProperty('--fill', (raw * (2 - raw)).toFixed(4));
      if (raw >= 1) { box.classList.add('bx-full'); removeEventListener('scroll', onFill); setTimeout(() => tank.remove(), 1500); }   // gone for good: its bubbles stop running
    };
    const onFill = () => { if (!wait) { wait = true; requestAnimationFrame(fill); } };
    addEventListener('scroll', onFill, { passive: true });
    fill();
  }
  // hover: the pour and the lean (mouse only)
  if (calm || phone || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const flood = mk('bx-pour', box), BASE = 100;
  const main = document.createElement('div'); main.className = 'wl-blob'; main.style.width = main.style.height = BASE + 'px'; flood.append(main);
  const trail = [0.2, 0.15, 0.11, 0.08].map((k, i) => {
    const el = document.createElement('div'), size = 74 - i * 13;
    el.className = 'wl-blob'; el.style.width = el.style.height = size + 'px'; flood.append(el);
    return { el, k, size, x: 0, y: 0, s: 0 };
  });
  const words = [...box.querySelectorAll('h3, .tline strong, .tline span, p > *, :scope > span, :scope > strong, .bx-ic, .tools-k')];
  words.forEach(w => w.classList.add('bx-w'));
  const S = { active: false, raf: 0, w: 0, h: 0, mouse: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, m: { x: 0, y: 0, s: 0 }, sp: { bx: [0, 0, 0], by: [0, 0, 0] } };
  // measured once per hover (and again after a scroll or resize), not on every mouse move (see the Wins cards)
  let R = null;
  const measure = () => { const r = box.getBoundingClientRect(); R = { l: r.left - S.sp.bx[0], t: r.top - S.sp.by[0] }; S.w = r.width; S.h = r.height; };
  addEventListener('scroll', () => { R = null; }, { passive: true });
  addEventListener('resize', () => { R = null; }, { passive: true });
  const local = e => { if (!R) measure(); return { x: e.clientX - R.l - S.sp.bx[0], y: e.clientY - R.t - S.sp.by[0] }; };
  const cover = (x, y) => (Math.max(Math.hypot(x, y), Math.hypot(S.w - x, y), Math.hypot(x, S.h - y), Math.hypot(S.w - x, S.h - y)) * 2 + 60) / BASE;
  const ripple = (pt, draining) => {
    const r = box.getBoundingClientRect();
    const ds = words.map(w => { const b = w.getBoundingClientRect(); return Math.hypot(b.left + b.width / 2 - r.left - pt.x, b.top + b.height / 2 - r.top - pt.y); });
    const max = Math.max(0, ...ds);
    words.forEach((w, i) => w.style.setProperty('--dly', Math.min(draining ? 220 : 420, draining ? (max - ds[i]) / 2.4 : ds[i] / 1.5).toFixed(0) + 'ms'));
  };
  let last = 0;
  const tick = now => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    const ease = (a, b, k) => a + (b - a) * (1 - Math.pow(1 - k, dt * 60));
    const tgt = S.active ? S.mouse : S.exit;
    S.m.x = ease(S.m.x, tgt.x, S.active ? .08 : .14);
    S.m.y = ease(S.m.y, tgt.y, S.active ? .08 : .14);
    S.m.s = ease(S.m.s, S.active ? cover(S.m.x, S.m.y) : 0, S.active ? .13 : .12);
    main.style.transform = `translate(${S.m.x - BASE / 2}px,${S.m.y - BASE / 2}px) scale(${S.m.s.toFixed(3)})`;
    let lead = S.active ? S.mouse : S.m;
    trail.forEach(t => {
      t.x = ease(t.x, lead.x, t.k); t.y = ease(t.y, lead.y, t.k); t.s = ease(t.s, S.active ? 1 : 0, S.active ? .12 : .2);
      t.el.style.transform = `translate(${t.x - t.size / 2}px,${t.y - t.size / 2}px) scale(${t.s.toFixed(3)})`;
      lead = t;
    });
    let moving = false;
    const steps = Math.max(1, Math.round(dt * 60));
    for (const k in S.sp) {
      const c = S.sp[k];
      for (let n = 0; n < steps; n++) { c[1] += (c[2] - c[0]) * .09; c[1] *= .8; c[0] += c[1]; }
      if (Math.abs(c[2] - c[0]) > .02 || Math.abs(c[1]) > .02) moving = true;
      box.style.setProperty('--' + k, c[0].toFixed(2) + 'px');
    }
    box.style.setProperty('--brot', clamp(S.sp.bx[1] * .5, -2.5, 2.5).toFixed(2) + 'deg');
    if (!S.active && S.m.s < .01 && trail.every(t => t.s < .01) && !moving) { S.raf = 0; last = 0; box.classList.remove('pouring'); [main, ...trail.map(t => t.el)].forEach(el => { el.style.transform = ''; }); }
    else S.raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!S.raf) { box.classList.add('pouring'); S.raf = requestAnimationFrame(tick); } };
  box.addEventListener('pointerenter', e => {
    R = null; const pt = local(e); S.active = true; S.mouse = pt;
    if (S.m.s < .05) { S.m.x = pt.x; S.m.y = pt.y; trail.forEach(t => { t.x = pt.x; t.y = pt.y; }); }
    ripple(pt); box.classList.add('is-wet'); kick();
  });
  box.addEventListener('pointerleave', e => {
    const pt = local(e); S.active = false;
    S.exit = { x: pt.x + (pt.x - S.w / 2) * .35, y: pt.y + (pt.y - S.h / 2) * .35 };
    S.sp.bx[2] = S.sp.by[2] = 0;
    ripple(pt, true); box.classList.remove('is-wet'); kick();
  });
  box.addEventListener('pointermove', e => {
    S.mouse = local(e);
    const dx = S.mouse.x - S.w / 2, dy = S.mouse.y - S.h / 2;
    S.sp.bx[2] = clamp(dx * .05, -14, 14); S.sp.by[2] = clamp(dy * .07, -10, 10);
    kick();
  });
});

/* 27. Who I am: over one circle, the AF badge rolls out of the middle and does that job (hops parcels, joins the network, draws the curve).
   Where two overlap both zoom a little and play; in the middle all three do.
   Phones: each plays once on arrival, then on tap */
const vn = $('vn-fig');
if (vn) {
  const svg = vn.querySelector('svg'), MID = [[320, 200], [215, 380], [425, 380]], touch = phone;
  const discs = [...vn.querySelectorAll('.vn-c circle')], scenes = [...vn.querySelector('.vn-s').children], me = vn.querySelector('.vn-me');
  const names = [...vn.querySelectorAll('.vn-t text')], mixes = vn.querySelectorAll('.vn-o text');
  const par = vn.querySelector('.vn-par'), belt = vn.querySelector('.vn-ln'), cur = vn.querySelector('.vn-cur');
  // One clock moves the badge, the parcels and the curve together, so nothing can jump: a change of mind just starts a new glide from where the badge is
  const TRIP = 750, JOB = { x: 0, y: 0, s: 1 };
  let off, wait, want = '', now = '', mode = -1, all = false, since = 0, from = { ...JOB }, pos = { ...JOB }, spin = 0, spin0 = 0, road = 0, last = 0, frame = 0;
  const draw = t => .5 - .5 * Math.cos(Math.max(0, t - TRIP) / 1500 * Math.PI);   // 0 to 1 and back, starts once the badge has arrived
  const bez = (u, a, b, c, d) => (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d;
  function vnTarget(t) {   // where the badge should be, t ms after it was called
    if (mode === 0) {
      const near = ((79 + road - 320) % 180 + 270) % 180 - 90;   // the closest parcel, in front or behind
      return { x: 0, y: -140 - Math.max(0, 48 * (1 - (near / 75) ** 2)), s: .36 };
    }
    if (mode === 1) return { x: -158, y: 33, s: .52 + .04 * Math.sin(t / 260) };
    if (mode === 2) { const u = draw(t); return { x: bez(u, 478, 490, 562, 582) - 320, y: bez(u, 405, 335, 335, 405) - 320, s: .34 }; }
    return { x: 0, y: 0, s: all ? 1.18 : 1 };
  }
  function vnFrame(time) {
    const dt = Math.min(40, time - last), t = time - since, k = Math.min(1, t / TRIP), e = k * k * k * (k * (6 * k - 15) + 10), to = vnTarget(t);
    last = time;
    for (const p in pos) pos[p] = from[p] + (to[p] - from[p]) * e;
    const turn = mode === 0 ? 0 : Math.round(spin0 / 360) * 360 - (mode < 0 ? 0 : 360);   // upright again wherever it stops
    spin = mode === 0 ? spin + dt * .24 * e : spin0 + (turn - spin0) * e;
    road = (road + dt * .082) % 180;
    me.style.transform = `translate(${pos.x}px,${pos.y}px) rotate(${spin}deg) scale(${pos.s})`;
    par.style.transform = `translateX(${road}px)`;
    belt.style.strokeDashoffset = -road * 184 / 180;   // 184 = 8 dashes, so the loop has no seam
    if (scenes[2].classList.contains('on')) cur.style.strokeDashoffset = 1 - draw(t);
    frame = mode < 0 && !now && t > 900 ? 0 : requestAnimationFrame(vnFrame);   // back home and quiet: rest
  }
  function vnPlay(list) {
    if (list.join() === now) return;
    now = list.join();
    mode = list.length === 1 ? list[0] : -1; all = list.length === 3;
    from = { ...pos }; spin0 = spin; since = performance.now();
    if (!frame) { last = since; frame = requestAnimationFrame(vnFrame); }
    svg.classList.toggle('vn-z1', list.length === 1);
    [discs, names, scenes].forEach(set => set.forEach((el, k) => el.classList.toggle('on', list.includes(k))));
    [[0, 1], [0, 2], [1, 2]].forEach(([a, b], k) => mixes[k].classList.toggle('on', list.includes(a) && list.includes(b)));
    svg.classList.toggle('vn-z', list.length > 1);
    svg.style.setProperty('--zoom', [1, 1, touch ? 1.05 : 1.1, 1.05][list.length]);
  }
  const vnSoon = list => { clearTimeout(wait); wait = setTimeout(() => vnPlay(list), 90); };   // only where the mouse settles, not every edge it crosses
  const inside = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [0, 1, 2].filter(k => Math.hypot(p.x - MID[k][0], p.y - MID[k][1]) < 185); };
  if (!calm) {
    svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const l = inside(e); if (l.join() !== want) { want = l.join(); vnSoon(l); } } });
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { want = ''; vnSoon([]); } });
    svg.addEventListener('click', e => { if (e.pointerType === 'mouse') return; clearTimeout(off); vnPlay(inside(e)); off = setTimeout(() => vnPlay([]), 5000); });
    if (touch) {
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); tour(0); } }, { threshold: .7 });
      const tour = k => { vnPlay(k < 3 ? [k] : []); if (k < 3) off = setTimeout(() => tour(k + 1), 3600); };
      setTimeout(() => io.observe(svg), 800);
    }
  }
  // the two cards. The office ID card swings and turns from Trainee to Executive (always finishes, so it can't snap back); the project pictures fan out
  const nums = $('vn-nums'), hang = nums.querySelector('.id-hang'), idc = nums.querySelector('.id-card'), run = nums.querySelector('.vn-run');
  if (!calm) {
    const P = 'perspective(500px) rotateY(';
    let busy;
    const idShow = first => {
      if (busy && busy.playState === 'running') return;
      hang.animate(['0deg', '9deg', '-7deg', '5deg', '-3deg', '1.5deg', '0deg'].map(r => ({ transform: `rotate(${r})`, easing: 'ease-in-out' })), { duration: 3000 });
      busy = idc.animate(first
        ? [{ transform: P + '0)' }, { transform: P + '0)', offset: .4, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: P + '180deg)', offset: .8 }, { transform: P + '180deg)' }]
        : [{ transform: P + '-180deg)', easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: P + '0deg)', offset: .28 }, { transform: P + '0deg)', offset: .5, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: P + '180deg)', offset: .85 }, { transform: P + '180deg)' }], { duration: 2600 });
    };
    hang.parentNode.addEventListener('pointerenter', () => idShow(false));
    // the pictures gather up, then deal themselves out again one by one
    const pics = [...run.querySelectorAll('.fan img')];
    let deal;
    run.addEventListener('pointerenter', () => {
      if (deal && deal.playState === 'running') return;
      pics.forEach((p, k) => { deal = p.animate([{ easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: 'rotate(0deg)', offset: .3, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'rotate(var(--r)) translateY(-18px)', offset: .68, easing: 'ease-in-out' }, {}], { duration: 900, delay: k * 80 }); });
    });
    // both cards lean towards the mouse
    [...nums.children].forEach(el => {
      el.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const b = el.getBoundingClientRect();
        el.style.transform = `perspective(700px) rotateX(${(.5 - (e.clientY - b.top) / b.height) * 10}deg) rotateY(${((e.clientX - b.left) / b.width - .5) * 12}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
    const io = new IntersectionObserver(es => es.forEach(x => {
      if (!x.isIntersecting) return;
      io.unobserve(x.target);
      if (x.target === run) { run.classList.add('go'); if (!touch) setTimeout(() => run.classList.remove('go'), 2200); }   // phones keep it fanned out
      else idShow(true);
    }), { threshold: .6 });
    [hang.parentNode, run].forEach(el => io.observe(el));
  } else run.classList.add('go');
}


/* 28. Scroll and hover picks (Dec 2026)
   a. Ribbon follows your scroll: faster when you scroll fast, runs backwards when you scroll up, leans with the speed
   b. Section titles rise from behind an invisible line when they come on screen
   c. Cards tilt toward the mouse like a card in your hand (projects, blog, home posts)
   d. Text links: the underline draws in from the side the mouse came from and leaves the way it goes
   e. Footer: its content waits underneath the page and rises into place as the page lifts off it (footerLift, run with the scroll effects) */
const rib = document.querySelector('.ribbon'), ribAnim = rib && rib.querySelector('.ribbon-track').getAnimations()[0];
if (rib && ribAnim && !calm) {
  let lastY = scrollY, speed = 0, dir = 1, inView = false, looping = false;
  const step = () => {
    const d = SY - lastY; lastY = SY;
    speed += (d - speed) * .12;              // smoothed px per frame
    if (Math.abs(d) > .5) dir = d > 0 ? 1 : -1;
    ribAnim.playbackRate = dir * (1 + Math.min(Math.abs(speed), 60) / 4);
    rib.style.setProperty('--sk', Math.max(-10, Math.min(10, -speed * .5)).toFixed(2) + 'deg');
    if (inView) requestAnimationFrame(step); else looping = false;
  };
  new IntersectionObserver(es => {
    inView = es[0].isIntersecting;
    if (inView && !looping) { looping = true; lastY = scrollY; requestAnimationFrame(step); }
  }).observe(rib);
}

if (!calm) document.querySelectorAll('.head h2').forEach(h => {
  const mask = document.createElement('div');
  mask.className = 'rise';
  h.before(mask); mask.append(h);
  h.addEventListener('transitionend', e => { if (e.propertyName === 'translate') mask.classList.add('done'); });
});

if (!calm && matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.pj, .post, .bpost').forEach(c => {
    c.addEventListener('pointermove', e => {
      if (!c.classList.contains('in') && c.classList.contains('reveal')) return;
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      c.classList.add('tilting');
      c.style.transform = 'perspective(900px) rotateX(' + ((.5 - py) * 10).toFixed(2) + 'deg) rotateY(' + ((px - .5) * 12).toFixed(2) + 'deg) scale(1.02)';
      c.style.setProperty('--gx', px * 100 + '%'); c.style.setProperty('--gy', py * 100 + '%');
    });
    c.addEventListener('pointerleave', () => { c.classList.remove('tilting'); c.style.transform = ''; });
  });
  document.querySelectorAll('.sv-see, .more').forEach(a => {
    const side = e => { const r = a.getBoundingClientRect(); return e.clientX - r.left < r.width / 2 ? 'left' : 'right'; };
    a.addEventListener('pointerenter', e => { a.style.setProperty('--o', side(e)); a.classList.add('ul-on'); });
    a.addEventListener('pointerleave', e => { a.style.setProperty('--o', side(e)); a.classList.remove('ul-on'); });
  });
}

// home and "Keep reading" posts: each card gets its own start spot and turn, so they come in like dealt cards (CSS)
document.querySelectorAll('.posts .post-grid .post').forEach((c, k) => {
  c.style.setProperty('--k', k);
  c.style.setProperty('--dx', (1 - k % 3) * 120 + 'px');
  c.style.setProperty('--dr', ((k % 2 ? 1 : -1) * (7 + k * 3)) + 'deg');
});

/* 30. Sections that are off screen pause their looping animations (bubbles, waves, pulses, marquees),
   so the browser only works on what you can see. They pick up where they left off on the way back. */
if ('IntersectionObserver' in window) {
  const away = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-away', !e.isIntersecting)), { rootMargin: '200px 0px' });
  document.querySelectorAll('main > section, main > .ribbon-wrap, footer').forEach(s => away.observe(s));
}
