// Ayar ekranının yerel sunucusu. Yalnız bu bilgisayarı dinler, her istekte sayfaya verilen anahtarı ister.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EV, WINDOWS, kisalt, oku, okuJson, varlik, yaz, yazJson } from './ortam.mjs';
import { GOREVLER, MOTOR_ADLARI, ayarOku, ayarYaz } from './ayar.mjs';
import { calistir, hazirMi, modeller } from './motorlar.mjs';
import { kayitli, tazele } from './limit.mjs';
import { beyinYeri, projeler } from './beyin.mjs';
import { isGeriAl, isOku, isler } from './isler.mjs';
import { durumOku, kaldir, kur } from './kur.mjs';

const rastgele = () => crypto.randomBytes(24).toString('hex'), ANAHTAR = rastgele(), CEREZ = rastgele();
// Bilgisayardaki başka bir kullanıcı sayfayı açamasın: ilk giriş tek kullanımlık adresle olur, sonrası çerezle.
let giris = rastgele(), girisDegisti = () => {};
export const girisAdresi = (port) => `http://127.0.0.1:${port}/?giris=${giris}`;
const TUR = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SAYFA = ['index.html', 'stil.css', 'uygulama.js', 'logo.svg', 'yazi/inter-latin-wght-normal.woff2', 'yazi/inter-latin-ext-wght-normal.woff2', 'yazi/source-serif-4-latin-wght-normal.woff2', 'yazi/source-serif-4-latin-ext-wght-normal.woff2'];
const LISANS = ['Clue-MIT.txt', 'Inter-OFL.txt', 'SourceSerif4-OFL.txt', 'Node.txt'].map((x) => 'lisanslar/' + x);
const hata = (kod, m) => Object.assign(new Error(m), { kod });
const isOzeti = (x) => ({ id: x.id, tur: x.tur === 'devir' ? 'Devir' : GOREVLER[x.tur]?.ad || x.tur, motor: MOTOR_ADLARI[x.motor] || '', model: x.model, durum: x.durum, bas: x.bas, son: x.son, istek: kisalt(x.istek, 200), klasor: path.basename(x.kok || ''), adet: x.degisen?.length || 0, geri: !!x.geri });
// Beyinde yalnız ben.md ve projeler/*.md açılır. Ad listeden seçilir, yol dışarıdan gelmez.
function beyinDosyasi(ad) { if (ad === 'ben') return path.join(beyinYeri(), 'ben.md'); const p = projeler().find((x) => x.ad === ad); if (!p) throw hata(404, 'Böyle bir kayıt yok.'); return p.yol; }
const ozetle = (s) => crypto.createHash('sha1').update(s).digest('hex');

