// Uygulama kabuğu: üst bar, sekmeler, global filtreler
(function(){
  const S = window.SW, h = S.h, T = window.TABS;
  const { MultiSelect } = window.C;
  const { META, D, OWN, V } = S;
  const B = window.BRAND || {};
  const SLUG = B.slug || 'dashboard';
  const AGENCY = B.agency || {};
  const LS = { get(k, d) { try { const v = localStorage.getItem(SLUG + '.' + k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(SLUG + '.' + k, v); } catch (e) {} } };

  const TAB_DEFS = [
    { id: 'ozet', label: 'Genel Bakış', per: true },
    { id: 'trafik', label: 'Trafik & Sıralama', per: true },
    { id: 'karsilastirma', label: 'Karşılaştırma', per: true },
    { id: 'kaynak', label: 'Trafik Kaynakları' },
    { id: 'etkilesim', label: 'Etkileşim' },
    { id: 'ai', label: 'AI Trafiği' },
    { id: 'kitle', label: 'Kitle' },
    { id: 'kesif', label: 'Keyword & Benzer Siteler' },
  ];
  const G_HEDEF = 'Hedef rakipler', G_YAKIN = 'Bize yakın trafikler';
  const GROUPS = [G_HEDEF, G_YAKIN, ...Array.from(new Set(D.domains.map(x => x.grup).filter(Boolean)))];
  const CATS = Array.from(new Set(D.domains.map(x => x.cat))).sort((a, b) => a.localeCompare(b, 'tr'));
  const MODELS = Array.from(new Set(D.domains.map(x => x.model).filter(Boolean))).sort();
  const SIZES = [
    { value: '', label: 'Tüm büyüklükler' },
    { value: '10000000-', label: '10M+ ziyaret' },
    { value: '1000000-10000000', label: '1M - 10M ziyaret' },
    { value: '100000-1000000', label: '100K - 1M ziyaret' },
    { value: '0-100000', label: '100K altı ziyaret' },
  ];
  const lastQ = (META.quarters.filter(q => q.kind !== 'roll').pop() || META.quarters[META.quarters.length - 1]).k;   // varsayılan: tamamlanan son hizalı pencere
  const LAST_SNAP = META.snapMonths[META.snapMonths.length - 1];
  // sel: Karşılaştırma sekmesindeki siteler / focus: incelenen site / vs: yan yana karşılaştırılan site (hepsi paylaşım bağlantısında taşınır)
  const DEF = { tab: 'ozet', mode: 'm', perM: META.latestMonth, perQ: lastQ, snap: LAST_SNAP, grp: [], cat: [], model: [], mp: '', size: '',
    sel: S.nearest(D.domains.filter(x => x.yakin), 7), focus: OWN, vs: '' };
  const arr = v => Array.isArray(v) ? v : [];
  function norm(s) {   // bağlantıdan gelen durumu doğrula; tanınmayan değerler varsayılana döner
    s = Object.assign({}, DEF, s);
    if (!META.months.includes(s.perM)) s.perM = DEF.perM;
    if (!META.quarters.some(q => q.k === s.perQ)) s.perQ = DEF.perQ;
    if (!TAB_DEFS.some(t => t.id === s.tab)) s.tab = 'ozet';
    if (!META.snapMonths.includes(s.snap)) s.snap = DEF.snap;
    if (s.mode !== 'q') s.mode = 'm';
    ['grp', 'cat', 'model'].forEach(k => { s[k] = arr(s[k]); });
    s.sel = arr(s.sel).filter(d => S.byD.has(d)).slice(0, 10);
    if (!S.byD.has(s.focus)) s.focus = OWN;
    if (!S.byD.has(s.vs) || s.vs === s.focus) s.vs = '';
    if (!SIZES.some(z => z.value === s.size)) s.size = '';
    return s;
  }

  function readHash() {
    try {
      const raw = location.hash.replace(/^#/, ''); if (!raw) return {};
      const parts = raw.split('&'), st = {};
      const v = parts.find(p => p.startsWith('v='));
      if (v) Object.assign(st, JSON.parse(decodeURIComponent(atob(v.slice(2)))) || {});
      if (TAB_DEFS.some(t => t.id === parts[0])) st.tab = parts[0];
      return st;
    } catch (e) { return {}; }
  }
  function writeHash(st) {
    const diff = {};
    Object.keys(DEF).forEach(k => { if (k !== 'tab' && JSON.stringify(st[k]) !== JSON.stringify(DEF[k])) diff[k] = st[k]; });
    let hash = '#' + st.tab;
    if (Object.keys(diff).length) hash += '&v=' + btoa(encodeURIComponent(JSON.stringify(diff)));
    if (location.hash !== hash) { try { history.replaceState(null, '', location.pathname + location.search + hash); } catch (e) {} }
  }

  function App() {
    const [st, setSt] = React.useState(() => norm(Object.assign({ tab: LS.get('tab', 'ozet') }, readHash())));
    const up = patch => setSt(p => Object.assign({}, p, patch));
    // Varsayılan açık tema; yalnızca kullanıcının düğmeyle yaptığı seçim saklanır ('themePick').
    const [theme, setThemeRaw] = React.useState(() => (LS.get('themePick', '') === 'dark' ? 'dark' : 'light'));
    const setTheme = (t) => { LS.set('themePick', t); setThemeRaw(t); };
    const [modal, setModal] = React.useState(null);
    const sel = st.sel, focus = st.focus, vs = st.vs;
    const setSel = v => up({ sel: v.slice(0, 10) });
    // incelenen site değişince karşılaştırılan siteyle çakışma engellenir; ikinci değer verilirse (yer değiştirme) o site karşılaştırılan olur
    const setFocus = (d, nv) => setSt(p => Object.assign({}, p, { focus: d, vs: nv !== undefined ? nv : (p.vs === d ? '' : p.vs) }));
    const setVs = d => up({ vs: d === st.focus ? '' : d });
    const [copied, setCopied] = React.useState(false);
    const [scrolled, setScrolled] = React.useState(false);
    const [snapV, setSnapV] = React.useState(0);          // görünüm ayı değişince yeniden çizim
    const [snapBusy, setSnapBusy] = React.useState(false);
    React.useEffect(() => {
      if (META.snapMonth === st.snap) return;
      let off = false; setSnapBusy(true);
      S.loadSnap(st.snap).then(() => { if (off) return; S.applySnap(st.snap); setSnapBusy(false); setSnapV(v => v + 1); },
        () => { if (off) return; setSnapBusy(false); setSt(p => Object.assign({}, p, { snap: META.snapMonth })); });
      return () => { off = true; };
    }, [st.snap]);

    const topRef = React.useRef(null), tabsRef = React.useRef(null);
    React.useLayoutEffect(() => {
      const set = () => {
        const r = document.documentElement.style;
        if (topRef.current) r.setProperty('--topbar-h', topRef.current.offsetHeight + 'px');
        if (tabsRef.current) r.setProperty('--tabs-h', tabsRef.current.offsetHeight + 'px');
      };
      set();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(set);
      [topRef.current, tabsRef.current].forEach(el => el && ro.observe(el));
      return () => ro.disconnect();
    }, []);
    React.useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
    React.useEffect(() => { writeHash(st); LS.set('tab', st.tab); }, [st]);
    React.useEffect(() => { S.tipHide(); }, [st.tab]);   // sekme değişince açık kalan balonu kapat
    React.useEffect(() => {
      const f = () => { const hs = readHash(); if (hs.tab) setSt(p => norm(Object.assign({ tab: p.tab }, hs))); };
      window.addEventListener('hashchange', f);
      return () => window.removeEventListener('hashchange', f);
    }, []);
    React.useEffect(() => {
      const f = () => setScrolled(window.scrollY > 140);
      window.addEventListener('scroll', f, { passive: true });
      return () => window.removeEventListener('scroll', f);
    }, []);

    const mode = st.mode, per = mode === 'm' ? st.perM : st.perQ;
    const rows = React.useMemo(() => {
      const [lo, hi] = st.size ? st.size.split('-').map(v => v === '' ? Infinity : Number(v)) : [null, null];
      return D.domains.filter(x => {
        if (x.d === OWN) return true;
        if (st.grp.length && !st.grp.some(g => g === G_HEDEF ? x.hedef : g === G_YAKIN ? x.yakin : x.grup === g)) return false;
        if (st.cat.length && !st.cat.includes(x.cat)) return false;
        if (st.model.length && !st.model.includes(x.model)) return false;
        if (st.mp === 'evet' && !x.mp) return false;
        if (st.mp === 'hayir' && x.mp) return false;
        if (st.size) { const v = V(x, 'm', META.latestMonth); if (v == null || v < lo || v >= hi) return false; }
        return true;
      });
    }, [st.grp, st.cat, st.model, st.mp, st.size]);
    const hasFilter = st.grp.length || st.cat.length || st.model.length || st.mp || st.size;
    const tabDef = TAB_DEFS.find(t => t.id === st.tab);
    const openDomain = x => setModal(x);
    const share = () => {
      const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1800); };
      try { navigator.clipboard.writeText(location.href).then(done, done); } catch (e) { done(); }
    };
    const setTab = id => { up({ tab: id }); window.scrollTo({ top: 0 }); };
    const go = (id, patch) => { setModal(null); up(Object.assign({ tab: id }, patch || {})); window.scrollTo({ top: 0 }); };   // sekmeler arası geçiş

    const props = { rows, mode, per, openDomain, go, focus, setFocus, vs, setVs };
    let body;
    switch (st.tab) {
      case 'trafik': body = h(T.TrafikTab, props); break;
      case 'karsilastirma': body = h(T.KarsilastirmaTab, Object.assign({ sel, setSel }, props)); break;
      case 'kaynak': body = h(T.KaynakTab, props); break;
      case 'etkilesim': body = h(T.EtkilesimTab, props); break;
      case 'ai': body = h(T.AiTab, props); break;
      case 'kitle': body = h(T.KitleTab, props); break;
      case 'kesif': body = h(T.KesifTab, props); break;
      default: body = h(T.OzetTab, props);
    }
    const chips = [
      ...st.grp.map(g => ({ l: g, rm: () => up({ grp: st.grp.filter(v => v !== g) }) })),
      ...st.cat.map(g => ({ l: g, rm: () => up({ cat: st.cat.filter(v => v !== g) }) })),
      ...st.model.map(g => ({ l: g, rm: () => up({ model: st.model.filter(v => v !== g) }) })),
      ...(st.mp ? [{ l: st.mp === 'evet' ? 'Pazaryeri' : 'Pazaryeri dışı', rm: () => up({ mp: '' }) }] : []),
      ...(st.size ? [{ l: SIZES.find(s => s.value === st.size).label, rm: () => up({ size: '' }) }] : []),
    ];
    const upd = META.updatedAt.split('-').reverse().join('.');

    return h('div', { className: 'app' },
      h('div', { className: 'topbar', ref: topRef },
        h('div', { className: 'logo' },
          h('img', { src: 'assets/brand-logo.svg', alt: B.name, style: { height: 22, marginRight: 12, filter: 'brightness(0) invert(1)', flexShrink: 0 } }),
          h('div', { className: 'title-block' }, B.subtitle && h('div', { className: 'subtitle' }, B.subtitle), h('div', { className: 'title' }, B.title))),
        h('div', { className: 'spacer' }),
        h('div', { className: 'inbound-brand' },
          h('div', { className: 'inbound-ctrls' },
            h('span', { className: 'ctrl inbound-ctrl sw-stamp', title: 'Verinin kapsadığı son ay ve son güncelleme tarihi' }, 'Veri: ' + META.monthLabels[META.latestMonth] + ' / güncelleme ' + upd),
            h('button', { className: 'ctrl inbound-ctrl' + (copied ? ' active' : ''), onClick: share, title: 'Bu görünümün bağlantısını kopyala' }, copied ? 'Kopyalandı' : 'Paylaş'),
            h('button', { className: 'ctrl inbound-ctrl', onClick: () => setTheme(theme === 'dark' ? 'light' : 'dark'), title: 'Açık / koyu tema' }, theme === 'dark' ? '☀ Açık' : '☾ Koyu')),
          AGENCY.show && h('div', { className: 'inbound-logo-wrap' },
            h('img', { src: 'assets/agency-logo.png', alt: AGENCY.label || '', style: { height: 16, display: 'block' } }),
            AGENCY.name && h('div', { className: 'sw-agency' }, AGENCY.name)))
      ),
      h('div', { className: 'tabs-row', ref: tabsRef },
        h('div', { className: 'tabs' }, TAB_DEFS.map(t => h('button', { key: t.id, className: 'tab' + (st.tab === t.id ? ' active' : ''), onClick: () => setTab(t.id) },
          t.label, t.id === 'trafik' && h('span', { className: 'badge' }, rows.length)))),
        h('div', { className: 'tabs-right' }, tabDef.per
          ? h(S.PeriodPicker, { key: 'per', label: 'Dönem', mode, value: per, months: META.months, quarters: META.quarters,
              onPick: v => up(mode === 'm' ? { perM: v } : { perQ: v }), onMode: m => up({ mode: m }),
              note: mode === 'm' ? 'Değişim: önceki aya göre. YoY: geçen yılın aynı ayına göre. Soluk aylar için veri bulunmuyor.' : 'Değişim: önceki 3 aylık döneme göre. YoY: geçen yılın aynı dönemine göre. Soluk dönemler için veri bulunmuyor.' })
          : h(S.PeriodPicker, { key: 'snap', label: 'Ay', mode: 'm', value: st.snap, months: META.snapMonths, busy: snapBusy, onPick: v => up({ snap: v }),
              note: META.snapMonths.length > 1 ? 'Bu sekmedeki metrikler seçilen aya aittir; değişimler bir önceki aya göre gösterilir.'
                : 'Bu sekmedeki metrikler aylık olarak kaydedilir. Şu an ' + META.monthLabels[LAST_SNAP] + ' ayı bulunuyor; her aylık güncellemede yeni ay seçilebilir hale gelir.' }))
      ),

      h('div', { className: 'global-filter-wrap' + (scrolled ? ' scrolled' : '') },
        h('div', { className: 'filter-panel' },
          h('div', { className: 'filter-panel-label' }, h('strong', null, 'Filtreler'), ' ', h('span', { className: 'txt-3', title: 'Filtrelerle seçili site sayısı / takip listesindeki toplam site sayısı' }, rows.length + ' / ' + D.domains.length + ' site')),
          h(MultiSelect, { label: 'Grup', options: GROUPS, selected: st.grp, onChange: v => up({ grp: v }), width: 200 }),
          h(MultiSelect, { label: 'Kategori', options: CATS, selected: st.cat, onChange: v => up({ cat: v }), width: 190 }),
          h(MultiSelect, { label: 'İş modeli', options: MODELS, selected: st.model, onChange: v => up({ model: v }), width: 170 }),
          h(S.SearchSelect, { value: st.mp, onChange: v => up({ mp: v }), label: 'Pazaryeri', width: 180, options: [{ value: '', label: 'Pazaryeri: tümü' }, { value: 'evet', label: 'Yalnızca pazaryeri' }, { value: 'hayir', label: 'Pazaryeri dışı' }] }),
          h('span', { title: 'Büyüklük filtresi, sitenin ' + META.monthLabels[META.latestMonth] + ' ayındaki aylık ziyaretine göre uygulanır; seçili dönemden bağımsızdır.' }, h(S.SearchSelect, { value: st.size, onChange: v => up({ size: v }), label: 'Trafik büyüklüğü', options: SIZES, width: 190 })),
          hasFilter ? h('button', { className: 'chip-btn', onClick: () => up({ grp: [], cat: [], model: [], mp: '', size: '' }) }, '× Temizle') : null,
          chips.length > 0 && h('div', { className: 'filter-chips' }, chips.map(c => h('button', { key: c.l, className: 'filter-chip', onClick: c.rm, title: 'Filtreyi kaldır' }, c.l, h('span', { className: 'x' }, ' ×'))))
        )
      ),
      h('div', { className: 'content tab-content-anim', key: st.tab + '|' + META.snapMonth + '|' + snapV }, body),
      h('div', { className: 'sw-footer' }, 'Kaynak: Similarweb | Veri: ' + META.monthLabels[META.latestMonth] + ' | Son güncelleme: ' + upd),
      h('div', { className: 'page-footer' },
        h('button', { className: 'scroll-top-btn', onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }), title: 'Sayfa başına dön' }, '↑')),
      modal && h(T.DomainModal, { key: modal.d, x: modal, mode, per, onClose: () => setModal(null), onCompareTab: x => go('karsilastirma', { sel: [OWN, x.d] }), onGo: (id, x) => go(id, { focus: x.d, vs: st.vs === x.d ? '' : st.vs }) })
    );
  }
  // Açılış: son ayın görünümü yüklendikten sonra çizilir (dosya gelmezse dashboard görünümsüz açılır)
  const start = () => ReactDOM.createRoot(document.getElementById('root')).render(h(App));
  S.loadSnap(LAST_SNAP).then(() => { S.applySnap(LAST_SNAP); start(); }, () => { META.snapMonth = LAST_SNAP; start(); });
})();
