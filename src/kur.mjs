// Kurulum ve kaldırma. Yalnız kendi eklediğini siler, değiştirdiği her dosyanın yedeğini alır.
import fs from 'node:fs';
import path from 'node:path';
import { EV, EXE, KOK, KULLANICI, SURUM, WINDOWS, oku, okuJson, varlik, yaz, yazJson } from './ortam.mjs';
import { DOSYA as AYAR, MOTOR_ADLARI, ayarYaz } from './ayar.mjs';
import { hazirMi } from './motorlar.mjs';
import { beyinYeri } from './beyin.mjs';

const CLAUDE = process.env.OMURGA_KULLANICI ? path.join(KULLANICI, '.claude') : process.env.CLAUDE_CONFIG_DIR || path.join(KULLANICI, '.claude');
const AYARLAR = path.join(CLAUDE, 'settings.json');
const SKILL = path.join(CLAUDE, 'skills', 'omurga');
const SKILLIM = path.join(SKILL, 'SKILL.md');
const bizimSkill = () => /^description: Yapay zekaların ortak beyni ve sinir sistemi\./m.test(oku(SKILLIM, ''));
const OTEKI = [[path.join(KULLANICI, '.codex'), 'AGENTS.md'], [path.join(KULLANICI, '.gemini'), 'GEMINI.md']];
const BAS = '<!-- omurga:basla -->';
const SON = '<!-- omurga:bitir -->';
const BLOK = /\n*<!-- omurga:basla -->[\s\S]*?<!-- omurga:bitir -->\n*/;
const uygulama = path.join(EV, 'uygulama');
const exeYeri = path.join(EV, process.platform === 'win32' ? 'omurga.exe' : 'omurga');
const duz = (x) => String(x).replace(/\\/g, '/');

const kuruluKomut = () => (EXE ? [exeYeri, []] : [process.execPath, [path.join(uygulama, 'omurga.mjs')]]);
const komutMetni = () => { const [b, a] = kuruluKomut(); return [b, ...a].map((x) => `"${duz(x)}"`).join(' '); };
const bizim = (h) => h?.type === 'command' && (h.args || []).includes('kanca') && [h.command, ...h.args].some((x) => duz(x).startsWith(duz(EV) + '/'));
const yedekle = (p) => { const y = p + '.omurga-yedek'; if (fs.existsSync(p) && !fs.existsSync(y)) fs.copyFileSync(p, y); };

// Windows exe'sinin türü: 2 pencere (çift tıklayınca siyah ekran açılmaz), 3 komut satırı (çıktısı terminalde görünür).
export function altSistem(b, n) { b.writeUInt16LE(n, b.readUInt32LE(0x3c) + 92); return b; }
function exeKopyala() {
  if (path.resolve(process.execPath) === path.resolve(exeYeri)) return;
  fs.mkdirSync(EV, { recursive: true });
  for (const x of fs.readdirSync(EV)) if (x.startsWith('omurga.exe.eski')) try { fs.rmSync(path.join(EV, x)); } catch {}
  // Çalışan exe silinemez ama adı değişir.
  if (fs.existsSync(exeYeri)) fs.renameSync(exeYeri, `${exeYeri}.eski-${Date.now()}`);
  const b = fs.readFileSync(process.execPath); fs.writeFileSync(exeYeri, WINDOWS ? altSistem(b, 3) : b, { mode: 0o755 });
}

const KANCALAR = {
  SessionStart: { timeout: 15 },
  UserPromptSubmit: { timeout: 600, statusMessage: 'Omurga bakıyor' },
  PostToolUse: { timeout: 10, matcher: 'Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit' },
  Stop: { timeout: 15 },
  StopFailure: { timeout: 15, matcher: 'rate_limit' },
};
function kancaSil(s) {
  for (const [o, l] of Object.entries(s.hooks || {})) {
    if (!Array.isArray(l)) continue;
    s.hooks[o] = l
      .map((g) => (Array.isArray(g?.hooks) && g.hooks.some(bizim) ? { ...g, hooks: g.hooks.filter((h) => !bizim(h)) } : g))
      .filter((g) => !Array.isArray(g?.hooks) || g.hooks.length);
    if (!s.hooks[o].length) delete s.hooks[o];
  }
  if (s.hooks && !Object.keys(s.hooks).length) delete s.hooks;
  return s;
}
function ayarlariOku() {
  // Dosya var ama okunamıyorsa boş sayılmaz, hata verir: yoksa üstüne boş ayar yazılırdı.
  if (!fs.existsSync(AYARLAR) || !fs.readFileSync(AYARLAR, 'utf8').trim()) return {};
  const s = okuJson(AYARLAR);
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error(`${AYARLAR} okunamadı, içinde yazım hatası var. Dokunmadım.`);
  return s;
}
const otekiMetni = () => `${BAS}
## Omurga: ortak beyin

Bu bilgisayardaki yapay zekalar aynı hafızayı kullanır. İstek "Bu bir Omurga görevidir" diye başlıyorsa bu bölümü atla.

- Projede işe başlarken \`${komutMetni()} oku\` çalıştır. Çalışmazsa \`${duz(beyinYeri())}/projeler\` içinden projenin dosyasını oku. Nerede kalındığı ve kararlar oradadır.
- İş bitince \`${komutMetni()} durum-yaz "ne istendi" "ne yapıldı, ne kaldı"\` ile kaydet. Kalıcı karar için \`${komutMetni()} hatirla --karar "…"\`.
- Yazmana izin yoksa bunu kısaca söyle. Şifre ve anahtar yazma.
${SON}`;

