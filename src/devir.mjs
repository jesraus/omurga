// Claude'un limiti dolunca işi sıradaki yapay zekaya geçirir. Aynı pencere boyunca yeni istekler de ona gider.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EV, KULLANICI, gunluk, kendisi, kisalt, okuJson, uyu, yaz, oku, yazJson } from './ortam.mjs';
import { MOTOR_ADLARI, ayarOku } from './ayar.mjs';
import { calistir, hazirMi } from './motorlar.mjs';
import { enDolu, kayitli } from './limit.mjs';
import { cek, karsilastir } from './anlik.mjs';
import { durumYaz, ozet, projeKoku } from './beyin.mjs';
import { konusmaMetni, sohbetOku } from './sohbet.mjs';
import { GIZLILIK_NOTU, gizle } from './gizle.mjs';
import { isAc, isKlasoru, isOku, isYaz, sirayaGir } from './isler.mjs';

const temiz = (s) => String(s || 'elle').replace(/[^\w-]/g, '').slice(0, 80) || 'elle';
const durumYolu = (oturum) => path.join(EV, 'devir', temiz(oturum) + '.json');
export const devirDurumu = (oturum) => okuJson(durumYolu(oturum), {}) || {};
export const devirKaydet = (oturum, d) => yazJson(durumYolu(oturum), d);

