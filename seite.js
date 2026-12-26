'use strict'
{
  const $ = id => document.getElementById(id); const all = s => [...document.querySelectorAll(s)]
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e }
  const calm = matchMedia('(prefers-reduced-motion: reduce)')

  // ---------- Sprache: jeder Text merkt sich beide Fassungen ----------
  let lang = new URLSearchParams(location.search).get('lang'); if (!/^(de|en)$/.test(lang)) { lang = null; try { lang = localStorage.getItem('sprache') } catch {} } if (!/^(de|en)$/.test(lang)) lang = /^de/i.test(navigator.language) ? 'de' : 'en'
  const pairs = new Map(); const T = (de, en = EN[de] ?? de) => lang === 'en' ? en : de
  // put(Ziel, Eigenschaft, deutsch, englisch): schreibt den Text und tauscht ihn beim Umschalten
  function put (e, prop, de, en = EN[de] ?? de) { let m = pairs.get(e); if (!m) pairs.set(e, m = {}); m[prop] = [de, en]; write(e, prop, T(de, en)) }
  const write = (e, prop, v) => prop === 'text' ? e.textContent = v : e.setAttribute(prop, v)
  {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const found = []; while (walk.nextNode()) { const n = walk.currentNode; const k = n.data.trim(); if (k in EN && !n.parentElement.closest('script,style')) found.push([n, k]) }
    for (const [n, k] of found) put(n, 'text', n.data, n.data.replace(k, EN[k]))
    for (const e of all('[aria-label],[placeholder],meta[name=description]')) for (const a of ['aria-label', 'placeholder', 'content']) { const v = e.getAttribute(a); if (v in EN) put(e, a, v) }
    put(document.querySelector('title'), 'text', document.title)
    // Bilder mit Text darin gibt es in beiden Sprachen
    for (const e of all('img[data-en]')) { put(e, 'src', e.getAttribute('src'), e.dataset.en); put(e, 'alt', e.alt) }
  }

  // ---------- Farbe: dieselben acht wie im Launcher ----------
  const COLORS = { Lila: '#a477ff', Gold: '#e9a25a', Eis: '#6fb2f5', Silber: '#d9d9e0', Grün: '#4fd68a', Rot: '#ff5a5f', Rosa: '#ff7ac8', Türkis: '#3fd6cf' }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); const css = c => `rgb(${c.map(Math.round).join(' ')})`
  const toHsv = ([r, g, b]) => { const m = Math.max(r, g, b), d = m - Math.min(r, g, b); let h = 0; if (d) h = m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, m ? d / m : 0, m / 255] }
  const fromHsv = (h, s, v) => { const f = n => { const k = (n + (h + 360) % 360 / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) }; return [f(5), f(3), f(1)] }
  function paint (name) {
    const c = rgb(COLORS[name]); const [h, s, v] = toHsv(c); const part = (dh, ks, kv) => fromHsv(h + dh, Math.min(1, s * ks), Math.min(1, v * kv)); const st = document.documentElement.style
    st.setProperty('--accent', COLORS[name]); st.setProperty('--on', css(mix(c, [0, 0, 0], .88)))
    Hole.theme(name === 'Lila' ? null : [part(-6, 1.5, .45), part(0, 1.25, 1), mix(c, [255, 255, 255], .86).map(x => x / 255), part(-30, 1.35, .9), part(26, 1.35, .85)])
    for (const b of $('colors').children) b.setAttribute('aria-pressed', b.dataset.c === name)
    try { localStorage.setItem('farbe', name) } catch {}
  }
  for (const [name, c] of Object.entries(COLORS)) { const i = el('i'); i.style.setProperty('--c', c); const b = el('button', { type: 'button', onclick: () => paint(name) }, i); b.dataset.c = name; put(b, 'title', name); put(b, 'aria-label', name); $('colors').append(b) }
  let saved = 'Lila'; try { saved = localStorage.getItem('farbe') || saved } catch {} paint(COLORS[saved] ? saved : 'Lila')

  // ---------- Der Fall ins Loch ----------
  function scroll () {
    const y = scrollY; const h = innerHeight; const end = $('ende').getBoundingClientRect().top; const top = y < h * 1.75
    $('top').classList.toggle('on', y > h * .6 && end > 60)
    const p = Math.max(0, Math.min(1, y / (h * .72))); if (top) { Hole.scene('loch'); Hole.drop(calm.matches ? 0 : p) } else if (end < h * 1.2) { Hole.scene('finsternis'); Hole.drop(0) }
    Hole.show(top || end < h * 1.1)
    const v = $('view'); const fade = Math.max(0, 1 - p * 2.6); for (const c of v.children) { c.style.opacity = fade; c.style.pointerEvents = fade < .3 ? 'none' : '' }
    v.querySelector('.core').style.scale = 1 + p * 1.6
  }
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll()

  // ---------- Version und Download ----------
  const info = () => fetch('void.json?' + Date.now(), { cache: 'no-store' }).then(r => { if (!r.ok) throw 0; return r.json() }).then(v => { if (!/^\d+\.\d+\.\d+$/.test(v.version) || !Array.isArray(v.parts)) throw 0; return v })
  const buttons = all('[data-setup]'); let busy = false
  const say = (de, en) => { for (const e of all('.ver')) put(e, 'text', de, en); put(document.querySelector('.ver2'), 'text', de, en) }
  function ready (v) { const mb = Math.round(v.size / 1048576); for (const e of all('.ver')) put(e, 'text', `Version ${v.version} für Windows`, `Version ${v.version} for Windows`); put(document.querySelector('.ver2'), 'text', `Es ist Version ${v.version} und ${mb} MB groß.`, `It is version ${v.version}, ${mb} MB.`); $('sha').textContent = v.sha256 }
  info().then(ready).catch(() => say('Das Setup ist gerade nicht erreichbar', 'The setup is not available right now'))
  // Das Setup liegt in Stücken bereit. Die Seite setzt sie zusammen, prüft sie und gibt sie als eine Datei weiter.
  async function setup (e) {
    e.preventDefault(); if (busy) return; busy = true
    try {
      say('Wird geladen …', 'Downloading …'); const v = await info(); const all = new Uint8Array(v.size); let got = 0; let said = -1
      for (const f of v.parts) {
        const r = await fetch(encodeURIComponent(f)); if (!r.ok || !r.body) throw 0
        for (const read = r.body.getReader(); ;) { const { done, value } = await read.read(); if (done) break; all.set(value, got); got += value.length; const p = Math.floor(got / v.size * 100); if (p !== said) { said = p; say(`Wird geladen, ${p} %`, `Downloading, ${p} %`) } }
      }
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(x => x.toString(16).padStart(2, '0')).join(''); if (got !== v.size || hash !== v.sha256) throw 0
      const url = URL.createObjectURL(new Blob([all], { type: 'application/octet-stream' })); const a = el('a', { href: url, download: 'Void-Setup.exe' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3)
      ready(v); for (const x of document.querySelectorAll('.ver')) put(x, 'text', 'Fertig, schau in deine Downloads', 'Done, check your downloads'); put(document.querySelector('.ver2'), 'text', 'Fertig. Void-Setup.exe liegt in deinen Downloads.', 'Done. Void-Setup.exe is in your downloads.')
    } catch { say('Hat nicht geklappt. Versuch es noch einmal.', 'That did not work. Please try again.') } finally { busy = false }
  }
  for (const b of buttons) b.onclick = setup

  // ---------- Garderobe ----------
  const SLOTS = [['tier', 'Tiere', 1200, 110], ['hut', 'Hüte', 1500, 163], ['gesicht', 'Gesicht', 1000, 130], ['kette', 'Ketten', 1000, 127], ['oberteil', 'Oberteile', 1200, 131], ['schulter', 'Schulter', 1000, 113], ['ruecken', 'Rücken', 1200, 130], ['beine', 'Beine', 1100, 127], ['schuhe', 'Schuhe', 1000, 120], ['kostuem', 'Kostüme', 1000, 110]]
  let wear = null
  function rack (i) {
    const [id, , n, m] = SLOTS[i]; [...$('slots').children].forEach((b, k) => b.setAttribute('aria-selected', k === i))
    put($('gsay'), 'text', `${n.toLocaleString('de-DE')} Stück aus ${m} Modellen. Hier siehst du 48 davon.`, `${n.toLocaleString('en-US')} items from ${m} models. Here are 48 of them.`)
    if (!wear) return
    $('rack').replaceChildren(...wear.de[id].map((name, k) => { const p = el('i'); p.style.backgroundImage = `url(kleid/${id}.webp)`; p.style.backgroundPosition = `${k % 8 * 100 / 7}% ${Math.floor(k / 8) * 20}%`; const c = el('figcaption'); put(c, 'text', name, wear.en[id][k]); return el('figure', { className: 'item' }, p, c) }))
  }
  SLOTS.forEach(([, name], i) => { const b = el('button', { type: 'button', onclick: () => rack(i) }); b.setAttribute('role', 'tab'); put(b, 'text', name); $('slots').append(b) })
  rack(0); fetch('kleid/namen.json').then(r => r.json()).then(n => { wear = n; rack([...$('slots').children].findIndex(b => b.getAttribute('aria-selected') === 'true')) })

  // ---------- Effekte ----------
  const KINDS = { fluegel: 'Flügel', aura: 'Auren', kill: 'Kill-Animationen', ringe: 'Ringe', begleiter: 'Begleiter', schweif: 'Schweife', treffer: 'Treffer' }
  let both = null, names = null; let kind = 'fluegel'; let found = []; let shown = 0
  // Zuerst die neuen, gemischt, damit man gleich Verschiedenes sieht
  const order = n => { const a = [...Array(n).keys()]; let s = 11; for (let i = n - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
  function tile (i) {
    const p = el('i'); p.style.backgroundImage = `url(fx/${kind}-${Math.floor(i / 250)}.webp)`; const c = i % 250; p.style.backgroundPosition = `${c % 5 * 25}% ${Math.floor(c / 5) * 100 / 49}%`
    const f = el('figure', { className: 'fx' }, p, el('figcaption', { textContent: names[kind][i] })); f.dataset.i = i; return f
  }
  const fits = () => { const w = $('wall'); return Math.max(2, getComputedStyle(w).gridTemplateColumns.split(' ').length) }
  function more (n) { const to = Math.min(found.length, shown + n); $('wall').append(...found.slice(shown, to).map(tile)); shown = to; $('more').hidden = shown >= found.length; found.length ? put($('count'), 'text', `${shown} von ${found.length}`, `${shown} of ${found.length}`) : put($('count'), 'text', 'Nichts gefunden. Versuch ein anderes Wort.', 'Nothing found. Try another word.') }
  function fill () {
    if (!both) return; names = both[lang]; const q = $('find').value.trim().toLowerCase(); const a = names[kind]; found = q ? a.map((x, i) => i).filter(i => a[i].toLowerCase().includes(q)) : order(a.length)
    $('wall').replaceChildren(); shown = 0; more(fits() * 5)
    for (const b of $('kinds').children) b.setAttribute('aria-selected', b.dataset.k === kind)
  }
  for (const [k, t] of Object.entries(KINDS)) { const b = el('button', { type: 'button', onclick: () => { kind = k; fill() } }); put(b, 'text', t); b.dataset.k = k; b.setAttribute('role', 'tab'); $('kinds').append(b) }
  $('find').oninput = fill; $('more').onclick = () => more(fits() * 6)
  $('dice').onclick = () => {
    if (!names) return; $('find').value = ''; const ks = Object.keys(KINDS); kind = ks[Math.floor(Math.random() * ks.length)]; fill()
    const f = [...$('wall').children]; const goal = Math.floor(Math.random() * Math.min(f.length, fits() * 3)); let n = 0; const steps = calm.matches ? 1 : 14
    const go = () => { f.forEach(x => x.classList.remove('hit')); n++; f[n >= steps ? goal : Math.floor(Math.random() * Math.min(f.length, fits() * 3))].classList.add('hit'); if (n < steps) setTimeout(go, 40 + n * n * 1.3); else { const i = f[goal].dataset.i; put($('count'), 'text', `${KINDS[kind]}: ${both.de[kind][i]}`, `${EN[KINDS[kind]]}: ${both.en[kind][i]}`) } }
    go()
  }
  Promise.all(['namen.json', 'names.json'].map(f => fetch(f).then(r => r.json()))).then(([de, en]) => { both = { de, en }; fill() }).catch(() => put($('count'), 'text', 'Die Effekte ließen sich nicht laden. Lade die Seite neu.', 'The effects did not load. Reload the page.'))

  // ---------- Karriere ----------
  const RANKS = ['Staubkorn', 'Komet', 'Mond', 'Planet', 'Gasriese', 'Nebel', 'Supernova', 'Pulsar', 'Quasar', 'Schwarzes Loch']; const RC = ['#b9b2c9', '#7fe0ff', '#dfe3ff', '#8ff0b2', '#ffd08a', '#ff9be6', '#ffe08a', '#9ffcff', '#e7a6ff', '#ffffff']
  RANKS.forEach((n, i) => { const b = el('button', { type: 'button', onclick: () => { $('level').value = i * 10 + 1; level() } }, el('img', { src: `rang/${i}.svg`, width: 58, height: 58 })); put(b, 'title', n); put(b.firstChild, 'alt', n); $('ranks').append(b) })
  function level () {
    const l = +$('level').value; const r = Math.min(9, Math.floor((l - 1) / 10)); let xp = 0; for (let i = 1; i < l; i++) xp += 100 + 20 * (i - 1)
    if (!$('sign').src.endsWith(`rang/${r}.svg`)) $('sign').src = `rang/${r}.svg`; put($('rname'), 'text', RANKS[r]); l === 1 ? put($('rlevel'), 'text', 'Level 1, hier fängt jeder an', 'Level 1, where everyone starts') : put($('rlevel'), 'text', `Level ${l}, dafür brauchst du ${xp.toLocaleString('de')} XP`, `Level ${l}, which takes ${xp.toLocaleString('en')} XP`)
    const s = $('karriere').style; s.setProperty('--rc', RC[r]); s.setProperty('--p', (l - 1) / 99 * 100 + '%'); [...$('ranks').children].forEach((b, i) => b.classList.toggle('got', i <= r))
  }
  $('level').oninput = level; $('level').value = 27; level()

  // ---------- Autominer: eine kleine Blockwelt ----------
  {
    const say = (de, en) => put($('say'), 'text', de, en); say('Klick zwei Blöcke an', 'Click two blocks')
    const c = $('pit'); const g = c.getContext('2d'); const N = 11; const D = 4; let w, h, T; let world, one, two, left, me, at, done, seen = false, busy = false, first = true
    const TOP = { gras: ['#6fae5a', '#4d7f46', '#3e6a3b'], stein: ['#8d8798', '#6b6678', '#575264'], erz: ['#8d8798', '#6b6678', '#575264'], lava: ['#ffb14a', '#ff7a2f', '#e0571f'] }
    const reset = () => { world = []; let s = 5; for (let z = 0; z < D; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { s = (s * 16807) % 2147483647; world[(z * N + y) * N + x] = z === 0 ? 'gras' : s % 13 === 0 ? 'erz' : 'stein' } one = two = null; left = []; me = [5, 5, 0]; done = 0 }
    const id = (x, y, z) => (z * N + y) * N + x; const get = (x, y, z) => x < 0 || y < 0 || x >= N || y >= N || z < 0 || z >= D ? null : world[id(x, y, z)]
    const pos = (x, y, z) => [w / 2 + (x - y) * T, h * .12 + (x + y) * T * .5 + z * T * 1.05]
    const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent')
    function face (p, f) { g.fillStyle = f; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill() }
    function draw () {
      g.clearRect(0, 0, w, h)
      for (let z = D - 1; z >= 0; z--) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = get(x, y, z); if (!k) continue; const up = get(x, y, z - 1), r = get(x + 1, y, z), l = get(x, y + 1, z); if (up && r && l) continue
        const [a, b] = pos(x, y, z); const t = T, m = T * .5, q = T * 1.05, C = TOP[k]; const dim = 1 - z * .13
        g.globalAlpha = 1
        if (!l) { face([[a - t, b + m], [a, b + 2 * m], [a, b + 2 * m + q], [a - t, b + m + q]], C[1]); g.globalAlpha = 1 - dim; face([[a - t, b + m], [a, b + 2 * m], [a, b + 2 * m + q], [a - t, b + m + q]], '#07050c'); g.globalAlpha = 1 }
        if (!r) { face([[a + t, b + m], [a, b + 2 * m], [a, b + 2 * m + q], [a + t, b + m + q]], C[2]); g.globalAlpha = 1 - dim; face([[a + t, b + m], [a, b + 2 * m], [a, b + 2 * m + q], [a + t, b + m + q]], '#07050c'); g.globalAlpha = 1 }
        if (!up) { face([[a, b], [a + t, b + m], [a, b + 2 * m], [a - t, b + m]], C[0]); if (k === 'erz') for (const [u, v] of [[-.3, .9], [.25, .7], [.05, 1.3]]) face([[a + u * t, b + v * m], [a + u * t + t * .14, b + v * m + m * .14], [a + u * t, b + v * m + m * .28], [a + u * t - t * .14, b + v * m + m * .14]], '#7ff0ff'); g.globalAlpha = 1 - dim; face([[a, b], [a + t, b + m], [a, b + 2 * m], [a - t, b + m]], '#07050c'); g.globalAlpha = 1; g.strokeStyle = '#0000002e'; g.lineWidth = 1; g.stroke() }
        if (me[0] === x && me[1] === y && !up && busy | done > 0 && z === floor(x, y)) hero(a, b)
      }
      if (one) { const e = two || one; const x0 = Math.min(one[0], e[0]), x1 = Math.max(one[0], e[0]) + 1, y0 = Math.min(one[1], e[1]), y1 = Math.max(one[1], e[1]) + 1; const d = two ? D - 1 : 1; const P = (x, y, z) => pos(x, y, z); g.strokeStyle = accent(); g.lineWidth = 2.5; g.shadowColor = accent(); g.shadowBlur = 14; g.beginPath(); for (const z of [0, d]) { const q = [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)]; q.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath() } for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const a = P(x, y, 0), b = P(x, y, d); g.moveTo(...a); g.lineTo(...b) } g.stroke(); g.shadowBlur = 0 }
    }
    const floor = (x, y) => { for (let z = 0; z < D; z++) if (get(x, y, z)) return z; return D }
    function hero (a, b) { const t = T * .42; const box = (y, hh, s, f) => { const q = t * s, m = q * .5; face([[a - q, y], [a, y + m], [a, y + m - hh], [a - q, y - hh]], f[1]); face([[a + q, y], [a, y + m], [a, y + m - hh], [a + q, y - hh]], f[2]); face([[a, y - hh - m], [a + q, y - hh], [a, y - hh + m], [a - q, y - hh]], f[0]) }; const m = b + T * .5; const A = accent(); box(m, T * .75, .7, ['#2b2140', '#2b2140', '#1c1530']); box(m - T * .75, T * .75, .95, [A, A, '#3a2a66']); box(m - T * 1.5, T * .62, .8, ['#f6d3b8', '#e9bd9d', '#c99a7c']) }
    function begin () { left = []; const x0 = Math.min(one[0], two[0]), x1 = Math.max(one[0], two[0]), y0 = Math.min(one[1], two[1]), y1 = Math.max(one[1], two[1]); for (let z = 0; z < D - 1; z++) { const l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y, z)) l.push([x, y, z]); let p = [x0, y0]; while (l.length) { l.sort((a, b) => Math.abs(b[0] - p[0]) + Math.abs(b[1] - p[1]) - Math.abs(a[0] - p[0]) - Math.abs(a[1] - p[1]) || b[1] - a[1]); const n = l.pop(); left.push(n); p = n } } done = left.length; busy = true; say(`Baut ${done} Blöcke ab`, `Digging ${done} blocks`); at = 0 }
    function step (t) {
      if (!seen) return; requestAnimationFrame(step)
      if (busy && t - at > Math.max(28, 1500 / (done + 6))) { at = t; const n = left.shift(); if (n) { world[id(...n)] = null; const next = left[0]; if (next) me = [next[0], next[1]]; say(`Noch ${left.length} Blöcke`, `${left.length} blocks to go`) } else { busy = false; first ? say('Jetzt du: Klick zwei Blöcke an', 'Your turn: click two blocks') : say('Fertig. Klick für eine neue Runde', 'Done. Click for another round'); first = false } draw() }
    }
    function size () { const r = c.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2); c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); w = r.width; h = r.height; T = Math.min(w / (2 * N + 1), h * .86 / (N + D * 1.05)); draw() }
    c.onclick = e => {
      if (busy) return; if (two) { reset(); draw(); say('Klick zwei Blöcke an', 'Click two blocks') }
      const r = c.getBoundingClientRect(); const u = (e.clientX - r.left - w / 2) / T, v = (e.clientY - r.top - h * .12) / (T * .5); const x = Math.floor((v + u) / 2), y = Math.floor((v - u) / 2); if (x < 0 || y < 0 || x >= N || y >= N) return
      if (!one) { one = [x, y]; say('Ecke 1 sitzt. Jetzt die zweite', 'Corner 1 is set. Now the second one') } else { two = [x, y]; begin() } draw()
    }
    reset(); new ResizeObserver(size).observe(c)
    new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { requestAnimationFrame(step); if (first && !one) { one = [2, 3]; two = [7, 8]; begin(); if (calm.matches) { while (left.length) world[id(...left.shift())] = null; busy = false } draw() } } }, { threshold: .35 }).observe(c)
  }

  // ---------- Tasten und CPS ----------
  const clicks = { 0: [], 2: [] }; let touched = null
  const press = (b, on) => b && b.classList.toggle('down', on)
  const key = c => document.querySelector(`#pad [data-k=${CSS.escape(c)}]`); const near = () => { const r = $('pad').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 }
  addEventListener('keydown', e => { if (e.target.matches('input')) return; const b = key(e.code); if (!b || !near()) return; press(b, true); if (e.code === 'Space') e.preventDefault() }); addEventListener('keyup', e => press(key(e.code), false)); addEventListener('blur', () => all('#pad .down').forEach(b => press(b, false)))
  const click = m => { clicks[m].push(performance.now()); press(document.querySelector(`#pad [data-m="${m}"]`), true) }
  $('menue').addEventListener('pointerdown', e => { const m = e.target.closest('[data-m]'); const k = e.target.closest('[data-k]'); if (k) { touched = k; press(k, true) } else if (m && e.pointerType !== 'mouse') click(+m.dataset.m); else if (e.button === 0 || e.button === 2) click(e.button) }); addEventListener('pointerup', () => { all('#pad [data-m].down').forEach(b => press(b, false)); press(touched, false); touched = null }); $('pad').addEventListener('contextmenu', e => e.preventDefault()); document.querySelector('.keys').addEventListener('contextmenu', e => e.preventDefault())
  setInterval(() => { if (!near()) return; const t = performance.now(); for (const m of [0, 2]) { clicks[m] = clicks[m].filter(x => t - x < 1000); document.querySelector(`#pad [data-m="${m}"] small`).textContent = `${clicks[m].length} CPS` } }, 100)

  // ---------- Töne ----------
  const TOENE = [['void', 'Void', '01357cffeca78755543321111111'], ['glocke', 'Glocke', 'eefdcba986554433332222111111'], ['muenze', 'Münze', 'fffecccba9877655544433322221'], ['kristall', 'Kristall', 'ddfffdbba8765543322211111111'], ['meteor', 'Meteor', 'dfedaaa79a987665444211111111'], ['klinge', 'Klinge', '5bdfca9866554332222211111110'], ['retro', 'Retro', 'eedfedefddfdcbaa988776655542'], ['bass', 'Bass-Drop', 'ffffeeeeededddcdccccbbaaa997'], ['glas', 'Glas', 'fbbab9a9988aa974322222111110'], ['engel', 'Engel', '98adfefcdcb97665443332211111'], ['kasse', 'Kasse', '655dfedca9887665444333222221'], ['fanfare', 'Fanfare', '999a99a9dddddccdefa754221111']]; let laeuft = null
  $('toene').append(...TOENE.map(([id, name, bars]) => { const b = el('button'), t = el('b'), s = el('span'); put(t, 'text', name); for (const c of bars) { const i = el('i'); i.style.height = `${8 + parseInt(c, 16) / 15 * 92}%`; s.append(i) } b.append(t, s); b.onclick = () => { if (laeuft) { laeuft.a.pause(); laeuft.b.classList.remove('on') } const a = new Audio(`ton/${id}.mp3`); laeuft = { a, b }; b.classList.add('on'); a.onended = a.onerror = () => b.classList.remove('on'); a.play().catch(() => b.classList.remove('on')) }; return b }))

  // ---------- Was noch drin ist ----------
  const LIST = [['mods', 'Mods mit einem Klick', 'Sodium, Lithium und andere FPS-Mods sind schon ausgewählt. Mehr suchst du direkt im Launcher.'], ['friend', 'Freunde', 'Sieh, wer online ist, und tritt mit einem Klick bei.'], ['emote', 'Emotes', 'Tanzen, winken, angeben. Halt die Taste und wähl aus dem Rad.'], ['music', 'Musik und Songtexte', 'Was gerade läuft, steht mit Text im Bild.'], ['point', 'Wegpunkte', 'Merkt sich auf Wunsch auch, wo du gestorben bist.'], ['cross', 'Fadenkreuz', 'Form, Größe und Farbe wählst du selbst.'], ['tex', 'Texturen mischen', 'Such dir für jede Art von Block einen eigenen Stil aus.'], ['hand', 'Schwebende Hand', 'Dein Schwert leuchtet und zieht eine Spur aus Licht.'], ['blur', 'Motion Blur', 'Stufenlos, direkt im Menü.'], ['look', 'Deine Farbe', 'Launcher, Menü und Effekte ziehen zusammen um. Probier es oben auf dieser Seite aus.'], ['game', 'Drei kleine Spiele', '2048, Snake und Meteore für die Warteschlange.'], ['hud', 'Alles verschiebbar', 'Zieh jede Anzeige dorthin, wo du sie magst.']]
  $('list').append(...LIST.map(([i, t, p]) => { const s = el('i'); s.style.setProperty('--i', `url(bild/i-${i}.png)`); const a = el('h3'), b = el('p'); put(a, 'text', t); put(b, 'text', p); return el('li', {}, s, el('div', {}, a, b)) }))

  // ---------- Umschalten ----------
  function speak (l, save) {
    lang = l; document.documentElement.lang = l; for (const b of $('lang').children) b.setAttribute('aria-pressed', b.dataset.l === l)
    for (const [e, m] of pairs) for (const p in m) write(e, p, T(...m[p]))
    if (save) { try { localStorage.setItem('sprache', l) } catch {} $('find').value = ''; fill() }
  }
  for (const b of $('lang').children) b.onclick = () => speak(b.dataset.l, true)
  speak(lang)
}

// Wer wenig Bewegung will, sieht ein stehendes Bild. Sonst läuft der Film nur, wenn man ihn sieht
{ const v = document.querySelector('#umhaenge video'), still = matchMedia('(prefers-reduced-motion: reduce)'); new IntersectionObserver(e => { if (e[0].isIntersecting && !still.matches) v.play().catch(() => {}); else v.pause() }, { rootMargin: '200px' }).observe(v) }
