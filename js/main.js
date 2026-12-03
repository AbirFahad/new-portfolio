/* Home page features. Each numbered part does one job. */
const $ = id => document.getElementById(id);
const root = document.documentElement;
/* "calm" = the device asks for less motion, so animations are skipped */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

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
function topbar() {
  const max = document.body.scrollHeight - innerHeight;
  bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
}

/* 4. Loader: red counter 0 → 100, then the cover slides away */
// once per visit: on later pages (or coming back) it is skipped (the "seen" class, set in each page's head, hides it at once)
const seen = document.documentElement.classList.contains('seen');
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

/* 5. Typing roles under the name (the roles live here) */
const roles = ['Supply Chain Executive', 'S&OP + Demand Planner', 'AI + Vibe Coder', 'Import & LC Nerd', 'Excel + Power BI Builder'];
const typed = $('typed');
if (typed) {
  if (calm) typed.textContent = roles[0];
  else {
    let r = 0, c = 0, back = false;
    (function type() {
      const word = roles[r];
      c += back ? -1 : 1;
      typed.textContent = word.slice(0, c);
      let wait = back ? 40 : 85;
      if (!back && c === word.length) { back = true; wait = 1600; }
      else if (back && c === 0) { back = false; r = (r + 1) % roles.length; wait = 350; }
      setTimeout(type, wait);
    })();
  }
}

/* 5b. After the loader my name types itself in with the red block caret (the "rectangle" reveal),
   then the "Right now" note types itself in the same way */
const nameEl = document.querySelector('.hero .name'), noteT = $('note-t');
const startAt = loader ? 1200 : 200;
let noteAt = startAt;
if (nameEl && !calm) {
  nameEl.setAttribute('aria-label', nameEl.textContent.trim());
  // every letter keeps its space (hidden until typed), so nothing jumps while it types
  const chars = [];
  nameEl.querySelectorAll('span').forEach(s => {
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = [...s.textContent].map(c => '<i class="off">' + c + '</i>').join('');
    chars.push(...s.querySelectorAll('i'));
  });
  // one thin caret glides along the letters (it only jumps, without gliding, when the name moves to its next line)
  const caret = document.createElement('span');
  caret.className = 'ncaret'; caret.setAttribute('aria-hidden', 'true');
  nameEl.append(caret);
  let lastTop = null;
  const put = (ch, end) => {
    const n = nameEl.getBoundingClientRect(), r = ch.getBoundingClientRect();
    caret.style.transition = lastTop === null || r.top !== lastTop ? 'none' : '';
    lastTop = r.top;
    caret.style.translate = (end ? r.right : r.left) - n.left + 'px ' + (r.top + r.height / 2 - n.top) + 'px';
  };
  put(chars[0], false);
  let c = 0;
  setTimeout(function step() {
    chars[c].classList.remove('off');
    put(chars[c], true);
    if (++c < chars.length) setTimeout(step, 70);
    else { caret.classList.add('idle'); setTimeout(() => caret.remove(), 1600); }
  }, startAt);
  noteAt = startAt + chars.length * 70 + 400;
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
  const list = $('blog-list');
  if (list) {
    list.innerHTML = POSTS.map(p => '<a class="bpost reveal" data-cat="' + slug(p.cat) + '" href="' + esc(p.link) + '"' + out(p.link) + '>'
      + '<span class="bp-img"><img src="' + esc(p.img) + '" alt="" loading="lazy" decoding="async"></span>'
      + '<span class="bp-meta"><span>' + "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z\"/><path pathLength=\"1\" d=\"M16 2v4\"/><path pathLength=\"1\" d=\"M8 2v4\"/><path pathLength=\"1\" d=\"M3 10h18\"/></svg>" + esc(p.date) + '</span><span>' + "<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path pathLength=\"1\" d=\"M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\"/><path pathLength=\"1\" d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path pathLength=\"1\" d=\"M12 11h4M12 16h4M8 11h.01M8 16h.01\"/></svg>" + esc(p.cat) + '</span></span>'
      + '<h2>' + esc(p.title) + '</h2><p>' + esc(p.text) + '</p><span class="bp-more">Keep reading <i>→</i></span></a>').join('');
    const cats = [...new Set(POSTS.map(p => p.cat))];
    $('blog-filters').innerHTML = '<button class="on" data-f="all" aria-pressed="true">All</button>'
      + cats.map(c => '<button data-f="' + slug(c) + '" aria-pressed="false">' + esc(c) + '</button>').join('');
  }
  const home = document.querySelector('.posts .post-grid');
  if (home) home.innerHTML = POSTS.slice(0, 3).map(p => '<a class="post reveal" href="' + esc(p.link) + '"' + out(p.link) + '>'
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

/* 7. Giant grey words slide sideways as you scroll (the ribbon moves by itself in CSS) */
const ghosts = document.querySelectorAll('.slide');
function slide() {
  if (calm) return;
  ghosts.forEach(g => {
    const r = g.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    g.style.transform = 'translateX(' + ((r.top - innerHeight / 2) * .4) + 'px)';
  });
}

/* 8. "What I do" text fills with a white-to-red gradient as you scroll through it */
const lit = document.querySelector('#lit span');
function light() {
  if (!lit) return;
  const r = lit.parentNode.getBoundingClientRect();
  const done = calm ? 1 : Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .35)));
  lit.style.backgroundSize = done * 100 + '% 100%';
}

