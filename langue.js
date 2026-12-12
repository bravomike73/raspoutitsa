/* Raspoutitsa : bascule de langue français / anglais (terminologie OTAN).
   11 déc. 2026. Le jeu reste écrit en français : messages d'ordres, comptes rendus,
   sauvegardes et échanges Firebase ne changent pas. Ce fichier traduit seulement
   ce qui s'affiche à l'écran quand on choisit l'anglais (bouton drapeau en haut à droite).
   Le dictionnaire est dans langue-en.js (RL_EN). */
(function () {
  'use strict';
  const KEY = 'rasp-langue';
  let lang = 'fr';
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'fr'; } catch (e) { }
  if (/[?&]lang=en\b/.test(location.search)) lang = 'en';
  if (/[?&]lang=fr\b/.test(location.search)) lang = 'fr';

  const DATA = window.RL_EN || { exact: {}, terms: {} };
  const EXACT = new Map(), LOWER = new Map(), PATS = [];
  const norm = s => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [fr, en] of Object.entries(DATA.exact)) {
    const k = norm(fr);
    if (/\{\d\}/.test(k)) {
      const parts = k.split(/\{(\d)\}/); let re = '', idx = [];
      parts.forEach((p, i) => { if (i % 2) { re += '(.*?)'; idx.push(+p); } else re += esc(p).replace(/ /g, '\\s+'); });
      const lit = k.replace(/\{\d\}/g, '').length;
      if (lit >= 3) PATS.push({ re: new RegExp('^' + re + '$'), idx, en, lit, lok: /\s[;·|]\s/.test(k) ? null : parts.filter((x, i) => i % 2 === 0).slice(0, -1).map(x => /[:.(]\s*$/.test(x)), ms: /[.!?] (\p{Lu}|\{|«|“|\d)/u.test(k) });
    } else { EXACT.set(k, en); LOWER.set(k.toLowerCase(), en); }
  }
  PATS.sort((a, b) => b.lit - a.lit);
  // termes : remplacés mot à mot en dernier recours (noms de cartes, sigles, Bleu/Rouge…)
  const TERMS = Object.entries(DATA.terms || {}).sort((a, b) => b[0].length - a[0].length)
    .map(([fr, en]) => [new RegExp('(^|[^\\p{L}\\p{N}])' + esc(fr) + '(?=$|[^\\p{L}\\p{N}])', 'gu'), en]);
  const FRENCH = /[àâçéèêëîïôûùüœ«»]|\b(le|la|les|des|du|une|est|sont|pour|sur|dans|avec|pas|aux|ce|cette|vous|nous|tour|carte|cartes|jauge|région|fuseau|ordre|ordres)\b/i;

  // règles par expression régulière (cas que les modèles {0} ne savent pas dire sans ambiguïté)
  const RES = (DATA.re || []).map(([src, en]) => [new RegExp(src, 'u'), en]);
  const cache = new Map();
  function tr(s) {
    if (lang !== 'en' || s == null) return s;
    s = String(s);
    if (!/[A-Za-zÀ-ÿ]/.test(s)) return s;
    if (cache.has(s)) return cache.get(s);
    let r;
    if (/^\s*RASPSYNC|^\s*[A-Z2-7]{16,}(\s[A-Z2-7]+)*\s*$/.test(s)) r = s;
    else if (/\n/.test(s.trim())) r = s.split('\n').map(line => tr(line)).join('\n');
    else {
      const lead = s.match(/^\s*/)[0], trail = s.slice(lead.length).match(/\s*$/)[0];
      const core = norm(s);
      let t = core ? core1(core, 0) : core;
      if (t !== core) t = t.replace(/(\S) ([:;!?])(?=\s|$)/g, '$1$2').replace(/(\d) %/g, '$1%').replace(/« ?/g, '“').replace(/ ?»/g, '”');
      r = lead + t + trail;
    }
    if (cache.size > 20000) cache.clear();
    cache.set(s, r);
    return r;
  }
  function balanced(x) {
    if (!x) return true; let a = 0, b = 0;
    for (const ch of x) { if (ch === '(') a++; else if (ch === ')') { if (--a < 0) return false; } else if (ch === '«') b++; else if (ch === '»') { if (--b < 0) return false; } }
    return a === 0 && b === 0;
  }
  function fill(en, groups) { return en.replace(/\{(\d)\}/g, (m, n) => groups[+n] != null ? groups[+n] : m); }
  function one(core, depth, onlyMs) {
    if (EXACT.has(core)) return EXACT.get(core);
    const lw = core.toLowerCase();
    if (LOWER.has(lw)) { const e = LOWER.get(lw); return core === core.toUpperCase() && /[A-Z]/.test(core) ? e.toUpperCase() : /^\p{Lu}/u.test(core) ? e.charAt(0).toUpperCase() + e.slice(1) : e; }
    if (depth < 6) {
      for (const p of PATS) {
        if (onlyMs && !p.ms) continue;
        const m = core.match(p.re); if (!m) continue;
        if (!m.slice(1).every(balanced)) continue;
        if (p.lok && m.slice(1).some((x, i) => x && !p.lok[i] && /\s[;·|]\s/.test(x))) continue;   // un trou n'avale une liste « a ; b » qu'après « : » ; sinon on laisse la découpe faire
        if (p.lit < 20 && m.slice(1).some(x => x && /\s[:—→]\s|[.!?]\s\p{Lu}/u.test(x))) continue;   // modèle court : pas de phrase entière dans un trou
        const g = []; p.idx.forEach((n, i) => { g[n] = core1(m[i + 1], depth + 1); });
        return fill(p.en, g);
      }
    }
    return null;
  }
  // découpe hiérarchique : phrases, puis séparateurs forts, puis faibles
  const LEVELS = [
    /((?<=[.!?…])\s+(?=[\p{Lu}«“(\d-]))/u,
    /(\s+[·|•—–]\s+|\s+→\s+)/u,
    /(\s*;\s+|\s+:\s+|\s*:\s+(?=[\p{Lu}\d«“]))/u,
    /(\s*,\s+)/u,
    /(\s*\(\s*|\s*\)\s*|\s*[«»“”]\s*)/u
  ];
  function core1(core, depth, lvl = 0) {
    if (!core) return core;
    // plusieurs phrases : d'abord un modèle à plusieurs phrases, sinon phrase par phrase
    if (lvl === 0 && depth < 8) {
      const ph = core.split(LEVELS[0]);
      if (ph.length > 1) {
        const o = one(core, depth, true); if (o != null) return o;
        let changed = false;
        const out = ph.map((p, i) => { if (i % 2 || !p.trim()) return p; const t0 = p.trim(); const t = core1(t0, depth + 1, 1); if (t !== t0) changed = true; return p.replace(t0, t); });
        if (changed) return out.join('');
      }
    }
    if (EXACT.has(core)) return EXACT.get(core);
    const m2 = core.match(/^((?:[-–•·*⚠✔✸●★✖✓→]|\d+[.)])[-–•·*⚠✔✸●★✖✓→\d.)\s]*\s)(.+)$/u);
    if (m2 && /[A-Za-zÀ-ÿ]/.test(m2[2])) { const o3 = core1(m2[2], depth + 1); if (o3 !== m2[2]) return m2[1] + o3; }
    const o = one(core, depth); if (o != null) return o;
    const m = core.match(/^(.*?)([\s.:!?…]+)$/);
    if (m && m[1]) { const o2 = one(m[1], depth); if (o2 != null) return o2 + m[2]; }
    if (depth < 8) for (let L = Math.max(lvl, 1); L < LEVELS.length; L++) {
      const parts = core.split(LEVELS[L]);
      if (parts.length < 2) continue;
      let changed = false;
      const out = parts.map((p, i) => { if (i % 2 || !p.trim()) return p; const t0 = p.trim(); const t = core1(t0, depth + 1, L + 1); if (t !== t0) changed = true; return p.replace(t0, t); });
      if (changed) return out.join('');
    }
    if (depth < 8) for (const [re, en] of RES) {
      const mm = core.match(re); if (!mm) continue;
      return en.replace(/\$(\d)/g, (x, n) => mm[+n] != null ? core1(mm[+n], depth + 1) : '');
    }
    return terms(core);
  }
  let partial = false;   // vrai si un morceau de phrase n'a trouvé ni texte ni modèle (traduction mot à mot)
  function terms(s) {
    if (/[àâçéèêëîïôûùüœ]|(^|[\s'’(])(le|la|les|des|du|une|un|est|sont|pour|sur|dans|avec|pas|aux|ce|cette|vous|nous|ont|leur|ses|son|sa|notre|nos|de|et|ou|qui|que|par|en|a|il|elle|au)(?=[\s.,;:!?)]|$)/iu.test(s.replace(/(^|\s)(?:de|du|des|d'|la|le)\s*\p{Lu}[\p{L}-]*(?:\s\p{Lu}[\p{L}-]*)*/gu, '').replace(/(?<=\S\s+)\p{Lu}[\p{L}-]*/gu, '').replace(/\p{Lu}[\p{L}-]*[ïéèëāęėșțăłńąžš][\p{L}-]*/gu, ''))) partial = true;
    let r = s;
    for (const [re, en] of TERMS) r = r.replace(re, (m, a) => a + en);
    return r;
  }

  // ---------------------------------------------------------------- DOM
  const ORIG = new WeakMap();      // nœud texte -> [texte français, texte traduit]
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'NOSCRIPT']);
  let busy = false;
  // messages à copier (ordres, fiche de déploiement, compte rendu avec bloc RASPSYNC) : toujours en français, c'est ce texte que lisent le moteur et l'autre page
  const PROTO = x => x.tagName === 'PRE' && /RASPSYNC|^\s*(ORDRES |Camp :)/.test(x.textContent);
  const skipEl = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { if (SKIP.has(x.tagName) || x.isContentEditable || x.hasAttribute('data-nolang') || x.id === 'rlFlag' || PROTO(x)) return true; } return false; };
  function doText(n) {
    if (MINE.has(n)) return;
    const p = n.parentElement; if (p && p.hasAttribute('data-rl-el')) return;
    if (p && mixed(p) && doMixed(p)) return;
    const v = n.nodeValue; if (!v || !/[A-Za-zÀ-ÿ]/.test(v)) return;
    const o = ORIG.get(n);
    if (o && o[1] === v) return;              // déjà traduit
    const t = tr(v);
    if (t !== v) { ORIG.set(n, [v, t]); n.nodeValue = t; }
  }
  function doAttrs(e) {
    for (const a of ATTRS) {
      if (!e.hasAttribute(a)) continue;
      const v = e.getAttribute(a), k = 'data-rl-' + a, done = e.getAttribute(k + '-en');
      if (done === v) continue;
      const t = tr(v); if (t !== v) { e.setAttribute(k, v); e.setAttribute(k + '-en', t); e.setAttribute(a, t); }
    }
    if (e.tagName === 'INPUT' && (e.type === 'button' || e.type === 'submit') && e.value) {
      const o = e.getAttribute('data-rl-value-en'); if (o !== e.value) { const t = tr(e.value); if (t !== e.value) { e.setAttribute('data-rl-value', e.value); e.setAttribute('data-rl-value-en', t); e.value = t; } }
    }
    if (e.tagName === 'IMG' || e.tagName === 'image') imgSwap(e);
  }
  // cartes et pions : images en anglais dans img/en/…
  function imgSwap(e) {
    const a = e.tagName === 'IMG' ? 'src' : 'href';
    const s = e.getAttribute(a) || '';
    const m = s.match(/^(.*?)img\/(cartes|pions)\/([\w-]+\.webp)(.*)$/);
    if (m && EN_IMG.has(m[2] + '/' + m[3])) { e.setAttribute('data-rl-src', s); e.setAttribute(a, m[1] + 'img/en/' + m[2] + '/' + m[3] + m[4]); }
  }
  const EN_IMG = new Set(DATA.images || []);
  // phrases coupées par des balises (<b>, <span>…) : traduites en entier puis remises en forme
  const INLINE = new Set(['B', 'STRONG', 'EM', 'I', 'SPAN', 'MARK', 'SMALL', 'U', 'A', 'ABBR', 'SUB', 'SUP']);
  const MINE = new WeakSet(), ELEM = new WeakMap();
  const STILL_FR = /(^|[^\p{L}])(le|la|les|des|du|une|est|sont|pour|sur|dans|avec|pas|aux|cette|vous|nous|été|au|ont|leur|ses|notre|nos)(?=$|[^\p{L}])/iu;
  function mixed(e) {
    if (e.childNodes.length < 2 || e.id === 'rlFlag') return false;
    let txt = false, el = false;
    for (const c of e.childNodes) {
      if (c.nodeType === 3) { if (/[A-Za-zÀ-ÿ]/.test(c.nodeValue)) txt = true; }
      else if (c.nodeType === 1) { if (!INLINE.has(c.tagName) || c.children.length || c.id || c.hasAttribute('data-nolang')) return false; el = true; }
    }
    return txt && el;
  }
  function doMixed(e) {
    const full = e.textContent;
    partial = false; cache.delete(full); const t = tr(full); const bad = partial;
    if (t === full || bad || STILL_FR.test(t)) return false;
    const kids = [...e.childNodes], out = []; let rest = t;
    for (const c of kids) {
      if (c.nodeType !== 1) continue;
      const ct = tr(c.textContent).trim(); if (!ct) continue;
      let i = rest.indexOf(ct);
      if (i < 0) { if (!/^(B|STRONG|EM|I|MARK|SMALL|U)$/.test(c.tagName)) return false; continue; }   // mise en forme perdue, sens gardé
      if (i) out.push(document.createTextNode(rest.slice(0, i)));
      const k = c.cloneNode(false); k.textContent = ct; out.push(k); rest = rest.slice(i + ct.length);
    }
    if (rest) out.push(document.createTextNode(rest));
    out.forEach(n => { MINE.add(n); if (n.firstChild) MINE.add(n.firstChild); });
    ELEM.set(e, kids); e.setAttribute('data-rl-el', '1'); e.replaceChildren(...out);
    return true;
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skipEl(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (MINE.has(root)) return;
    if (root.nodeType === 1) { if (root.tagName === 'TEXTAREA' && !skipEl(root.parentElement)) doAttrs(root); if (skipEl(root)) return; doAttrs(root); if (mixed(root) && doMixed(root)) return; }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => MINE.has(n) ? NodeFilter.FILTER_REJECT : n.nodeType === 1 ? ((n.tagName === 'TEXTAREA' || n.tagName === 'CODE') && doAttrs(n), SKIP.has(n.tagName) || n.hasAttribute('data-nolang') || n.id === 'rlFlag' || PROTO(n) ? NodeFilter.FILTER_REJECT : (mixed(n) && doMixed(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)) : NodeFilter.FILTER_ACCEPT
    });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function restore(root) {
    root.querySelectorAll('[data-rl-el]').forEach(e => { const k = ELEM.get(e); e.removeAttribute('data-rl-el'); if (k) { e.replaceChildren(...k); ELEM.delete(e); } });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const o = ORIG.get(n); if (o && n.nodeValue === o[1]) n.nodeValue = o[0]; ORIG.delete(n); continue; }
      for (const a of ATTRS) { const k = 'data-rl-' + a; if (n.hasAttribute(k)) { if (n.getAttribute(a) === n.getAttribute(k + '-en')) n.setAttribute(a, n.getAttribute(k)); n.removeAttribute(k); n.removeAttribute(k + '-en'); } }
      if (n.hasAttribute('data-rl-value')) { if (n.value === n.getAttribute('data-rl-value-en')) n.value = n.getAttribute('data-rl-value'); n.removeAttribute('data-rl-value'); n.removeAttribute('data-rl-value-en'); }
      if (n.hasAttribute('data-rl-src')) { n.setAttribute(n.tagName === 'IMG' ? 'src' : 'href', n.getAttribute('data-rl-src')); n.removeAttribute('data-rl-src'); }
    }
  }
  let titleFr = null;
  function doTitle() { if (lang === 'en') { const t = tr(document.title); if (t !== document.title) { titleFr = document.title; document.title = t; } } else if (titleFr) { document.title = titleFr; titleFr = null; } }
  const obs = new MutationObserver(list => {
    if (lang !== 'en' || busy) return;
    busy = true;
    try {
      for (const m of list) {
        if (m.type === 'characterData') { if (!skipEl(m.target.parentElement)) doText(m.target); }
        else if (m.type === 'attributes') { if (m.target.nodeType === 1 && (m.target.tagName === 'TEXTAREA' || !skipEl(m.target))) { if (m.attributeName === 'src' || m.attributeName === 'href') { const s = m.target.getAttribute(m.attributeName) || ''; if (!/img\/en\//.test(s)) { m.target.removeAttribute('data-rl-src'); imgSwap(m.target); } } else doAttrs(m.target); } }
        else {
          const tg = m.target;
          if (tg.nodeType === 1 && tg.hasAttribute('data-rl-el') && [...m.addedNodes].some(n => !MINE.has(n))) { tg.removeAttribute('data-rl-el'); ELEM.delete(tg); walk(tg); }
          else for (const n of m.addedNodes) walk(n);
        }
      }
    } finally { busy = false; }
  });
  function start() {
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['src', 'href', 'value']) });
    if (lang === 'en') { busy = true; walk(document.body); busy = false; }
    doTitle(); flag();
    new MutationObserver(doTitle).observe(document.querySelector('title') || document.head, { childList: true, characterData: true, subtree: true });
  }

  // ---------------------------------------------------------------- boîtes de dialogue natives
  for (const f of ['alert', 'confirm', 'prompt']) {
    const orig = window[f]; if (!orig) continue;
    window[f] = function (msg, ...rest) { return orig.call(window, tr(msg), ...rest); };
  }

  // ---------------------------------------------------------------- bouton drapeau
  const FR_SVG = '<svg viewBox="0 0 3 2" width="30" height="20" aria-hidden="true"><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/></svg>';
  let US_SVG = '<svg viewBox="0 0 7410 3900" width="30" height="16" aria-hidden="true"><rect width="7410" height="3900" fill="#b22234"/><path d="M0,450H7410m0,600H0m0,600H7410m0,600H0m0,600H7410m0,600H0" stroke="#fff" stroke-width="300"/><rect width="2964" height="2100" fill="#3c3b6e"/><g fill="#fff">';
  for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) US_SVG += `<circle cx="${247 + c * 494 + (r % 2 ? 247 : 0)}" cy="${210 + r * 210}" r="70"/>`;
  US_SVG += '</g></svg>';
  function flag() {
    let b = document.getElementById('rlFlag');
    if (!b) {
      b = document.createElement('button'); b.id = 'rlFlag'; b.type = 'button';
      b.addEventListener('click', () => setLang(lang === 'en' ? 'fr' : 'en'));
      const st = document.createElement('style');
      st.textContent = '#rlFlag{position:fixed;top:max(6px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));z-index:2147483000;display:grid;place-items:center;width:40px;height:28px;padding:0;border:1px solid rgba(0,0,0,.35);border-radius:5px;background:rgba(255,255,255,.9);box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer;line-height:0}' +
        '#rlFlag:hover,#rlFlag:focus-visible{transform:scale(1.08);outline:none;box-shadow:0 0 0 2px #c9a227}#rlFlag svg{display:block;border-radius:2px}' +
        'html.rlHead header{padding-right:56px!important}header #rlFlag{position:static;flex:none;width:36px;height:26px;box-shadow:none}@media print{#rlFlag{display:none}}';
      document.head.appendChild(st);
      // page joueur : le drapeau prend place dans la barre du haut, après le dernier bouton (pas de marge réservée)
      const nb = document.querySelector('body > header #btnNew');
      if (nb) nb.after(b);
      else { document.body.appendChild(b); if (document.querySelector('body > header')) document.documentElement.classList.add('rlHead'); }
    }
    b.innerHTML = lang === 'en' ? US_SVG : FR_SVG;
    b.title = lang === 'en' ? 'English (NATO) — cliquer pour passer en français' : 'Français — click to switch to English (NATO)';
    b.setAttribute('aria-label', b.title);
    document.documentElement.lang = lang;
  }
  function setLang(l) {
    if (l === lang) return;
    lang = l; cache.clear();
    try { localStorage.setItem(KEY, l); } catch (e) { }
    busy = true;
    if (l === 'en') walk(document.body); else restore(document.body);
    busy = false;
    doTitle(); flag();
    try { window.dispatchEvent(new CustomEvent('rasp-langue', { detail: l })); } catch (e) { }
  }

  window.RL = { tr, get lang() { return lang; }, set: setLang, walk, _pm: s => PATS.filter(p => p.re.test(s)).slice(0, 6).map(p => p.re.source + ' => ' + p.en), _dm: e => { partial = false; cache.delete(e.textContent); const t = tr(e.textContent); return [t, partial, STILL_FR.test(t), mixed(e)]; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
