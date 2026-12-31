// Yapay zekaların komut satırı araçlarını bulur ve çalıştırır. Hiçbiri izin denetimini kapatan bir seçenekle açılmaz.
// Codex, Antigravity ve Claude'u başsız çalıştırma biçimi Clue'dan öğrenildi (MIT, lisanslar/Clue-MIT.txt).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { EV, EXE, KULLANICI, WINDOWS, oku, okuJson, yazJson } from './ortam.mjs';
import { gizle } from './gizle.mjs';

const uz = WINDOWS ? '.exe' : '';
const dosyaMi = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const alt = (p) => { try { return fs.readdirSync(p).map((x) => path.join(p, x)); } catch { return []; } };
const yeniden = (l) => l.filter(dosyaMi).map((p) => [fs.statSync(p).mtimeMs, p]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
const yerel = process.env.LOCALAPPDATA || path.join(KULLANICI, 'AppData/Local');
const ADAYLAR = {
  claude: () => [path.join(KULLANICI, '.local/bin/claude' + uz)],
  codex: () => (WINDOWS ? yeniden(alt(path.join(yerel, 'OpenAI/Codex/bin')).map((d) => path.join(d, 'codex.exe'))) : ['/Applications/Codex.app/Contents/Resources/codex', '/opt/homebrew/bin/codex', '/usr/local/bin/codex']),
  agy: () => [path.join(KULLANICI, '.gemini/bin/agy' + uz), path.join(KULLANICI, '.local/bin/agy' + uz)],
};
// npm'in Windows'ta bıraktığı .cmd dosyası kabuk ister. İçindeki asıl betiği bulup doğrudan açarız.
function cmdCoz(p) {
  const m = /"%(?:~dp0|dp0%)[\\/]*([^"%]+\.(?:[cm]?js|exe))"/gi, s = oku(p, '');
  for (const [, x] of s.matchAll(m)) if (!/^node\.exe$/i.test(x)) { const t = path.resolve(path.dirname(p), x.replace(/\\/g, '/')); if (dosyaMi(t)) return t; }
  return null;
}
export function komutBul(ad) {
  const elle = process.env[`OMURGA_KOMUT_${ad.toUpperCase()}`];
  if (elle !== undefined) return elle && dosyaMi(elle) ? elle : null;
  for (const p of ADAYLAR[ad]?.() || []) if (dosyaMi(p)) return p;
  for (const d of (process.env.PATH || process.env.Path || '').split(path.delimiter).filter((x) => path.isAbsolute(x))) {
    if (dosyaMi(path.join(d, ad + uz))) return path.join(d, ad + uz);
    if (WINDOWS && dosyaMi(path.join(d, ad + '.cmd'))) { const t = cmdCoz(path.join(d, ad + '.cmd')); if (t) return t; }
  }
  return null;
}
// npm ile kurulan araç .js dosyasıdır, Node ister. Exe'nin içindeki Node başka betik açmaz, bilgisayardaki kullanılır.
export const ac = (bin, arg, secenek = {}) => {
  const [b, a] = /\.[cm]?js$/i.test(bin) ? [EXE ? 'node' : process.execPath, [bin, ...arg]] : [bin, arg];
  // Ayrı süreç grubu: durdurulunca açtığı alt süreçler de durur.
  return spawn(b, a, { windowsHide: true, detached: !WINDOWS, ...secenek });
};
export function oldur(c) {
  if (!c?.pid || c.exitCode !== null) return;
  if (WINDOWS) spawnSync('taskkill', ['/pid', String(c.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
  else { const vur = (n) => { try { process.kill(-c.pid, n); } catch { try { c.kill(n); } catch {} } }; vur('SIGTERM'); setTimeout(() => vur('SIGKILL'), 4e3).unref(); }
}
// Alt süreç Claude oturumunun değişkenlerini ve başka servisin anahtarını görmez.
export function altOrtam(ek = {}) {
  const e = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC_|DEEPSEEK_)/i.test(k)));
  return { ...e, OMURGA_ICERDE: '1', ...ek };
}

