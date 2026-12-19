/* Prompt Library (prompts.html). The prompts themselves are in the HTML (#full-cv and so on).
   Here: the boxes to fill in, the checks with their "fix" prompts, and what to do at the end.
   A box marked fresh is emptied when the tape rewinds (a new job post each time, the same CV). */
(() => {
const F = (n, big, hint, o = {}) => ({ n, big, hint, ...o }), fresh = { fresh: 1 };
const TASKS = {
  cv: {
    boxes: [F('Job title', 0, 'Sales intern', fresh), F('Job post', 1, 'Paste the whole job post', fresh), F('My CV', 1, 'Paste your CV as text. Leave out your phone number and address.')],
    checks: [
      ['Every fact about me is true', 'Something in your answer is not in my CV. Go through every line you wrote about me and put the matching line from my CV next to it. Delete anything you cannot match, then give me the corrected version.'],
      ['The gaps are shown, not hidden', 'You made me look like a better match than I am. List every requirement in the job post that my CV does not clearly prove, and call each one a gap. Do not soften it.'],
      ['I could say these lines out loud', 'This does not sound like me. Rewrite the summary and bullet points in short, plain words that I would say to a person. Keep every fact the same.']],
    use: ['Put the new lines into your CV yourself, one at a time.', 'Answer the gap questions. If you remember something real, add it.', 'Save the CV with the company’s name, so you know which one you sent.']
  },
  interview: {
    boxes: [F('Job title', 0, 'Customer support officer', fresh), F('Which round', 0, 'first interview', fresh), F('Job post', 1, 'Paste the job post', fresh), F('About me', 1, 'Your studies, work, clubs, and anything you are proud of')],
    checks: [
      ['It asks one question, then waits', 'You gave me several questions at once. Start again. Ask question 1 only, then stop and wait for my answer.'],
      ['The questions fit this job', 'These questions could be for any job. Use the job post and ask about the real work in it. Quote the line each question comes from.'],
      ['The feedback tells me what to fix', 'Your feedback is too kind. For my last answer, tell me the weakest sentence, why it is weak, and what real detail I should add.']],
    use: ['Say your 3 weakest answers out loud, not just in your head.', 'Time yourself. Try to finish each one in about a minute.', 'Write down the 2 questions you will ask them.']
  },
  notes: {
    boxes: [F('Subject', 0, 'Microeconomics', fresh), F('My level', 0, 'First-year BBA'), F('My notes', 1, 'Paste your notes, messy is fine', fresh)],
    checks: [
      ['It matches my notes or book', 'Some of this is not in my notes. Mark every sentence as "From your notes" or "Added", and tell me which added parts I should check in my textbook.'],
      ['I understand the hardest point now', 'I still do not get the hardest point. Explain it again with a different example from daily life, in 5 short sentences, with no new terms.'],
      ['The quiz does not show its answers early', 'I can see the answers too soon. Give me only the 5 questions. Wait for my answers, then mark them one by one.']],
    use: ['Do the quiz without looking at the sheet.', 'Look up everything marked “Check this”.', 'Do the same quiz again in two days.']
  },
  todo: {
    boxes: [F('Meeting or call', 0, 'Club event planning', fresh), F('People', 0, 'Tania, Sami, me'), F('What was said', 1, 'Paste your notes or the transcript', fresh)],
    checks: [
      ['Every task was really agreed', 'Some of these were only ideas. Keep a task only if you can quote the words where someone agreed to do it. Move the rest to "Not decided yet".'],
      ['Names and dates are right', 'A name or date looks wrong. For each row, quote the exact words you took the name and the date from. If there are none, write "No owner" or "No date".'],
      ['Nothing important is missing', 'Read the notes again from the start and list anything about money, dates or promises that is not in the table yet.']],
    use: ['Send the short message to everyone and ask if it is right.', 'Give every “No owner” task to a person.', 'Put your own tasks in your calendar.']
  },
  email: {
    boxes: [F('Who it is to', 0, 'The HR manager who interviewed me', fresh), F('What happened so far', 1, 'Interview last Tuesday. They said a few days. No reply yet.', fresh), F('What I want', 0, 'Tell me when they will decide', fresh), F('My name', 0, 'Mim')],
    checks: [
      ['Everything in it is true', 'You added something I did not say. Remove it. Use only the details I gave you, and put [brackets] where something is missing.'],
      ['It asks for one clear thing', 'The request is not clear. Rewrite it so there is one question that the person can answer in one line.'],
      ['It is polite, not pushy', 'This could sound pushy. Rewrite it so it feels calm and friendly. Take out any blame, pressure or urgent words.']],
    use: ['Fill in anything left in [brackets].', 'Read it once on your phone, as if you were them.', 'Send it yourself, then note the date.']
  },
  week: {
    boxes: [F('Everything in my head', 1, 'Type it all out, in any order', fresh), F('Fixed times', 0, 'Class 9 to 1, Friday prayer'), F('Free hours', 0, '3 on weekdays, 5 on Friday'), F('What matters most', 0, 'Pass Thursday’s exam', fresh)],
    checks: [
      ['The hours add up', 'The hours do not fit. Add up the time for each day, compare it with the free hours I gave you, and move tasks until every day fits with some time left empty.'],
      ['The important thing comes first', 'What matters most is too late in the week. Move it to my earliest free time and push smaller tasks back.'],
      ['I would really do this', 'This plan is too much for me. Cut it by a third. Keep the 3 most important things and make each first step smaller.']],
    use: ['Put only tomorrow into your phone or calendar.', 'Pick one thing from the “does not fit” list and let it go.', 'Rewind this tape and come back to it next week.']
  }
};

const $ = s => document.querySelector(s), deck = $('#deck'), pane = $('#dk-p'), live = $('#dk-live');
if (!deck) return;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const blank = () => ({ f: {}, ok: [], step: 0, runs: 0, note: '', last: '' });
const load = id => { try { return { ...blank(), ...JSON.parse(localStorage.getItem('tape-' + id)) }; } catch { return blank(); } };
const save = () => { try { localStorage.setItem('tape-' + cur, JSON.stringify(st)); } catch {} };
let cur = '', st = blank(), nudge = 0;
const still = matchMedia('(prefers-reduced-motion:reduce)');

/* Tape moves from the left reel to the right one as the steps go by. Both packs always hold
   the same length of tape, so their areas (not their widths) add up to the same number. */
const wind = (box, step) => { const k = box.querySelectorAll('.pk'), r = s => Math.sqrt(10000 - s * 2688) + 'px'; k.forEach((p, i) => p.style.r = r(i % 2 ? 3 - step : step)); };
const roll = pos => { wind($('.dk-tape'), pos); deck.style.setProperty('--turn', -pos * 540 - nudge * 7 + 'deg'); };
const shelf = () => document.querySelectorAll('.tape').forEach(a => {
  const on = a.dataset.id === cur, s = on ? st : load(a.dataset.id), r = a.querySelector('.tp-r');
  wind(a, s.step); r.hidden = !s.runs; r.textContent = s.runs === 1 ? 'Finished once' : `Finished ${s.runs} times`;
  on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
});

/* the prompt with the filled boxes put in; empty ones stay as marked [brackets] */
const prompt = () => {
  const names = TASKS[cur].boxes.map(b => b.n), src = $(`#full-${cur} .pl-src`).textContent;
  const out = src.split(/(\[[^\]]+\])/).map(p => { const n = p.slice(1, -1); return p[0] === '[' && names.includes(n) ? (st.f[n] || '').trim() || el('mark', { textContent: p }) : p; });
  if (st.last) out.push(`\n\nWhat I learned last time, please use it: ${st.last}`);
  return out;
};

const copyBtn = (label, get) => {
  const b = el('button', { type: 'button', className: 'btn', textContent: label });
  b.onclick = async () => {
    const t = get(); let ok = true;
    try { await navigator.clipboard.writeText(t); } catch {
      const a = el('textarea', { value: t }); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); b.focus({ preventScroll: true });
    }
    b.textContent = ok ? 'Copied' : 'Select the text and copy it'; live.textContent = b.textContent;
    setTimeout(() => b.textContent = label, 1800);
  };
  return b;
};
const AIS = [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/app']];
const ais = () => el('p', { className: 'dk-ai' }, 'Then paste it into ', ...AIS.flatMap(([n, u], i) => [['', ', ', ' or '][i], el('a', { href: u, target: '_blank', rel: 'noopener', textContent: n })]), '.');

const steps = [
  /* 1. Give it */
  () => {
    const form = el('form', { noValidate: true });
    if (st.last) form.append(el('p', { className: 'dk-last' }, el('b', { textContent: 'Your note from last time: ' }), st.last));
    TASKS[cur].boxes.forEach((b, i) => {
      const id = 'bx' + i, inp = el(b.big ? 'textarea' : 'input', { id, placeholder: b.hint, value: st.f[b.n] || '', autocomplete: 'off' });
      if (b.big) { inp.rows = 5; inp.dataset.lenisPrevent = ''; }
      const err = el('span', { className: 'dk-err', id: id + 'e' });
      inp.setAttribute('aria-describedby', id + 'e');
      inp.oninput = () => { st.f[b.n] = inp.value; err.textContent = ''; inp.removeAttribute('aria-invalid'); save(); nudge++; $('.dk-tape').classList.add('type'); roll(st.step); };
      form.append(el('div', { className: 'dk-f' }, el('label', { htmlFor: id, textContent: b.n }), inp, err));
    });
    form.append(el('button', { className: 'btn', textContent: 'Make my prompt' }));
    form.onsubmit = e => {
      e.preventDefault(); let bad;
      TASKS[cur].boxes.forEach((b, i) => { if ((st.f[b.n] || '').trim()) return; const x = $('#bx' + i); $('#bx' + i + 'e').textContent = 'Fill this in first'; x.setAttribute('aria-invalid', 'true'); bad ||= x; });
      bad ? bad.focus() : go(1);
    };
    return [form];
  },
  /* 2. Ask it */
  () => {
    const pre = el('pre', { className: 'dk-pr', tabIndex: 0 }, ...prompt()); pre.dataset.lenisPrevent = '';
    const left = pre.querySelectorAll('mark').length;
    const eg = el('details', { className: 'dk-eg' }, el('summary', { textContent: 'See an example answer' }), $(`#full-${cur} .pl-eg`).cloneNode(true));
    return [left ? el('p', { className: 'dk-warn', textContent: `${left} ${left === 1 ? 'box is' : 'boxes are'} still empty. Go back to “Give it”, or fill in the marked words yourself.` }) : '',
      pre, el('div', { className: 'dk-go' }, copyBtn('Copy the prompt', () => pre.textContent), el('button', { type: 'button', className: 'btn ghost', textContent: 'I have the answer', onclick: () => go(2) })), ais(), eg];
  },
  /* 3. Check it */
  () => {
    const list = el('ul', { className: 'dk-ck' }), done = el('div', { className: 'dk-go' });
    const ready = () => done.replaceChildren(TASKS[cur].checks.every((_, i) => st.ok[i]) ? el('button', { type: 'button', className: 'btn', textContent: 'All good, use it', onclick: () => go(3) }) : el('p', { className: 'dk-left', textContent: 'Read the AI’s answer, then go through each line.' }));
    TASKS[cur].checks.forEach(([t, fix], i) => {
      const yes = el('button', { type: 'button', textContent: 'Yes' }), no = el('button', { type: 'button', textContent: 'No, fix it' });
      const box = el('div', { className: 'dk-fix' }, el('p', { textContent: 'Send this to the same chat, then check again:' }), el('blockquote', { textContent: fix }), copyBtn('Copy the fix', () => fix));
      const show = () => { yes.setAttribute('aria-pressed', st.ok[i] === true); no.setAttribute('aria-pressed', st.ok[i] === false); box.hidden = st.ok[i] !== false; ready(); };
      yes.onclick = () => { st.ok[i] = true; save(); show(); }; no.onclick = () => { st.ok[i] = false; save(); show(); };
      const grp = el('div', {}, yes, no); grp.setAttribute('role', 'group'); grp.setAttribute('aria-label', t);
      list.append(el('li', {}, el('div', { className: 'dk-q' }, el('span', { textContent: t }), grp), box)); show();
    });
    return [list, done];
  },
  /* 4. Use it */
  () => {
    const note = el('textarea', { id: 'dk-note', rows: 3, value: st.note, placeholder: 'It was too formal. Ask for shorter sentences.' });
    note.oninput = () => { st.note = note.value; save(); };
    const kept = TASKS[cur].boxes.filter(b => !b.fresh).map(b => b.n);
    const rw = el('button', { type: 'button', className: 'btn', textContent: 'Rewind for next time' });
    rw.onclick = () => { st.runs++; st.last = st.note.trim() || st.last; st.note = ''; st.ok = []; TASKS[cur].boxes.forEach(b => b.fresh && delete st.f[b.n]); go(0); live.textContent = 'Tape rewound. Ready for next time.'; };
    return [el('ol', { className: 'dk-use' }, ...TASKS[cur].use.map(t => el('li', { textContent: t }))),
      el('div', { className: 'dk-f' }, el('label', { htmlFor: 'dk-note', textContent: 'What should be better next time?' }), note, el('small', { textContent: 'Your note goes into the prompt on your next run.' })),
      el('div', { className: 'dk-go' }, rw), el('p', { className: 'dk-left', textContent: `Keeps: ${kept.join(', ')}. Empties the other boxes.` })];
  }
];
const heads = ['Tell it about your case', 'Copy this into any AI', 'Is the answer good enough?', 'Now use it'];

const jump = t => { const l = typeof lenis !== 'undefined' && lenis; l && l.scrollTo ? l.scrollTo(t, { offset: -90 }) : scrollTo({ top: t.getBoundingClientRect().top + scrollY - 90, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const keys = s => deck.querySelectorAll('.dk-keys button').forEach((b, i) => i === s ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
function go(s, move = true) {
  st.step = s; save(); $('.dk-tape').classList.remove('type'); roll(s); shelf();
  keys(s);
  $('#dk-t').textContent = heads[s]; pane.replaceChildren(...steps[s]());
  if (move) { $('#dk-t').focus({ preventScroll: true }); const y = $('#dk-t').getBoundingClientRect().top; if (y < 90 || y > innerHeight * .6) jump(deck); }
}
/* a tape really travels: from its place on the shelf into the player, and the old one goes back */
const spot = n => { const r = n.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width }; };
const fly = (node, a) => {
  if (still.matches || !a.w) return;
  const b = spot(node), dx = a.x - b.x, dy = a.y - b.y, k = a.w / b.w, bow = Math.abs(dx) > 40 ? 40 : 0;
  node.style.transformOrigin = '0 0'; node.style.zIndex = 9;
  node.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${k})`, easing: 'cubic-bezier(.45,0,.6,.6)' },
    { transform: `translate(${dx * .45 + bow}px,${dy * .45}px) scale(${(k + 1) / 2 * 1.08}) rotate(2deg)`, easing: 'cubic-bezier(.2,.6,.2,1)' },
    { transform: 'none' }], { duration: 480 }).finished.catch(() => {}).then(() => node.style.transformOrigin = node.style.zIndex = '');
};
function open(id, move = true) {
  const home = i => $(`.tape[data-id=${i}] .tp`), old = cur !== id && cur, seat = old && spot($('.dk-tape .tp'));
  const same = cur === id, from = spot(home(id));
  cur = id; st = load(id); nudge = 0; deck.hidden = false;
  if (!same) {
    const big = home(id).cloneNode(true);
    big.removeAttribute('style'); big.style.setProperty('--ink', home(id).style.getPropertyValue('--ink'));
    big.innerHTML = big.innerHTML.replaceAll('w-' + id, 'wd-' + id);
    $('.dk-tape').replaceChildren(big);
  }
  go(st.step, false);
  if (!same && move) { fly($('.dk-tape .tp'), from); if (old) fly(home(old), seat); }
  jump(deck); $('#dk-t').focus({ preventScroll: true });
}

/* pick a tape up with the mouse: it leans towards the pointer */
document.querySelectorAll('.tape').forEach(a => {
  const tp = a.querySelector('.tp'); let box;
  const drop = () => { a.classList.remove('held'); ['--rx', '--ry'].forEach(v => tp.style.removeProperty(v)); };
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !a.hasAttribute('aria-current')) { box = a.getBoundingClientRect(); a.classList.add('held'); } });
  a.addEventListener('pointermove', e => {
    if (!a.classList.contains('held')) return;
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)), y = Math.min(1, Math.max(0, (e.clientY - box.top) / (box.width * .64)));
    if (!still.matches) { tp.style.setProperty('--ry', (x - .5) * 22 + 'deg'); tp.style.setProperty('--rx', (.5 - y) * 18 + 'deg'); }
    tp.style.setProperty('--gx', x * 100 + '%'); tp.style.setProperty('--gy', y * 100 + '%');
  });
  a.addEventListener('pointerleave', drop); a.addEventListener('click', drop);
});

/* wind the tape by hand: drag it sideways, let go, and it stops at the nearest step */
{
  const bay = $('.dk-tape'); let x0 = null, pos = 0;
  bay.addEventListener('pointerdown', e => { if (e.button) return; x0 = e.clientX; pos = st.step; bay.setPointerCapture(e.pointerId); });
  bay.addEventListener('pointermove', e => {
    if (x0 === null || (!bay.classList.contains('drag') && Math.abs(e.clientX - x0) < 5)) return;
    bay.classList.add('drag'); pos = Math.min(3, Math.max(0, st.step + (e.clientX - x0) / (bay.clientWidth / 3))); roll(pos);
    keys(Math.round(pos));
  });
  const end = e => {
    if (x0 === null) return; x0 = null; if (!bay.classList.contains('drag')) return; bay.classList.remove('drag');
    const s = e.type === 'pointerup' ? Math.round(pos) : st.step;
    s === st.step ? (roll(s), keys(s)) : go(s);
  };
  bay.addEventListener('pointerup', end); bay.addEventListener('pointercancel', end);
}
document.querySelectorAll('.tape').forEach(a => a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); history.replaceState(null, '', '#' + a.dataset.id); open(a.dataset.id); }));
deck.querySelectorAll('.dk-keys button').forEach(b => b.onclick = () => go(+b.dataset.s));
$('#dk-clear').onclick = () => { if (!confirm('Clear everything you typed on this tape?')) return; st = blank(); go(0); try { localStorage.removeItem('tape-' + cur); } catch {} };
shelf();
const start = location.hash.slice(1); if (Object.hasOwn(TASKS, start)) open(start, false);
})();