/* 8b. One long red line runs from the top of the page to the bottom, behind everything.
   It starts off the left edge, swings side to side tying a loop in each swing, ends off the
   right edge, and draws itself as you scroll. Section headings fill in as you scroll. */
const heads = document.querySelectorAll('.head h2');
const NS = 'http://www.w3.org/2000/svg';
const pline = document.createElementNS(NS, 'svg'), ppath = document.createElementNS(NS, 'path');
pline.setAttribute('class', 'pageline'); pline.setAttribute('aria-hidden', 'true');
ppath.setAttribute('pathLength', '1'); pline.append(ppath);
let lineW = 0, lineH = 0, lineStart = 0;
function shapeLine() {
  const W = document.documentElement.clientWidth;
  pline.style.height = '0';
  const H = document.documentElement.scrollHeight;
  pline.style.height = H + 'px';
  if (W === lineW && H === lineH) return;
  lineW = W; lineH = H;
  pline.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const f = Math.round, pic = document.querySelector('.hero-pic img');
  // The line is one smooth wave: it sways side to side and ties a loop at each side.
  // Built from its own formula, so every bend is round and there are no corners anywhere.
  const bx = W * .12, A = W * .38 - bx, per = Math.min(1100, Math.max(700, innerHeight * 1.1));
  let y0 = -80, d = '', ring = 0;
  // the wave's own formula (t from pi): P = position, V = direction; loops are 2 * c tall, checked to have no tight bends
  let c = 1, b = 2, n = 1;
  const fit = () => { const L = H + 80 - y0; n = Math.max(1, Math.round(L / per)); c = L / (2 * Math.PI * n); b = 2 * c; };
  const P = t => [W / 2 + A * Math.cos(t / 2) + bx * Math.cos(1.5 * t), y0 + c * (t - Math.PI) - b * Math.sin(t)];
  const V = t => [-A / 2 * Math.sin(t / 2) - 1.5 * bx * Math.sin(1.5 * t), c - b * Math.cos(t)];
  if (pic) {
    // start hidden behind the photo, wrap a wide loop around the head, then join the wave going straight down
    const r = pic.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + scrollY + r.height * .32;
    const R = r.width * .46, k = R * .55, low = r.top + scrollY + r.height * .85;
    y0 = low + R * .9;
    fit();
    const s = P(Math.PI), v = V(Math.PI), m = R * 1.2 / Math.hypot(v[0], v[1]);  // arrive on the wave's own heading
    d = 'M' + f(cx + R * .3) + ' ' + f(low)
      + ' C' + f(cx - R * .3) + ' ' + f(low) + ' ' + f(cx - R) + ' ' + f(cy + k * 1.6) + ' ' + f(cx - R) + ' ' + f(cy)
      + ' C' + f(cx - R) + ' ' + f(cy - k) + ' ' + f(cx - k) + ' ' + f(cy - R) + ' ' + f(cx) + ' ' + f(cy - R)
      + ' C' + f(cx + k) + ' ' + f(cy - R) + ' ' + f(cx + R) + ' ' + f(cy - k) + ' ' + f(cx + R) + ' ' + f(cy)
      + ' C' + f(cx + R) + ' ' + f(cy + k * 2.4) + ' ' + f(s[0] - v[0] * m) + ' ' + f(s[1] - v[1] * m) + ' ' + f(s[0]) + ' ' + f(s[1]);
    ppath.setAttribute('d', d); ring = ppath.getTotalLength();
  }
  if (!pic) { fit(); d = 'M' + f(P(Math.PI)[0]) + ' ' + f(y0); }
  const steps = n * 16, dt = 2 * Math.PI * n / steps;
  for (let i = 0; i < steps; i++) {
    const t0 = Math.PI + i * dt, t1 = t0 + dt, p0 = P(t0), p1 = P(t1), v0 = V(t0), v1 = V(t1), q = dt / 3;
    d += ' C' + f(p0[0] + v0[0] * q) + ' ' + f(p0[1] + v0[1] * q) + ' ' + f(p1[0] - v1[0] * q) + ' ' + f(p1[1] - v1[1] * q) + ' ' + f(p1[0]) + ' ' + f(p1[1]);
  }
  ppath.setAttribute('d', d);
  lineStart = ring ? ring / ppath.getTotalLength() : innerHeight * .7 / H;
}
if (document.querySelector('main')) {
  document.body.append(pline);
  shapeLine();
  addEventListener('load', shapeLine);
  new ResizeObserver(shapeLine).observe(document.body);
}
function draw() {
  if (lineH) {
    const max = Math.max(1, lineH - innerHeight), start = lineStart;
    ppath.style.strokeDashoffset = calm ? 0 : 1 - Math.min(1, start + (1 - start) * scrollY / max);
  }
  heads.forEach(h => {
    const r = h.getBoundingClientRect();
    h.style.setProperty('--f', (calm ? 100 : Math.min(1, Math.max(0, (innerHeight * .9 - r.top) / (innerHeight * .45))) * 100) + '%');
  });
}