const YOL = {
  'GET /api/durum': async () => ({ ...durumOku(), ayar: ayarOku(), gorevler: GOREVLER, adlar: MOTOR_ADLARI, limit: kayitli(), isler: isler(40).map(isOzeti), projeler: projeler().map(({ ad, klasor, t }) => ({ ad, klasor, t })) }),
  'GET /api/nabiz': async () => ({}),
  'POST /api/kapaniyor': async (_, pencere) => { pencereler.delete(pencere); return {}; },
  'GET /api/modeller': async () => Object.fromEntries(await Promise.all(Object.keys(MOTOR_ADLARI).map(async (m) => [m, hazirMi(m).hazir ? await modeller(m) : []]))),
  'POST /api/ayar': async (g) => ({ ayar: ayarYaz(g.ayar) }),
  'POST /api/limit': async () => ({ limit: await tazele() }),
  'POST /api/is': async (g) => { const i = isOku(g.id); if (!i) throw hata(404, 'Böyle bir iş yok.'); return { ...isOzeti(i), istek: i.istek, metin: i.metin, hata: i.hata, denenen: i.denenen, dosyalar: (i.degisen || []).map((x) => ({ ad: path.relative(i.kok, x.yol).replace(/\\/g, '/'), ne: x.ne })) }; },
  'POST /api/geri-al': async (g) => { const r = isGeriAl(g.id); if (!r) throw hata(400, 'Geri alınacak bir şey yok.'); return { alinan: r.alinan.length, atlanan: r.atlanan.length + r.disari.length }; },
  'POST /api/beyin': async (g) => { const m = oku(beyinDosyasi(g.ad), g.ad === 'ben' ? '# Ben\n\nHer projede geçerli bilgiler ve tercihler.\n' : ''); return { metin: m, surum: ozetle(m) }; },
  // Sayfa açıkken bir yapay zeka yazdıysa üstüne yazılmaz.
  'POST /api/beyin-yaz': async (g) => { if (typeof g.metin !== 'string' || g.metin.length > 1e6) throw hata(400, 'Metin çok uzun.'); const p = beyinDosyasi(g.ad), m = oku(p, ''); if (m && ozetle(m) !== g.surum) throw hata(409, 'Bu dosya sen yazarken değişti. Yeniden aç.'); yaz(p, g.metin); return { surum: ozetle(g.metin) }; },
  'POST /api/dene': async (g) => { if (!Object.hasOwn(MOTOR_ADLARI, g.motor)) throw hata(400, 'Tanınmıyor.'); const k = path.join(EV, 'deneme'); fs.mkdirSync(k, { recursive: true }); const r = await calistir(g.motor, { istek: 'Bu bir Omurga görevidir. Araç kullanma. Yalnız "hazır" yaz.', kok: k, sure: 9e4 }); return { tamam: r.tamam, sure: r.sure, hata: r.hata }; },
  // Panelden doğrudan sohbet. İş gibi çalışır ama dosya değiştirmez; her motorun kendi konuşma hafızası (devam) vardır.
  'POST /api/sohbet': async (g) => {
    if (!Object.hasOwn(MOTOR_ADLARI, g.motor)) throw hata(400, 'Tanınmıyor.');
    const h = hazirMi(g.motor); if (!h.hazir) throw hata(400, h.neden);
    const mesaj = String(g.mesaj || '').trim(); if (!mesaj) throw hata(400, 'Boş mesaj.'); if (mesaj.length > 8000) throw hata(400, 'Mesaj çok uzun.');
    const k = path.join(EV, 'sohbet'); fs.mkdirSync(k, { recursive: true });
    const devam = typeof g.oturum === 'string' && /^[\w-]{1,80}$/.test(g.oturum) ? g.oturum : '';
    const r = await calistir(g.motor, { istek: mesaj, kok: k, yaz: false, sure: 12e4, devam });
    if (!r.tamam) throw hata(502, r.hata || 'Yanıt alınamadı.');
    return { metin: r.metin, oturum: r.oturum, model: r.model, sure: r.sure };
  },
  'POST /api/kur': async () => ({ yapilan: kur() }),
  'POST /api/kaldir': async () => ({ yapilan: kaldir() }),
};
// Açık pencereler. Hepsi kapanınca sunucu da kapanır.
const pencereler = new Map(); let sonIstek = Date.now(), acildi = false;
const bosMu = () => { for (const [k, t] of pencereler) if (Date.now() - t > 18e4) pencereler.delete(k); return !pencereler.size && Date.now() - sonIstek > (acildi ? 6e3 : 6e4); };
export function sunucu() {
  const s = http.createServer(async (q, r) => {
    const port = s.address().port, evler = [`127.0.0.1:${port}`, `localhost:${port}`];
    const yolla = (kod, tur, b, ek = {}) => { r.writeHead(kod, { ...ek, 'content-type': tur, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'" }); r.end(b); };
    const json = (kod, o) => yolla(kod, 'application/json; charset=utf-8', JSON.stringify(o));
    sonIstek = Date.now();
    try {
      if (!evler.includes(q.headers.host) || (q.headers.origin && !evler.some((e) => q.headers.origin === `http://${e}`))) return json(403, { hata: 'İzin yok.' });
      const adres = new URL(q.url, `http://${q.headers.host}`), y = adres.pathname, cerezAdi = `omurga-${port}`;
      if (!y.startsWith('/api/')) {
        if (y === '/lisanslar') return yolla(200, 'text/plain; charset=utf-8', ['LICENSE', 'UCUNCU-TARAF.md', ...LISANS].map((x) => varlik(x).toString('utf8')).join('\n\n----------\n\n'));
        const ad = y === '/' ? 'index.html' : y.slice(1); if (q.method !== 'GET' || !SAYFA.includes(ad)) return json(404, { hata: 'Yok.' });
        const b = varlik('panel/' + ad); if (ad !== 'index.html') return yolla(200, TUR[path.extname(ad)], b);
        const ilk = adres.searchParams.get('giris') === giris; if (!ilk && !(q.headers.cookie || '').split(/;\s*/).includes(`${cerezAdi}=${CEREZ}`)) return yolla(403, 'text/plain; charset=utf-8', 'Bu sayfa Omurga üzerinden açılır. Çalıştır: omurga panel');
        if (ilk) { giris = rastgele(); girisDegisti(); }
        return yolla(200, TUR['.html'], b.toString('utf8').replace('{{ANAHTAR}}', ANAHTAR), ilk ? { 'set-cookie': `${cerezAdi}=${CEREZ}; Path=/; HttpOnly; SameSite=Strict` } : {});
      }
      if (q.headers['x-omurga'] !== ANAHTAR) return json(403, { hata: 'Sayfayı yenile.' });
      const is = Object.hasOwn(YOL, `${q.method} ${y}`) && YOL[`${q.method} ${y}`]; if (!is) return json(404, { hata: 'Yok.' });
      const pencere = String(q.headers['x-pencere'] || '').slice(0, 40); if (pencere) { pencereler.set(pencere, Date.now()); acildi = true; }
      let g = ''; q.setEncoding('utf8'); for await (const x of q) { g += x; if (g.length > 2e6) throw hata(413, 'Çok büyük.'); }
      json(200, await is(g ? JSON.parse(g) : {}, pencere));
    } catch (e) { if (!r.headersSent) json(e.kod || 500, { hata: e.message }); }
  });
  return s;
}
// Windows'ta Edge'in uygulama penceresi kullanılır: adres çubuğu olmayan ayrı pencere.
function pencereAc(adres) {
  const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map((k) => process.env[k] && path.join(process.env[k], 'Microsoft/Edge/Application/msedge.exe')).find((p) => p && fs.existsSync(p));
  const [b, a] = WINDOWS ? (edge ? [edge, [`--app=${adres}`, '--window-size=1180,820']] : ['rundll32.exe', ['url.dll,FileProtocolHandler', adres]]) : process.platform === 'darwin' ? ['open', [adres]] : ['xdg-open', [adres]];
  const c = spawn(b, a, { detached: true, stdio: 'ignore' }); c.on('error', () => {}); c.unref();
}
export async function panelAc({ port = 0, tarayici = true } = {}) {
  const yer = path.join(EV, 'panel.json'), acik = okuJson(yer);
  // Zaten açıksa ikinci sunucu kurulmaz.
  if (acik?.adres && !port) try { const r = await fetch(new URL('/logo.svg', acik.adres), { signal: AbortSignal.timeout(1500) }); if (r.ok) { if (tarayici) pencereAc(acik.adres); process.stdout.write(`Omurga zaten açık: ${acik.adres}\n`); return; } } catch {}
  const s = sunucu(), dinle = (p) => new Promise((ok, no) => { s.once('error', no); s.listen(p, '127.0.0.1', () => { s.off('error', no); ok(); }); });
  try { await dinle(port || 4747); } catch (e) { if (port || e.code !== 'EADDRINUSE') throw e; await dinle(0); }
  const yazGiris = () => yazJson(yer, { adres: girisAdresi(s.address().port), pid: process.pid }), adres = girisAdresi(s.address().port); yazGiris(); girisDegisti = yazGiris;
  process.stdout.write(`Omurga: ${adres}\n`); if (tarayici) {
    pencereAc(adres);
    setInterval(() => { if (bosMu()) process.exit(); }, 2e3);
  }
  tazele().catch(() => {}); return s;
}
