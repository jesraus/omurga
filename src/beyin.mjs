// İkinci beyin: düz Markdown. Bütün yapay zekalar aynı dosyaları okur.
//   ben.md               kullanıcı hakkında her projede geçerli bilgiler
//   projeler/<ad>.md     o projede nerede kaldık, kararlar ve notlar
import fs from 'node:fs';
import path from 'node:path';
import { EV, KULLANICI, WINDOWS, kisalt, oku, tarih, yaz, bekle } from './ortam.mjs';
import { ayarOku } from './ayar.mjs';
import { gizle } from './gizle.mjs';

export const beyinYeri = () => ayarOku().beyin || path.join(EV, 'beyin');
const duz = (p) => { const s = path.resolve(p).replace(/\\/g, '/').replace(/(?<!:)\/$/, ''); return WINDOWS ? s.toLowerCase() : s; };
const BOLUMLER = ['Nerede kaldık', 'Kararlar', 'Notlar', 'Geçmiş'];
const benYolu = () => path.join(beyinYeri(), 'ben.md');

// Projenin kökü: yukarı doğru ilk .git ya da kural dosyası olan klasör, yoksa klasörün kendisi.
export function projeKoku(kok) {
  const ev = duz(KULLANICI);
  for (let d = path.resolve(kok); ; d = path.dirname(d)) {
    if (duz(d) === ev || path.dirname(d) === d) return path.resolve(kok);
    if (['.git', 'CLAUDE.md', 'AGENTS.md'].some((x) => fs.existsSync(path.join(d, x)))) return d;
  }
}
const adla = (s) => s.normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60) || 'proje';
export function projeler() {
  const d = path.join(beyinYeri(), 'projeler');
  let l; try { l = fs.readdirSync(d); } catch { return []; }
  return l.filter((x) => x.endsWith('.md')).map((x) => { const p = path.join(d, x), m = oku(p, ''); return { ad: x.slice(0, -3), yol: p, klasor: /^klasör: (.+)$/m.exec(m)?.[1] || '', t: fs.statSync(p).mtimeMs }; }).sort((a, b) => b.t - a.t);
}
export function projeDosyasi(kok) {
  const k = projeKoku(kok), l = projeler(), var_ = l.find((x) => x.klasor && duz(x.klasor) === duz(k)); if (var_) return { ...var_, kok: k };
  let ad = adla(path.basename(k)); const dolu = new Set(l.map((x) => x.ad.toLowerCase()));
  for (let i = 2, ilk = ad; dolu.has(ad.toLowerCase()); i++) ad = `${ilk}-${i}`;
  return { ad, yol: path.join(beyinYeri(), 'projeler', ad + '.md'), klasor: k, kok: k };
}
const bos = (p) => `# ${p.ad}\n\nklasör: ${p.klasor.replace(/\\/g, '/')}\n\n${BOLUMLER.map((b) => `## ${b}\n`).join('\n')}`;
export function bolumAl(m, ad) { const s = m.replace(/\r\n/g, '\n'), i = s.search(new RegExp(`^## ${ad}[ \\t]*$`, 'm')); if (i < 0) return ''; const k = s.slice(i).split('\n').slice(1).join('\n'), j = k.search(/^## /m); return (j < 0 ? k : k.slice(0, j)).trim(); }
function bolumKoy(m, ad, icerik) {
  const s = m.replace(/\r\n/g, '\n'), i = s.search(new RegExp(`^## ${ad}[ \\t]*$`, 'm')), yeni = `## ${ad}\n\n${icerik.trim()}\n`;
  if (i < 0) return `${s.trimEnd()}\n\n${yeni}`;
  const k = s.slice(i + 3), j = k.search(/^## /m);
  return s.slice(0, i) + yeni + (j < 0 ? '' : '\n' + k.slice(j));
}
// İki yapay zeka aynı anda yazarsa biri ötekini ezmesin.
function kilitle(p, is) {
  const k = p + '.kilit'; fs.mkdirSync(path.dirname(p), { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.closeSync(fs.openSync(k, 'wx')); break; } catch (e) {
      if (!['EEXIST', 'EPERM'].includes(e.code)) throw e;
      try { if (Date.now() - fs.statSync(k).mtimeMs > 1e4) { fs.rmSync(k, { force: true }); continue; } } catch {}
      if (i > 60) throw new Error('beyin dosyası meşgul'); bekle(50);
    }
  }
  try { return is(); } finally { fs.rmSync(k, { force: true }); }
}
const tek = (s, n) => kisalt(gizle(s).replace(/\s+/g, ' '), n);

export function durumYaz(kok, { kim, istek, sonuc, dosyalar = [] }) {
  const p = projeDosyasi(kok);
  return kilitle(p.yol, () => {
    let m = oku(p.yol) ?? bos(p); const eski = bolumAl(m, 'Nerede kaldık');
    const d = dosyalar.slice(0, 12).map((x) => { const g = path.relative(p.kok, x); return `\`${(g && !g.startsWith('..') && !path.isAbsolute(g) ? g : x).replace(/\\/g, '/')}\``; });
    const ilk = `- **Ne zaman:** ${tarih()}, ${kim}`;
    m = bolumKoy(m, 'Nerede kaldık', [ilk, `- **Son istek:** ${tek(istek, 500) || '-'}`, `- **Son durum:** ${tek(sonuc, 900) || '-'}`, ...(d.length ? [`- **Değişen dosyalar:** ${d.join(', ')}`] : [])].join('\n'));
    // Gün değişince ya da başka yapay zeka devralınca eski durum tek satır olarak geçmişe iner.
    const once = /\*\*Ne zaman:\*\* (\d{4}-\d\d-\d\d) [\d:]+, (.+)/.exec(eski);
    if (once && (once[1] !== tarih().slice(0, 10) || once[2] !== kim)) {
      const g = `- ${once[1]}, ${once[2]}: ${kisalt(/\*\*Son istek:\*\* (.+)/.exec(eski)?.[1] || '', 160)}`;
      m = bolumKoy(m, 'Geçmiş', [g, ...bolumAl(m, 'Geçmiş').split('\n').filter(Boolean)].slice(0, 60).join('\n'));
    }
    yaz(p.yol, m); return p;
  });
}
export function hatirla(kok, metin, { genel = false, karar = false, kim = '' } = {}) {
  const satir = `- ${tek(metin, 1200)} (${tarih().slice(0, 10)}${kim ? ', ' + kim : ''})`;
  if (genel) return kilitle(benYolu(), () => { const m = oku(benYolu()) ?? '# Ben\n\nHer projede geçerli bilgiler ve tercihler.\n'; if (!m.includes(satir)) yaz(benYolu(), `${m.trimEnd()}\n${m.trimEnd().split('\n').at(-1).startsWith('- ') ? '' : '\n'}${satir}\n`); return benYolu(); });
  const p = projeDosyasi(kok), b = karar ? 'Kararlar' : 'Notlar';
  return kilitle(p.yol, () => { const m = oku(p.yol) ?? bos(p), e = bolumAl(m, b); if (!e.includes(satir)) yaz(p.yol, bolumKoy(m, b, `${e}\n${satir}`)); return p.yol; });
}
// Oturum başında verilen kısa özet. Uzun bölümler kırpılır, tamamı dosyada durur.
export function ozet(kok) {
  const p = projeDosyasi(kok), m = oku(p.yol, ''), ben = oku(benYolu(), ''), l = [];
  if (ben) l.push(`## Kullanıcı\n${kisalt(ben.replace(/^# .*\n/, '').trim(), 1500)}`);
  for (const [b, n] of [['Nerede kaldık', 1800], ['Kararlar', 1500], ['Notlar', 1200]]) { const x = bolumAl(m, b); if (x) l.push(`## ${b}\n${x.length > n && b !== 'Nerede kaldık' ? '…' + x.slice(-n) : kisalt(x, n)}`); }
  return { proje: p, metin: l.join('\n\n') };
}
export function ara(soz) {
  const k = soz.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean), l = []; if (!k.length) return l;
  for (const [ad, yol] of [['ben', benYolu()], ...projeler().map((p) => [p.ad, p.yol])]) (oku(yol, '')).split('\n').forEach((s, i) => { const d = s.toLocaleLowerCase('tr'); if (k.every((x) => d.includes(x))) l.push({ ad, yol, satir: i + 1, metin: kisalt(s, 300) }); });
  return l.slice(0, 40);
}