/* All scroll effects run together, at most once per screen refresh */
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { topbar(); slide(); light(); fillLines(); draw(); ticking = false; });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* 9. Factory visits carousel: middle photo in focus, neighbours smaller and grey */
const fcar = $('fcar');
if (fcar) {
  const slides = [...fcar.querySelectorAll('.slide-card')];
  const len = slides.length;
  let at = 0;
  function place() {
    slides.forEach((s, k) => {
      let d = k - at;
      if (d > len / 2) d -= len;
      if (d < -len / 2) d += len;
      const far = Math.abs(d);
      s.style.transform = 'translateX(' + d * 60 + '%) scale(' + (1 - far * .18) + ')';
      s.style.opacity = far > 2 ? 0 : 1 - far * .25;
      s.style.zIndex = 10 - far;
      s.style.visibility = far > 2 ? 'hidden' : 'visible';
      s.classList.toggle('on', d === 0);
      s.setAttribute('aria-hidden', d !== 0);
    });
  }
  function go(n) { at = (n + len) % len; place(); }
  $('fcar-prev').onclick = () => go(at - 1);
  $('fcar-next').onclick = () => go(at + 1);
  slides.forEach((s, k) => s.addEventListener('click', () => { if (k !== at) go(k); }));
  place();
}

/* 10. Recommendations: word for word from LinkedIn */
const people = [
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
  card.onmouseenter = () => clearInterval(timer);
  card.onmouseleave = auto;
  fill(0); auto();
}

/* 11. Live Dhaka time in the résumé map card and the footer */
function clock() {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date());
  if ($('clock')) $('clock').textContent = t;
  if ($('clock-box')) $('clock-box').textContent = t + ' in Dhaka';
}
clock(); setInterval(clock, 30000);

/* 12. Back to top: smooth glide up (instant when motion is reduced) */
const back = $('back');
if (back) back.onclick = e => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
};

/* ===== Inner pages. Each part checks its section exists, so every page can load this one file. ===== */

/* 13. Page titles drop in letter by letter after the loader; the Experience
   route line draws itself; timelines fill red as you scroll (fillLines() runs in part 8) */
document.querySelectorAll('[data-split]').forEach(el => {
  el.setAttribute('aria-label', el.textContent);
  let n = 0;
  el.innerHTML = [...el.textContent].map(c => c === ' ' ? ' ' :
    '<span class="ch" aria-hidden="true" style="--i:' + n + ';--r:' + (n++ % 2 ? -12 : 10) + 'deg">' + c + '</span>').join('');
});
setTimeout(() => document.querySelectorAll('[data-split], .route').forEach(el => el.classList.add('go')), calm || !loader ? 0 : 1100);

function fillLines() {
  document.querySelectorAll('.tl').forEach(l => {
    const r = l.getBoundingClientRect();
    l.style.setProperty('--fill', Math.min(1, Math.max(0, (innerHeight * .65 - r.top) / r.height)));
  });
}

