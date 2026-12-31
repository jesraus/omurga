// Her yapay zekanın limitinin yüzde kaçı gitti. Sayıyı aracın kendisi verir, burada tahmin yapılmaz.
// Claude'dan kullanım sorma yöntemi Clue'dan öğrenildi (MIT, lisanslar/Clue-MIT.txt).
import fs from 'node:fs';
import path from 'node:path';
import { EV, KULLANICI, okuJson, sonunuOku, yazJson } from './ortam.mjs';
import { ac, altOrtam, cikti, komutBul, oldur } from './motorlar.mjs';

const DOSYA = path.join(EV, 'limit.json');
const oran = (x) => Math.min(100, Math.max(0, Number(x) || 0));
const ms = (x) => (typeof x === 'number' ? x * 1000 : Date.parse(x) || 0);

function claude() {
  const bin = komutBul('claude'); if (!bin) return null;
  return new Promise((ok) => {
    let kalan = '', c, bitti = false;
    const son = (v) => { if (bitti) return; bitti = true; clearTimeout(z); oldur(c); ok(v); };
    const z = setTimeout(() => son(null), 15e3);
    try { c = ac(bin, ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--settings', '{"disableAllHooks":true}'], { cwd: KULLANICI, env: altOrtam({ CLAUDE_CODE_SKIP_PROMPT_HISTORY: '1' }), stdio: ['pipe', 'pipe', 'ignore'] }); } catch { return son(null); }
    c.on('error', () => son(null)); c.on('close', () => son(null)); c.stdin.on('error', () => {});
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => {
      const l = (kalan + d).split('\n'); kalan = l.pop();
      for (const x of l) {
        let o; try { o = JSON.parse(x); } catch { continue; }
        if (o.type === 'control_response' && o.response?.request_id === 'omurga-limit') son(claudeCoz(o.response.response));
      }
    });
    for (const [id, request] of [['omurga-ac', { subtype: 'initialize' }], ['omurga-limit', { subtype: 'get_usage', skip_behaviors: true }]]) c.stdin.write(JSON.stringify({ type: 'control_request', request_id: id, request }) + '\n');
  });
}
export function claudeCoz(r) {
  const L = r?.rate_limits; if (!L) return null;
  if (Array.isArray(L.limits) && L.limits.length) return L.limits.map((x) => ({ ad: x.group === 'session' ? '5 saat' : 'Hafta', model: String(x.scope?.model?.display_name || ''), yuzde: oran(x.percent), biter: ms(x.resets_at) }));
  return [['5 saat', L.five_hour], ['Hafta', L.seven_day]].filter(([, x]) => x).map(([ad, x]) => ({ ad, model: '', yuzde: oran(x.utilization), biter: ms(x.resets_at) }));
}

// Codex her cevabın yanına limiti yazar. En yeni kayıttaki son değer okunur.
function codex() {
  const kok = path.join(process.env.CODEX_HOME || path.join(KULLANICI, '.codex'), 'sessions');
  const sirali = (p) => { try { return fs.readdirSync(p).sort().reverse(); } catch { return []; } };
  const l = [];
  for (const y of sirali(kok).slice(0, 2)) for (const a of sirali(path.join(kok, y)).slice(0, 2)) for (const g of sirali(path.join(kok, y, a)).slice(0, 7)) {
    const d = path.join(kok, y, a, g);
    for (const f of sirali(d)) if (f.endsWith('.jsonl')) try { l.push([fs.statSync(path.join(d, f)).mtimeMs, path.join(d, f)]); } catch {}
  }
  for (const [, p] of l.sort((a, b) => b[0] - a[0]).slice(0, 8)) {
    for (const s of sonunuOku(p, 4e5).split('\n').reverse()) {
      if (!s.includes('"rate_limits"')) continue;
      let o; try { o = JSON.parse(s); } catch { continue; }
      const v = codexCoz(o.payload?.rate_limits || o.rate_limits); if (v) return v;
    }
  }
  return null;
}
export function codexCoz(r, simdi = Date.now()) {
  const l = ['primary', 'secondary'].map((k) => r?.[k]).filter((x) => x && Number.isFinite(x.used_percent)); if (!l.length) return null;
  return l.map((x) => { const biter = ms(x.resets_at); return { ad: x.window_minutes <= 1440 ? '5 saat' : 'Hafta', model: '', yuzde: biter && biter < simdi ? 0 : oran(x.used_percent), biter }; });
}
async function gemini() { const bin = komutBul('agy'); return bin ? geminiCoz(await cikti(bin, ['usage'], 2e4)) : null; }
export function geminiCoz(s) {
  const l = [...String(s).matchAll(/^(Gemini Models)\t(Weekly|Five Hour) Limit Remaining\t(\d+(?:\.\d+)?)%\t?(\S*)/gm)].map(([, , ne, kalan, biter]) => ({ ad: ne === 'Weekly' ? 'Hafta' : '5 saat', model: '', yuzde: oran(100 - Number(kalan)), biter: ms(biter) }));
  return l.length ? l : null;
}

const OKUYAN = { claude, codex, gemini };
export const kayitli = () => okuJson(DOSYA, {}) || {};
export async function tazele(adlar = Object.keys(OKUYAN)) {
  const yeni = Object.fromEntries(await Promise.all(adlar.filter((a) => OKUYAN[a]).map(async (a) => { let p = null; try { p = await OKUYAN[a](); } catch {} return [a, p]; })));
  const d = kayitli(), t = Date.now();
  // Okunamayan değer eskisini silmez, yalnız denendiği yazılır.
  for (const [a, p] of Object.entries(yeni)) d[a] = p ? { t, pencereler: p } : { ...d[a], t: d[a]?.t || 0, denendi: t };
  yazJson(DOSYA, d); return d;
}
// En dolu pencere. Modele özel limit yalnız o model kullanılıyorsa sayılır. Süresi geçen pencere boş sayılır.
export function enDolu(kayit, model = '', simdi = Date.now()) {
  const m = model.toLowerCase();
  return (kayit?.pencereler || []).filter((x) => !(x.biter && x.biter < simdi) && (!x.model || m.includes(x.model.toLowerCase().split(' ')[0]))).sort((a, b) => b.yuzde - a.yuzde)[0] || null;
}
// Limit doldukça daha sık bakılır.
export const tazelikSiniri = (y) => (y >= 95 ? 2e4 : y >= 80 ? 9e4 : 3e5);