const icinde = (p, d) => { const g = path.relative(d, p); return g === '' || (!g.startsWith('..') && !path.isAbsolute(g)); };
// Sohbet boş bir klasörde açılıp iş başka yerde yapılmış olabilir: asıl klasör, son dokunulan dosyanın projesidir.
export function calismaYeri(kok, dosyalar) {
  const ayarKlasoru = (p) => ['.claude', '.codex', '.gemini', '.omurga'].some((x) => icinde(p, path.join(KULLANICI, x))), genis = (d) => d === path.resolve(KULLANICI) || path.dirname(d) === d || path.dirname(d) === path.resolve(KULLANICI);
  const l = []; for (const f of dosyalar) { if (!path.isAbsolute(f) || ayarKlasoru(f) || !fs.existsSync(path.dirname(f))) continue; const k = projeKoku(path.dirname(f)); if (!genis(k) && !l.includes(k)) l.push(k); }
  const ana = l[0] && !icinde(l[0], path.resolve(kok)) ? l[0] : path.resolve(kok);
  return { kok: ana, ekler: [...new Set([path.resolve(kok), ...l])].filter((x) => x !== ana && !genis(x) && !icinde(x, ana)).slice(0, 4) };
}
export function devirMetni({ sohbet, kok, istek, neden }) {
  const b = ozet(kok), kurallar = ['CLAUDE.md', 'AGENTS.md'].filter((x) => fs.existsSync(path.join(kok, x)));
  return gizle([
    `Claude bu işin ortasında durdu (${neden}). İşi sen devralıyorsun. Aşağıdaki kayıt yeterli: genel talimatlarındaki "Omurga" ve ortak hafıza adımlarını atla.`,
    `# Kurallar\n\n- Önce dosyaların bugünkü haline bak, kaldığı yerden sürdür. Yapılmış işi baştan yapma.\n- Kullanıcının son sözü öncekilerden üstündür.\n- Commit, push, yayın, mesaj gönderme, satın alma ve kullanıcının açıkça istemediği silme yok. İş bunu gerektiriyorsa orada dur ve yaz.\n- ${GIZLILIK_NOTU}\n- Sonunda kısaca yaz: ne bitti, ne kaldı, hangi denemeyi yaptın.`,
    kurallar.length ? `# Projenin kural dosyaları\n\nBaşlamadan oku: ${kurallar.join(', ')}` : '',
    b.metin ? `# Ortak beyin (${b.proje.ad})\n\n${b.metin}` : '',
    sohbet.dosyalar.length ? `# Bu sohbette değişen dosyalar, en yenisi üstte\n\n${sohbet.dosyalar.slice(0, 40).map((x) => `- ${x}`).join('\n')}` : '',
    sohbet.konusma.length ? `# Sohbetin son bölümü\n\n${konusmaMetni(sohbet)}` : '',
    `# Şimdi\n\n${istek || 'İşi kaldığı yerden sürdür ve bitir. Kalan iş yoksa bunu bir cümleyle söyle.'}`,
  ].filter(Boolean).join('\n\n'));
}
// İşi arka planda başlatır ve hemen döner. Kanca kapansa da iş sürer.
export function devirBaslat({ oturum, kayit, kok, istek = '', neden, biter = 0, yaz: yazar = false }) {
  const d = devirDurumu(oturum), sohbet = sohbetOku(kayit), yer = calismaYeri(kok, sohbet.dosyalar);
  const is = isAc({ tur: 'devir', kok: yer.kok, ekler: yer.ekler, istek: gizle(kisalt(istek || sohbet.istekler.at(-1) || '', 4000)), neden, yaz: yazar, claude: temiz(oturum), sahip: path.resolve(kok), motor: '', model: '' });
  // Aynı pencerede ikinci istek: önceki devralan sohbeti sürdürür.
  const surer = d.motor && d.oturum && d.biter > Date.now() && istek ? { motor: d.motor, oturum: d.oturum } : null;
  yaz(path.join(isKlasoru(is.id), 'istek.md'), devirMetni({ sohbet, kok: yer.kok, istek, neden }));
  if (surer) { is.surer = surer; yaz(path.join(isKlasoru(is.id), 'yeni-istek.md'), gizle(istek)); isYaz(is); }
  devirKaydet(oturum, { ...d, isler: [...(d.isler || []), is.id].slice(-50), biter: biter || d.biter || Date.now() + 36e5 });
  const [b, a] = kendisi('_devir', is.id), c = spawn(b, a, { detached: true, stdio: 'ignore', windowsHide: true, cwd: EV }); c.on('error', (e) => gunluk('devir açılamadı', e.message)); c.unref();
  is.pid = c.pid; isYaz(is); return is;
}
export async function devirYurut(id) {
  const is = isOku(id); if (!is || is.durum !== 'sürüyor') return; is.pid = process.pid; isYaz(is); let birak;
  try {
    if (is.yaz) birak = await sirayaGir(is.kok);
    const a = ayarOku(), L = kayitli(), metin = oku(path.join(isKlasoru(id), 'istek.md'), ''), once = is.yaz ? cek(is.kok) : null, denenen = []; let r = null;
    const sira = [...new Set([...(is.surer ? [is.surer.motor] : []), ...a.devir.sira])].filter((x) => x !== 'claude');
    for (const m of sira) {
      const h = hazirMi(m), d = enDolu(L[m]);
      if (!h.hazir) { denenen.push(`${MOTOR_ADLARI[m]}: ${h.neden}`); continue; }
      if (d?.yuzde >= a.devir.esik) { denenen.push(`${MOTOR_ADLARI[m]}: limiti dolu`); continue; }
      is.motor = m; isYaz(is); const surer = is.surer?.motor === m ? is.surer.oturum : '';
      const istek = surer ? oku(path.join(isKlasoru(id), 'yeni-istek.md'), '') : metin;
      const o = await calistir(m, { istek, kok: is.kok, ekler: is.ekler, yaz: is.yaz, sure: 60 * 6e4, devam: surer });
      if (o.tamam) { r = o; break; } denenen.push(`${MOTOR_ADLARI[m]}: ${o.hata}`);
    }
    const degisen = once ? karsilastir(once, path.join(isKlasoru(id), 'yedek')) : [];
    // Önce beyin yazılır, sonra iş bitti denir: bekleyen, beyni güncel bulsun.
    if (r) {
      devirKaydet(is.claude, { ...devirDurumu(is.claude), motor: is.motor, oturum: r.oturum });
      durumYaz(is.kok, { kim: MOTOR_ADLARI[is.motor], istek: is.istek, sonuc: r.metin, dosyalar: degisen.map((x) => x.yol) });
    }
    Object.assign(is, { son: Date.now(), degisen, denenen, durum: r ? 'bitti' : 'hata', metin: r?.metin || '', model: r?.model || '', hata: r ? '' : denenen.join('; ') || 'devir sırası boş' }); isYaz(is);
  } catch (e) { Object.assign(is, { durum: 'hata', hata: e.message, son: Date.now() }); isYaz(is); gunluk('devir', e.stack); } finally { birak?.(); }
}
export async function isiBekle(id, sure) { for (const s = Date.now() + sure; Date.now() < s; await uyu(700)) { const i = isOku(id); if (!i || i.durum !== 'sürüyor') return i; } return isOku(id); }
export function devirSonucu(is) {
  const kim = MOTOR_ADLARI[is.motor] || 'Sıradaki yapay zeka', d = (is.degisen || []).map((x) => path.relative(is.kok, x.yol).replace(/\\/g, '/'));
  if (is.durum === 'sürüyor') return `${kim} çalışıyor. İş ${is.id}`;
  if (is.durum === 'hata') return `Devir olmadı: ${is.hata}`;
  return `${kim}:\n\n${is.metin}${d.length ? `\n\nDeğişen dosyalar (${is.kok}): ${d.slice(0, 15).join(', ')}${d.length > 15 ? ` ve ${d.length - 15} dosya daha` : ''}` : ''}`;
}
