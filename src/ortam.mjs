// Yerler, dosya yardımcıları ve exe içinde çalışıp çalışmadığımız.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sea = (() => { try { return process.getBuiltinModule('node:sea'); } catch { return null; } })();
export const EXE = !!sea?.isSea?.();
export const WINDOWS = process.platform === 'win32';
export const KULLANICI = process.env.OMURGA_KULLANICI || os.homedir();
export const EV = process.env.OMURGA_EV || path.join(KULLANICI, '.omurga');
export const KOK = EXE ? path.dirname(process.execPath) : path.resolve(import.meta.dirname, '..');
export const SURUM = '0.2.0';

// Panel ve skill dosyaları: exe'de içine gömülü, değilse diskte.
export const varlik = (ad) => (EXE ? Buffer.from(sea.getAsset(ad)) : fs.readFileSync(path.join(KOK, ad)));

// Kendini yeniden çağırmak için komut: exe'de tek dosya, değilse node + betik.
export const kendisi = (...arg) => (EXE ? [process.execPath, arg] : [process.execPath, [path.join(KOK, 'omurga.mjs'), ...arg]]);

export const oku = (p, yoksa = null) => { try { return fs.readFileSync(p, 'utf8'); } catch { return yoksa; } };
export const okuJson = (p, yoksa = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return yoksa; } };
// Yarım dosya kalmasın: önce yanına yazılır, sonra yer değiştirir.
export function yaz(p, icerik) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const g = `${p}.${process.pid}.yeni`;
  fs.writeFileSync(g, icerik, { mode: 0o600 });
  for (let i = 0; ; i++) {
    try { return fs.renameSync(g, p); } catch (e) {
      if (i >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { fs.rmSync(g, { force: true }); throw e; }
      bekle(15 * (i + 1));
    }
  }
}
export const yazJson = (p, o) => yaz(p, JSON.stringify(o, null, 2) + '\n');
export function bekle(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
export const uyu = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function gunluk(...s) {
  try {
    const p = path.join(EV, 'gunluk.txt');
    fs.mkdirSync(EV, { recursive: true });
    if ((fs.statSync(p, { throwIfNoEntry: false })?.size || 0) > 512e3) fs.renameSync(p, p + '.eski');
    fs.appendFileSync(p, `${new Date().toISOString()} ${s.join(' ')}\n`);
  } catch {}
}

// Dosyanın yalnız sonunu okur: sohbet kayıtları yüzlerce MB olabilir.
export function sonunuOku(p, bayt = 3e6) {
  let f; try { f = fs.openSync(p, 'r'); } catch { return ''; }
  try {
    const boy = fs.fstatSync(f).size, bas = Math.max(0, boy - bayt), b = Buffer.alloc(boy - bas);
    fs.readSync(f, b, 0, b.length, bas);
    const s = b.toString('utf8');
    return bas ? s.slice(s.indexOf('\n') + 1) : s;
  } finally { fs.closeSync(f); }
}
export const kisalt = (s, n) => { s = String(s ?? '').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
export const tarih = (t = Date.now()) => { const d = new Date(t), i = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${i(d.getMonth() + 1)}-${i(d.getDate())} ${i(d.getHours())}:${i(d.getMinutes())}`; };
