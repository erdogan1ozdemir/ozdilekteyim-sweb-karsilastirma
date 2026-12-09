// Sekmeler
window.TABS = (function(){
  const S = window.SW, h = S.h, C = window.C;
  const { Kpi, LineChart, BarChart, Donut, InfoIcon, MultiSelect, EmptyState, Sparkline, Modal } = C;
  const { V, RK, chg, pct, fRank, fDur, fmtNum, fmtFull, fmtPct, median, OWN, META, D, byD } = S;
  const { Delta, RankDelta, DomainName, useSort, Th, Insight, G, Rd, B, Sgn, Source, StackedBars, Legend, Bar, Select, tipProps } = S;
  const SNAP = { get L() { return META.monthLabels[META.snapMonth] || META.snapMonth; } };   // seçilen görünüm ayı (değişebilir)
  const SRC = 'Similarweb - toplam ziyaret (masaüstü + mobil web)';

  const prettyCat = c => { if (!c) return ''; const s = c.split('/').pop().replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
  const CC = { TR: 'Türkiye', US: 'ABD', DE: 'Almanya', FR: 'Fransa', NL: 'Hollanda', GB: 'Birleşik Krallık', ES: 'İspanya', PL: 'Polonya', PT: 'Portekiz', RO: 'Romanya', GR: 'Yunanistan', BG: 'Bulgaristan', AZ: 'Azerbaycan', RU: 'Rusya', IT: 'İtalya', UZ: 'Özbekistan', IN: 'Hindistan', MX: 'Meksika', BR: 'Brezilya', CA: 'Kanada', KZ: 'Kazakistan', IQ: 'Irak', SA: 'Suudi Arabistan', AE: 'BAE', BE: 'Belçika', AT: 'Avusturya', CH: 'İsviçre', UA: 'Ukrayna', CY: 'Kıbrıs', GE: 'Gürcistan', IR: 'İran', EG: 'Mısır' };
  const cName = c => CC[c] || c || '-';
  const trTxt = x => x.tr == null ? '-' : x.tr === 0 ? h('span', { className: 'txt-3', title: 'Türkiye, sitenin en çok trafik aldığı ilk 5 ülke arasında yer almıyor.' }, 'ilk 5 dışı') : pct(x.tr, 0);
  const verb = v => v == null ? '' : v > 0.005 ? 'artmıştır' : v < -0.005 ? 'gerilemiştir' : 'yatay seyretmiştir';
  function card(title, hint, body, info, extra) {
    return h('div', Object.assign({ className: 'card' }, extra || {}),
      h('div', { className: 'card-header' }, h('h3', null, title, info && h(InfoIcon, { title }, info)), hint && h('div', { className: 'hint' }, hint)),
      body);
  }
  // Önceki ayın görünümüne göre değişim rozetleri (önceki ay yoksa rozet çıkmaz)
  const sgn = d => d > 0 ? '+' : d < 0 ? '-' : '';
  const prevL = () => META.prevSnapMonth ? (META.monthLabels[META.prevSnapMonth] || META.prevSnapMonth) : '';
  const chipPP = (cur, prev, dg = 1) => cur == null || prev == null ? {} : { chip: sgn(cur - prev) + Math.abs((cur - prev) * 100).toFixed(dg) + ' puan', chipClass: 'neu' };
  const chipNum = (cur, prev, f) => cur == null || prev == null ? {} : { chip: sgn(cur - prev) + f(Math.abs(cur - prev)), chipClass: 'neu' };
  const chipPct = (cur, prev) => !cur || !prev ? {} : { chip: fmtPct(cur / prev - 1), chipClass: S.cls(cur / prev - 1) };
  const vsPrev = t => META.prevSnapMonth ? prevL() + ' ayına göre | ' + t : t;
  // Görünümde verisi bulunmayan siteler için tablo altı notu
  const missNote = (rows, ws, what) => {
    const miss = rows.filter(x => !ws.includes(x));
    if (!miss.length) return null;
    return h('div', { className: 'sw-note' }, miss.length + ' site için ' + (what || 'bu görünümde') + ' Similarweb verisi bulunmuyor: ' + miss.slice(0, 8).map(x => x.d).join(', ') + (miss.length > 8 ? ' ve ' + (miss.length - 8) + ' site daha' : '') + '.');
  };
  const idxTip = {
    m: ['Mutlak', 'Sitelerin gerçek ziyaret sayıları gösterilir. Büyük siteler grafiğin üst bölümünde, küçük siteler alt bölümünde yer alır.'],
    e: ['Endeks', 'Her sitenin gösterilen ilk dönemdeki ziyareti 100 kabul edilir, sonraki dönemler buna oranlanır. 120 değeri ilk döneme göre %20 artış, 80 değeri %20 gerileme anlamına gelir. Büyüklüğü farklı sitelerin büyüme hızını aynı ölçekte karşılaştırmayı sağlar.'],
  };
  const IdxToggle = ({ idx, setIdx }) => h('div', { className: 'segmented' },
    h('button', Object.assign({ className: !idx ? 'active' : '', onClick: () => setIdx(false) }, S.tipText(idxTip.m[0], idxTip.m[1])), 'Mutlak'),
    h('button', Object.assign({ className: idx ? 'active' : '', onClick: () => setIdx(true) }, S.tipText(idxTip.e[0], idxTip.e[1])), 'Endeks'));
  const flagMark = f => f === 'est' ? '~' : f === 'amb' ? '*' : '';
  const flagTip = f => f === 'est' ? 'Takip dosyasında aylık seviyede girilmiş değer; 3 aylık toplam, 3 ile çarpılarak tahmin edilmiştir.'
    : f === 'amb' ? 'Takip dosyasındaki değerin aylık mı 3 aylık toplam mı olduğu net değildir; 3 aylık toplam kabul edilmiştir.'
    : f === 'calc' ? 'Aylık değerlerin toplamından hesaplanmıştır.' : undefined;

  // =============== 1. GENEL BAKIŞ ===============
  function OzetTab({ rows, mode, per, openDomain, go }) {
    const own = S.own, P = S.periods(mode), pl = S.pLabel(mode, per);
    const pk = S.prevK(mode, per), yk = S.yoyK(mode, per);
    const v = V(own, mode, per), d1 = chg(own, mode, per, 'prev'), d12 = chg(own, mode, per, 'yoy');
    const rc = S.rankChg(own, mode, per), rk = RK(own, mode, per);
    const medPrev = median(rows.map(x => chg(x, mode, per, 'prev')));
    const medYoy = median(rows.map(x => chg(x, mode, per, 'yoy')));
    const ranked = rows.filter(x => V(x, mode, per) != null).sort((a, b) => V(b, mode, per) - V(a, mode, per));
    const pos = ranked.findIndex(x => x.d === OWN) + 1;
    const lm = own.m[META.latestMonth] || [];
    const orgMed = median(rows.map(x => S.ch(x, 'organic')));
    const hedef = D.domains.filter(x => x.hedef);
    const tableRows = [own, ...hedef.filter(x => x.d !== OWN)].filter(x => V(x, mode, per) != null || x.d === OWN);
    const sort = useSort('v');
    const getters = { d: x => x.d, v: x => V(x, mode, per), d1: x => chg(x, mode, per, 'prev'), d12: x => chg(x, mode, per, 'yoy'), rk: x => RK(x, mode, per), org: x => S.ch(x, 'organic'), dir: x => S.ch(x, 'direct'), bn: x => S.snap(x) && S.snap(x).bounce, dur: x => S.snap(x) && S.snap(x).dur };
    const tt = S.useTools();
    const hm = S.makeHeat(tt.heat, tableRows, getters, { v: 'v', d1: 'div', d12: 'div', rk: 'sira', org: 'pay', dir: 'pay', bn: 'pay', dur: 'sure' });
    const movers = rows.filter(x => (V(x, mode, per) || 0) >= 100000 && chg(x, mode, per, 'prev') != null).sort((a, b) => chg(b, mode, per, 'prev') - chg(a, mode, per, 'prev'));
    const up = movers.slice(0, 8), down = movers.slice(-8).reverse();
    const barData = tableRows.map(x => ({ label: x.d, value: chg(x, mode, per, 'prev') })).filter(x => x.value != null);
    // set içindeki sıra: önceki dönem sırası ve komşu siteler
    const rankedPrev = rows.filter(x => V(x, mode, pk) != null).sort((a, b) => V(b, mode, pk) - V(a, mode, pk));
    const posPrev = rankedPrev.findIndex(x => x.d === OWN) + 1;
    const above = pos > 1 ? ranked[pos - 2] : null, below = pos && pos < ranked.length ? ranked[pos] : null;
    const hd = tableRows.filter(x => chg(x, mode, per, 'prev') != null).sort((a, b) => chg(b, mode, per, 'prev') - chg(a, mode, per, 'prev'));
    const hdPos = hd.findIndex(x => x.d === OWN) + 1;
    const kpiGo = (id, tip, el) => h('div', { className: 'kpi-wrap click', onClick: () => go(id), title: tip }, el);
    const cmpWord = mode === 'm' ? 'önceki aya' : 'önceki 3 aylık döneme';
    const full = rows.filter(x => P.every(p => V(x, mode, p.k) != null));   // medyan çizgisi: tüm dönemlerde verisi bulunan siteler

    return h('div', null,
      h('div', { className: 'grid grid-kpi kpi-6', style: { marginBottom: 14 } },
        kpiGo('trafik', 'Trafik & Sıralama sekmesini aç', h(Kpi, { label: 'Ziyaret / ' + pl, value: fmtNum(v), chip: d1 != null ? fmtPct(d1) : null, chipClass: S.cls(d1), sub: d1 != null ? S.pLabel(mode, pk) + ' dönemine göre' : 'önceki dönem verisi bulunmuyor', accent: true })),
        h(Kpi, { label: 'Yıllık değişim (YoY)', value: d12 != null ? fmtPct(d12) : '-', sub: d12 != null ? S.pLabel(mode, yk) + ' dönemine göre' : 'geçen yılın aynı dönemi bulunmuyor' }),
        kpiGo('karsilastirma', 'Karşılaştırma sekmesinde sıralama seyrini aç', h(Kpi, { label: 'Ülke sıralaması (TR)', value: fRank(rk), chip: rc && rc.d ? (rc.d > 0 ? '↑ ' : '↓ ') + Math.abs(rc.d).toLocaleString('tr-TR') : null, chipClass: rc ? (rc.d > 0 ? 'pos' : rc.d < 0 ? 'neg' : 'neu') : 'neu', sub: rc ? S.pLabel(mode, rc.pk) + ': ' + fRank(rc.from) : 'Similarweb ülke sıralaması' })),
        h(Kpi, { label: 'Kategori sıralaması', value: fRank(lm[3]), sub: prettyCat(own.s && own.s.cat) + ' / ' + META.monthLabels[META.latestMonth] }),
        kpiGo('trafik', 'Trafik & Sıralama sekmesini aç', h(Kpi, { label: 'Seçili setteki sıra', value: pos ? pos + ' / ' + ranked.length : '-', chip: pos && posPrev && pos !== posPrev ? (posPrev > pos ? '↑ ' : '↓ ') + Math.abs(posPrev - pos) : null, chipClass: posPrev > pos ? 'pos' : 'neg', sub: 'ziyaret büyüklüğüne göre' })),
        kpiGo('kaynak', 'Trafik Kaynakları sekmesini aç', h(Kpi, { label: 'Organik arama payı', value: pct(S.ch(own, 'organic')), sub: 'set medyanı ' + pct(orgMed) + ' / ' + SNAP.L }))
      ),
      v != null && h(Insight, null,
        h(B, null, pl), ' döneminde Özdilekteyim ziyaretleri ', h(B, null, fmtNum(v)), ' olarak ölçülmüştür',
        d1 != null ? [', ', cmpWord, ' göre ', h(Sgn, { key: 's', v: d1 }, fmtPct(d1)), ' ', verb(d1), '.'] : '.',
        d1 != null && medPrev != null && [' Aynı dönemde seçili setin (', rows.length, ' site) medyan değişimi ', h(Sgn, { key: 'm', v: medPrev }, fmtPct(medPrev)), ' seviyesindedir.']
      ),
      rc && rc.d !== 0 && h(Insight, null,
        'Ülke sıralaması ', h(B, null, fRank(rc.from) + ' → ' + fRank(rc.to)), ' olarak güncellenmiş, ',
        rc.d > 0 ? h(G, null, Math.abs(rc.d).toLocaleString('tr-TR') + ' basamak iyileşme ↑') : h(Rd, null, Math.abs(rc.d).toLocaleString('tr-TR') + ' basamak gerileme ↓'), ' görülmüştür.'
      ),
      pos > 0 && (above || below) && h(Insight, null,
        'Seçili sette Özdilekteyim ziyaret büyüklüğüne göre ', h(B, null, ranked.length + ' site içinde ' + pos + '. sırada'), ' yer almaktadır',
        posPrev > 0 && posPrev !== pos ? [' (', S.pLabel(mode, pk), ' döneminde ', posPrev, '. sıra)'] : '', '.',
        above && [' Bir üst sıradaki ', h(B, { key: 'a' }, above.d), ' ile fark ', h(B, { key: 'av' }, fmtNum(V(above, mode, per) - v)), ' ziyarettir'],
        above && below ? '; ' : above ? '.' : ' ',
        below && [above ? 'bir alt sıradaki ' : 'Bir alt sıradaki ', h(B, { key: 'b' }, below.d), ' ile fark ', h(B, { key: 'bv' }, fmtNum(v - V(below, mode, per))), ' ziyarettir.']
      ),
      hd.length > 2 && hdPos > 0 && h(Insight, null,
        'Hedef rakipler içinde seçili dönemde en yüksek değişim ', h(B, null, hd[0].d), ' (', h(Sgn, { v: chg(hd[0], mode, per, 'prev') }, fmtPct(chg(hd[0], mode, per, 'prev'))), '), en sınırlı değişim ', h(B, null, hd[hd.length - 1].d), ' (', h(Sgn, { v: chg(hd[hd.length - 1], mode, per, 'prev') }, fmtPct(chg(hd[hd.length - 1], mode, per, 'prev'))), ') sitesinde görülmüştür; Özdilekteyim bu grupta değişime göre ', h(B, null, hd.length + ' site içinde ' + hdPos + '. sırada'), ' yer almaktadır.'
      ),
      d12 != null && h(Insight, null,
        h(B, null, S.pLabel(mode, yk)), ' dönemine göre ziyaretler ', h(Sgn, { v: d12 }, fmtPct(d12)), ' seviyesindedir',
        medYoy != null ? ['; seçili setin medyan yıllık değişimi ', h(Sgn, { key: 'y', v: medYoy }, fmtPct(medYoy)), ' olmuştur.'] : '.'
      ),

      h('div', { className: 'grid grid-2', style: { margin: '16px 0 18px' } },
        card('Ziyaret trendi', mode === 'm' ? 'Aylık ziyaret' : '3 aylık toplam ziyaret',
          h('div', null,
            h(S.LineT, { height: 250, labels: P.map(p => S.pLabel(mode, p.k)), series: [
              { name: 'Özdilekteyim', color: 'var(--coral)', values: P.map(p => V(own, mode, p.k)) },
              ...(full.length >= 5 ? [{ name: 'Set medyanı (' + full.length + ' site)', color: 'var(--ink-3)', dashed: true, overlay: true, values: P.map(p => median(full.map(x => V(x, mode, p.k)))) }] : []),
            ] }),
            h(Source, null, SRC + ' | yalnızca verisi bulunan dönemler gösterilir')
          ),
          h('span', null, h('strong', null, 'Ne gösterir? '), 'Özdilekteyim ziyaretlerinin dönemler boyunca seyri ve filtrelerle seçilen sitelerin medyan ziyareti. Medyan, seti ortadan ikiye bölen değerdir; çok büyük sitelerin etkisini sınırlar. Dönemler arası kıyas tutarlı kalsın diye medyan, gösterilen tüm dönemlerde verisi bulunan siteler üzerinden hesaplanır.')
        ),
        card('Dönemsel değişim: hedef rakipler', pl + ' / ' + cmpWord + ' göre',
          barData.length ? h('div', null, h(BarChart, { data: barData, height: 250, onBarClick: d => { const x = byD.get(d.label); if (x) openDomain(x); } }), h(Source, null, SRC))
            : h(EmptyState, { title: 'Karşılaştırma dönemi bulunmuyor', desc: 'Seçili dönemin bir önceki dönemine ait veri depoda yer almıyor.' }),
          h('span', null, 'Özdilekteyim ve hedef rakip olarak işaretlenen sitelerin seçili dönemdeki ziyaret değişimi. Bir çubuğa tıklandığında site detayı açılır.')
        )
      ),

      h('div', { className: 'card flush', style: { marginBottom: 18 } },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'Hedef rakipler özeti'), h('span', { className: 'hint' }, pl), h(S.Tools, { t: tt, search: false }),
          h('button', { className: 'chip-btn', onClick: () => go('karsilastirma', { sel: tableRows.map(x => x.d).slice(0, 10) }), title: 'Özdilekteyim ve hedef rakipleri Karşılaştırma sekmesinde dönemsel grafiklerle aç' }, 'Karşılaştırma sekmesinde aç')),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Ada tıklandığında site detayı açılır.' }),
            h(Th, { sort, k: 'v', label: 'Ziyaret', num: true, tip: pl + ' dönemi toplam ziyaret (Similarweb).' }),
            h(Th, { sort, k: 'd1', label: 'Değişim', num: true, tip: 'Seçili dönemin, ' + S.pLabel(mode, pk) + ' dönemine göre ziyaret değişimi.' }),
            h(Th, { sort, k: 'd12', label: 'YoY', num: true, tip: 'Seçili dönemin, ' + S.pLabel(mode, yk) + ' dönemine göre ziyaret değişimi.' }),
            h(Th, { sort, k: 'rk', asc: true, label: 'Ülke sırası', num: true, tip: 'Similarweb ülke sıralaması; sitenin en çok trafik aldığı ülkede.' }),
            h(Th, { sort, k: 'org', label: 'Organik', num: true, tip: 'Organik aramadan gelen trafiğin payı / ' + SNAP.L + ' görünümü.' }),
            h(Th, { sort, k: 'dir', label: 'Direct', num: true, tip: 'Doğrudan gelen trafiğin payı / ' + SNAP.L + ' görünümü.' }),
            h(Th, { sort, k: 'bn', label: 'Bounce Rate', num: true, tip: 'Tek sayfa görüntüleyip ayrılan ziyaretlerin oranı / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'dur', label: 'Ort. süre', num: true, tip: 'Ortalama ziyaret süresi (dk:sn) / ' + SNAP.L + '.' })
          )),
          h('tbody', null, sort.apply(tableRows, getters).map(x => h('tr', { key: x.d, className: 'clickable' + (x.d === OWN ? ' own-row' : ''), onClick: () => openDomain(x) },
            h('td', null, h(DomainName, { x, onOpen: openDomain })),
            h('td', { className: 'num', style: hm('v', x), title: fmtFull(V(x, mode, per)) }, fmtNum(V(x, mode, per))),
            h('td', { className: 'num', style: hm('d1', x) }, h(Delta, { v: chg(x, mode, per, 'prev') })),
            h('td', { className: 'num', style: hm('d12', x) }, h(Delta, { v: chg(x, mode, per, 'yoy') })),
            h('td', { className: 'num', style: hm('rk', x) }, fRank(RK(x, mode, per))),
            h('td', { className: 'num', style: hm('org', x) }, pct(S.ch(x, 'organic'))),
            h('td', { className: 'num', style: hm('dir', x) }, pct(S.ch(x, 'direct'))),
            h('td', { className: 'num', style: hm('bn', x) }, pct(x.s && x.s.bounce)),
            h('td', { className: 'num', style: hm('dur', x) }, fDur(x.s && x.s.dur))
          )))
        ))
      ),

      h('div', { className: 'grid grid-2' },
        [['En yüksek artış gösteren siteler', up], ['En yüksek gerileme gösteren siteler', down]].map(([t, list], i) =>
          h('div', { key: i, className: 'card flush' },
            h('div', { className: 'card-title-row' }, h('h3', null, t), h('span', { className: 'hint' }, pl + ' / 100K+ ziyaret')),
            list.length ? h('table', { className: 'tbl' }, h('tbody', null, list.map(x => h('tr', { key: x.d, className: 'clickable' + (x.d === OWN ? ' own-row' : ''), onClick: () => openDomain(x) },
              h('td', null, h(DomainName, { x, onOpen: openDomain })),
              h('td', { className: 'cat-cell' }, x.cat),
              h('td', { className: 'num' }, fmtNum(V(x, mode, per))),
              h('td', { className: 'num' }, h(Delta, { v: chg(x, mode, per, 'prev') }))
            )))) : h('div', { className: 'card-body' }, h(EmptyState, { title: 'Karşılaştırma dönemi bulunmuyor' }))
          ))
      )
    );
  }

  // =============== 2. TRAFİK & SIRALAMA ===============
  function TrafikTab({ rows, mode, per, openDomain, go }) {
    const P = S.periods(mode), pl = S.pLabel(mode, per);
    const [q, setQ] = React.useState('');
    const [showRank, setShowRank] = React.useState(true);
    const [pickd, setPickd] = React.useState([]);   // karşılaştırma için işaretlenen siteler (en fazla 9 + Özdilekteyim)
    const togglePick = d => setPickd(p => p.includes(d) ? p.filter(v => v !== d) : p.length >= 9 ? p : [...p, d]);
    const sort = useSort('p:' + per);
    React.useEffect(() => { if (sort.s.key.startsWith('p:') && sort.s.key !== 'p:' + per) sort.set({ key: 'p:' + per, dir: -1 }); }, [per, mode]);
    const getters = { d: x => x.d, cat: x => x.cat, d1: x => chg(x, mode, per, 'prev'), d12: x => chg(x, mode, per, 'yoy'), rk: x => RK(x, mode, per), tr: x => x.tr };
    P.forEach(p => { getters['p:' + p.k] = x => V(x, mode, p.k); });
    const list = sort.apply(rows.filter(x => !q || x.d.includes(q.trim().toLowerCase())), getters);
    const tt = S.useTools();
    const hcols = { rk: 'sira', d1: 'div', d12: 'div', tr: 'pay' };
    P.forEach(p => { hcols['p:' + p.k] = 'v'; });
    const hm = S.makeHeat(tt.heat, rows, getters, hcols);
    const tot = list.reduce((a, x) => a + (V(x, mode, per) || 0), 0);
    const noData = list.filter(x => V(x, mode, per) == null).length;
    const absd = x => { const a = V(x, mode, per), b = V(x, mode, S.prevK(mode, per)); return a == null || b == null ? null : a - b; };
    const byAbs = list.filter(x => absd(x) != null).sort((a, b) => absd(b) - absd(a));
    const nUp = list.filter(x => (chg(x, mode, per, 'prev') || 0) > 0.005).length, nCh = list.filter(x => chg(x, mode, per, 'prev') != null).length;
    const doCsv = () => S.exportCSV('ozdilekteyim-rakip-trafik-' + (mode === 'm' ? 'aylik' : '3aylik') + '.csv', list, [
      { label: 'Site', get: x => x.d }, { label: 'Kategori', get: x => x.cat }, { label: 'Sıralama (' + pl + ')', get: x => RK(x, mode, per) },
      ...P.flatMap(p => [{ label: S.pLabel(mode, p.k) + ' ziyaret', get: x => V(x, mode, p.k) }, { label: S.pLabel(mode, p.k) + ' sıralama', get: x => RK(x, mode, p.k) }]),
      { label: 'Değişim (' + pl + ')', get: x => { const c = chg(x, mode, per, 'prev'); return c == null ? '' : (c * 100).toFixed(1); } },
      { label: 'YoY (' + pl + ')', get: x => { const c = chg(x, mode, per, 'yoy'); return c == null ? '' : (c * 100).toFixed(1); } },
    ]);
    return h('div', null,
      h('div', { className: 'grid grid-kpi kpi-5', style: { marginBottom: 14 } },
        h(Kpi, { label: 'Listelenen site', value: String(list.length), sub: D.domains.length + ' site içinden', accent: true }),
        h(Kpi, { label: 'Toplam ziyaret', value: fmtNum(tot), sub: pl }),
        h(Kpi, { label: 'Medyan değişim', value: fmtPct(median(list.map(x => chg(x, mode, per, 'prev')))), sub: S.pLabel(mode, S.prevK(mode, per)) + ' dönemine göre' }),
        h(Kpi, { label: 'Artış gösteren', value: String(list.filter(x => (chg(x, mode, per, 'prev') || 0) > 0.005).length), chip: '↑', chipClass: 'pos', sub: 'seçili dönemde' }),
        h(Kpi, { label: 'Gerileme gösteren', value: String(list.filter(x => (chg(x, mode, per, 'prev') || 0) < -0.005).length), chip: '↓', chipClass: 'neg', sub: 'seçili dönemde' })
      ),
      byAbs.length > 2 && h(Insight, null,
        h(B, null, pl), ' döneminde listelenen ve karşılaştırma dönemi bulunan ', nCh, ' sitenin ', h(B, null, nUp + ' tanesinde'), ' ziyaret artışı görülmüştür. Ziyaret adedi olarak en yüksek artış ', h(B, null, byAbs[0].d), ' (', h(G, null, '+' + fmtNum(absd(byAbs[0]))), '), en yüksek gerileme ', h(B, null, byAbs[byAbs.length - 1].d), ' (', h(Rd, null, '-' + fmtNum(Math.abs(absd(byAbs[byAbs.length - 1])))), ') sitesinde gerçekleşmiştir.'
      ),
      h('div', { className: 'card flush', style: { marginTop: 14 } },
        h('div', { className: 'card-title-row sw-toolbar' },
          h('h3', null, mode === 'm' ? 'Aylık ziyaret ve sıralama' : '3 aylık ziyaret ve sıralama'),
          pickd.length > 0 && h('button', { className: 'dm-btn primary', onClick: () => go('karsilastirma', { sel: [OWN, ...pickd.filter(d => d !== OWN)].slice(0, 10) }), title: 'İşaretlenen siteleri Özdilekteyim ile birlikte Karşılaştırma sekmesinde aç' }, 'Seçilenleri karşılaştır (' + pickd.length + ')'),
          pickd.length > 0 && h('button', { className: 'chip-btn', onClick: () => setPickd([]) }, '× Seçimi temizle'),
          h('input', { className: 'input', type: 'search', placeholder: 'Site ara', value: q, onChange: e => setQ(e.target.value), style: { width: 180 }, 'aria-label': 'Site ara' }),
          h('label', { className: 'sw-check', title: 'Her dönem hücresinin altında o dönemin Similarweb ülke sıralamasını gösterir.' }, h('input', { type: 'checkbox', checked: showRank, onChange: e => setShowRank(e.target.checked) }), ' Dönem sıralamaları'),
          h(S.Tools, { t: tt, search: false }),
          h('button', { className: 'chip-btn', onClick: doCsv }, 'CSV indir')
        ),
        h('div', { className: 'tbl-wrap', style: { maxHeight: 640 } }, h('table', { className: 'tbl tbl-traffic' },
          h('thead', null, h('tr', null,
            h('th', { style: { width: 30 }, title: 'Karşılaştırmak istenen siteler işaretlenir (en fazla 9); ardından üstteki "Seçilenleri karşılaştır" düğmesiyle Karşılaştırma sekmesine geçilir.' }, h('span', { className: 'q' }, '✓')),
            h('th', { style: { width: 34 } }, '#'),
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Ada tıklandığında site detayı açılır.' }),
            h(Th, { sort, k: 'cat', label: 'Kategori', tip: 'Takip dosyasındaki kategori etiketi.' }),
            h(Th, { sort, k: 'rk', asc: true, num: true, label: 'Sıralama', tip: pl + ' dönemi Similarweb ülke sıralaması (sitenin en çok trafik aldığı ülkede). Küçük değer daha üst sıradır. Altındaki ok, bir önceki döneme göre kaç basamak değiştiğini gösterir. Filtre uygulandığında da değer aynı kalır.' }),
            P.map(p => h(Th, { key: p.k, sort, k: 'p:' + p.k, num: true, label: S.pLabel(mode, p.k),
              tip: (mode === 'm' ? S.pLabel(mode, p.k) + ' ayı toplam ziyaret' : S.pLabel(mode, p.k) + ' dönemi 3 aylık toplam ziyaret') + (p.kind === 'roll' ? ' (son 3 ay)' : '') + '; altında aynı dönemin ülke sıralaması yer alır. Kaynak: Similarweb.' })),
            h(Th, { sort, k: 'd1', num: true, label: 'Değişim', tip: pl + ' döneminin ' + S.pLabel(mode, S.prevK(mode, per)) + ' dönemine göre ziyaret değişimi.' }),
            h(Th, { sort, k: 'd12', num: true, label: 'YoY', tip: pl + ' döneminin ' + S.pLabel(mode, S.yoyK(mode, per)) + ' dönemine göre ziyaret değişimi.' }),
            h(Th, { sort, k: 'tr', num: true, label: 'TR payı', tip: 'Ziyaretlerin Türkiye kaynaklı payı / ' + SNAP.L + '. Yurt dışı ağırlıklı alan adlarında ziyaret tüm ülkeleri kapsar.' }),
            h('th', { title: 'Dönemler boyunca ziyaret seyri.' }, h('span', { className: 'q' }, 'Trend'))
          )),
          h('tbody', null, list.map((x, i) => h('tr', { key: x.d, className: 'clickable' + (x.d === OWN ? ' own-row' : ''), onClick: () => openDomain(x) },
            h('td', { className: 'pick-cell', onClick: e => e.stopPropagation() }, x.d !== OWN && h('input', { type: 'checkbox', checked: pickd.includes(x.d), disabled: !pickd.includes(x.d) && pickd.length >= 9, onChange: () => togglePick(x.d), 'aria-label': x.d + ' sitesini karşılaştırma için işaretle' })),
            h('td', { className: 'txt-3 num' }, i + 1),
            h('td', null, h(DomainName, { x, onOpen: openDomain })),
            h('td', { className: 'cat-cell' }, x.cat),
            h('td', { className: 'num', style: hm('rk', x) }, RK(x, mode, per) == null ? h('span', { className: 'txt-3' }, '-') : h('div', { className: 'rk-main' }, fRank(RK(x, mode, per))), h('div', { className: 'rk' }, h(RankDelta, { rc: S.rankChg(x, mode, per) }))),
            P.map(p => {
              const val = V(x, mode, p.k), f = mode === 'q' ? S.FLAG(x, p.k) : '';
              return h('td', { key: p.k, className: 'num' + (p.k === per ? ' cur' : ''), style: hm('p:' + p.k, x), title: val == null ? undefined : fmtFull(val) + (flagTip(f) ? ' - ' + flagTip(f) : '') },
                val == null ? h('span', { className: 'txt-3' }, '-') : h('div', null, (flagMark(f) || '') + fmtNum(val)),
                showRank && RK(x, mode, p.k) != null && h('div', { className: 'rk' }, fRank(RK(x, mode, p.k))));
            }),
            h('td', { className: 'num', style: hm('d1', x) }, h(Delta, { v: chg(x, mode, per, 'prev') })),
            h('td', { className: 'num', style: hm('d12', x) }, h(Delta, { v: chg(x, mode, per, 'yoy') })),
            h('td', { className: 'num', style: hm('tr', x) }, trTxt(x)),
            h('td', null, h(Sparkline, { values: P.map(p => V(x, mode, p.k)).filter(v => v != null), color: x.d === OWN ? 'var(--coral)' : 'var(--ink-3)' }))
          )), !list.length && S.noRow(P.length + 9))
        )),
        h('div', { className: 'card-body' },
          h(Source, null, SRC + ' | ' + P.map(p => S.pLabel(mode, p.k)).join(', ')),
          mode === 'q' && h('div', { className: 'sw-note' }, '~ : takip dosyasında aylık seviyede girilmiş değerden tahmin edilen 3 aylık toplam. * : değerin aylık mı toplam mı olduğu net olmayan satır. Ağu-Eki 2026 ve sonrası aylık değerlerin toplamından hesaplanmıştır.'),
          noData > 0 && h('div', { className: 'sw-note' }, noData + ' site için seçili dönemde Similarweb verisi bulunmuyor; bu siteler listede yer alır, değer hücreleri boş kalır.')
        )
      )
    );
  }

  // =============== 3. KARŞILAŞTIRMA ===============
  function KarsilastirmaTab({ rows, mode, per, sel, setSel, openDomain }) {
    const P = S.periods(mode), pl = S.pLabel(mode, per);
    const [idx, setIdx] = React.useState(false);
    const xs = sel.map(d => byD.get(d)).filter(Boolean);
    const color = (x, i) => x.d === OWN ? S.PAL[0] : S.PAL[1 + (i % (S.PAL.length - 1))];
    const series = xs.map((x, i) => {
      let vals = P.map(p => V(x, mode, p.k));
      if (idx) { const base = vals.find(v => v != null); vals = vals.map(v => v == null || !base ? null : v / base * 100); }
      return { name: x.d, color: color(x, i), values: vals };
    });
    const rankSeries = xs.map((x, i) => ({ name: x.d, color: color(x, i), values: P.map(p => RK(x, mode, p.k)) }));
    const sn = x => x.s || {};
    const metrics = [
      ['Ziyaret (' + pl + ')', x => fmtNum(V(x, mode, per))],
      ['Değişim', x => h(Delta, { v: chg(x, mode, per, 'prev') })],
      ['YoY', x => h(Delta, { v: chg(x, mode, per, 'yoy') })],
      ['Ülke sıralaması', x => fRank(RK(x, mode, per))],
      ['Kategori sıralaması (' + META.monthLabels[META.latestMonth] + ')', x => fRank((x.m[META.latestMonth] || [])[3])],
      ['Bounce Rate', x => pct(sn(x).bounce)],
      ['Sayfa / ziyaret', x => sn(x).ppv == null ? '-' : sn(x).ppv.toFixed(2)],
      ['Ort. ziyaret süresi', x => fDur(sn(x).dur)],
      ...S.CHANNELS.map(c => [c.label + ' payı', x => pct(S.ch(x, c.k))]),
      ['AI kaynaklı ziyaret (tahmini)', x => fmtNum(sn(x).aiVisits)],
      ['Kadın ziyaretçi payı', x => pct(sn(x).gender && sn(x).gender.f)],
      ['TR payı', x => trTxt(x)],
    ];
    return h('div', null,
      h('div', { className: 'card', style: { marginBottom: 16 } },
        h('div', { className: 'sw-toolbar' },
          h('strong', null, 'Karşılaştırılacak siteler'),
          h(MultiSelect, { label: 'site', options: D.domains.filter(x => Object.keys(x.m).length).map(x => x.d), selected: sel, onChange: s => setSel(s.slice(0, 10)), width: 260, maxDisplay: 1 }),
          h('button', { className: 'chip-btn', onClick: () => setSel([OWN, ...D.domains.filter(x => x.hedef).map(x => x.d)].slice(0, 10)) }, 'Hedef rakipler'),
          h('button', { className: 'chip-btn', onClick: () => setSel(S.nearest(D.domains.filter(x => x.yakin), 7)) }, 'Bize yakın trafikler'),
          h('button', { className: 'chip-btn', onClick: () => setSel([OWN, ...rows.filter(x => x.d !== OWN && V(x, mode, per) != null).sort((a, b) => Math.abs(V(a, mode, per) - V(S.own, mode, per)) - Math.abs(V(b, mode, per) - V(S.own, mode, per))).slice(0, 7).map(x => x.d)]) }, 'Filtredeki en yakın 7 site'),
          h('span', { className: 'txt-3', style: { fontSize: 12 } }, 'En fazla 10 site')
        ),
        h('div', { className: 'filter-chips', style: { marginTop: 10 } }, xs.map((x, i) => h('button', { key: x.d, className: 'filter-chip', onClick: () => setSel(sel.filter(d => d !== x.d)) },
          h('span', { className: 'sw-dot', style: { background: color(x, i) } }), x.d, h('span', { className: 'x' }, '×'))))
      ),
      xs.length < 2 && h(Insight, null, 'Karşılaştırma için en az iki site seçilebilir. Üstteki site seçiminden ya da hazır gruplardan ("Hedef rakipler", "Bize yakın trafikler") ekleme yapılabilir; Trafik & Sıralama tablosunda işaretlenen siteler de buraya taşınabilir.'),
      h('div', { className: 'grid grid-2', style: { marginBottom: 18 } },
        h('div', { className: 'card' },
          h('div', { className: 'card-header' }, h('h3', null, idx ? 'Ziyaret endeksi (ilk dönem = 100)' : 'Ziyaret'),
            h(IdxToggle, { idx, setIdx })),
          h(S.LineT, { height: 280, labels: P.map(p => S.pLabel(mode, p.k)), series, yFormat: idx ? (v => v == null ? '-' : Math.round(v).toString()) : fmtNum }),
          h(Source, null, SRC)
        ),
        card('Ülke sıralaması', 'düşük değer daha üst sıra',
          h('div', null, h(S.LineT, { height: 280, labels: P.map(p => S.pLabel(mode, p.k)), series: rankSeries, yFormat: v => v == null ? '-' : fRank(Math.round(v)) }), h(Source, null, 'Similarweb ülke sıralaması')),
          h('span', null, 'Similarweb ülke sıralaması, sitenin en çok trafik aldığı ülkedeki sırasını gösterir. Değer küçüldükçe site üst sıralara çıkar.')
        )
      ),
      h('div', { className: 'card flush' },
        h('div', { className: 'card-title-row' }, h('h3', null, 'Metrik karşılaştırması'), h('span', { className: 'hint' }, 'Etkileşim, kanal ve kitle değerleri: ' + SNAP.L + ' | site adına tıklandığında detay açılır')),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl tbl-compare' },
          h('thead', null, h('tr', null, h('th', null, 'Metrik'), xs.map((x, i) => h('th', { key: x.d, className: 'num' }, h('span', { className: 'sw-dot', style: { background: color(x, i) } }), h('button', { className: 'dom-btn', onClick: () => openDomain(x), title: 'Site detayını aç' }, x.d))))),
          h('tbody', null, metrics.map(([label, f]) => h('tr', { key: label }, h('td', { className: 'kw-cell' }, label), xs.map(x => h('td', { key: x.d, className: 'num' + (x.d === OWN ? ' cur' : '') }, f(x))))))
        ))
      )
    );
  }

  // =============== ORTAK: incelenen site + yan yana karşılaştırma ===============
  const CA = '#FF7B52', CB = '#4E79A7';   // incelenen site / karşılaştırılan site
  const nm = w => w.d === OWN ? 'Özdilekteyim' : w.d;
  const snapVis = w => V(w, 'm', META.snapMonth);
  const dot = c => h('span', { className: 'sw-dot', style: { background: c } });
  const ppS = (d, dg = 1) => (d > 0 ? '+' : d < 0 ? '-' : '') + Math.abs(d * 100).toFixed(dg) + ' puan';
  const siteOpts = () => D.domains.filter(w => w.s).map(w => ({ value: w.d, label: w.d, hint: fmtNum(snapVis(w)) }));
  const defaultVs = f => f !== OWN ? OWN : (S.nearest(D.domains.filter(w => w.hedef && w.s), 1)[1] || (D.domains.find(w => w.s && w.d !== OWN) || {}).d || '');
  const pairOf = (focus, vs) => { const fx = byD.get(focus) || S.own, vx = vs && vs !== fx.d ? (byD.get(vs) || null) : null; return { fx, vx, sites: vx ? [fx, vx] : [fx], marks: vx ? { [fx.d]: CA, [vx.d]: CB } : (fx.d === OWN ? {} : { [fx.d]: CA }) }; };
  const selCls = (w, fx, vx) => 'clickable' + (w.d === OWN ? ' own-row' : '') + ((vx && w === vx) || (w === fx && w.d !== OWN) ? ' sel-row' : '');

  function SiteBar({ focus, setFocus, vs, setVs, note }) {
    const opts = siteOpts();
    return h('div', { className: 'card site-bar' }, h('div', { className: 'sw-toolbar' },
      h('span', { className: 'sb-l' }, dot(CA), h('strong', null, 'İncelenen site')),
      h(S.SearchSelect, { value: focus, onChange: d => setFocus(d), options: opts, label: 'İncelenen site', placeholder: 'Site ara', unit: 'site', width: 230 }),
      focus !== OWN && !vs && h('button', { className: 'chip-btn', onClick: () => setFocus(OWN), title: 'İncelenen siteyi yeniden Özdilekteyim olarak ayarla' }, 'Özdilekteyim\'e dön'),
      vs ? [
        h('button', { key: 'sw', className: 'chip-btn sb-swap', onClick: () => setFocus(vs, focus), title: 'İki sitenin yerini değiştir', 'aria-label': 'İki sitenin yerini değiştir' }, '⇄'),
        h('span', { key: 'l', className: 'sb-l' }, dot(CB), h('strong', null, 'Karşılaştırılan site')),
        h(S.SearchSelect, { key: 's', value: vs, onChange: setVs, options: opts.filter(o => o.value !== focus), label: 'Karşılaştırılan site', placeholder: 'Site ara', unit: 'site', width: 230 }),
        h('button', { key: 'x', className: 'chip-btn', onClick: () => setVs('') }, '× Karşılaştırmayı kapat'),
      ] : h('button', { className: 'dm-btn primary', onClick: () => setVs(defaultVs(focus)), title: 'İkinci bir site seçilir; iki sitenin metrikleri yan yana gösterilir. Seçim diğer sekmelerde de korunur.' }, 'Karşılaştır'),
      note && h('span', { className: 'txt-3 sb-note' }, note)));
  }
  // İki site arasındaki fark metni (b sitesinin a sitesine göre)
  const diffTxt = (kind, a, b) => {
    if (a == null || b == null || !kind) return null;
    const sg = d => d > 0 ? '+' : d < 0 ? '-' : '';
    if (kind === 'pp' || kind === 'pp2') return ppS(b - a, kind === 'pp2' ? 2 : 1);
    if (kind === 'dec') return sg(b - a) + Math.abs(b - a).toFixed(2);
    if (kind === 'dur') return sg(b - a) + fDur(Math.abs(b - a));
    if (kind === 'x') return !a ? null : (b / a >= 10 ? (b / a).toFixed(0) : (b / a).toFixed(1)) + 'x';
    if (kind === 'rank') return a === b ? 'aynı sıra' : Math.abs(a - b).toLocaleString('tr-TR') + ' sıra ' + (b < a ? 'üstte' : 'altta');
    return null;
  };
  // KPI seti. Tek site: tek satır kart. İki site: yan yana iki panel + fark şeridi.
  // tanım: { label, get(w), fmt(v, w), kind, sub(w, ikili), chip(w), accent, solo (ikili görünümde gösterilmez), pick (karta tıklanınca iletilen anahtar) }
  function KpiSet({ defs, a, b, cols, onPick, pickTip }) {
    const one = (w, d, pair) => { const raw = d.get(w); return h(Kpi, Object.assign({ key: d.label, label: d.label, value: d.fmt ? d.fmt(raw, w) : raw, sub: d.sub ? d.sub(w, pair) : null, accent: !pair && d.accent }, !pair && d.chip ? d.chip(w) : {})); };
    if (!b) return h('div', { className: 'grid grid-kpi kpi-' + (cols || defs.length), style: { marginBottom: 14 } },
      defs.map(d => onPick && d.pick ? h('div', { key: d.label, className: 'kpi-wrap click', onClick: () => onPick(d), title: pickTip }, one(a, d)) : one(a, d)));
    const ds = defs.filter(d => !d.solo);
    const diffs = ds.map(d => [d.label, diffTxt(d.kind, d.get(a), d.get(b))]).filter(x => x[1]);
    return h('div', { style: { marginBottom: 14 } },
      h('div', { className: 'pair' }, [[a, CA], [b, CB]].map(([w, c]) => h('div', { key: w.d, className: 'pair-col' },
        h('div', { className: 'pair-head' }, dot(c), h('strong', null, w.d), w.d === OWN && h('span', { className: 'tag own-tag' }, 'Özdilekteyim'), h('span', { className: 'txt-3' }, fmtNum(snapVis(w)) + ' ziyaret / ' + SNAP.L)),
        w.s ? h('div', { className: 'grid grid-kpi kpi-pair' }, ds.map(d => one(w, d, true))) : h(EmptyState, { title: 'Bu ay için veri bulunmuyor' })))),
      diffs.length > 0 && h('div', { className: 'pair-diff' },
        h('span', { className: 'pd-l', title: 'Karşılaştırılan sitenin (' + b.d + ') değerinden incelenen sitenin (' + a.d + ') değeri çıkarılarak hesaplanır. Oranlarda yüzde puan, ziyaretlerde kat (x), sıralamada sıra farkı olarak verilir.' }, h('span', { className: 'q' }, 'Fark'), ' (', b.d, ' / ', a.d, ')'),
        diffs.map(([l, t]) => h('span', { key: l, className: 'tag' }, l + ': ', h('b', null, t)))));
  }
  const cardHead = (w, c, title, extra) => h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, title), h('span', { className: 'hint' }, c && dot(c), w.d), extra);

  // =============== 4. TRAFİK KAYNAKLARI ===============
  function KaynakTab({ rows, openDomain, focus, setFocus, vs, setVs }) {
    const { fx, vx, sites, marks } = pairOf(focus, vs);
    const withCh = rows.filter(x => x.s && x.s.ch && Object.keys(x.s.ch).length);
    const gch = (w, k) => k === 'social' ? S.social(w) : S.ch(w, k);
    const gpv = (w, k) => { const c = (w.sp || {}).ch; if (!c) return null; return k === 'social' ? (c.socialOrg == null && c.socialPaid == null ? null : (c.socialOrg || 0) + (c.socialPaid || 0)) : (c[k] == null ? null : c[k]); };
    const med = k => median(withCh.map(x => gch(x, k)));
    const pins = sites.filter(w => w.s && w.s.ch);
    const top = [...pins, ...withCh.filter(x => !pins.includes(x)).sort((a, b) => (snapVis(b) || 0) - (snapVis(a) || 0))];
    const lg = S.useOff(), tt = S.useTools();
    const stk = top.map(x => { const segs = S.CHANNELS.map(c => ({ k: c.k, label: c.label, color: c.color, v: S.ch(x, c.k) || 0 })); return { x, segs, total: segs.reduce((a, s) => a + s.v, 0) || 1, right: fmtNum(snapVis(x)) }; });
    const sort = useSort('v');
    const getters = { d: x => x.d, v: x => snapVis(x) };
    S.CHANNELS.forEach(c => { getters[c.k] = x => S.ch(x, c.k); });
    const hcols = { v: 'v' }; S.CHANNELS.forEach(c => { hcols[c.k] = 'pay'; });
    const hm = S.makeHeat(tt.heat, withCh, getters, hcols);
    const shown = sort.apply(tt.pick(withCh), getters);
    const kp = [['Organik arama', 'organic'], ['Direct', 'direct'], ['Ücretli arama', 'paid'], ['Sosyal (toplam)', 'social'], ['Display', 'display'], ['Referral', 'referral']];
    const defs = kp.map(([l, k], i) => ({ label: l + ' payı', get: w => gch(w, k), fmt: v => pct(v), kind: 'pp', accent: i === 0, pick: k === 'social' ? 'socialOrg' : k,
      sub: (w, pair) => { const t = 'set medyanı ' + pct(med(k)); return pair ? t : vsPrev(t); }, chip: w => chipPP(gch(w, k), gpv(w, k)) }));
    const tblRef = React.useRef(null);
    const pick = d => { sort.set({ key: d.pick, dir: -1 }); if (tblRef.current) tblRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const o = S.ch(fx, 'organic'), mo = med('organic'), p = S.ch(fx, 'paid'), mp = med('paid');
    const gaps = S.CHANNELS.map(c => ({ c, d: S.ch(fx, c.k) == null || med(c.k) == null ? null : S.ch(fx, c.k) - med(c.k) })).filter(g => g.d != null).sort((a, b) => b.d - a.d);
    const gUp = gaps[0], gDn = gaps[gaps.length - 1];
    const dif = vx ? S.CHANNELS.map(c => ({ c, a: S.ch(fx, c.k), b: S.ch(vx, c.k) })).filter(g => g.a != null && g.b != null).sort((m, n) => Math.abs(n.b - n.a) - Math.abs(m.b - m.a)) : [];
    return h('div', null,
      h(SiteBar, { focus, setFocus, vs, setVs, note: 'Set medyanı: filtrelerle seçili ' + withCh.length + ' site / ' + SNAP.L }),
      h(KpiSet, { defs, a: fx, b: vx, onPick: pick, pickTip: 'Kanal payları tablosunu bu kanala göre sırala' }),
      o != null && mo != null && h(Insight, null,
        SNAP.L, ' görünümünde ', nm(fx), ' trafiğinin ', h(B, null, pct(o)), ' kadarı organik aramadan gelirken seçili setin medyanı ', h(B, null, pct(mo)), ' seviyesindedir.',
        p != null && mp != null && [' Ücretli arama payı ', h(B, { key: 'p' }, pct(p)), ' ile set medyanının (', pct(mp), ') ', p > mp ? 'üzerinde' : 'altında', ' yer almaktadır.']
      ),
      gUp && gDn && gUp.d > 0.005 && gDn.d < -0.005 && h(Insight, null,
        nm(fx), ' kanal dağılımında set medyanının en çok üzerinde kalan kanal ', h(B, null, gUp.c.label), ' (', h(B, null, ppS(gUp.d)), '), en çok altında kalan kanal ', h(B, null, gDn.c.label), ' (', h(B, null, ppS(gDn.d)), ') olmuştur.'
      ),
      dif.length > 1 && h(Insight, null,
        nm(fx), ' ile ', nm(vx), ' arasındaki en belirgin fark ', h(B, null, dif[0].c.label), ' kanalında görülmektedir (', pct(dif[0].a), ' / ', pct(dif[0].b), '); ikinci sırada ', h(B, null, dif[1].c.label), ' yer almaktadır (', pct(dif[1].a), ' / ', pct(dif[1].b), ').'
      ),
      card('Kanal dağılımı', (stk.length) + ' site, ziyarete göre sıralı / ' + SNAP.L,
        h('div', null, h(Legend, { items: S.CHANNELS, off: lg.off, onToggle: lg.toggle }),
          h('div', { className: 'lg-hint' }, 'Göstergedeki bir kanala tıklandığında o kanal grafikten çıkarılır; kalan kanallar yeniden ölçeklenir. Liste kaydırılabilir; incelenen site (ve varsa karşılaştırılan site) üstte sabit kalır.'),
          h(StackedBars, { rows: stk, onOpen: openDomain, hidden: lg.off, scroll: true, pin: pins.map(w => w.d), marks }), h(Source, null, 'Similarweb trafik kaynakları / ' + SNAP.L + ' görünümü. Sağdaki değer: ' + META.monthLabels[META.snapMonth] + ' ziyareti.')),
        h('span', null, 'Her çubuk bir sitenin trafiğinin kanallara dağılımını gösterir. Kanal payları Similarweb tahminidir ve her ay güncellenen görünüme aittir. Göstergeden kanal gizlendiğinde çubuklar, kalan kanalların toplam payı en yüksek olan siteye göre ölçeklenir.'),
        { style: { margin: '14px 0 18px' } }
      ),
      h('div', { className: 'card flush sm-anchor', ref: tblRef },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'Kanal payları tablosu'), h('span', { className: 'hint' }, shown.length + ' site / ' + SNAP.L), h(S.Tools, { t: tt })),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Ada tıklandığında site detayı açılır.' }),
            h(Th, { sort, k: 'v', num: true, label: 'Ziyaret', tip: META.monthLabels[META.snapMonth] + ' toplam ziyaret.' }),
            S.CHANNELS.map(c => h(Th, { key: c.k, sort, k: c.k, num: true, label: c.label, tip: c.label + ' kanalından gelen trafiğin toplam içindeki payı / ' + SNAP.L + '.' }))
          )),
          h('tbody', null, shown.map(x => h('tr', { key: x.d, className: selCls(x, fx, vx), onClick: () => openDomain(x) },
            h('td', null, h(DomainName, { x, onOpen: openDomain })),
            h('td', { className: 'num', style: hm('v', x) }, fmtNum(snapVis(x))),
            S.CHANNELS.map(c => h('td', { key: c.k, className: 'num', style: hm(c.k, x) }, pct(S.ch(x, c.k))))
          )), !shown.length && S.noRow(S.CHANNELS.length + 2))
        )),
        h('div', { className: 'card-body' }, missNote(rows, withCh, 'kanal dağılımında'))
      )
    );
  }

  // =============== 5. ETKİLEŞİM ===============
  const AXES = [
    { k: 'ppv', label: 'Sayfa / ziyaret', get: x => x.s.ppv, fmt: v => v.toFixed(2), tick: v => v.toFixed(1) },
    { k: 'dur', label: 'Ort. ziyaret süresi (dk:sn)', short: 'Ort. süre', get: x => x.s.dur, fmt: fDur, tick: fDur },
    { k: 'bn', label: 'Bounce Rate', get: x => x.s.bounce, fmt: v => pct(v), tick: v => pct(v, 0) },
    { k: 'org', label: 'Organik arama payı', get: x => S.ch(x, 'organic'), fmt: v => pct(v), tick: v => pct(v, 0) },
    { k: 'dir', label: 'Direct payı', get: x => S.ch(x, 'direct'), fmt: v => pct(v), tick: v => pct(v, 0) },
    { k: 'paid', label: 'Ücretli arama payı', get: x => S.ch(x, 'paid'), fmt: v => pct(v), tick: v => pct(v, 0) },
    { k: 'ai', label: 'AI trafik payı', get: x => S.ch(x, 'ai'), fmt: v => pct(v, 2), tick: v => pct(v, 1) },
  ];
  function Scatter({ pts, onOpen, ax, ay, marks }) {
    const W = 1100, H = 400, pad = { l: 58, r: 24, t: 16, b: 42 };
    const q = (arr, f) => { const a = [...arr].sort((m, n) => m - n); return a[Math.min(a.length - 1, Math.floor(a.length * f))] || 0; };
    // uç değerler ekseni sıkıştırmasın: eksen 97. yüzdelikte sınırlanır, taşan noktalar kenarda gösterilir
    const xmax = (q(pts.map(p => p.x), .97) || Math.max(...pts.map(p => p.x), 0.0001)) * 1.1, ymax = (q(pts.map(p => p.y), .97) || Math.max(...pts.map(p => p.y), 0.0001)) * 1.1;
    const vmax = Math.max(...pts.map(p => p.v || 0), 1);
    const X = v => pad.l + Math.min(v, xmax) / xmax * (W - pad.l - pad.r), Y = v => H - pad.b - Math.min(v, ymax) / ymax * (H - pad.t - pad.b);
    const R = v => 3 + Math.sqrt((v || 0) / vmax) * 26;
    const ticks = n => Array.from({ length: 5 }, (_, i) => n * i / 4);
    const mx = median(pts.map(p => p.x)), my = median(pts.map(p => p.y));
    const mk = marks || {}, isHl = p => p.x0.d === OWN || mk[p.x0.d];
    const tipL = p => [{ label: ax.short || ax.label, value: ax.fmt(p.x) }, { label: ay.short || ay.label, value: ay.fmt(p.y) }, ...(ax.k !== 'bn' && ay.k !== 'bn' ? [{ label: 'Bounce Rate', value: pct(p.x0.s.bounce) }] : []), { label: 'Ziyaret', value: fmtNum(p.v) }];
    return h('div', { className: 'sw-scroll' }, h('svg', { viewBox: `0 0 ${W} ${H}`, style: { width: '100%', minWidth: 560, height: 'auto', display: 'block' } },
      ticks(ymax).map((t, i) => h('g', { key: 'y' + i }, h('line', { x1: pad.l, x2: W - pad.r, y1: Y(t), y2: Y(t), stroke: 'var(--line)', strokeDasharray: i ? '2 3' : '' }), h('text', { x: pad.l - 6, y: Y(t) + 3, fontSize: 11, fill: 'var(--ink-3)', textAnchor: 'end' }, ay.tick(t)))),
      ticks(xmax).map((t, i) => h('text', { key: 'x' + i, x: X(t), y: H - pad.b + 16, fontSize: 11, fill: 'var(--ink-3)', textAnchor: 'middle' }, ax.tick(t))),
      h('text', { x: (W + pad.l) / 2, y: H - 4, fontSize: 11, fill: 'var(--ink-2)', textAnchor: 'middle' }, ax.label),
      h('text', { x: 12, y: H / 2, fontSize: 11, fill: 'var(--ink-2)', textAnchor: 'middle', transform: `rotate(-90 12 ${H / 2})` }, ay.label),
      mx != null && pts.length > 4 && h('g', { key: 'mx' }, h('line', { x1: X(mx), x2: X(mx), y1: pad.t, y2: H - pad.b, stroke: 'var(--ink-3)', strokeDasharray: '5 4', opacity: .6 }), h('text', { x: X(mx) + 5, y: pad.t + 10, fontSize: 10.5, fill: 'var(--ink-3)' }, 'medyan ' + ax.fmt(mx))),
      my != null && pts.length > 4 && h('g', { key: 'my' }, h('line', { x1: pad.l, x2: W - pad.r, y1: Y(my), y2: Y(my), stroke: 'var(--ink-3)', strokeDasharray: '5 4', opacity: .6 }), h('text', { x: W - pad.r - 4, y: Y(my) - 5, fontSize: 10.5, fill: 'var(--ink-3)', textAnchor: 'end' }, 'medyan ' + ay.fmt(my))),
      [...pts].sort((a, b) => (isHl(a) ? 1 : 0) - (isHl(b) ? 1 : 0) || (b.v || 0) - (a.v || 0)).map(p => h('circle', Object.assign({
        key: p.x0.d, cx: X(p.x), cy: Y(p.y), r: R(p.v),
        fill: mk[p.x0.d] || (p.x0.d === OWN ? 'var(--coral)' : p.x0.hedef ? '#4E79A7' : 'var(--ink-3)'), fillOpacity: isHl(p) ? .95 : p.x0.hedef ? .7 : .28,
        stroke: mk[p.x0.d] ? 'var(--ink)' : p.x0.d === OWN ? 'var(--coral-deep)' : 'var(--bg-card)', strokeWidth: mk[p.x0.d] ? 2.5 : 1.5, style: { cursor: 'pointer' }, onClick: () => onOpen(p.x0),
      }, tipProps(p.x0.d, tipL(p))))),
      pts.filter(isHl).map(p => { const cx = X(p.x), left = cx > W - 190; return h('text', { key: 'l' + p.x0.d, x: cx + (left ? -1 : 1) * (R(p.v) + 5), y: Y(p.y) + 4, fontSize: 12, fontWeight: 700, fill: 'var(--ink)', textAnchor: left ? 'end' : 'start', pointerEvents: 'none', style: { paintOrder: 'stroke', stroke: 'var(--bg-card)', strokeWidth: 3.5, strokeLinejoin: 'round' } }, nm(p.x0)); })
    ));
  }
  function EtkilesimTab({ rows, openDomain, focus, setFocus, vs, setVs }) {
    const { fx, vx, sites, marks } = pairOf(focus, vs);
    const ws = rows.filter(x => x.s && x.s.ppv != null && x.s.dur != null);
    const sn = w => w.s || {}, sp = w => w.sp || {};
    const mb = median(ws.map(x => x.s.bounce)), mp = median(ws.map(x => x.s.ppv)), md = median(ws.map(x => x.s.dur));
    const sort = useSort('v');
    const getters = { d: x => x.d, v: x => snapVis(x), bn: x => x.s.bounce, ppv: x => x.s.ppv, dur: x => x.s.dur, cat: x => x.cat };
    const lg = S.useOff(), tt = S.useTools();
    const [axk, setAxk] = React.useState('ppv'), [ayk, setAyk] = React.useState('dur');
    const ax = AXES.find(a => a.k === axk) || AXES[0], ay = AXES.find(a => a.k === ayk) || AXES[1];
    const grp = x => x.d === OWN ? 'own' : x.hedef ? 'hedef' : 'diger';
    const base = [...ws, ...sites.filter(w => !ws.includes(w) && w.s && w.s.ppv != null)];   // filtre dışında kalsa da incelenen siteler grafikte yer alır
    const pts = base.filter(x => marks[x.d] || !lg.off.has(grp(x))).map(x => ({ x0: x, x: ax.get(x), y: ay.get(x), v: snapVis(x) })).filter(p => p.x != null && p.y != null);
    const hm = S.makeHeat(tt.heat, ws, getters, { v: 'v', bn: 'pay', ppv: 'n', dur: 'sure' });
    const shown = sort.apply(tt.pick(ws), getters);
    const rankOf = (w, f, asc) => { const v = f(w); if (v == null) return null; return 1 + ws.filter(o => o !== w && f(o) != null && (asc ? f(o) < v : f(o) > v)).length; };
    const den = w => ws.length + (ws.includes(w) ? 0 : 1);
    const defs = [
      { label: 'Bounce Rate', get: w => sn(w).bounce, fmt: v => pct(v), kind: 'pp', accent: true, sub: (w, pair) => { const t = 'set medyanı ' + pct(mb); return pair ? t : vsPrev(t); }, chip: w => chipPP(sn(w).bounce, sp(w).bounce) },
      { label: 'Sayfa / ziyaret', get: w => sn(w).ppv, fmt: v => v == null ? '-' : v.toFixed(2), kind: 'dec', sub: (w, pair) => { const t = 'set medyanı ' + (mp == null ? '-' : mp.toFixed(2)); return pair ? t : vsPrev(t); }, chip: w => chipNum(sn(w).ppv, sp(w).ppv, d => d.toFixed(2)) },
      { label: 'Ort. ziyaret süresi', get: w => sn(w).dur, fmt: fDur, kind: 'dur', sub: (w, pair) => { const t = 'set medyanı ' + fDur(md); return pair ? t : vsPrev(t); }, chip: w => chipNum(sn(w).dur, sp(w).dur, fDur) },
      { label: 'Sayfa / ziyaret sırası', get: w => rankOf(w, o => sn(o).ppv), fmt: (v, w) => v == null ? '-' : v + ' / ' + den(w), kind: 'rank', sub: () => 'seçili sette, yüksekten düşüğe' },
      { label: 'Bounce Rate sırası', get: w => rankOf(w, o => sn(o).bounce, true), fmt: (v, w) => v == null ? '-' : v + ' / ' + den(w), kind: 'rank', sub: () => 'seçili sette, düşükten yükseğe' },
    ];
    const so = sn(fx), rP = rankOf(fx, o => sn(o).ppv);
    const axOpts = AXES.map(a => ({ value: a.k, label: a.label }));
    return h('div', null,
      h(SiteBar, { focus, setFocus, vs, setVs, note: 'Set medyanı: filtrelerle seçili ' + ws.length + ' site / ' + SNAP.L }),
      h(KpiSet, { defs, a: fx, b: vx }),
      so.ppv != null && mp != null && h(Insight, null,
        SNAP.L, ' görünümünde ', nm(fx), ' ziyaret başına ', h(B, null, so.ppv.toFixed(2)), ' sayfa görüntülenirken seçili setin medyanı ', h(B, null, mp.toFixed(2)), ' seviyesindedir; Bounce Rate ', h(B, null, pct(so.bounce)), ' (set medyanı ', pct(mb), ') olarak ölçülmüştür.'
      ),
      so.dur != null && md != null && h(Insight, null,
        'Ortalama ziyaret süresi ', h(B, null, fDur(so.dur)), ' ile set medyanının (', fDur(md), ') ', so.dur >= md ? 'üzerinde' : 'altında', ' yer almaktadır',
        rP != null ? ['; sayfa / ziyaret sıralamasında ', nm(fx), ' ', h(B, { key: 'r' }, den(fx) + ' site içinde ' + rP + '. sırada'), ' bulunmaktadır.'] : '.'
      ),
      card('Etkileşim haritası', 'daire büyüklüğü: ' + META.monthLabels[META.snapMonth] + ' ziyareti',
        h('div', null,
          h('div', { className: 'sw-toolbar ax-bar' },
            h('span', { className: 'txt-3' }, 'Yatay eksen'), h(S.SearchSelect, { value: axk, onChange: setAxk, options: axOpts, label: 'Yatay eksen', unit: 'metrik', width: 210 }),
            h('span', { className: 'txt-3' }, 'Dikey eksen'), h(S.SearchSelect, { value: ayk, onChange: setAyk, options: axOpts, label: 'Dikey eksen', unit: 'metrik', width: 230 })),
          h(Legend, { items: [{ key: 'own', label: 'Özdilekteyim', color: 'var(--coral)' }, { key: 'hedef', label: 'Hedef rakip', color: '#4E79A7' }, { key: 'diger', label: 'Diğer siteler', color: 'var(--ink-3)' }], off: lg.off, onToggle: lg.toggle }),
          h('div', { className: 'lg-hint' }, 'Eksenlerdeki metrik üstteki seçimlerle değiştirilebilir. Göstergedeki bir gruba tıklandığında o grup grafikten çıkarılır ve eksenler kalan sitelere göre yeniden ölçeklenir. Bir daireye tıklandığında site detayı açılır.'),
          pts.length ? h(Scatter, { pts, onOpen: openDomain, ax, ay, marks }) : h('div', { className: 'lg-empty', style: { height: 220 } }, 'Tüm gruplar gizlendi. Göstergeden bir grup seçilebilir.'),
          h(Source, null, 'Similarweb etkileşim ve kanal metrikleri / ' + SNAP.L)),
        h('span', null, 'Her daire bir sitedir; eksenlerdeki metrikler seçilebilir. Kesikli çizgiler grafikteki sitelerin medyanını gösterir ve grafiği dört bölgeye ayırır. Eksenler 97. yüzdelikte sınırlanmıştır; bu sınırı aşan siteler grafiğin kenarında gösterilir, gerçek değerleri balonda yer alır. İncelenen ve karşılaştırılan siteler adlarıyla işaretlenir.'),
        { style: { margin: '14px 0 18px' } }
      ),
      h('div', { className: 'card flush' },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'Etkileşim metrikleri'), h('span', { className: 'hint' }, shown.length + ' site / ' + SNAP.L), h(S.Tools, { t: tt })),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Ada tıklandığında site detayı açılır.' }), h(Th, { sort, k: 'cat', label: 'Kategori', tip: 'Takip dosyasındaki kategori etiketi.' }),
            h(Th, { sort, k: 'v', num: true, label: 'Ziyaret', tip: META.monthLabels[META.snapMonth] + ' toplam ziyaret.' }),
            h(Th, { sort, k: 'bn', asc: true, num: true, label: 'Bounce Rate', tip: 'Tek sayfa görüntüleyip ayrılan ziyaretlerin oranı / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'ppv', num: true, label: 'Sayfa / ziyaret', tip: 'Ziyaret başına görüntülenen ortalama sayfa sayısı / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'dur', num: true, label: 'Ort. süre', tip: 'Ortalama ziyaret süresi (dk:sn) / ' + SNAP.L + '.' })
          )),
          h('tbody', null, shown.map(x => h('tr', { key: x.d, className: selCls(x, fx, vx), onClick: () => openDomain(x) },
            h('td', null, h(DomainName, { x, onOpen: openDomain })), h('td', { className: 'cat-cell' }, x.cat),
            h('td', { className: 'num', style: hm('v', x) }, fmtNum(snapVis(x))),
            h('td', { className: 'num', style: hm('bn', x) }, pct(x.s.bounce)), h('td', { className: 'num', style: hm('ppv', x) }, x.s.ppv.toFixed(2)), h('td', { className: 'num', style: hm('dur', x) }, fDur(x.s.dur))
          )), !shown.length && S.noRow(6))
        )),
        h('div', { className: 'card-body' }, missNote(rows, ws, 'etkileşim metriklerinde'))
      )
    );
  }

  // =============== 6. AI TRAFİĞİ ===============
  function AiTab({ rows, openDomain, focus, setFocus, vs, setVs }) {
    const { fx, vx, sites, marks } = pairOf(focus, vs);
    const sn = w => w.s || {}, ai = w => S.ch(w, 'ai');
    const ws = rows.filter(x => x.s && ai(x) != null);
    const medAi = median(ws.map(ai));
    const totAi = ws.reduce((a, x) => a + (x.s.aiVisits || 0), 0);
    const big = ws.filter(x => (snapVis(x) || 0) >= 100000 || x.d === OWN);
    const byAi = [...big].sort((a, b) => ai(b) - ai(a));
    const top = byAi.slice(0, 15);
    [S.own, ...sites].forEach(w => { if (!top.includes(w) && ai(w) != null) top.push(w); });
    const maxAi = Math.max(...top.map(ai), 0.0001);
    const mixOf = w => { const mix = Object.entries(sn(w).aiMix || {}).map(([k, v]) => ({ label: S.AI_NAMES[k] || k, value: v, color: S.AI_COLORS[k] || '#888' }));
      const sum = mix.reduce((a, m) => a + m.value, 0); if (mix.length && sum < 99.5) mix.push({ label: 'Diğer asistanlar', value: 100 - sum, color: '#B8B8B8' }); return mix; };
    const topAsst = w => { const m = mixOf(w).filter(x => x.label !== 'Diğer asistanlar').sort((a, b) => b.value - a.value)[0]; return m ? m.label : null; };
    const rankOf = w => ai(w) == null ? null : 1 + big.filter(o => o !== w && ai(o) > ai(w)).length;
    const den = w => big.length + (big.includes(w) ? 0 : 1);
    const sort = useSort('ai');
    const getters = { d: x => x.d, v: x => snapVis(x), ai, av: x => x.s.aiVisits };
    Object.keys(S.AI_NAMES).forEach(k => { getters[k] = x => (x.s.aiMix || {})[k]; });
    const tt = S.useTools();
    const hcols = { v: 'v', ai: 'pay', av: 'n' }; Object.keys(S.AI_NAMES).forEach(k => { hcols[k] = 'pay'; });
    const hm = S.makeHeat(tt.heat, ws, getters, hcols);
    const shown = sort.apply(tt.pick(ws), getters);
    const defs = [
      { label: 'AI trafik payı', get: ai, fmt: v => pct(v, 2), kind: 'pp2', accent: true, sub: (w, pair) => { const t = 'set medyanı ' + pct(medAi, 2); return pair ? t : vsPrev(t); }, chip: w => chipPP(ai(w), ((w.sp || {}).ch || {}).ai, 2) },
      { label: 'AI kaynaklı ziyaret', get: w => sn(w).aiVisits, fmt: v => fmtNum(v), kind: 'x', sub: (w, pair) => pair ? 'tahmini / ' + SNAP.L : vsPrev('tahmini / ' + SNAP.L), chip: w => chipPct(sn(w).aiVisits, (w.sp || {}).aiVisits) },
      { label: 'Setteki sıra', get: rankOf, fmt: (v, w) => v == null ? '-' : v + ' / ' + den(w), kind: 'rank', sub: () => 'AI payına göre, 100K+ ziyaret' },
      { label: 'Set toplam AI ziyareti', solo: true, get: () => totAi, fmt: v => fmtNum(v), sub: () => ws.length + ' site / ' + SNAP.L },
      { label: 'En yüksek paylı asistan', get: topAsst, fmt: v => v || '-', sub: w => nm(w) + ' AI trafiğinde' },
    ];
    const top5 = [...ws].sort((a, b) => (b.s.aiVisits || 0) - (a.s.aiVisits || 0)).slice(0, 5);
    const top5Share = totAi ? top5.reduce((a, x) => a + (x.s.aiVisits || 0), 0) / totAi : null;
    return h('div', null,
      h(SiteBar, { focus, setFocus, vs, setVs, note: 'Set medyanı: filtrelerle seçili ' + ws.length + ' site / ' + SNAP.L }),
      h(KpiSet, { defs, a: fx, b: vx }),
      ai(fx) != null && h(Insight, null,
        SNAP.L, ' görünümünde ', nm(fx), ' trafiğinin ', h(B, null, pct(ai(fx), 2)), ' kadarı AI asistanlarından gelmektedir (tahmini ', h(B, null, fmtNum(sn(fx).aiVisits)), ' ziyaret); seçili setin medyanı ', h(B, null, pct(medAi, 2)), ' seviyesindedir.'
      ),
      byAi.length > 2 && top5Share != null && h(Insight, null,
        '100K+ ziyaretli siteler içinde AI payı en yüksek site ', h(B, null, byAi[0].d), ' (', pct(ai(byAi[0]), 2), ') olmuştur. Seçili setteki tahmini AI ziyaretlerinin ', h(B, null, pct(top5Share, 0)), ' kadarı ziyaret hacmi en yüksek 5 sitede toplanmaktadır (', top5.map(x => x.d).join(', '), ').'
      ),
      h('div', { className: 'grid grid-main', style: { margin: '14px 0 18px' } },
        card('AI trafik payı en yüksek siteler', '100K+ ziyaretli siteler / ' + SNAP.L,
          h('div', null,
            h('div', { className: 'rank-list' }, top.map(x => h('div', Object.assign({ key: x.d, className: 'rank-row' + (x.d === OWN ? ' own' : '') + (marks[x.d] ? ' mark' : '') }, tipProps(x.d, [{ label: 'AI payı', value: pct(ai(x), 2) }, { label: 'AI ziyareti (tahmini)', value: fmtNum(x.s.aiVisits) }])),
              h('div', { className: 'rank-label' }, marks[x.d] && dot(marks[x.d]), h(DomainName, { x, onOpen: openDomain, link: false })),
              h(Bar, { v: ai(x), max: maxAi, color: marks[x.d] || (x.d === OWN ? 'var(--coral)' : 'var(--teal-soft)') }),
              h('div', { className: 'rank-val num' }, pct(ai(x), 2))))),
            h(Source, null, 'Similarweb AI trafik tahmini / ' + SNAP.L)),
          h('span', null, 'ChatGPT, Gemini, Perplexity, Claude ve Copilot gibi AI asistanlarından gelen ziyaretlerin toplam trafik içindeki payı. Değerler Similarweb tahminidir; küçük hacimlerde yön gösterici olarak değerlendirilebilir. İncelenen ve karşılaştırılan siteler ilk 15 içinde yer almasa da listenin sonuna eklenir.')
        ),
        card('Asistan dağılımı', SNAP.L,
          h('div', { className: 'donut-pair' + (vx ? ' two' : '') }, sites.map((w, i) => { const mix = mixOf(w); return h('div', { key: w.d, className: 'donut-wrap' },
            h('div', { className: 'pair-head' }, dot(i ? CB : CA), h('strong', null, w.d)),
            mix.length ? [h(Donut, { key: 'd', data: mix, size: vx ? 140 : 190 }), h(Legend, { key: 'l', items: mix.map(m => ({ label: m.label + ' %' + m.value.toFixed(1), color: m.color })) })]
              : h(EmptyState, { title: 'Asistan dağılımı bulunmuyor' })); })),
          h('span', null, 'Sitenin AI asistanlarından aldığı trafiğin asistanlara dağılımı. Kaynakta ayrıştırılmayan bölüm "Diğer asistanlar" olarak gösterilir.'))
      ),
      h('div', { className: 'card flush' },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'AI trafiği tablosu'), h('span', { className: 'hint' }, shown.length + ' site / ' + SNAP.L), h(S.Tools, { t: tt })),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Ada tıklandığında site detayı açılır.' }),
            h(Th, { sort, k: 'v', num: true, label: 'Ziyaret', tip: META.monthLabels[META.snapMonth] + ' toplam ziyaret.' }),
            h(Th, { sort, k: 'ai', num: true, label: 'AI payı', tip: 'AI asistanlarından gelen trafiğin toplam içindeki payı / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'av', num: true, label: 'AI ziyareti', tip: 'AI asistanlarından gelen tahmini ziyaret / ' + SNAP.L + '.' }),
            Object.entries(S.AI_NAMES).map(([k, l]) => h(Th, { key: k, sort, k, num: true, label: l, tip: l + ' asistanının sitenin AI trafiği içindeki payı / ' + SNAP.L + '.' }))
          )),
          h('tbody', null, shown.map(x => h('tr', { key: x.d, className: selCls(x, fx, vx), onClick: () => openDomain(x) },
            h('td', null, h(DomainName, { x, onOpen: openDomain })),
            h('td', { className: 'num', style: hm('v', x) }, fmtNum(snapVis(x))),
            h('td', { className: 'num', style: hm('ai', x) }, pct(ai(x), 2)),
            h('td', { className: 'num', style: hm('av', x) }, fmtNum(x.s.aiVisits)),
            Object.keys(S.AI_NAMES).map(k => h('td', { key: k, className: 'num', style: hm(k, x) }, (x.s.aiMix || {})[k] == null ? '-' : '%' + x.s.aiMix[k].toFixed(1)))
          )), !shown.length && S.noRow(Object.keys(S.AI_NAMES).length + 4))
        )),
        h('div', { className: 'card-body' }, missNote(rows, ws, 'AI trafiğinde'))
      )
    );
  }

  // =============== 7. KİTLE ===============
  function KitleTab({ rows, openDomain, focus, setFocus, vs, setVs }) {
    const { fx, vx, sites } = pairOf(focus, vs);
    const col = i => i ? CB : CA;
    const ws = rows.filter(x => x.s && x.s.gender);
    const gen = w => (w.s || {}).gender || null;
    const ages = ((S.own.s && S.own.s.age) || (ws[0] && ws[0].s.age) || []).map(a => a.a);
    const ageOf = (w, a) => { const g = ((w.s && w.s.age) || []).find(v => v.a === a); return g ? g.s : null; };
    const medAge = ages.map(a => median(ws.map(w => ageOf(w, a))));
    const medF = median(ws.map(w => w.s.gender.f));
    const amax = Math.max(...sites.flatMap(w => ages.map(a => ageOf(w, a) || 0)), ...(vx ? [] : medAge.filter(v => v != null)), 0.01);
    const dom = w => { const a = [...((w.s && w.s.age) || [])].sort((p, q) => q.s - p.s)[0]; return a ? a.a : null; };
    const sort = useSort('v');
    const getters = { d: w => w.d, v: w => snapVis(w), f: w => w.s.gender.f, m: w => w.s.gender.m, age: w => dom(w), tr: w => w.tr };
    const tt = S.useTools();
    const hm = S.makeHeat(tt.heat, ws, getters, { v: 'v', f: 'pay', m: 'pay', tr: 'pay' });
    const shown = sort.apply(tt.pick(ws), getters);
    const geoOf = w => (w.s && w.s.geo) || [];
    const countries = Array.from(new Set(sites.flatMap(w => geoOf(w).map(g => g.c))));
    const gs = (w, c) => { const g = geoOf(w).find(v => v.c === c); return g ? g.s : null; };
    const ageGap = ages.map((a, i) => ({ a, d: ageOf(fx, a) == null || medAge[i] == null ? null : ageOf(fx, a) - medAge[i] })).filter(g => g.d != null).sort((p, q) => Math.abs(q.d) - Math.abs(p.d))[0];
    const ageDif = vx ? ages.map(a => ({ a, x: ageOf(fx, a), y: ageOf(vx, a) })).filter(g => g.x != null && g.y != null).sort((p, q) => Math.abs(q.y - q.x) - Math.abs(p.y - p.x))[0] : null;
    const hasAge = sites.some(w => ((w.s && w.s.age) || []).length);
    return h('div', null,
      h(SiteBar, { focus, setFocus, vs, setVs, note: 'Set medyanı: filtrelerle seçili ' + ws.length + ' site / ' + SNAP.L }),
      gen(fx) && h(Insight, null,
        SNAP.L, ' görünümünde ', nm(fx), ' ziyaretçilerinin ', h(B, null, pct(gen(fx).f)), ' kadarının kadın, ', h(B, null, pct(gen(fx).m)), ' kadarının erkek olduğu tahmin edilmektedir; seçili setin medyan kadın payı ', h(B, null, pct(medF)), ' seviyesindedir.',
        dom(fx) && [' En yüksek paya sahip yaş grubu ', h(B, { key: 'a' }, dom(fx)), ' (', pct(ageOf(fx, dom(fx))), ') olmuştur.'],
        ageGap && Math.abs(ageGap.d) > 0.005 && [' Set medyanına göre en belirgin fark ', h(B, { key: 'g' }, ageGap.a), ' grubunda görülmektedir (', ppS(ageGap.d), ').']
      ),
      vx && gen(fx) && gen(vx) && h(Insight, null,
        nm(vx), ' ile karşılaştırıldığında kadın ziyaretçi payı farkı ', h(B, null, ppS(gen(vx).f - gen(fx).f)), ' düzeyindedir (', pct(gen(fx).f), ' / ', pct(gen(vx).f), ').',
        ageDif && [' Yaş dağılımında en belirgin fark ', h(B, { key: 'a' }, ageDif.a), ' grubunda görülmektedir (', pct(ageDif.x), ' / ', pct(ageDif.y), ').']
      ),
      h('div', { className: 'grid grid-3', style: { margin: '14px 0 18px' } },
        card('Cinsiyet dağılımı', vx ? 'iki site' : fx.d,
          h('div', null,
            sites.map((w, i) => h('div', { key: w.d, className: 'gen-row' },
              h('div', { className: 'pair-head' }, dot(col(i)), h('strong', null, w.d)),
              gen(w) ? h('div', { className: 'stk-bar tall' },
                h('div', Object.assign({ className: 'stk-seg', style: { width: gen(w).f * 100 + '%', background: '#E85F36' } }, tipProps(w.d, [{ label: 'Kadın', value: pct(gen(w).f) }])), 'Kadın ' + pct(gen(w).f, 0)),
                h('div', Object.assign({ className: 'stk-seg', style: { width: gen(w).m * 100 + '%', background: '#10332F' } }, tipProps(w.d, [{ label: 'Erkek', value: pct(gen(w).m) }])), 'Erkek ' + pct(gen(w).m, 0)))
                : h('div', { className: 'txt-3', style: { fontSize: 13 } }, 'Bu site için kitle tahmini bulunmuyor.'))),
            h('div', { className: 'sw-note', style: { marginTop: 12 } }, 'Seçili set medyanı: kadın ', pct(medF), ' / erkek ', pct(medF == null ? null : 1 - medF)),
            h(Source, null, 'Similarweb kitle tahmini / ' + SNAP.L))),
        card('Yaş dağılımı', vx ? 'iki site' : 'site ve set medyanı',
          hasAge ? h('div', null,
            h(Legend, { items: vx ? sites.map((w, i) => ({ label: w.d, color: col(i) })) : [{ label: fx.d, color: CA }, { label: 'Set medyanı', color: 'var(--ink-3)' }] }),
            h('div', { className: 'age-list' }, ages.map((a, i) => h('div', Object.assign({ key: a, className: 'age-row' + (vx ? ' two' : '') }, tipProps(a + ' yaş', [...sites.map((w, j) => ({ label: w.d, value: pct(ageOf(w, a)), color: col(j) })), { label: 'Set medyanı', value: pct(medAge[i]), color: '#8A8A8A' }])),
              h('div', { className: 'age-l' }, a),
              h('div', { className: 'age-b' }, sites.map((w, j) => h(Bar, { key: w.d, v: ageOf(w, a) || 0, max: amax, color: col(j) })), !vx && h(Bar, { v: medAge[i], max: amax, color: 'var(--ink-3)' })),
              h('div', { className: 'age-v num' }, sites.map(w => pct(ageOf(w, a), 0)).join(' / '))))),
            h(Source, null, 'Similarweb kitle tahmini / ' + SNAP.L)) : h(EmptyState, { title: 'Yaş verisi bulunmuyor' })),
        card('Ülke dağılımı', vx ? 'iki sitenin ilk 5 ülkesi' : 'ilk 5 ülke',
          countries.length ? h('div', null,
            vx && h(Legend, { items: sites.map((w, i) => ({ label: w.d, color: col(i) })) }),
            h('div', { className: 'rank-list' }, countries.map(c => h('div', Object.assign({ key: c, className: 'rank-row' + (vx ? ' two' : '') }, tipProps(cName(c), sites.map((w, j) => ({ label: w.d, value: pct(gs(w, c)), color: col(j) })))),
              h('div', { className: 'rank-label' }, cName(c)),
              h('div', { className: 'age-b' }, sites.map((w, j) => h(Bar, { key: w.d, v: gs(w, c) || 0, max: 1, color: vx ? col(j) : (c === 'TR' ? 'var(--coral)' : 'var(--teal-soft)') }))),
              h('div', { className: 'rank-val num' }, sites.map(w => gs(w, c) == null ? '-' : pct(gs(w, c), vx ? 0 : 1)).join(' / '))))),
            h(Source, null, 'Similarweb ülke dağılımı / ' + SNAP.L)) : h(EmptyState, { title: 'Ülke verisi bulunmuyor' }))
      ),
      h('div', { className: 'card flush' },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'Kitle tablosu'), h('span', { className: 'hint' }, shown.length + ' site / ' + SNAP.L), h(S.Tools, { t: tt })),
        h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h(Th, { sort, k: 'd', label: 'Site', tip: 'Alan adı. Satıra tıklandığında üstteki grafikler bu siteye göre güncellenir; ada tıklandığında site detayı açılır.' }),
            h(Th, { sort, k: 'v', num: true, label: 'Ziyaret', tip: META.monthLabels[META.snapMonth] + ' toplam ziyaret.' }),
            h(Th, { sort, k: 'f', num: true, label: 'Kadın', tip: 'Kadın ziyaretçi payı (Similarweb tahmini) / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'm', num: true, label: 'Erkek', tip: 'Erkek ziyaretçi payı (Similarweb tahmini) / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'age', label: 'En büyük yaş grubu', tip: 'Ziyaretçiler içinde en yüksek paya sahip yaş grubu / ' + SNAP.L + '.' }),
            h(Th, { sort, k: 'tr', num: true, label: 'TR payı', tip: 'Ziyaretlerin Türkiye kaynaklı payı / ' + SNAP.L + '.' }),
            h('th', { title: 'Similarweb ülke sıralamasının hesaplandığı ülke.' }, h('span', { className: 'q' }, 'Sıralama ülkesi'))
          )),
          h('tbody', null, shown.map(w => h('tr', { key: w.d, className: 'clickable' + (w.d === OWN ? ' own-row' : '') + (w === fx || w === vx ? ' sel-row' : ''), onClick: () => { setFocus(w.d); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
            h('td', null, h(DomainName, { x: w, onOpen: openDomain })),
            h('td', { className: 'num', style: hm('v', w) }, fmtNum(snapVis(w))),
            h('td', { className: 'num', style: hm('f', w) }, pct(w.s.gender.f)), h('td', { className: 'num', style: hm('m', w) }, pct(w.s.gender.m)),
            h('td', null, dom(w) || '-'), h('td', { className: 'num', style: hm('tr', w) }, trTxt(w)), h('td', null, cName(w.s.rankCc))
          )), !shown.length && S.noRow(7))
        )),
        h('div', { className: 'card-body' }, missNote(rows, ws, 'kitle tahmininde'))
      )
    );
  }

  // =============== 8. KEYWORD & BENZER SİTELER ===============
  function KesifTab({ rows, openDomain, focus, setFocus, vs, setVs }) {
    const { fx, vx, sites } = pairOf(focus, vs);
    const col = i => vx ? (i ? CB : CA) : null;
    const sn = w => w.s || {};
    // keyword -> o ifadeyle öne çıkan takip siteleri; rakip listesi -> o siteyi rakip olarak listeleyen takip siteleri
    const idx = React.useMemo(() => {
      const kw = new Map(), rev = new Map();
      D.domains.forEach(w => {
        (sn(w).kw || []).forEach(k => { const a = kw.get(k.k) || []; a.push(w.d); kw.set(k.k, a); });
        (sn(w).comp || []).forEach(c => { const a = rev.get(c.d) || []; a.push({ d: w.d, aff: c.aff }); rev.set(c.d, a); });
      });
      return { kw, rev };
    }, [META.snapMonth]);
    const cand = React.useMemo(() => {
      const m = new Map();
      rows.forEach(w => (w.s && w.s.sim || []).forEach(s => {
        if (!s.d || byD.has(s.d)) return;
        const e = m.get(s.d) || { d: s.d, n: 0, v: s.v, r: s.r, src: [] };
        e.n++; e.v = Math.max(e.v || 0, s.v || 0); if (e.src.length < 4) e.src.push(w.d);
        m.set(s.d, e);
      }));
      return [...m.values()].filter(e => (e.v || 0) >= 50000).sort((a, b) => b.n - a.n || (b.v || 0) - (a.v || 0)).slice(0, 60);
    }, [rows, META.snapMonth]);
    const t1 = S.useTools(), t1b = S.useTools(), t2 = S.useTools();
    const simOf = w => sn(w).sim || [];
    const common = vx ? simOf(fx).map(s => s.d).filter(d => simOf(vx).some(s => s.d === d)) : [];
    const inList = simOf(fx).filter(s => byD.has(s.d)), outList = simOf(fx).filter(s => !byD.has(s.d));
    const seenBy = (idx.rev.get(fx.d) || []).slice().sort((a, b) => (b.aff || 0) - (a.aff || 0));
    const hm2 = S.makeHeat(t2.heat, cand, { n: e => e.n, v: e => e.v }, { n: 'n', v: 'v' });
    const cnd = t2.pick(cand);
    const jump = d => h('button', { key: d, type: 'button', className: 'tag link-btn', onClick: e => { e.stopPropagation(); setFocus(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }, title: d + ' sitesini incelenen site yap' }, d);

    const kwCard = (w, i) => h('div', { key: 'kw' + w.d, className: 'card flush' },
      cardHead(w, col(i), 'Öne çıkan organik keyword\'ler'),
      (sn(w).kw || []).length ? h('div', { className: 'tbl-wrap' }, h('table', { className: 'tbl' },
        h('thead', null, h('tr', null,
          h('th', { title: 'Siteye en çok organik trafik getiren arama ifadesi (Similarweb).' }, h('span', { className: 'q' }, 'Keyword')),
          h('th', { className: 'num', title: 'İfadenin aylık ortalama arama hacmi (Similarweb).' }, h('span', { className: 'q' }, 'Arama hacmi')),
          h('th', { className: 'num', title: 'İfadeden siteye gelen tahmini ziyaret (Similarweb).' }, h('span', { className: 'q' }, 'Tahmini ziyaret')),
          h('th', { className: 'num', title: 'İfadenin ortalama tıklama başı maliyeti, USD (Similarweb).' }, h('span', { className: 'q' }, 'CPC ($)')),
          h('th', { title: 'Aynı ifadenin, takip listesindeki başka hangi sitelerin öne çıkan keyword\'leri arasında yer aldığı. Site adına tıklandığında o site incelenir.' }, h('span', { className: 'q' }, 'Aynı ifadede görünen siteler')))),
        h('tbody', null, sn(w).kw.map((k, ki) => { const others = Array.from(new Set(idx.kw.get(k.k) || [])).filter(d => d !== w.d); return h('tr', { key: ki }, h('td', { className: 'kw-cell' }, k.k), h('td', { className: 'num' }, fmtNum(k.vol)), h('td', { className: 'num' }, fmtNum(k.val)), h('td', { className: 'num' }, k.cpc == null ? '-' : k.cpc.toFixed(2)),
          h('td', null, others.length ? h('div', { className: 'chips-row tight' }, others.slice(0, 3).map(jump), others.length > 3 && h('span', { className: 'txt-3' }, '+' + (others.length - 3))) : h('span', { className: 'txt-3' }, '-'))); }))
      )) : h('div', { className: 'card-body' }, h(EmptyState, { title: 'Keyword verisi bulunmuyor' })),
      h('div', { className: 'card-body' }, h(Source, null, 'Similarweb / ' + SNAP.L + ' | site başına ilk 5 ifade')));

    const socCard = (w, i) => { const soc = sn(w).soc || [], smax = Math.max(...soc.map(s => s.s), 0.01); return h('div', { key: 'soc' + w.d, className: 'card' },
      h('div', { className: 'card-header' }, h('h3', null, 'Sosyal ağ dağılımı'), h('div', { className: 'hint' }, col(i) && dot(col(i)), w.d + ' / sosyal trafik içindeki pay')),
      soc.length ? h('div', null, h('div', { className: 'rank-list' }, soc.map(s => h('div', { key: s.n, className: 'rank-row' },
        h('div', { className: 'rank-label' }, s.n), h(Bar, { v: s.s, max: smax, color: col(i) || 'var(--teal-soft)' }), h('div', { className: 'rank-val num' }, pct(s.s))))),
        (sn(w).ref || []).length > 0 && h('div', { style: { marginTop: 16 } }, h('div', { className: 'sw-sub' }, 'Görünen referral kaynakları'),
          h('div', { className: 'chips-row' }, sn(w).ref.map(r => h('a', { key: r.d, className: 'tag link', href: 'https://' + r.d, target: '_blank', rel: 'noopener' }, r.d + ' ' + pct(r.s))))),
        h(Source, null, 'Similarweb / ' + SNAP.L)) : h(EmptyState, { title: 'Sosyal ağ verisi bulunmuyor' })); };

    const simCard = (w, i, t) => { const all = simOf(w), list = t.pick(all), hm1 = S.makeHeat(t.heat, all, { aff: s => s.aff, v: s => s.v }, { aff: 'n', v: 'v' });
      return h('div', { key: 'sim' + w.d, className: 'card flush' },
        cardHead(w, col(i), 'Benzer siteler', h(S.Tools, { t })),
        all.length ? h('div', { className: 'tbl-wrap', style: { maxHeight: 460 } }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h('th', { title: 'Similarweb\'in kitle ve içerik benzerliğine göre eşleştirdiği site. Takip listesindeki bir siteye tıklandığında site detayı açılır.' }, h('span', { className: 'q' }, 'Site')),
            h('th', { className: 'num', title: 'Benzerlik skoru (0-1); 1\'e yaklaştıkça benzerlik artar.' }, h('span', { className: 'q' }, 'Benzerlik')),
            h('th', { className: 'num', title: 'Benzer sitenin aylık ziyareti (Similarweb).' }, h('span', { className: 'q' }, 'Aylık ziyaret')),
            h('th', { title: 'Site takip listesinde yer alıyor mu? İki site karşılaştırılırken her iki listede de geçen siteler "Ortak" olarak işaretlenir.' }, h('span', { className: 'q' }, 'Takip listesi')))),
          h('tbody', null, list.map(s => h('tr', { key: s.d, className: byD.has(s.d) ? 'clickable' : '', onClick: byD.has(s.d) ? () => openDomain(byD.get(s.d)) : undefined },
            h('td', null, h('a', { className: 'u', href: 'https://' + s.d, target: '_blank', rel: 'noopener', onClick: e => e.stopPropagation() }, s.d)),
            h('td', { className: 'num', style: hm1('aff', s) }, s.aff == null ? '-' : s.aff.toFixed(2)), h('td', { className: 'num', style: hm1('v', s) }, fmtNum(s.v)),
            h('td', null, byD.has(s.d) ? h('span', { className: 'pill pos' }, 'Listede') : h('span', { className: 'pill neu' }, 'Listede yok'), common.includes(s.d) && h('span', { className: 'pill neu', style: { marginLeft: 4 } }, 'Ortak')))), !list.length && S.noRow(4))
        )) : h('div', { className: 'card-body' }, h(EmptyState, { title: 'Benzer site verisi bulunmuyor' }))); };

    const compCard = (w, i) => { const comp = sn(w).comp || [], cmax = Math.max(...comp.map(c => c.aff || 0), 0.01); return h('div', { key: 'comp' + w.d, className: 'card' },
      h('div', { className: 'card-header' }, h('h3', null, 'Kitle yakınlığı en yüksek rakipler', h(InfoIcon, { title: 'Kitle yakınlığı en yüksek rakipler' }, 'Similarweb\'in, sitenin ziyaretçi kitlesiyle en çok örtüşen siteler olarak listelediği rakipler. Skor 0-1 arasındadır; 1\'e yaklaştıkça kitle yakınlığı artar. Takip listesindeki bir siteye tıklandığında site detayı açılır.')), h('div', { className: 'hint' }, col(i) && dot(col(i)), w.d)),
      comp.length ? h('div', null, h('div', { className: 'rank-list' }, comp.map(c => h('div', { key: c.d, className: 'rank-row' },
        h('div', { className: 'rank-label' }, byD.has(c.d) ? h(DomainName, { x: byD.get(c.d), onOpen: openDomain, link: false }) : h('a', { className: 'u', href: 'https://' + c.d, target: '_blank', rel: 'noopener', title: 'Takip listesinde yer almıyor' }, c.d)),
        h(Bar, { v: c.aff || 0, max: cmax, color: col(i) || 'var(--teal-soft)' }), h('div', { className: 'rank-val num' }, c.aff == null ? '-' : c.aff.toFixed(2))))),
        h(Source, null, 'Similarweb / ' + SNAP.L)) : h(EmptyState, { title: 'Rakip verisi bulunmuyor' })); };

    return h('div', null,
      h(SiteBar, { focus, setFocus, vs, setVs, note: SNAP.L + ' görünümü' }),
      simOf(fx).length > 0 && h(Insight, null,
        nm(fx), ' için listelenen ', h(B, null, simOf(fx).length + ' benzer sitenin ' + inList.length + ' tanesi'), ' takip listesinde yer almaktadır.',
        outList.length > 0 && [' Listede bulunmayan en yüksek ziyaretli alan adları: ', [...outList].sort((a, b) => (b.v || 0) - (a.v || 0)).slice(0, 3).map(s => s.d + ' (' + fmtNum(s.v) + ')').join(', '), '.'],
        seenBy.length > 0 && [' Takip listesindeki ', h(B, { key: 'r' }, seenBy.length + ' site'), ', ', nm(fx), ' sitesini kitle yakınlığı en yüksek rakipleri arasında göstermektedir (', seenBy.slice(0, 4).map(s => s.d).join(', '), seenBy.length > 4 ? ' ve ' + (seenBy.length - 4) + ' site daha' : '', ').']
      ),
      vx && h(Insight, null,
        common.length ? [nm(fx), ' ile ', nm(vx), ' sitelerinin benzer site listelerinde ', h(B, { key: 'c' }, common.length + ' ortak alan adı'), ' bulunmaktadır: ', common.slice(0, 6).join(', '), common.length > 6 ? ' ve ' + (common.length - 6) + ' site daha.' : '.']
          : [nm(fx), ' ile ', nm(vx), ' sitelerinin benzer site listelerinde ortak alan adı bulunmamaktadır; iki sitenin Similarweb tarafından farklı site kümeleriyle eşleştirildiği görülmektedir.']
      ),
      vx ? [
        h('div', { key: 'r1', className: 'grid grid-2', style: { margin: '14px 0 18px' } }, sites.map(kwCard)),
        h('div', { key: 'r2', className: 'grid grid-2', style: { marginBottom: 18 } }, simCard(fx, 0, t1), simCard(vx, 1, t1b)),
        h('div', { key: 'r3', className: 'grid grid-2', style: { marginBottom: 18 } }, sites.map(compCard)),
        h('div', { key: 'r4', className: 'grid grid-2', style: { marginBottom: 18 } }, sites.map(socCard)),
      ] : [
        h('div', { key: 'r1', className: 'grid grid-2', style: { margin: '14px 0 18px' } }, kwCard(fx, 0), socCard(fx, 0)),
        h('div', { key: 'r2', className: 'grid grid-2', style: { marginBottom: 18 } }, simCard(fx, 0, t1), compCard(fx, 0)),
      ],
      h('div', { className: 'card flush' },
        h('div', { className: 'card-title-row sw-toolbar' }, h('h3', null, 'Takip listesinde olmayan benzer siteler',
          h(InfoIcon, { title: 'Takip listesinde olmayan benzer siteler' }, 'Seçili setteki sitelerin benzer site listelerinde geçen, ancak takip listesinde bulunmayan alan adları. Birden çok site için benzer görünen alan adları listeye eklenmek üzere değerlendirilebilir.')),
          h('span', { className: 'hint' }, 'seçili set / 50K+ ziyaret'), h(S.Tools, { t: t2 })),
        cand.length ? h('div', { className: 'tbl-wrap', style: { maxHeight: 460 } }, h('table', { className: 'tbl' },
          h('thead', null, h('tr', null,
            h('th', { title: 'Takip listesinde bulunmayan benzer site.' }, h('span', { className: 'q' }, 'Site')),
            h('th', { className: 'num', title: 'Seçili setteki kaç sitenin benzer site listesinde geçtiği.' }, h('span', { className: 'q' }, 'Geçtiği site')),
            h('th', { className: 'num', title: 'Aylık ziyaret (Similarweb).' }, h('span', { className: 'q' }, 'Aylık ziyaret')),
            h('th', { title: 'Bu alan adını benzer site olarak listeleyen sitelerden örnekler. Site adına tıklandığında o site incelenir.' }, h('span', { className: 'q' }, 'Örnek eşleşmeler')))),
          h('tbody', null, cnd.map(e => h('tr', { key: e.d },
            h('td', null, h('a', { className: 'u', href: 'https://' + e.d, target: '_blank', rel: 'noopener' }, e.d)),
            h('td', { className: 'num', style: hm2('n', e) }, e.n), h('td', { className: 'num', style: hm2('v', e) }, fmtNum(e.v)), h('td', null, h('div', { className: 'chips-row tight' }, e.src.map(jump))))), !cnd.length && S.noRow(4))
        )) : h('div', { className: 'card-body' }, h(EmptyState, { title: 'Aday site bulunmuyor' }))
      )
    );
  }

  // =============== SİTE DETAYI (modal) ===============
  function DomainModal({ x, mode, per, onClose, onCompareTab, onGo }) {
    const P = S.periods(mode), sx = x.s || {}, own = S.own, so = own.s || {};
    const [cmp, setCmp] = React.useState(false);
    const [idx, setIdx] = React.useState(false);
    const lg = S.useOff();
    const isOwn = x.d === OWN;
    const segsOf = w => S.CHANNELS.map(c => ({ k: c.k, label: c.label, color: c.color, v: S.ch(w, c.k) || 0 }));
    const segs = segsOf(x), total = segs.reduce((a, s) => a + s.v, 0) || 1;
    const pl = S.pLabel(mode, per);
    const head = h('div', { className: 'dm-head' }, h('h2', null, x.d), h('a', { className: 'u', href: 'https://' + x.d, target: '_blank', rel: 'noopener' }, 'Siteyi aç ↗'),
      !isOwn && h('div', { className: 'dm-actions' },
        h('button', { className: 'dm-btn' + (cmp ? '' : ' primary'), onClick: () => setCmp(!cmp) }, cmp ? '← Site detayına dön' : 'Özdilekteyim ile karşılaştır'),
        cmp && h('button', { className: 'dm-btn', onClick: () => onCompareTab(x), title: 'Bu iki siteyi Karşılaştırma sekmesinde aç; oradan başka siteler de eklenebilir.' }, 'Karşılaştırma sekmesinde aç')),
      onGo && x.s && h('div', { className: 'dm-go' }, h('span', { className: 'txt-3' }, 'Bu siteyi sekmede incele:'),
        [['kaynak', 'Trafik Kaynakları'], ['etkilesim', 'Etkileşim'], ['ai', 'AI Trafiği'], ['kitle', 'Kitle'], ['kesif', 'Keyword & Benzer Siteler']].map(([id, l]) =>
          h('button', { key: id, type: 'button', className: 'tag link-btn', onClick: () => onGo(id, x), title: l + ' sekmesi bu site incelenen site olarak açılır' }, l))),
      h('div', { className: 'dm-tags' }, h('span', { className: 'tag' }, x.cat), x.model && h('span', { className: 'tag' }, x.model), x.mp && h('span', { className: 'tag' }, 'Pazaryeri'), x.hedef && h('span', { className: 'tag' }, 'Hedef rakip'), x.grup && h('span', { className: 'tag' }, x.grup)));

    if (cmp && !isOwn) {
      const CX = '#4E79A7', CO = '#FF7B52';
      const mk = w => { let v = P.map(p => V(w, mode, p.k)); if (idx) { const b = v.find(n => n != null); v = v.map(n => n == null || !b ? null : n / b * 100); } return v; };
      const num = (a, b, f) => a == null || b == null ? '-' : f(a, b);
      const ratio = (a, b) => (a / b >= 10 ? (a / b).toFixed(0) : (a / b).toFixed(1)) + 'x';
      const pp = (a, b) => { const d = (a - b) * 100; return (d > 0 ? '+' : d < 0 ? '-' : '') + Math.abs(d).toFixed(1) + ' puan'; };
      const dDur = (a, b) => { const d = a - b; return (d > 0 ? '+' : d < 0 ? '-' : '') + fDur(Math.abs(d)); };
      const dNum = (a, b) => { const d = a - b; return (d > 0 ? '+' : d < 0 ? '-' : '') + Math.abs(d).toFixed(2); };
      const dRank = (a, b) => a === b ? 'aynı sıra' : Math.abs(a - b).toLocaleString('tr-TR') + ' sıra ' + (a < b ? 'üstte' : 'altta');
      const g = w => (w.s || {}).gender;
      const rowsT = [
        ['Ziyaret (' + pl + ')', w => fmtNum(V(w, mode, per)), num(V(x, mode, per), V(own, mode, per), ratio)],
        ['Değişim', w => h(Delta, { v: chg(w, mode, per, 'prev') }), num(chg(x, mode, per, 'prev'), chg(own, mode, per, 'prev'), pp)],
        ['YoY', w => h(Delta, { v: chg(w, mode, per, 'yoy') }), num(chg(x, mode, per, 'yoy'), chg(own, mode, per, 'yoy'), pp)],
        ['Ülke sıralaması', w => fRank(RK(w, mode, per)), num(RK(x, mode, per), RK(own, mode, per), dRank)],
        ['Bounce Rate', w => pct((w.s || {}).bounce), num(sx.bounce, so.bounce, pp)],
        ['Sayfa / ziyaret', w => (w.s || {}).ppv == null ? '-' : w.s.ppv.toFixed(2), num(sx.ppv, so.ppv, dNum)],
        ['Ort. ziyaret süresi', w => fDur((w.s || {}).dur), num(sx.dur, so.dur, dDur)],
        ...S.CHANNELS.filter(c => (S.ch(x, c.k) || 0) > 0.005 || (S.ch(own, c.k) || 0) > 0.005).map(c => [c.label + ' payı', w => pct(S.ch(w, c.k)), num(S.ch(x, c.k), S.ch(own, c.k), pp)]),
        ['AI kaynaklı ziyaret (tahmini)', w => fmtNum((w.s || {}).aiVisits), num(sx.aiVisits, so.aiVisits, ratio)],
        ['Kadın ziyaretçi payı', w => pct(g(w) && g(w).f), num(g(x) && g(x).f, g(own) && g(own).f, pp)],
      ];
      const stk = [x, own].map(w => { const sg = segsOf(w); return { x: w, segs: sg, total: sg.reduce((a, s) => a + s.v, 0) || 1, right: fmtNum(V(w, 'm', META.snapMonth)) }; }).filter(r => r.x.s && r.x.s.ch);
      return h(Modal, { onClose }, h('div', { className: 'dm' }, head,
        h('div', { className: 'card-header', style: { margin: '14px 0 6px' } },
          h('h3', null, idx ? 'Ziyaret endeksi (ilk dönem = 100)' : (mode === 'm' ? 'Aylık ziyaret' : '3 aylık ziyaret')),
          h(IdxToggle, { idx, setIdx })),
        h(S.LineT, { height: 210, labels: P.map(p => S.pLabel(mode, p.k)), yFormat: idx ? (v => v == null ? '-' : Math.round(v).toString()) : fmtNum,
          series: [{ name: x.d, color: CX, values: mk(x) }, { name: 'Özdilekteyim', color: CO, values: mk(own) }] }),
        h('div', { className: 'tbl-wrap', style: { marginTop: 12, maxHeight: 'none' } }, h('table', { className: 'tbl tbl-dm' },
          h('thead', null, h('tr', null,
            h('th', null, 'Metrik'),
            h('th', null, h('span', { className: 'sw-dot', style: { background: CX } }), x.d),
            h('th', null, h('span', { className: 'sw-dot', style: { background: CO } }), 'ozdilekteyim.com'),
            h('th', { title: x.d + ' değerinin Özdilekteyim değerine göre farkı. Ziyaretlerde kat (x), oranlarda yüzde puan, sıralamada sıra farkı olarak verilir.' }, h('span', { className: 'q' }, 'Fark')))),
          h('tbody', null, rowsT.map(([l, f, d]) => h('tr', { key: l }, h('td', { className: 'kw-cell' }, l), h('td', { className: 'num' }, f(x)), h('td', { className: 'num cur' }, f(own)), h('td', { className: 'num dm-diff' }, d)))))),
        stk.length === 2 && h('div', { style: { marginTop: 14 } }, h('div', { className: 'sw-sub' }, 'Kanal dağılımı / ' + SNAP.L),
          h(Legend, { items: S.CHANNELS.filter(c => (S.ch(x, c.k) || 0) > 0.005 || (S.ch(own, c.k) || 0) > 0.005), off: lg.off, onToggle: lg.toggle }), h(StackedBars, { rows: stk, hidden: lg.off })),
        h(Source, null, SRC + ' | etkileşim, kanal ve kitle değerleri: ' + SNAP.L + ' görünümü')
      ));
    }

    return h(Modal, { onClose },
      h('div', { className: 'dm' }, head,
        h('div', { className: 'grid grid-kpi kpi-5', style: { margin: '12px 0' } },
          h(Kpi, { label: 'Ziyaret / ' + pl, value: fmtNum(V(x, mode, per)), chip: chg(x, mode, per, 'prev') != null ? fmtPct(chg(x, mode, per, 'prev')) : null, chipClass: S.cls(chg(x, mode, per, 'prev')), sub: 'önceki döneme göre' }),
          h(Kpi, { label: 'YoY', value: chg(x, mode, per, 'yoy') != null ? fmtPct(chg(x, mode, per, 'yoy')) : '-', sub: S.pLabel(mode, S.yoyK(mode, per)) }),
          h(Kpi, { label: 'Ülke sıralaması', value: fRank(RK(x, mode, per)), sub: cName(sx.rankCc) }),
          h(Kpi, { label: 'Bounce Rate', value: pct(sx.bounce), sub: SNAP.L }),
          h(Kpi, { label: 'Ort. süre', value: fDur(sx.dur), sub: (sx.ppv == null ? '-' : sx.ppv.toFixed(2)) + ' sayfa / ziyaret' })),
        h(LineChart, { height: 200, labels: P.map(p => S.pLabel(mode, p.k)), series: [{ name: x.d, color: 'var(--coral)', values: P.map(p => V(x, mode, p.k)) }] }),
        sx.ch && h('div', { style: { marginTop: 12 } }, h('div', { className: 'sw-sub' }, 'Kanal dağılımı / ' + SNAP.L),
          h('div', { className: 'stk-bar tall' }, segs.filter(s => s.v > 0).map(s => h('div', Object.assign({ key: s.k, className: 'stk-seg', style: { width: s.v / total * 100 + '%', background: s.color } }, tipProps(s.label, [{ label: 'Pay', value: pct(s.v) }])), s.v / total > 0.09 ? Math.round(s.v * 100) : ''))),
          h(Legend, { items: segs.filter(s => s.v > 0.005).map(s => ({ label: s.label + ' ' + pct(s.v, 0), color: s.color })) })),
        (sx.kw || []).length > 0 && h('div', { style: { marginTop: 8 } }, h('div', { className: 'sw-sub' }, 'Öne çıkan keyword\'ler'),
          h('div', { className: 'chips-row' }, sx.kw.map(k => h('span', { key: k.k, className: 'tag' }, k.k + ' / ' + fmtNum(k.vol))))),
        h(Source, null, SRC + ' | ' + SNAP.L + ' görünümü')
      ));
  }

  return { OzetTab, TrafikTab, KarsilastirmaTab, KaynakTab, EtkilesimTab, AiTab, KitleTab, KesifTab, DomainModal };
})();
