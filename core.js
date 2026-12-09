// Ortak veri yardımcıları ve paylaşılan bileşenler
window.SW = (function(){
  const h = React.createElement;
  const D = window.DATA, META = D.meta, OWN = META.own;
  const { fmtNum, fmtFull, fmtPct } = window.U;
  const byD = new Map(D.domains.map(x => [x.d, x]));
  const own = byD.get(OWN);

  // ---------- dönem hesapları ----------
  function ymAdd(ym, n) {
    const [y, m] = ym.split('-').map(Number);
    const t = y * 12 + (m - 1) + n;
    return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0');
  }
  const Q_BY_K = new Map(META.quarters.map(q => [q.k, q]));
  function periods(mode) {
    return mode === 'm'
      ? META.months.map(k => ({ k, label: META.monthLabels[k] }))
      : META.quarters.map(q => ({ k: q.k, label: q.label, kind: q.kind }));
  }
  function pLabel(mode, k) {
    if (!k) return '';
    if (mode === 'm') return META.monthLabels[k] || monthLabel(k);
    const q = Q_BY_K.get(k);
    return q ? q.label.replace('Son 3 ay: ', '') : qLabel(k.replace('R', ''));
  }
  const TRM = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
  function monthLabel(ym) { return TRM[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4); }
  function qLabel(start) { const e = ymAdd(start, 2); return TRM[Number(start.slice(5)) - 1] + '-' + TRM[Number(e.slice(5)) - 1] + ' ' + e.slice(0, 4); }
  function cell(x, mode, k) {
    if (!x || !k) return null;
    if (mode === 'm') return x.m[k] || null;
    const st = k.replace('R', '');
    const hit = x.q[k] || x.q['R' + st] || x.q[st];
    if (hit) return hit;
    // depoda hazır değilse aylık değerlerden hesapla (3 ayın tamamı varsa)
    const trio = [0, 1, 2].map(i => x.m[ymAdd(st, i)]);
    return trio.every(Boolean) ? [trio[0][0] + trio[1][0] + trio[2][0], trio[2][1], 'calc'] : null;
  }
  const V = (x, mode, k) => { const c = cell(x, mode, k); return c ? c[0] : null; };
  const RK = (x, mode, k) => { const c = cell(x, mode, k); return c ? c[1] : null; };
  const FLAG = (x, k) => { const c = cell(x, 'q', k); return c ? c[2] : ''; };
  function shiftK(mode, k, months) {
    if (mode === 'm') return ymAdd(k, months);
    return ymAdd(k.replace('R', ''), months);   // cell() hem hizalı hem "R" anahtarını dener
  }
  const prevK = (mode, k) => shiftK(mode, k, mode === 'm' ? -1 : -3);
  const yoyK = (mode, k) => shiftK(mode, k, -12);
  function chg(x, mode, k, which) {
    const cur = V(x, mode, k), pv = V(x, mode, which === 'yoy' ? yoyK(mode, k) : prevK(mode, k));
    return (cur && pv) ? cur / pv - 1 : null;
  }
  function rankChg(x, mode, k) {   // pozitif = iyileşme
    const cur = RK(x, mode, k);
    let pk = prevK(mode, k), pr = RK(x, mode, pk);
    if (mode === 'm' && pr == null) { pk = ymAdd(k, -2); pr = RK(x, mode, pk); }
    return (cur && pr) ? { d: pr - cur, from: pr, to: cur, pk } : null;
  }
  const snap = x => (x && x.s) || null;
  const ch = (x, key) => { const s = snap(x); return s && s.ch && s.ch[key] != null ? s.ch[key] : null; };
  const social = x => { const a = ch(x, 'socialOrg'), b = ch(x, 'socialPaid'); return a == null && b == null ? null : (a || 0) + (b || 0); };

  // ---------- aylık görünümler (kanal, etkileşim, AI, kitle, keyword): ay başına ayrı dosya, istenince yüklenir ----------
  window.SNAPS = window.SNAPS || {};
  const snapLoads = {};
  function loadOne(ym) {
    if (window.SNAPS[ym]) return Promise.resolve();
    if (!snapLoads[ym]) snapLoads[ym] = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = 'data/snap/' + ym + '.js?v=' + encodeURIComponent(META.updatedAt);
      el.onload = () => window.SNAPS[ym] ? res() : rej(new Error('görünüm boş: ' + ym));
      el.onerror = () => { delete snapLoads[ym]; rej(new Error('görünüm yüklenemedi: ' + ym)); };
      document.head.appendChild(el);
    });
    return snapLoads[ym];
  }
  const prevSnapOf = ym => META.snapMonths.includes(ymAdd(ym, -1)) ? ymAdd(ym, -1) : null;
  // seçilen ay + (varsa) bir önceki ay birlikte yüklenir; önceki ay değişim rozetleri için kullanılır
  function loadSnap(ym) { const p = prevSnapOf(ym); return Promise.all([loadOne(ym), p ? loadOne(p).catch(() => {}) : null]); }
  function applySnap(ym) {
    const cur = window.SNAPS[ym] || {}, p = prevSnapOf(ym), pv = (p && window.SNAPS[p]) || null;
    D.domains.forEach(x => { const sn = cur[x.d] || null; x.s = sn; x.tr = sn ? sn.tr : null; x.sp = pv ? (pv[x.d] || null) : null; });
    META.snapMonth = ym; META.prevSnapMonth = pv ? p : null;
  }

  // ---------- biçimlendirme ----------
  const pct = (v, d = 1) => v == null || isNaN(v) ? '-' : '%' + (v * 100).toFixed(d);
  const fRank = v => v == null ? '-' : '#' + Number(v).toLocaleString('tr-TR');
  const fDur = s => { if (s == null) return '-'; const m = Math.floor(s / 60), r = Math.round(s % 60); return m + ':' + String(r).padStart(2, '0'); };
  function median(arr) {
    const a = arr.filter(v => v != null && !isNaN(v)).sort((p, q) => p - q);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  const cls = v => v == null ? 'neu' : v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : 'neu';

  // ---------- renkler ----------
  const PAL = ['#FF7B52', 'var(--ink)', '#4E79A7', '#F5A623', '#2E7D32', '#8E6BBF', '#D32F2F', '#17A2A2', '#9C755F', '#E377C2', '#7F7F7F', '#BCBD22'];
  const CHANNELS = [
    { k: 'direct', label: 'Direct', color: '#10332F' },
    { k: 'organic', label: 'Organik arama', color: '#2E7D32' },
    { k: 'paid', label: 'Ücretli arama', color: '#F5A623' },
    { k: 'referral', label: 'Referral', color: '#4E79A7' },
    { k: 'socialOrg', label: 'Sosyal (organik)', color: '#8E6BBF' },
    { k: 'socialPaid', label: 'Sosyal (ücretli)', color: '#C9B3E6' },
    { k: 'display', label: 'Display', color: '#E85F36' },
    { k: 'mail', label: 'E-posta', color: '#17A2A2' },
    { k: 'affiliate', label: 'Affiliate', color: '#9C755F' },
    { k: 'ai', label: 'AI asistanları', color: '#D32F2F' },
  ];
  const AI_NAMES = { chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', claude: 'Claude', copilot: 'Copilot' };
  const AI_COLORS = { chatgpt: '#10332F', gemini: '#4E79A7', perplexity: '#17A2A2', claude: '#E85F36', copilot: '#8E6BBF' };

  // ---------- hover balonu (tek öğe, position:fixed) ----------
  let tipEl = null;
  function tipShow(e, title, lines) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'chart-tip sw-tip'; document.body.appendChild(tipEl); }
    tipEl.textContent = '';
    if (title) { const t = document.createElement('div'); t.className = 'sw-tip-t'; t.textContent = title; tipEl.appendChild(t); }
    if (typeof lines === 'string') { const p = document.createElement('div'); p.className = 'sw-tip-p'; p.textContent = lines; tipEl.appendChild(p); lines = []; }
    (lines || []).forEach(l => {
      const r = document.createElement('div'); r.className = 'sw-tip-r';
      if (l.color) { const s = document.createElement('span'); s.className = 'sw-tip-sw'; s.style.background = l.color; r.appendChild(s); }
      const a = document.createElement('span'); a.textContent = l.label; r.appendChild(a);
      const b = document.createElement('b'); b.textContent = l.value; r.appendChild(b);
      tipEl.appendChild(r);
    });
    tipEl.style.display = 'block';
    tipMove(e);
  }
  function tipMove(e) {
    if (!tipEl) return;
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight, pad = 12;
    let left = e.clientX + 14, top = e.clientY - hh - 10;
    if (left + w + pad > window.innerWidth) left = e.clientX - w - 14;
    if (top < pad) top = e.clientY + 16;
    tipEl.style.left = Math.max(pad, left) + 'px';
    tipEl.style.top = top + 'px';
  }
  function tipHide() { if (tipEl) tipEl.style.display = 'none'; }
  const tipProps = (title, lines) => ({
    onMouseEnter: e => tipShow(e, typeof title === 'function' ? title() : title, typeof lines === 'function' ? lines() : lines),
    onMouseMove: tipMove, onMouseLeave: tipHide,
  });

  // ---------- küçük bileşenler ----------
  function Delta({ v, digits = 1 }) {
    if (v == null || isNaN(v)) return h('span', { className: 'pill neu' }, '-');
    const c = cls(v);
    return h('span', { className: 'pill ' + c }, fmtPct(v, digits));
  }
  function RankDelta({ rc }) {
    if (!rc || !rc.d) return h('span', { className: 'txt-3' }, rc ? '→' : '');
    return h('span', { className: 'rk-d ' + (rc.d > 0 ? 'pos' : 'neg') }, (rc.d > 0 ? '↑ ' : '↓ ') + Math.abs(rc.d).toLocaleString('tr-TR'));
  }
  function DomainName({ x, onOpen, link = true }) {
    return h('span', { className: 'dom' + (x.d === OWN ? ' own' : '') },
      onOpen ? h('button', { className: 'dom-btn', onClick: e => { e.stopPropagation(); onOpen(x); }, title: 'Site detayını aç' }, x.d)
             : h('span', null, x.d),
      link && h('a', { className: 'dom-ext', href: 'https://' + x.d, target: '_blank', rel: 'noopener', title: x.d + ' sitesini yeni sekmede aç', onClick: e => e.stopPropagation() }, '↗'),
      x.d === OWN && h('span', { className: 'tag own-tag' }, 'Özdilekteyim'),
      x.hedef && h('span', { className: 'tag' }, 'Hedef')
    );
  }
  // Sıralanabilir tablo başlığı
  function useSort(key, dir = -1) {
    const [s, setS] = React.useState({ key, dir });
    const toggle = (k, first = -1) => setS(p => p.key === k ? { key: k, dir: -p.dir } : { key: k, dir: first });
    const apply = (rows, getters) => {
      const g = getters[s.key]; if (!g) return rows;
      return [...rows].sort((a, b) => {
        const va = g(a), vb = g(b);
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        return typeof va === 'string' ? s.dir * va.localeCompare(vb, 'tr') * -1 : s.dir * (va - vb);
      });
    };
    return { s, toggle, apply, set: setS };
  }
  function Th({ sort, k, label, tip, num, style, asc }) {
    const active = sort && sort.s.key === k;
    return h('th', {
      className: (num ? 'num ' : '') + (sort && k ? 'sortable' : '') + (active ? ' active' : ''),
      onClick: sort && k ? () => sort.toggle(k, asc ? 1 : -1) : undefined, title: tip, style,
    }, h('span', { className: tip ? 'q' : '' }, label), active && h('span', { className: 'sort-ar' }, sort.s.dir < 0 ? ' ↓' : ' ↑'));
  }
  function Insight({ children }) {
    return h('div', { className: 'insight-strip sw-insight' }, h('span', { className: 'ar' }, '➔'), h('div', null, children));
  }
  const G = ({ children }) => h('strong', { className: 'c-pos' }, children);
  const Rd = ({ children }) => h('strong', { className: 'c-neg' }, children);
  const B = ({ children }) => h('strong', null, children);
  const Sgn = ({ v, children }) => v == null ? h(B, null, children) : v > 0.005 ? h(G, null, children) : v < -0.005 ? h(Rd, null, children) : h(B, null, children);
  function Source({ children }) { return h('div', { className: 'sw-source' }, 'Kaynak: ', children); }

  // Yatay yığılmış çubuk (kanal dağılımı vb.). hidden: gizlenen kanal anahtarları; gizleme varsa çubuklar kalan payların en yükseğine göre ölçeklenir.
  // scroll: liste kendi içinde kayar, Özdilekteyim satırı üstte sabit kalır.
  // pin: kayan listede üstte sabit kalacak siteler (varsayılan Özdilekteyim). marks: { alan adı: renk } ile satır başına renk noktası.
  function StackedBars({ rows, onOpen, hidden, scroll, pin, marks }) {
    const hid = hidden || new Set();
    const vis = r => r.segs.filter(s => s.v > 0 && !hid.has(s.k));
    const scale = hid.size ? Math.max(...rows.map(r => vis(r).reduce((a, s) => a + s.v, 0)), 0.0001) : 0;
    const mk = marks || {};
    const row = r => h('div', { key: r.x.d, className: 'stk-row' + (r.x.d === OWN ? ' own' : '') + (mk[r.x.d] ? ' mark' : '') },
      h('div', { className: 'stk-label' }, mk[r.x.d] && h('span', { className: 'sw-dot', style: { background: mk[r.x.d] } }), h(DomainName, { x: r.x, onOpen, link: false })),
      h('div', { className: 'stk-bar' },
        vis(r).map(s => { const w = s.v / (scale || r.total) * 100; return h('div', Object.assign({
          key: s.k, className: 'stk-seg', style: { width: w + '%', background: s.color },
        }, tipProps(r.x.d, [{ label: s.label, value: pct(s.v), color: s.color }])), w > 7 ? Math.round(s.v * 100) : ''); })
      ),
      h('div', { className: 'stk-val num' }, r.right));
    if (!scroll) return h('div', { className: 'stk' }, rows.map(row));
    const top = (pin || [OWN]).map(d => rows.find(r => r.x.d === d)).filter(Boolean);
    return h('div', { className: 'stk scroll' }, h('div', { className: 'stk-pin' }, top.map(row)), rows.filter(r => !top.includes(r)).map(row));
  }
  // Gösterge. onToggle verilirse öğeler tıklanır: tıklanan seri grafikten çıkarılır / geri eklenir.
  function useOff() {
    const [off, setOff] = React.useState(() => new Set());
    const toggle = k => setOff(p => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
    return { off, toggle, reset: () => setOff(new Set()) };
  }
  function Legend({ items, off, onToggle }) {
    const id = i => i.key || i.k || i.label;
    return h('div', { className: 'legend' + (onToggle ? ' lg-click' : ''), style: { marginBottom: 10 } },
      items.map(i => {
        const isOff = off && off.has(id(i));
        const sw = i.dashed ? h('div', { className: 'swatch', style: { background: 'transparent', borderTop: '2px dashed ' + i.color, borderRadius: 0, height: 0, alignSelf: 'center' } })
          : h('div', { className: 'swatch', style: { background: i.color } });
        return onToggle
          ? h('button', { key: id(i), type: 'button', className: 'li' + (isOff ? ' off' : ''), 'aria-pressed': !isOff, onClick: () => onToggle(id(i)), title: isOff ? 'Grafiğe geri ekle' : 'Grafikten çıkar' }, sw, h('span', null, i.label))
          : h('div', { key: id(i), className: 'li' }, sw, h('span', null, i.label));
      }),
      onToggle && off && off.size > 0 && h('button', { type: 'button', className: 'lg-reset', onClick: () => items.forEach(i => off.has(id(i)) && onToggle(id(i))) }, 'Tümünü göster'));
  }
  // Çizgi grafik + tıklanır gösterge: gizlenen seri çıkarılır, eksen kalan serilere göre yeniden ölçeklenir.
  function LineT(props) {
    const lg = useOff();
    const shown = props.series.filter(x => !lg.off.has(x.name));
    return h('div', null,
      h(Legend, { items: props.series.map(x => ({ key: x.name, label: x.name, color: x.color, dashed: x.dashed })), off: lg.off, onToggle: lg.toggle }),
      shown.length ? h(window.C.LineChart, Object.assign({}, props, { legend: false, series: shown }))
        : h('div', { className: 'lg-empty', style: { height: props.height || 220 } }, 'Tüm seriler gizlendi. Göstergeden bir seri seçilebilir.'));
  }

  // ---------- tablo araçları: site araması + ısı haritası ----------
  function useTools() {
    const [q, setQ] = React.useState('');
    const [heat, setHeat] = React.useState(false);
    const n = q.trim().toLocaleLowerCase('tr');
    return { q, setQ, heat, setHeat, pick: (list, key) => n ? list.filter(x => String(key ? key(x) : x.d).toLocaleLowerCase('tr').includes(n)) : list };
  }
  function Tools({ t, search = true, placeholder = 'Site ara' }) {
    return h('div', { className: 'tt' },
      search && h('div', { className: 'tt-search' },
        h('input', { className: 'input', type: 'search', placeholder, value: t.q, onChange: e => t.setQ(e.target.value), 'aria-label': placeholder, autoComplete: 'off', spellCheck: false })),
      h('button', { type: 'button', className: 'heat-btn', 'aria-pressed': t.heat, onClick: () => t.setHeat(!t.heat),
        title: t.heat ? 'Isı haritası renklerini kapat' : 'Sayısal sütunları ısı haritası olarak renklendir. Renkler, üstteki filtrelerle seçili sitelere göre hesaplanır.' },
        h('svg', { width: 13, height: 13, viewBox: '0 0 14 14', 'aria-hidden': true }, [0, 1, 2].flatMap(r => [0, 1, 2].map(c => h('rect', { key: r + '-' + c, x: 1 + c * 4.2, y: 1 + r * 4.2, width: 3.4, height: 3.4, rx: .8, fill: 'currentColor', opacity: [.25, .55, 1, .5, .9, .35, 1, .3, .65][r * 3 + c] })))),
        h('span', null, 'Isı haritası')));
  }
  // Isı haritası: her sütun kendi içinde, verilen satır kümesindeki sıraya (yüzdelik) göre renklenir.
  // Küme = üst filtrelerle seçili siteler; filtre değişince renkler yeniden hesaplanır.
  // tür: v ziyaret / pay oran / sure süre / n sayı / sira (küçük değer koyu) / div değişim (artış yeşil, gerileme kırmızı)
  function makeHeat(on, rows, getters, cols) {
    if (!on) return () => undefined;
    const asc = a => a.sort((p, q) => p - q);
    const ix = {};
    Object.keys(cols).forEach(k => {
      const g = getters[k]; if (!g) return;
      const vals = rows.map(g).filter(v => v != null && !isNaN(v));
      ix[k] = cols[k] === 'div' ? { pos: asc(vals.filter(v => v > 0)), neg: asc(vals.filter(v => v < 0).map(Math.abs)) } : { a: asc(vals) };
    });
    const rank = (a, v) => {   // 0..1: v'nin küme içindeki sırası
      if (a.length < 2) return a.length ? 1 : 0;
      let lo = 0, hi = a.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m + 1; else hi = m; }
      return Math.max(0, lo - 1) / (a.length - 1);
    };
    return (k, x) => {
      const t = cols[k], e = ix[k]; if (!t || !e) return undefined;
      const v = getters[k](x); if (v == null || isNaN(v)) return undefined;
      let color, f;
      if (t === 'div') { if (!v) return undefined; color = v > 0 ? 'var(--hm-pos)' : 'var(--hm-neg)'; f = rank(v > 0 ? e.pos : e.neg, Math.abs(v)); }
      else { if (e.a.length < 2 || e.a[0] === e.a[e.a.length - 1]) return undefined; f = rank(e.a, v); if (t === 'sira') f = 1 - f; color = 'var(--hm-' + t + ')'; }
      return { background: 'color-mix(in srgb, ' + color + ' ' + Math.round((0.04 + 0.36 * f) * 100) + '%, transparent)' };
    };
  }
  const noRow = (n, text) => h('tr', { key: '_bos' }, h('td', { colSpan: n, className: 'txt-3 tt-none' }, text || 'Eşleşen site bulunmuyor'));

  // ---------- takvim tarzı dönem seçici: yıl + ay (veya 3 aylık pencere) ----------
  const p2 = n => String(n).padStart(2, '0');
  function PeriodPicker({ label, mode, value, months, quarters, onPick, onMode, note, busy }) {
    const yOf = k => Number(String(k || '').replace('R', '').slice(0, 4));
    const [open, setOpen] = React.useState(false);
    const [yr, setYr] = React.useState(yOf(value));
    const wrap = React.useRef(null);
    React.useEffect(() => { setYr(yOf(value)); }, [open, mode, value]);
    React.useEffect(() => {
      if (!open) return;
      const f = e => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
      const k = e => { if (e.key === 'Escape') setOpen(false); };
      document.addEventListener('mousedown', f); document.addEventListener('keydown', k);
      return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); };
    }, [open]);
    const keys = mode === 'm' ? months : (quarters || []).filter(q => q.kind !== 'roll').map(q => q.k);
    const roll = mode === 'q' ? (quarters || []).filter(q => q.kind === 'roll') : [];
    const has = new Set(keys);
    const ys = keys.map(yOf).concat(roll.map(q => yOf(q.k)));
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
    const cells = mode === 'm' ? TRM.map((n, i) => ({ k: yr + '-' + p2(i + 1), l: n, full: n + ' ' + yr }))
      : [2, 5, 8, 11].map(m => ({ k: yr + '-' + p2(m), l: TRM[m - 1] + ' - ' + TRM[(m + 1) % 12], full: qLabel(yr + '-' + p2(m)) }));
    const last = keys[keys.length - 1];
    const pick = k => { onPick(k); setOpen(false); };
    const text = pLabel(mode, value) + (mode === 'q' ? ' (3 aylık)' : '');
    return h('div', { className: 'pp' + (open ? ' open' : ''), ref: wrap },
      h('button', { type: 'button', className: 'pp-trigger', 'aria-haspopup': 'dialog', 'aria-expanded': open, onClick: () => setOpen(!open), title: 'Dönem seçimi' },
        h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true }, h('rect', { x: 2, y: 3, width: 12, height: 11, rx: 2 }), h('path', { d: 'M2 6.5h12M5.5 1.5v3M10.5 1.5v3' })),
        label && h('span', { className: 'pp-l' }, label),
        h('strong', null, busy ? 'Yükleniyor...' : text),
        h('span', { className: 'ss-caret' }, '▾')),
      open && h('div', { className: 'pp-pop', role: 'dialog', 'aria-label': 'Dönem seçimi' },
        onMode && h('div', { className: 'segmented pp-mode' },
          h('button', { className: mode === 'm' ? 'active' : '', onClick: () => onMode('m') }, 'Aylık'),
          h('button', { className: mode === 'q' ? 'active' : '', onClick: () => onMode('q') }, '3 Aylık')),
        h('div', { className: 'pp-years' },
          h('button', { type: 'button', className: 'pp-nav', disabled: yr <= y0, onClick: () => setYr(yr - 1), 'aria-label': 'Önceki yıl' }, '‹'),
          h('div', { className: 'pp-ylist' }, years.map(y => h('button', { key: y, type: 'button', className: 'pp-y' + (y === yr ? ' on' : ''), onClick: () => setYr(y) }, y))),
          h('button', { type: 'button', className: 'pp-nav', disabled: yr >= y1, onClick: () => setYr(yr + 1), 'aria-label': 'Sonraki yıl' }, '›')),
        h('div', { className: 'pp-grid' + (mode === 'q' ? ' q' : '') }, cells.map(c => h('button', {
          key: c.k, type: 'button', disabled: !has.has(c.k), className: 'pp-c' + (c.k === value ? ' sel' : '') + (c.k === last ? ' last' : ''),
          onClick: () => pick(c.k), title: has.has(c.k) ? c.full + (c.k === last ? ' (son dönem)' : '') : c.full + ': veri bulunmuyor',
        }, c.l))),
        roll.map(q => h('button', { key: q.k, type: 'button', className: 'pp-c pp-roll' + (q.k === value ? ' sel' : ''), onClick: () => pick(q.k) }, q.label)),
        note && h('div', { className: 'pp-note' }, note))
    );
  }

  // Değerle orantılı zeminli çubuk
  function Bar({ v, max, color }) {
    return h('div', { className: 'mini-bar' }, h('div', { className: 'fill', style: { width: Math.max(3, Math.min(100, (v || 0) / (max || 1) * 100)) + '%', background: color || 'var(--accent)' } }));
  }
  function Select({ value, onChange, options, style, label }) {
    return h('select', { className: 'input sw-select', value, onChange: e => onChange(e.target.value), style, 'aria-label': label },
      options.map(o => h('option', { key: o.value, value: o.value }, o.label)));
  }
  // Özdilekteyim'e son ay ziyaretinde en yakın n site (Özdilekteyim başta)
  function nearest(list, n) {
    const o = V(own, 'm', META.latestMonth) || 0;
    return [OWN, ...list.filter(x => x.d !== OWN && V(x, 'm', META.latestMonth) != null)
      .sort((a, b) => Math.abs(Math.log(V(a, 'm', META.latestMonth) / o)) - Math.abs(Math.log(V(b, 'm', META.latestMonth) / o))).slice(0, n).map(x => x.d)];
  }
  // Aranabilir tekli seçim (site seçici): yazarak süz, ok tuşları + Enter ile seç, Esc ile kapat
  function SearchSelect({ value, onChange, options, label, placeholder = 'Ara', unit = 'seçenek', width = 260 }) {
    const [open, setOpen] = React.useState(false);
    const [q, setQ] = React.useState('');
    const [hi, setHi] = React.useState(0);
    const wrap = React.useRef(null), inp = React.useRef(null), list = React.useRef(null);
    const norm = t => String(t).toLocaleLowerCase('tr').replace(/ı/g, 'i');
    const shown = React.useMemo(() => { const n = norm(q.trim()); return n ? options.filter(o => norm(o.label).includes(n)) : options; }, [q, options]);
    const cur = options.find(o => o.value === value);
    const close = () => { setOpen(false); setQ(''); };
    const pick = o => { onChange(o.value); close(); };
    React.useEffect(() => {
      if (!open) return;
      const f = e => { if (wrap.current && !wrap.current.contains(e.target)) close(); };
      document.addEventListener('mousedown', f);
      setHi(Math.max(0, options.findIndex(o => o.value === value)));
      setTimeout(() => inp.current && inp.current.focus(), 0);
      return () => document.removeEventListener('mousedown', f);
    }, [open]);
    React.useEffect(() => { if (q) setHi(0); }, [q]);
    React.useEffect(() => {
      const el = list.current && list.current.children[hi];
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }, [hi, open]);
    const onKey = e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setHi(i => Math.min(shown.length - 1, i + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(i => Math.max(0, i - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); if (shown[hi]) pick(shown[hi]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    return h('div', { className: 'ss' + (open ? ' open' : ''), ref: wrap, style: { width } },
      h('button', { type: 'button', className: 'ss-trigger', 'aria-haspopup': 'listbox', 'aria-expanded': open, 'aria-label': label, onClick: () => open ? close() : setOpen(true) },
        h('span', { className: 'ss-val' }, cur ? cur.label : placeholder), h('span', { className: 'ss-caret' }, '▾')),
      open && h('div', { className: 'ss-pop' },
        h('input', { ref: inp, className: 'ss-input', type: 'search', placeholder, value: q, onChange: e => setQ(e.target.value), onKeyDown: onKey, 'aria-label': placeholder, autoComplete: 'off', spellCheck: false }),
        options.length > 8 && h('div', { className: 'ss-count' }, shown.length + ' / ' + options.length + ' ' + unit),
        h('div', { className: 'ss-list', role: 'listbox', ref: list },
          shown.length ? shown.map((o, i) => h('div', {
            key: o.value, role: 'option', 'aria-selected': o.value === value,
            className: 'ss-opt' + (i === hi ? ' hi' : '') + (o.value === value ? ' sel' : ''),
            onMouseEnter: () => setHi(i), onMouseDown: e => { e.preventDefault(); pick(o); },
          }, h('span', null, o.label), o.hint && h('span', { className: 'ss-hint' }, o.hint)))
            : h('div', { className: 'ss-empty' }, 'Eşleşen ' + unit + ' bulunmuyor'))
      )
    );
  }
  function exportCSV(name, rows, headers) { window.U.downloadCSV(name, window.U.toCSV(rows, headers)); }

  return {
    h, D, META, OWN, own, byD, ymAdd, periods, pLabel, cell, V, RK, FLAG, prevK, yoyK, chg, rankChg, snap, ch, social,
    pct, fRank, fDur, median, cls, fmtNum, fmtFull, fmtPct, PAL, CHANNELS, AI_NAMES, AI_COLORS,
    tipShow, tipMove, tipHide, tipProps,
    Delta, RankDelta, DomainName, useSort, Th, Insight, G, Rd, B, Sgn, Source, StackedBars, Legend, Bar, Select, SearchSelect, exportCSV, nearest, loadSnap, applySnap,
    useOff, LineT, useTools, Tools, makeHeat, noRow, PeriodPicker,
    tipText: (title, text) => tipProps(title, text),
  };
})();
