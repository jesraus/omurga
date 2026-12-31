// Omurga ayar ekranı. Bütün metinler textContent ile konur, kayıtlardan gelen hiçbir şey HTML sayılmaz.
const ANAHTAR = document.querySelector('meta[name=omurga-panel]').content;
const PENCERE = Math.random().toString(36).slice(2), BASLIK = { 'x-omurga': ANAHTAR, 'x-pencere': PENCERE };
const ana = document.getElementById('ana');
let D = null, M = {}, acikKayit = 'ben', acikIsler = new Set(), sohbetGecmis = [], sohbetOturum = {}, sohbetMotor = '';

const el = (ad, oz = {}, ...cocuk) => {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...cocuk.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
async function api(yol, g) {
  let r;
  try { r = await fetch('/api/' + yol, { method: g ? 'POST' : 'GET', headers: BASLIK, body: g ? JSON.stringify(g) : undefined }); } catch { throw new Error('Omurga kapanmış. Yeniden aç.'); }
  const j = await r.json(); if (!r.ok) throw new Error(j.hata || 'Olmadı.'); return j;
}
let zaman;
function bildir(m) { const b = document.getElementById('bildirim'); b.textContent = m; b.classList.add('acik'); clearTimeout(zaman); zaman = setTimeout(() => b.classList.remove('acik'), 3200); }
const dene = (is) => async (o) => { const d = o?.currentTarget; if (d instanceof HTMLButtonElement) d.disabled = true; try { await is(o); } catch (e) { bildir(e.message); } finally { if (d instanceof HTMLButtonElement) d.disabled = false; } };
// Ekrandaki seçiciler ayar nesnesini tutar: yeni nesne konmaz, gelen değer eskisinin içine yazılır.
const isle = (h, y) => { for (const k of Object.keys(y)) if (y[k] && typeof y[k] === 'object' && !Array.isArray(y[k]) && h[k]) isle(h[k], y[k]); else h[k] = y[k]; };
const kaydet = dene(async () => { isle(D.ayar, (await api('ayar', { ayar: D.ayar })).ayar); bildir('Kaydedildi'); });
const modelAdi = (x) => x.replace(/^(gemini|gpt|claude|deepseek)-/, '').replace(/-/g, ' ');
const saat = (t) => new Date(t).toLocaleString('tr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function limitler(m) {
  const l = (D.limit[m]?.pencereler || []).filter((x) => !x.biter || x.biter > Date.now());
  return l.map((x) => el('div', { class: 'olcum' }, el('span', {}, x.ad + (x.model ? `, ${x.model}` : '')), el('span', {}, `%${Math.round(x.yuzde)}`), el('progress', { max: 100, value: x.yuzde, class: x.yuzde >= 80 ? 'dolu' : '', 'aria-label': `${x.ad} limiti` }), x.biter ? el('span', { class: 'soluk' }, `${saat(x.biter)} yenilenir`) : null));
}
const SAYFA = {
  genel() {
    const s = new Date().getHours(), selam = s < 5 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar';
    return [
      el('h1', {}, selam),
      el('p', { class: 'soluk' }, D.kurulu ? 'Omurga bağlı. Yeni açtığın Claude sohbetlerinde kendiliğinden çalışır.' : 'Omurga henüz Claude\'a bağlı değil.'),
      D.kurulu ? null : el('div', { class: 'kart ic' },
        el('p', {}, 'Bağlayınca dağıtılan işlerin metni ve ilgili dosyalar, seçtiğin yapay zekaların şirketlerine (Google, OpenAI, DeepSeek) sana sorulmadan gider. Claude\'un limiti dolunca sohbetin son bölümü de devralana gider.'),
        el('p', { class: 'soluk kucuk' }, 'Değişen ayar dosyalarının yedeği alınır. İstediğin zaman tek düğmeyle sökülür.'),
        el('button', { class: 'asil', onclick: dene(async () => { await api('kur', {}); await yenile(); bildir('Bağlandı'); }) }, 'Anladım, bağla')),
      el('h2', {}, 'Yapay zekalar'),
      el('div', { class: 'izgara' }, Object.entries(D.motorlar).map(([m, x]) => el('section', { class: 'kart motor' },
        el('header', {}, el('strong', {}, x.ad), el('span', { class: 'soluk kucuk' }, x.hazir ? (D.ayar.ana === m ? 'Ana' : 'Hazır') : 'Yok')),
        x.hazir ? limitler(m) : el('p', { class: 'soluk kucuk' }, x.neden),
        x.hazir && m !== 'claude' ? el('div', {}, el('button', { onclick: dene(async () => { bildir('Deneniyor, yarım dakika sürebilir'); const r = await api('dene', { motor: m }); bildir(r.tamam ? `${x.ad} cevap verdi (${Math.round(r.sure / 1000)} sn)` : `${x.ad}: ${r.hata}`); }) }, 'Dene')) : null))),
      el('div', { class: 'uc' }, el('button', { onclick: dene(async () => { D.limit = (await api('limit', {})).limit; ciz(); }) }, 'Limitleri yenile'),
        D.kurulu ? el('button', { onclick: dene(async () => { if (!confirm('Omurga Claude, Codex ve Gemini\'den sökülsün mü? Beyin ve ayarlar durur.')) return; await api('kaldir', {}); await yenile(); bildir('Söküldü'); }) }, 'Bağlantıyı sök') : null),
    ];
  },
  dagitim() {
    const a = D.ayar, motorlar = (g) => [el('option', { value: 'ana', selected: g === 'ana' }, 'Ana yapay zeka'), ...Object.entries(D.adlar).map(([m, ad]) => el('option', { value: m, selected: g === m, disabled: !D.motorlar[m].hazir && g !== m }, ad))];
    return [
      el('h1', {}, 'Görev dağılımı'),
      el('p', { class: 'soluk' }, 'Hangi işi kim yapsın? Seçtiğin yapay zeka yoksa ya da limiti dolduysa sıradaki denenir.'),
      el('div', { class: 'kart' },
        el('label', { class: 'satir' }, el('span', {}, el('b', {}, 'Ana yapay zeka'), el('span', { class: 'soluk kucuk' }, 'Seninle konuşan, işi bölen ve sonucu denetleyen')), el('span', { class: 'secim' }, el('select', { onchange: (o) => { a.ana = o.target.value; kaydet().then(ciz); } }, Object.entries(D.adlar).map(([m, ad]) => el('option', { value: m, selected: a.ana === m }, ad))))),
        el('label', { class: 'satir dar' }, el('span', {}, el('b', {}, 'Sormadan dağıt'), el('span', { class: 'soluk kucuk' }, 'Kapalıyken her işi ana yapay zeka yapar')), el('input', { type: 'checkbox', checked: a.dagitim, onchange: (o) => { a.dagitim = o.target.checked; kaydet(); } }))),
      a.ana === 'claude' ? null : el('p', { class: 'soluk kucuk' }, 'Kendiliğinden dağıtım ve devir şimdilik yalnız Claude Code sohbetlerinde çalışır.'),
      el('h2', {}, 'İşler'),
      el('div', { class: 'kart' }, Object.entries(D.gorevler).map(([k, g]) => {
        const s = a.gorevler[k], l = M[s.motor] || [];
        return el('div', { class: 'satir' }, el('span', {}, el('b', {}, g.ad), el('span', { class: 'soluk kucuk' }, g.ne)), el('span', { class: 'secim' },
          el('select', { 'aria-label': `${g.ad}: yapay zeka`, onchange: (o) => { a.gorevler[k] = { motor: o.target.value, model: '' }; kaydet().then(ciz); } }, motorlar(s.motor)),
          l.length ? el('select', { 'aria-label': `${g.ad}: model`, onchange: (o) => { s.model = o.target.value; kaydet(); } }, el('option', { value: '' }, 'Varsayılan model'), [...new Set([...(s.model ? [s.model] : []), ...l])].map((x) => el('option', { value: x, selected: x === s.model }, modelAdi(x)))) : null));
      })),
    ];
  },
  devir() {
    const d = D.ayar.devir, deger = el('b', {}, `%${d.esik}`), kalan = Object.keys(D.adlar).filter((m) => m !== 'claude' && !d.sira.includes(m));
    const tasi = (i, n) => { [d.sira[i], d.sira[i + n]] = [d.sira[i + n], d.sira[i]]; kaydet().then(ciz); };
    return [
      el('h1', {}, 'Limit ve devir'),
      el('p', { class: 'soluk' }, 'Claude\'un limiti sınıra gelince iş, sohbet ve kurallarla birlikte sıradaki yapay zekaya geçer. Limit açılınca Claude yapılanı okuyup sürdürür.'),
      el('div', { class: 'kart' },
        el('label', { class: 'satir dar' }, el('span', {}, el('b', {}, 'Kendiliğinden devret'), el('span', { class: 'soluk kucuk' }, 'Sohbetin son bölümü devralana gider')), el('input', { type: 'checkbox', checked: d.acik, onchange: (o) => { d.acik = o.target.checked; kaydet(); } })),
        el('label', { class: 'satir' }, el('span', {}, el('b', {}, 'Kaçta devretsin?'), el('span', { class: 'soluk kucuk' }, '5 saatlik ya da haftalık limitten hangisi önce dolarsa')), el('span', { class: 'secim' }, el('input', { type: 'range', min: 50, max: 100, value: d.esik, oninput: (o) => { deger.textContent = `%${o.target.value}`; }, onchange: (o) => { d.esik = Number(o.target.value); kaydet(); } }), deger))),
      el('h2', {}, 'Kime, hangi sırayla?'),
      el('div', { class: 'kart' }, d.sira.length ? el('ol', { class: 'sira' }, d.sira.map((m, i) => el('li', {},
        el('span', {}, `${i + 1}. ${D.adlar[m]}`, D.motorlar[m].hazir ? null : el('span', { class: 'soluk kucuk' }, ` · ${D.motorlar[m].neden}, atlanır`)),
        el('button', { class: 'kare', title: 'Yukarı', 'aria-label': `${D.adlar[m]} yukarı`, disabled: i === 0, onclick: () => tasi(i, -1) }, '↑'),
        el('button', { class: 'kare', title: 'Aşağı', 'aria-label': `${D.adlar[m]} aşağı`, disabled: i === d.sira.length - 1, onclick: () => tasi(i, 1) }, '↓'),
        el('button', { onclick: () => { d.sira.splice(i, 1); kaydet().then(ciz); } }, 'Çıkar')))) : el('p', { class: 'satir soluk' }, 'Sırada kimse yok, devir yapılmaz.')),
      kalan.length ? el('div', { class: 'uc' }, kalan.map((m) => el('button', { onclick: () => { d.sira.push(m); kaydet().then(ciz); } }, `${D.adlar[m]} ekle`))) : null,
    ];
  },
  beyin() {
    const alan = el('textarea', { class: 'kart', spellcheck: false, 'aria-label': 'Kayıt metni', disabled: true }), dugme = el('button', { class: 'asil', disabled: true }, 'Kaydet'); let surum = '';
    const ac = dene(async () => { const r = await api('beyin', { ad: acikKayit }); alan.value = r.metin; surum = r.surum; alan.disabled = false; });
    alan.addEventListener('input', () => { dugme.disabled = false; });
    dugme.addEventListener('click', async () => { try { surum = (await api('beyin-yaz', { ad: acikKayit, metin: alan.value, surum })).surum; dugme.disabled = true; bildir('Kaydedildi'); } catch (e) { bildir(e.message); } });
    ac();
    return [
      el('h1', {}, 'Beyin'), el('p', { class: 'soluk' }, 'Claude, ChatGPT ve Gemini aynı kayıtları okur. İstediğini düzelt ya da sil.'),
      el('div', { class: 'beyin' }, el('div', { class: 'liste' }, [['ben', 'Ben'], ...D.projeler.map((p) => [p.ad, p.ad])].map(([k, ad]) => el('button', { 'aria-pressed': String(k === acikKayit), title: ad, onclick: () => { if (!dugme.disabled && !confirm('Kaydetmediğin değişiklik silinsin mi?')) return; acikKayit = k; ciz(); } }, ad))), el('div', {}, alan, el('div', { class: 'uc' }, dugme))),
      el('p', { class: 'soluk kucuk' }, D.beyin),
    ];
  },
  isler() {
    return [
      el('h1', {}, 'İşler'), el('p', { class: 'soluk' }, 'Dağıtılan ve devredilen işler. Beğenmediğini geri alabilirsin.'),
      D.isler.length ? el('div', { class: 'kart' }, D.isler.map((x) => {
        const ic = el('div', { class: 'ayrinti' }), doldur = dene(async () => {
          const i = await api('is', { id: x.id });
          ic.replaceChildren(el('p', { class: 'soluk kucuk' }, [i.motor, i.model, i.klasor, saat(i.bas), i.son ? `${Math.max(1, Math.round((i.son - i.bas) / 1000))} sn` : null].filter(Boolean).join(' · ')), el('p', { class: 'metin' }, i.istek),
            ...(i.hata ? [el('p', { class: 'metin' }, `Hata: ${i.hata}`)] : []), ...(i.metin ? [el('p', { class: 'metin' }, i.metin)] : []),
            ...(i.dosyalar.length ? [el('p', { class: 'kucuk' }, i.dosyalar.slice(0, 30).map((d) => `${d.ad} (${d.ne})`).join(', ')), i.geri ? el('p', { class: 'soluk kucuk' }, 'Geri alındı.') : el('button', { onclick: dene(async () => { if (!confirm(`${i.dosyalar.length} dosya bu işten önceki haline dönsün mü?`)) return; const r = await api('geri-al', { id: x.id }); bildir(`${r.alinan} dosya geri alındı${r.atlanan ? `, ${r.atlanan} dosyaya dokunulmadı, başkası da değiştirmiş olabilir` : ''}`); await yenile(); }) }, 'Geri al')] : []));
        });
        const d = el('details', { class: 'is', open: acikIsler.has(x.id), ontoggle: () => { if (d.open) { acikIsler.add(x.id); doldur(); } else acikIsler.delete(x.id); } }, el('summary', {}, el('span', { class: `nokta ${x.durum === 'hata' ? 'hata' : x.durum === 'sürüyor' ? 'suruyor' : ''}`, title: x.durum }), el('span', {}, x.istek || x.tur), el('span', { class: 'soluk kucuk' }, `${x.tur} · ${x.motor.split(' ')[0]}`)), ic);
        return d;
      })) : el('div', { class: 'kart ic soluk' }, 'Henüz iş yok. Claude ilk işi dağıtınca burada görünür.'),
    ];
  },
  sohbet() {
    const hazir = Object.entries(D.motorlar).filter(([, x]) => x.hazir);
    if (!D.motorlar[sohbetMotor]?.hazir) sohbetMotor = D.motorlar[D.ayar.ana]?.hazir ? D.ayar.ana : (hazir[0]?.[0] || 'claude');
    const akis = el('div', { class: 'akis' });
    const cizAkis = () => akis.replaceChildren(...(sohbetGecmis.length
      ? sohbetGecmis.map((x) => el('div', { class: 'balon ' + x.rol }, el('span', { class: 'kim' }, x.ad), el('div', { class: 'metin' }, x.metin)))
      : [el('p', { class: 'soluk kucuk orta' }, `${D.adlar[sohbetMotor]} ile konuş. Dosya değiştirmez, yalnız yanıtlar.`)]));
    cizAkis();
    const girdi = el('textarea', { class: 'girdi', rows: 1, placeholder: 'Mesaj yaz, Enter ile gönder', spellcheck: false, 'aria-label': 'Mesaj' });
    const dugme = el('button', { class: 'asil' }, 'Gönder');
    let mesgul = false;
    const gonder = async () => {
      const m = girdi.value.trim(); if (!m || mesgul) return;
      mesgul = true; dugme.disabled = true; girdi.value = ''; girdi.style.height = 'auto';
      sohbetGecmis.push({ rol: 'ben', ad: 'Sen', metin: m }); cizAkis();
      const bekle = el('div', { class: 'balon asistan' }, el('span', { class: 'kim' }, D.adlar[sohbetMotor]), el('div', { class: 'nokta3' }, el('span'), el('span'), el('span')));
      akis.append(bekle); akis.scrollTop = akis.scrollHeight;
      try {
        const r = await api('sohbet', { motor: sohbetMotor, mesaj: m, oturum: sohbetOturum[sohbetMotor] || '' });
        if (r.oturum) sohbetOturum[sohbetMotor] = r.oturum;
        sohbetGecmis.push({ rol: 'asistan', ad: D.adlar[sohbetMotor] + (r.model ? ` · ${modelAdi(r.model)}` : ''), metin: r.metin || '(boş yanıt)' });
      } catch (e) { sohbetGecmis.push({ rol: 'asistan hata', ad: D.adlar[sohbetMotor], metin: e.message }); }
      mesgul = false; dugme.disabled = false; cizAkis(); akis.scrollTop = akis.scrollHeight; girdi.focus();
    };
    dugme.addEventListener('click', gonder);
    girdi.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gonder(); } });
    girdi.addEventListener('input', () => { girdi.style.height = 'auto'; girdi.style.height = Math.min(girdi.scrollHeight, 160) + 'px'; });
    return [
      el('h1', {}, 'Sohbet'),
      el('p', { class: 'soluk' }, 'Panelden doğrudan yapay zekayla konuş. Her motorun kendi konuşma hafızası var; dosya değiştirmez.'),
      el('div', { class: 'satir' }, el('span', {}, el('b', {}, 'Kiminle?')), el('span', { class: 'secim' }, el('select', { 'aria-label': 'Yapay zeka', onchange: (o) => { sohbetMotor = o.target.value; ciz(); } }, hazir.map(([m, x]) => el('option', { value: m, selected: m === sohbetMotor }, x.ad))))),
      el('div', { class: 'kart sohbet' }, akis, el('div', { class: 'sohbet-alt' }, girdi, dugme)),
      sohbetGecmis.length ? el('div', { class: 'uc' }, el('button', { onclick: () => { sohbetGecmis = []; sohbetOturum = {}; ciz(); } }, 'Konuşmayı temizle')) : null,
    ];
  },
};
const sayfa = () => { const s = location.hash.slice(1); return Object.hasOwn(SAYFA, s) ? s : 'genel'; };
function ciz() {
  const s = sayfa();
  for (const a of document.querySelectorAll('nav a')) if (a.hash === '#' + s) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  document.getElementById('alt').textContent = `${D.kurulu ? 'Bağlı' : 'Bağlı değil'} · ${D.surum}`;
  ana.replaceChildren(...SAYFA[s]().flat().filter(Boolean));
}
async function yenile() { D = await api('durum'); ciz(); }
addEventListener('hashchange', () => { ciz(); ana.focus(); scrollTo(0, 0); });
if (location.search) history.replaceState(null, '', '/' + location.hash);
yenile().then(async () => { M = await api('modeller'); if (sayfa() === 'dagitim') ciz(); }).catch((e) => ana.replaceChildren(el('p', {}, e.message)));
// Pencere açık olduğu sürece sunucu da açık kalır.
setInterval(() => api('nabiz').catch(() => {}), 45000);
addEventListener('pagehide', () => { fetch('/api/kapaniyor', { method: 'POST', headers: BASLIK, body: '{}', keepalive: true }).catch(() => {}); });
// Süren iş varken liste kendini yeniler. Beyin sayfasında yazarken dokunulmaz.
setInterval(async () => { if (document.hidden || !D || !['genel', 'isler'].includes(sayfa())) return; try { const y = await api('durum'), ayni = JSON.stringify([y.isler, y.limit, y.kurulu]) === JSON.stringify([D.isler, D.limit, D.kurulu]); D = y; if (!ayni) ciz(); } catch {} }, 4000);