/* 14. Filter buttons (Skills tiles, Gallery photos): show only the chosen group */
document.querySelectorAll('.filters').forEach(group => {
  const items = document.querySelectorAll('.tile, .g-item, .bpost');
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
      img.srcset = 'images/thumbs/certs/' + d.slug + '.jpg 640w, images/certs/' + d.slug + '.jpg 1400w';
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
    if (scroll && innerWidth <= 1050) $('vv').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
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
    lb.showModal();
  });
  $('lb-prev').onclick = () => showPhoto(at - 1);
  $('lb-next').onclick = () => showPhoto(at + 1);
  $('lb-x').onclick = () => lb.close();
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
  form.addEventListener('input', ready);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = f.name.value.trim(), email = f.email.value.trim(), msg = f.message.value.trim();
    const err = !name ? 'Please add your name.' : !okMail(email) ? 'Please add a valid email address.' : !msg ? 'Please write a message.' : '';
    $('ct-error').textContent = err;
    if (err) return;
    const topic = form.querySelector('[name=topic]:checked');
    const subject = (topic ? '[' + topic.value + '] ' : '') + (f.subject.value.trim() || 'Hello from your portfolio');
    location.href = 'mailto:abirfahad2003@gmail.com?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(msg + '\n\n' + name + '\n' + email);
  });
  ready();
}
/* Copy buttons (email on Contact) */
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
  const say = t => { b.textContent = t; setTimeout(() => b.textContent = 'Copy', 1800); };
  // some browsers block copying (or have no clipboard at all): say so instead of failing silently
  Promise.resolve().then(() => navigator.clipboard.writeText(b.dataset.copy)).then(() => say('Copied ✓'), () => say('Copy failed'));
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
  addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.box, .win, .post, .card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', e.clientX - r.left + 'px');
    c.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
  document.querySelectorAll('.btn, .mb-btn, .fcar-btn, .ft-icons a, .theme').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.translate = (e.clientX - r.left - r.width / 2) * .25 + 'px ' + (e.clientY - r.top - r.height / 2) * .25 + 'px';
    });
    b.addEventListener('pointerleave', () => b.style.translate = '');
  });
}

/* 21b. Cursor: on computers the mouse arrow is swapped for a red dot inside a ring.
   The dot sits right on the mouse and blinks while the mouse rests; the ring trails behind and
   grows over links and buttons. On computers and phones, every click or tap sends out a red ripple. */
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
      ring.classList.toggle('big', !!e.target.closest('a, button, input, textarea, select, label, summary, [role="button"]'));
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

/* 21c. The "Join free!" shine only runs while it is on screen (saves battery) */
if ('IntersectionObserver' in window) {
  const gio = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('rest', !e.isIntersecting)));
  document.querySelectorAll('.glow-word').forEach(g => gio.observe(g));
}

/* 22. CV: clicking any CV link first asks for an email.
   CV_FORM = the Kit form that emails the CV (Kit form > Settings > Incentive email, with cv.pdf as the download).
   Until that ID is filled in, the email joins SCM Daily Drop and the CV downloads right away.
   Someone who already gave an email gets the CV straight away next time. */
const CV_FORM = '';
const NEWS_FORM = '10276311';
const cvLink = document.querySelector('a[href$="cv.pdf"]');
if (cvLink) {
  const cvUrl = cvLink.href;
  const dlg = document.createElement('dialog');
  dlg.className = 'cvd';
  dlg.setAttribute('aria-labelledby', 'cvd-h');
  dlg.innerHTML = '<button class="cvd-x" type="button" aria-label="Close">×</button>'
    + '<span class="tag">Free download</span>'
    + '<h3 id="cvd-h">' + (CV_FORM ? 'Get my CV in your inbox.' : 'Get my CV.') + '</h3>'
    + '<p>' + (CV_FORM ? 'Type your email and I’ll send the CV there.' : 'Type your email and the CV downloads right away.')
    + ' You’ll also get SCM Daily Drop, my short supply chain newsletter. Unsubscribe any time.</p>'
    + '<form class="mailbox" novalidate><input type="email" name="email_address" placeholder="Your email address" aria-label="Your email address" autocomplete="email" required>'
    + '<button class="mb-btn" type="submit">' + (CV_FORM ? 'Send it' : 'Get CV') + '</button></form>'
    + '<p class="mb-msg" role="status"></p>';
  document.body.append(dlg);
  const form = dlg.querySelector('form'), input = form.querySelector('input'), msg = dlg.querySelector('.mb-msg'), btn = form.querySelector('button');
  const download = () => { const a = document.createElement('a'); a.href = cvUrl; a.download = 'Abdullah-Al-Fahad-CV.pdf'; document.body.append(a); a.click(); a.remove(); };
  dlg.querySelector('.cvd-x').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href$="cv.pdf"]');
    if (!a || localStorage.getItem('cvEmail')) return;
    e.preventDefault();
    msg.textContent = '';
    dlg.showModal();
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
      .catch(() => { msg.innerHTML = 'The sign-up didn’t go through. <a href="' + cvUrl + '" download>Download the CV here</a>.'; })
      .finally(() => { btn.disabled = false; });
  });
}
