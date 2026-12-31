// Verilen işlerin kaydı: ne istendi, kim yaptı, ne değişti.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { geriAl } from './anlik.mjs';
import { EV, okuJson, tarih, uyu, yazJson } from './ortam.mjs';

const YER = path.join(EV, 'isler');
export const isKlasoru = (id) => path.join(YER, id);
export const idMi = (x) => typeof x === 'string' && /^\d{8}-\d{4}-[a-f0-9]{6}$/.test(x);
export function isAc(b) {
  // Ada dakikanın içindeki milisaniye de girer: ada göre sıra, zamana göre sıradır.
  const bas = Date.now(), id = `${tarih(bas).replace(/[-:]/g, '').replace(' ', '-')}-${(bas % 6e4).toString(16).padStart(4, '0')}${crypto.randomBytes(1).toString('hex')}`;
  const i = { id, durum: 'sürüyor', bas, ...b }; isYaz(i); temizle(); return i;
}
export const isYaz = (i) => yazJson(path.join(isKlasoru(i.id), 'is.json'), i);
const canli = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export function isOku(id) {
  if (!idMi(id)) return null;
  const i = okuJson(path.join(isKlasoru(id), 'is.json'));
  if (i?.durum === 'sürüyor' && i.pid && !canli(i.pid) && Date.now() - i.bas > 5000) { i.durum = 'hata'; i.hata = 'yarıda kesildi'; i.son = Date.now(); isYaz(i); }
  return i;
}
const liste = () => { try { return fs.readdirSync(YER).filter(idMi).sort().reverse(); } catch { return []; } };
export const isler = (n = 50) => liste().slice(0, n).map(isOku).filter(Boolean).sort((a, b) => b.bas - a.bas);
// En yeni 200 iş ve yedekleri kalır.
function temizle() { for (const id of liste().slice(200)) if (isOku(id)?.durum !== 'sürüyor') fs.rmSync(isKlasoru(id), { recursive: true, force: true }); }
// Aynı klasöre aynı anda tek yapay zeka yazar, yoksa kimin neyi değiştirdiği bilinmez.
export async function sirayaGir(kok, sure = 9e5) {
  const k = path.join(EV, 'kilit', crypto.createHash('sha1').update(path.resolve(kok).toLowerCase()).digest('hex').slice(0, 16)); fs.mkdirSync(path.dirname(k), { recursive: true });
  for (const bas = Date.now(); ;) {
    try { fs.writeFileSync(k, String(process.pid), { flag: 'wx' }); return () => fs.rmSync(k, { force: true }); } catch (e) {
      if (!['EEXIST', 'EPERM', 'EBUSY'].includes(e.code)) throw e;
      const pid = Number(fs.existsSync(k) && fs.readFileSync(k, 'utf8')); let var_ = !pid; if (pid) try { process.kill(pid, 0); var_ = true; } catch (x) { var_ = x.code === 'EPERM'; }
      if (!var_) { fs.rmSync(k, { force: true }); continue; }
      if (Date.now() - bas > sure) throw new Error('klasörde başka bir iş sürüyor'); await uyu(500);
    }
  }
}
// Ana yapay zeka aynı sürede başka dosyada çalışmış olabilir: işe verilmeyen dosyaya ancak açıkça istenirse dokunulur.
export function isGeriAl(id, hepsi = false) {
  const i = isOku(id); if (!i || i.durum === 'sürüyor' || !i.degisen?.length) return null;
  const onun = (x) => hepsi || !i.dosyalar?.length || i.dosyalar.includes(x.yol), r = geriAl(i.degisen.filter(onun), path.join(isKlasoru(id), 'yedek'), i.kok);
  r.disari = i.degisen.filter((x) => !onun(x)).map((x) => x.yol); i.geri = Date.now(); isYaz(i); return r;
}