export function durumOku() {
  const s = okuJson(AYARLAR, {});
  const kanca = Object.values(s?.hooks || {}).flat().flatMap((g) => g?.hooks || []).filter(bizim).length;
  return {
    kurulu: kanca > 0 && fs.existsSync(path.join(SKILL, 'SKILL.md')), surum: SURUM, beyin: beyinYeri(),
    motorlar: Object.fromEntries(Object.keys(MOTOR_ADLARI).map((m) => [m, { ad: MOTOR_ADLARI[m], ...hazirMi(m) }])),
  };
}

export function kur() {
  const s = ayarlariOku(), l = [];   // önce okunur: bozuksa hiçbir şey yazılmaz
  if (EXE) exeKopyala();
  else if (path.resolve(KOK) !== path.resolve(uygulama)) {
    fs.rmSync(uygulama, { recursive: true, force: true });
    for (const x of ['omurga.mjs', 'package.json', 'src', 'panel', 'skill', 'lisanslar', 'LICENSE', 'UCUNCU-TARAF.md']) if (fs.existsSync(path.join(KOK, x))) fs.cpSync(path.join(KOK, x), path.join(uygulama, x), { recursive: true });
  }
  if (!fs.existsSync(AYAR)) ayarYaz({});
  fs.mkdirSync(path.join(beyinYeri(), 'projeler'), { recursive: true });

  const [command, a] = kuruluKomut();
  yedekle(AYARLAR); kancaSil(s); s.hooks ||= {};
  for (const [o, { matcher, ...k }] of Object.entries(KANCALAR)) (s.hooks[o] ||= []).push({ ...(matcher && { matcher }), hooks: [{ type: 'command', command, args: [...a, 'kanca'], ...k }] });
  yazJson(AYARLAR, s); l.push(`Claude Code kancaları: ${AYARLAR}`);
  if (fs.existsSync(SKILLIM) && !bizimSkill()) yedekle(SKILLIM);
  yaz(SKILLIM, varlik('skill/SKILL.md').toString('utf8').replaceAll('{{KOMUT}}', komutMetni())); l.push(`Skill: ${SKILL}`);
  for (const [d, ad] of OTEKI) {
    if (!fs.existsSync(d)) continue;
    const p = path.join(d, ad), eski = oku(p, '').replace(BLOK, '\n').trimEnd();
    yedekle(p); yaz(p, `${eski}${eski ? '\n\n' : ''}${otekiMetni()}\n`); l.push(`Ortak beyin notu: ${p}`);
  }
  l.push(`Beyin: ${beyinYeri()}`);
  return l;
}

export function kaldir() {
  const s = ayarlariOku(), l = [];
  if (fs.existsSync(AYARLAR)) { yazJson(AYARLAR, kancaSil(s)); l.push('Claude Code kancaları silindi'); }
  // Yalnız kendi dosyası silinir. Klasöre başka bir şey konduysa klasör kalır.
  if (bizimSkill()) { fs.rmSync(SKILLIM); try { fs.rmdirSync(SKILL); } catch {} l.push('Skill silindi'); }
  for (const [d, ad] of OTEKI) {
    const p = path.join(d, ad), m = oku(p);
    if (m?.includes(BAS)) { const k = m.replace(BLOK, '\n').trim(); yaz(p, k ? k + '\n' : ''); l.push(`Not silindi: ${p}`); }
  }
  l.push(`Beyin ve ayarlar duruyor: ${EV}`);
  return l;
}
