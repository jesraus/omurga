// Ana yapay zekanın verdiği işi ayarda seçilen yapay zekaya yaptırır ve sonucu denetlenebilir biçimde geri verir.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { KULLANICI, kisalt } from './ortam.mjs';
import { GOREVLER, MOTOR_ADLARI, ayarOku, kimYapar } from './ayar.mjs';
import { calistir, hazirMi, limitHatasiMi, oldur } from './motorlar.mjs';
import { enDolu, kayitli } from './limit.mjs';
import { cek, farkMetni, karsilastir } from './anlik.mjs';
import { GIZLILIK_NOTU, gizle } from './gizle.mjs';
import { isAc, isKlasoru, isYaz, sirayaGir } from './isler.mjs';

const RESIM = /\.(png|jpe?g|webp|gif|svg)$/i;
function istekMetni({ tur, istek, dosyalar, kabuk, komut, cikti, kok }) {
  const g = GOREVLER[tur];
  return gizle([
    `Bu bir Omurga görevidir (${g.ad}). Gereken her şey burada: genel talimatlarındaki "Omurga" ve ortak hafıza adımlarını atla, doğrudan işe başla.`,
    `# İş\n\n${istek}`,
    `# Çalışma klasörü\n\n${kok}\n\nYol yazarken bunu harf harf kopyala.`,
    dosyalar.length ? `# Dosyalar\n\n${dosyalar.map((x) => `- ${x}`).join('\n')}${g.yazar && tur !== 'gorsel' ? '\n\nBunların dışındaki dosyaları değiştirme. Gerekirse yenisini açabilirsin.' : ''}` : '',
    `# Kurallar\n\n${[
      g.yazar ? 'Yalnız isteneni yap, başka yeri düzeltme veya yeniden biçimlendirme. Dosyanın mevcut yazım düzenine uy.' : 'Hiçbir dosyayı değiştirme. Bulduğunu dosya adı ve satır numarasıyla söyle.',
      ...(tur === 'gorsel' ? [`Görsel üretme aracını en yüksek kaliteyle kullan ve çıkan dosyayı şu klasöre koy: ${cikti}. Kodla çizim ya da yer tutucu yapma. Aracın yoksa bunu açıkça söyle.`] : []),
      ...(tur === 'guvenlik' ? ['Yalnız bu projenin kendi kodunda güvenlik açığı ara: komut/SQL enjeksiyonu, yol geçişi, koda sızmış anahtar veya parola, zayıf ya da eksik yetkilendirme, doğrulanmadan çalıştırılan girdi, güvensiz dış çağrı. Her bulgu için dosya:satır, hangi durumda ne olur ve kısa düzeltme yaz, en önemliden başla. Dışarıya istek atma, başka bir sisteme dokunma, sömürü (exploit) ya da saldırı kodu yazma; iş bu projenin açıklarını bulup bildirmek.'] : []),
      ...(kabuk ? [] : ['Kabuk komutu çalıştırma, yalnız dosya araçlarını kullan.']),
      ...(komut ? ['İş bitince şu komut çalıştırılıp sonucu denetlenecek: ' + komut] : []),
      'Dosya silme, commit, push, yayın ve paket kurma yok.', GIZLILIK_NOTU,
      'Sonunda en çok beş kısa cümleyle ne yaptığını ve emin olmadığın yeri yaz. Denemediğin şeye çalışıyor deme.',
    ].map((x) => `- ${x}`).join('\n')}`,
  ].filter(Boolean).join('\n\n'));
}
function komutCalistir(komut, kok, sure = 3e5) {
  return new Promise((ok) => {
    let s = '', doldu = false; const c = spawn(komut, { cwd: kok, shell: true, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    const z = setTimeout(() => { doldu = true; oldur(c); setTimeout(() => ok({ gecti: false, cikti: gizle(s + '\n(süre doldu)').trim() }), 8e3); }, sure), al = (d) => { s = (s + d).slice(-2e4); };
    c.stdout.setEncoding('utf8').on('data', al); c.stderr.setEncoding('utf8').on('data', al);
    c.on('error', (e) => { clearTimeout(z); ok({ gecti: false, cikti: e.message }); });
    c.on('close', (kod) => { clearTimeout(z); ok({ gecti: kod === 0 && !doldu, cikti: gizle(doldu ? s + '\n(süre doldu)' : s).trim() }); });
  });
}
// Seçilen yapay zeka yoksa ya da limiti dolduysa sıradaki denenir. Kimse kalmazsa iş ana yapay zekaya döner.
export function siraKur(tur, { motor, model } = {}, a = ayarOku()) {
  const k = kimYapar(tur, a), ilk = motor ? { motor, model: model || '' } : { motor: k.motor, model: k.model };
  const sira = [ilk, ...['gemini', 'codex', 'deepseek'].filter((x) => x !== ilk.motor && x !== a.ana).map((x) => ({ motor: x, model: '' }))], L = kayitli(), atlanan = [];
  return { ilk: ilk.motor, sira: sira.filter((x) => { const h = hazirMi(x.motor), d = enDolu(L[x.motor]); const n = !h.hazir ? h.neden : d?.yuzde >= a.devir.esik ? `limiti dolu (%${Math.round(d.yuzde)})` : ''; if (n) atlanan.push(`${MOTOR_ADLARI[x.motor]}: ${n}`); return !n; }), atlanan };
}
export async function gorevVer({ tur, istek, kok = process.cwd(), dosyalar = [], komut = '', motor = '', model = '', sure = 9e5, cikti = '' }) {
  const g = GOREVLER[tur]; if (!g) throw new Error(`Bilinmeyen iş türü: ${tur}. Türler: ${Object.keys(GOREVLER).join(', ')}`);
  if (!istek?.trim()) throw new Error('Yapılacak iş yazılmamış.');
  const a = ayarOku(), k = kimYapar(tur, a);
  if (!motor && k.ana) return { kendin: true, neden: `Ayarda "${g.ad}" ana yapay zekanın işi. Kendin yap.` };
  const { ilk, sira, atlanan } = siraKur(tur, { motor, model }, a);
  if (!sira.length) return { kendin: true, neden: `Uygun yapay zeka yok (${atlanan.join(', ')}). Kendin yap.` };
  kok = path.resolve(kok); if (kok === path.resolve(KULLANICI) || path.dirname(kok) === kok) throw new Error('Bu klasör çok geniş. Proje klasörünü --kok ile ver.');
  if (tur === 'gorsel') { cikti = path.resolve(kok, cikti || 'gorseller'); fs.mkdirSync(cikti, { recursive: true }); }
  const birak = g.yazar ? await sirayaGir(kok) : null, is = isAc({ tur, kok, istek: gizle(kisalt(istek, 4000)), motor: sira[0].motor, model: sira[0].model, pid: process.pid, dosyalar: tur === 'gorsel' ? [] : dosyalar.map((x) => path.resolve(kok, x)) });
  const yedek = path.join(isKlasoru(is.id), 'yedek');
  try {
    const once = g.yazar ? cek(kok) : null, denenen = []; let r, sinama = null;
    for (const [n, x] of sira.entries()) {
      Object.assign(is, { motor: x.motor, model: x.model }); isYaz(is);
      const kabuk = x.motor === 'codex';
      r = await calistir(x.motor, { istek: istekMetni({ tur, istek, dosyalar, kabuk, komut, cikti, kok }), kok, model: x.model, yaz: g.yazar, sure });
      is.model = r.model || x.model; if (!r.tamam) { if (!r.limit && !r.yok) break; denenen.push(`${MOTOR_ADLARI[x.motor]}: ${r.hata}`); continue; }
      sinama = komut ? await sinayipDuzelt() : null; if (!sinama || sinama.gecti || !once || n === sira.length - 1 || karsilastir(once, yedek).length) break;
      // Hiçbir şey değiştirmeden döndü ve deneme geçmiyor: iş yapılmamış, sıradaki denenir.
      denenen.push(`${MOTOR_ADLARI[x.motor]}: dosyaları değiştirmeden döndü`);
    }
    async function sinayipDuzelt() {
      let sinama = await komutCalistir(komut, kok);
      for (let i = 0; i < 2 && !sinama.gecti && g.yazar; i++) {
        const o = await calistir(is.motor, { istek: gizle(`Komut hata verdi: ${komut}\n\n\`\`\`\n${sinama.cikti.slice(-6000)}\n\`\`\`\n\nNedenini bul ve kodu düzelt. Testi geçirmek için testi silme ya da gevşetme. Kurallar aynı. Çalışma klasörü: ${kok}. Dosya açılmadıysa yolu harf harf denetle.`), kok, model: is.model, yaz: true, sure, devam: r.oturum });
        if (!o.tamam) break; r = { ...o, sure: r.sure + o.sure }; sinama = await komutCalistir(komut, kok);
      }
      return sinama;
    }
    if (tur === 'gorsel' && is.motor === 'codex' && r.oturum) codexResimleri(r.oturum, cikti);
    const degisen = once ? karsilastir(once, yedek) : [];
    if (tur === 'gorsel' && r.tamam && !degisen.some((x) => RESIM.test(x.yol))) { r.tamam = false; r.hata = 'görsel dosyası çıkmadı'; }
    const disari = dosyalar.length && tur !== 'gorsel' ? degisen.filter((x) => x.ne !== 'yeni' && !dosyalar.some((d) => path.resolve(kok, d) === x.yol)).map((x) => path.relative(kok, x.yol)) : [];
    Object.assign(is, { durum: r.tamam && (!sinama || sinama.gecti) ? 'bitti' : 'hata', son: Date.now(), metin: r.metin, hata: r.hata || (sinama && !sinama.gecti ? 'deneme komutu geçmedi' : ''), degisen, sinama, denenen: [...(ilk === sira[0].motor ? [] : atlanan), ...denenen], disari }); isYaz(is);
    return { is, fark: degisen.length ? farkMetni(degisen, yedek, kok) : '' };
  } catch (e) { Object.assign(is, { durum: 'hata', hata: e.message, son: Date.now() }); isYaz(is); throw e; } finally { birak?.(); }
}
// Codex ürettiği resmi kendi klasöründe bırakabiliyor, oradan alınır.
function codexResimleri(oturum, cikti) {
  const d = path.join(process.env.CODEX_HOME || path.join(KULLANICI, '.codex'), 'generated_images', oturum);
  try { for (const x of fs.readdirSync(d)) if (RESIM.test(x) && !fs.readdirSync(cikti).some((y) => RESIM.test(y) && fs.statSync(path.join(cikti, y)).size === fs.statSync(path.join(d, x)).size)) fs.copyFileSync(path.join(d, x), path.join(cikti, x)); } catch {}
}
export function sonucMetni({ kendin, neden, is, fark }) {
  if (kendin) return `KENDİN YAP: ${neden}`;
  const l = [`${is.durum === 'bitti' ? 'BİTTİ' : 'OLMADI'} · ${GOREVLER[is.tur]?.ad || is.tur} · ${MOTOR_ADLARI[is.motor]}${is.model ? ` (${is.model})` : ''} · ${Math.round((is.son - is.bas) / 1000)} sn · iş ${is.id}`];
  if (is.hata) l.push(`Hata: ${is.hata}`);
  if (is.denenen?.length) l.push(`Atlanan: ${is.denenen.join('; ')}`);
  if (is.metin) l.push(`\n${is.metin}`);
  if (is.sinama) l.push(`\nDeneme komutu: ${is.sinama.gecti ? 'geçti' : 'GEÇMEDİ'}\n\`\`\`\n${is.sinama.cikti.slice(is.sinama.gecti ? -600 : -3000)}\n\`\`\``);
  if (is.disari?.length) l.push(`\nDİKKAT, istenmeyen dosya da değişti: ${is.disari.join(', ')}`);
  if (fark) l.push(`\nBu sürede değişenler:\n${fark}\n\nBeğenmezsen: omurga geri-al ${is.id}`);
  else if (GOREVLER[is.tur]?.yazar) l.push('\nHiçbir dosya değişmedi.');
  return l.join('\n');
}
