// İşten önce klasörün fotoğrafını çeker, sonra neyin değiştiğini bulur. Beğenilmeyen iş geri alınabilir.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { GIZLI_DOSYA, gizle } from './gizle.mjs';

const ATLA = new Set(['.git', '.hg', '.svn', 'node_modules', '.venv', 'venv', '__pycache__', 'dist', 'build', 'out', 'target', '.next', '.nuxt', '.cache', '.gradle', 'Library', 'Temp', 'Logs', 'obj', 'graphify-out']);
const TEK = 1e6, TOPLAM = 6e7, ADET = 2e4;
const ozetle = (b) => crypto.createHash('sha1').update(b).digest('hex');
export function cek(kok) {
  const t = Date.now(), d = new Map(); let toplam = 0, eksik = false; const sira = [kok];
  while (sira.length) {
    const k = sira.pop(); let l; try { l = fs.readdirSync(k, { withFileTypes: true }); } catch { continue; }
    for (const e of l) {
      const p = path.join(k, e.name);
      if (e.isDirectory()) { if (!ATLA.has(e.name)) sira.push(p); continue; }
      if (!e.isFile()) continue;
      if (d.size >= ADET) { eksik = true; return { kok, d, eksik, t }; }
      let s; try { s = fs.statSync(p); } catch { continue; }
      const x = { imza: `${s.size}-${s.mtimeMs}`, icerik: null };
      if (!GIZLI_DOSYA.test(p) && s.size <= TEK && toplam + s.size <= TOPLAM) try { x.icerik = fs.readFileSync(p); toplam += x.icerik.length; } catch {}
      d.set(p, x);
    }
  }
  return { kok, d, eksik, t };
}
// Fark listesi. Eski içerik iş klasörüne yedeklenir.
export function karsilastir(once, yedek) {
  const sonra = cek(once.kok), l = []; let no = 0;
  for (const p of new Set([...once.d.keys(), ...sonra.d.keys()])) {
    const a = once.d.get(p), b = sonra.d.get(p); if (a && b && (a.imza === b.imza || (a.icerik && b.icerik && a.icerik.equals(b.icerik)))) continue;
    if ((once.eksik || sonra.eksik) && (!a || !b) && (a ? fs.existsSync(p) : true) && !(b && fs.statSync(p).birthtimeMs > once.t)) continue;
    const x = { yol: p, ne: !a ? 'yeni' : !b ? 'silindi' : 'değişti', yedek: null, ozet: b?.icerik ? ozetle(b.icerik) : null, gizli: GIZLI_DOSYA.test(p) };
    if (a?.icerik) { x.yedek = `${no++}-${path.basename(p)}`; fs.mkdirSync(yedek, { recursive: true }); fs.writeFileSync(path.join(yedek, x.yedek), a.icerik); }
    l.push(x);
  }
  return l;
}
export function farkMetni(degisen, yedek, kok, sinir = 9000) {
  const l = []; let n = 0;
  for (const x of degisen) {
    const ad = path.relative(kok, x.yol).replace(/\\/g, '/'); let m = `### ${ad} (${x.ne})`;
    if (!x.gizli && x.ne !== 'silindi' && (x.yedek || x.ne === 'yeni')) {
      const r = spawnSync('git', ['diff', '--no-index', '--no-color', '--unified=2', '--', x.yedek ? path.join(yedek, x.yedek) : (process.platform === 'win32' ? 'NUL' : '/dev/null'), x.yol], { encoding: 'utf8', windowsHide: true, maxBuffer: 2e7 });
      let g = (r.stdout || '').split('\n').filter((s) => !/^(diff --git|index |--- |\+\+\+ |new file|old mode|new mode|warning:)/.test(s)).join('\n').trim();
      if (/^Binary files /m.test(g)) m += ' · metin dosyası değil'; else if (g) m += `\n\`\`\`diff\n${(g = gizle(g)).length > 4000 ? g.slice(0, 4000) + '\n… (kısaltıldı)' : g}\n\`\`\``;
    }
    if (n + m.length > sinir) { l.push(`… ${degisen.length - l.length} dosya daha değişti`); break; }
    n += m.length; l.push(m);
  }
  return l.join('\n');
}
// Yalnız işten sonra kimsenin dokunmadığı dosyalar geri alınır.
export function geriAl(degisen, yedek, kok) {
  const r = { alinan: [], atlanan: [] }; let no = 0;
  // Klasör sonradan bağlantıya çevrildiyse proje dışına yazılmaz.
  const icerde = (p) => { let d = path.dirname(p); while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); const g = path.relative(fs.realpathSync(kok), fs.realpathSync(d)); return g === '' || (!g.startsWith('..') && !path.isAbsolute(g)); };
  for (const x of degisen) {
    let simdi = null, b = null;
    try { if (!icerde(x.yol) || fs.lstatSync(x.yol, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('proje dışı'); b = fs.readFileSync(x.yol); simdi = ozetle(b); } catch (e) { if (e.code !== 'ENOENT') { r.atlanan.push(x.yol); continue; } }
    if (x.ne === 'silindi' ? simdi !== null : !x.ozet || simdi !== x.ozet) { r.atlanan.push(x.yol); continue; }
    // Geri alınan hal de saklanır, böylece geri alma hiçbir şeyi yok etmez.
    if (b) { const g = path.join(yedek, 'geri-alinan'); fs.mkdirSync(g, { recursive: true }); fs.writeFileSync(path.join(g, `${no++}-${path.basename(x.yol)}`), b); }
    if (x.ne === 'yeni') fs.rmSync(x.yol);
    else if (x.yedek) { fs.mkdirSync(path.dirname(x.yol), { recursive: true }); fs.copyFileSync(path.join(yedek, x.yedek), x.yol); }
    else { r.atlanan.push(x.yol); continue; }
    r.alinan.push(x.yol);
  }
  return r;
}