// Kullanıcının Codex ayarı yüklenmez (içindeki MCP'ler sormadan dışarıda iş yapabilir). Yalnız model ve Windows korumalı alan türü alınır.
function codexAyari() {
  const s = oku(path.join(process.env.CODEX_HOME || path.join(KULLANICI, '.codex'), 'config.toml'), ''), ust = s.split(/^\s*\[/m)[0];
  const al = (m, ad) => new RegExp(`^\\s*${ad}\\s*=\\s*"([^"]+)"`, 'm').exec(m)?.[1];
  return { model: al(ust, 'model'), caba: al(ust, 'model_reasoning_effort'), alan: al(/^\s*\[windows\]\s*\n([\s\S]*?)(?=^\s*\[|(?![\s\S]))/m.exec(s)?.[1] || '', 'sandbox') };
}
const LIMIT = /usage limit|rate.?limit|quota|resource.?exhausted|too many requests|\b429\b|limit reached|insufficient balance/i;
export const limitHatasiMi = (s) => LIMIT.test(String(s || ''));

const ekle = (l = []) => l.flatMap((x) => ['--add-dir', x]);
const claudeArg = ({ model, yaz, devam, ekler }) => ['-p', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--settings', '{"disableAllHooks":true}',
  '--permission-mode', yaz ? 'acceptEdits' : 'plan', '--allowedTools', yaz ? 'Read,Glob,Grep,Edit,Write' : 'Read,Glob,Grep', ...(model ? ['--model', model] : []), ...(devam ? ['--resume', devam] : []), ...ekle(ekler)];
function claudeIsle(o, s) {
  if (o.session_id) s.oturum = o.session_id;
  if (o.type === 'assistant') for (const b of o.message?.content || []) if (b.type === 'text' && b.text.trim()) s.metin = b.text;
  if (o.type === 'rate_limit_event' && o.rate_limit_info?.status === 'rejected') s.limit = true;
  if (o.type === 'result') { s.bitti = true; if (o.result) s.metin = o.result; if (o.is_error) s.hata = String(o.result || o.subtype || 'hata'); }
}

export const MOTORLAR = {
  claude: { komut: 'claude', arg: claudeArg, isle: claudeIsle, kabuk: false },
  deepseek: {
    komut: 'claude', arg: (x) => claudeArg({ ...x, model: x.model || process.env.OMURGA_DEEPSEEK_MODEL || 'deepseek-v4-pro' }), isle: claudeIsle, kabuk: false,
    hazir: () => !!process.env.DEEPSEEK_API_KEY,
    // Ayrı ayar klasörü: Claude hesabının oturumu DeepSeek'e hiç gitmez.
    ortam: () => ({ ANTHROPIC_BASE_URL: process.env.OMURGA_DEEPSEEK_URL || 'https://api.deepseek.com/anthropic', ANTHROPIC_AUTH_TOKEN: process.env.DEEPSEEK_API_KEY, ANTHROPIC_SMALL_FAST_MODEL: process.env.OMURGA_DEEPSEEK_KUCUK || 'deepseek-flash', CLAUDE_CONFIG_DIR: path.join(EV, 'deepseek-oturum') }),
  },
  codex: {
    komut: 'codex', kabuk: true,
    arg({ model, yaz, devam, caba, ekler }) {
      const k = codexAyari(), c = caba || k.caba, m = model || k.model;
      return ['exec', '--json', '--skip-git-repo-check', '--ignore-user-config', '--disable', 'apps', '--disable', 'plugins', '-s', yaz ? 'workspace-write' : 'read-only',
        ...(m ? ['-m', m] : []), ...(c ? ['-c', `model_reasoning_effort="${c}"`] : []),
        // Windows'ta Temp'e izin yazmak dakikayı buluyor, o yüzden dışarıda bırakılır.
        ...(WINDOWS ? ['-c', `windows.sandbox="${k.alan === 'elevated' ? 'elevated' : 'unelevated'}"`, '-c', 'sandbox_workspace_write.exclude_tmpdir_env_var=true', '-c', 'sandbox_workspace_write.exclude_slash_tmp=true'] : []),
        ...(yaz ? ekle(ekler) : []), ...(devam ? ['resume', devam] : []), '-'];
    },
    isle(o, s) {
      if (o.type === 'thread.started') s.oturum = o.thread_id;
      else if (o.type === 'item.completed' && o.item?.type === 'agent_message') s.metin = o.item.text;
      else if (o.type === 'turn.failed') s.hata = o.error?.message || 'turn.failed';
      else if (o.type === 'error') s.sonHata = o.message;
      else if (o.type === 'turn.completed') s.bitti = true;
    },
  },
  gemini: {
    komut: 'agy', kabuk: false,
    arg: ({ model, yaz, devam, ekler }) => ['-p', '', '--input-format', 'stream-json', '--output-format', 'stream-json', '--sandbox', '--mode', yaz ? 'accept-edits' : 'plan', ...(model ? ['--model', model] : []), ...(devam ? ['--conversation', devam] : []), ...ekle(ekler)],
    girdi: (m) => JSON.stringify({ event: 'user', message: { content: m } }) + '\n',
    isle(o, s) {
      if (o.conversation_id || o.result?.conversation_id) s.oturum = o.conversation_id || o.result.conversation_id;
      if (o.event === 'result') { s.bitti = true; if (o.result?.response) s.metin = o.result.response; if (o.result?.status !== 'SUCCESS') s.hata = o.result?.error || o.result?.status || 'hata'; }
    },
  },
};
export function hazirMi(ad) {
  const m = MOTORLAR[ad]; if (!m) return { hazir: false, neden: 'tanınmıyor' };
  if (!komutBul(m.komut)) return { hazir: false, neden: `${m.komut} kurulu değil` };
  if (m.hazir && !m.hazir()) return { hazir: false, neden: 'DEEPSEEK_API_KEY tanımlı değil' };
  return { hazir: true, neden: '' };
}

// Antigravity'nin model listesi, bir gün saklanır. İstenen model kalkmışsa aynı aileden biri seçilir.
export async function modeller(ad) {
  if (ad === 'deepseek') return (process.env.OMURGA_DEEPSEEK_MODELLER || 'deepseek-v4-pro,deepseek-flash').split(',').map((x) => x.trim()).filter(Boolean);
  if (ad === 'claude') return ['opus', 'sonnet', 'haiku'];
  if (ad !== 'gemini') return [];
  const p = path.join(EV, 'modeller.json'), e = okuJson(p); if (e?.t > Date.now() - 864e5 && e.gemini?.length) return e.gemini;
  const bin = komutBul('agy'); if (!bin) return [];
  const s = await cikti(bin, ['models'], 25e3), l = s.split(/\r?\n/).map((x) => /^([\w.-]+)\t/.exec(x)?.[1]).filter(Boolean);
  if (l.length) yazJson(p, { t: Date.now(), gemini: l });
  return l;
}
async function modelSec(ad, model) {
  if (ad !== 'gemini' || !model) return model;
  const l = await modeller(ad); if (!l.length || l.includes(model)) return model;
  const [, aile, duzey] = /(neon|carbon|helium|hydrogen)(?:-(\w+))?/.exec(model) || [];
  return l.find((x) => aile && x.includes(aile) && x.endsWith(duzey || '')) || l.find((x) => aile && x.includes(aile)) || '';
}
export const cikti = (bin, arg, sure = 2e4) => new Promise((ok) => {
  let s = '', c; try { c = ac(bin, arg, { env: altOrtam(), stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ok(''); }
  const z = setTimeout(() => { oldur(c); setTimeout(() => ok(s), 8e3).unref(); }, sure); c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => (s += d));
  c.on('error', () => { clearTimeout(z); ok(''); }); c.on('close', () => { clearTimeout(z); ok(s); });
});

// Bir yapay zekaya iş verir, bitince sonucu döner. Hata fırlatmaz.
export async function calistir(ad, { istek, kok, model = '', yaz = false, sure = 6e5, devam = '', caba = '', ekler = [], basladi } = {}) {
  const h = hazirMi(ad), bas = Date.now(); if (!h.hazir) return { tamam: false, hata: h.neden, yok: true, metin: '', sure: 0 };
  const m = MOTORLAR[ad], secili = await modelSec(ad, model);
  return new Promise((ok) => {
    const s = { metin: '', hata: '', sonHata: '', oturum: '', limit: false, bitti: false }; let kalan = '', err = '', sureDoldu = false, c;
    const son = (kod) => {
      clearTimeout(z);
      const hata = sureDoldu ? `süre doldu (${Math.round(sure / 6e4)} dk)` : s.hata || (kod && !s.bitti ? s.sonHata || err.trim().split(/\r?\n/).slice(-3).join(' ') || `çıkış kodu ${kod}` : '') || (!s.bitti ? s.sonHata || 'yanıt yarım kaldı' : '');
      ok({ tamam: !hata, metin: gizle(s.metin.trim()), hata: gizle(hata).slice(0, 600), limit: s.limit || (!!hata && limitHatasiMi(hata)), oturum: s.oturum, model: secili, sure: Date.now() - bas });
    };
    // Süreç durdurulduğu halde kapanmazsa sonsuza dek beklenmez.
    const z = setTimeout(() => { sureDoldu = true; oldur(c); setTimeout(() => son(1), 8e3); }, sure);
    try { c = ac(komutBul(m.komut), m.arg({ model: secili, yaz, devam, caba, ekler }), { cwd: kok, env: altOrtam(m.ortam?.()), stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { s.hata = e.message; return son(1); }
    basladi?.(c.pid);
    c.on('error', (e) => { s.hata = e.message; son(1); });
    c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
    c.stdout.on('data', (d) => { const l = (kalan + d).split('\n'); kalan = l.pop(); for (const x of l) satir(x); });
    c.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
    const satir = (x) => { let o; try { o = JSON.parse(x); } catch { return; } if (o && typeof o === 'object') try { m.isle(o, s); } catch {} };
    c.on('close', (kod) => { if (kalan) satir(kalan); son(kod); });
    c.stdin.on('error', () => {}); c.stdin.end(m.girdi ? m.girdi(istek) : istek);
  });
}
