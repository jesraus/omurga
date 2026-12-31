// Sinir sistemi: Claude Code olaylarını dinler. Hiçbir hata Claude'u durdurmaz, günlüğe yazılır.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EV, gunluk, kendisi, kisalt, tarih } from './ortam.mjs';
import { GOREVLER, MOTOR_ADLARI, ayarOku, kimYapar } from './ayar.mjs';
import { enDolu, kayitli, tazelikSiniri } from './limit.mjs';
import { durumYaz, ozet } from './beyin.mjs';
import { calismaYeri, devirBaslat, devirDurumu, devirKaydet, devirSonucu, isiBekle } from './devir.mjs';
import { isOku, isler, isYaz } from './isler.mjs';
import { sohbetOku } from './sohbet.mjs';
import { hazirMi } from './motorlar.mjs';

const BEKLEME = 9 * 6e4;
const arkada = (...arg) => { const [b, a] = kendisi(...arg), c = spawn(b, a, { detached: true, stdio: 'ignore', windowsHide: true, cwd: EV }); c.on('error', () => {}); c.unref(); };
// Kancayı bekletmemek için limit arka planda tazelenir, burada hep son bilinen değer okunur.
function limitTazele() {
  const k = kayitli().claude, y = enDolu(k)?.yuzde || 0; if (Date.now() - Math.max(k?.t || 0, k?.denendi || 0) < tazelikSiniri(y)) return;
  const p = path.join(EV, 'limit.kilit');
  try { if (Date.now() - fs.statSync(p).mtimeMs < 3e4) return; } catch {}
  fs.mkdirSync(EV, { recursive: true }); fs.writeFileSync(p, ''); arkada('_limit');
}
export function limitDoldu(model, a = ayarOku()) { const d = enDolu(kayitli().claude, model); return a.devir.acik && d && d.yuzde >= a.devir.esik ? d : null; }
// Kurulu olan ve bilinen limiti dolmamış olanlar. Kimse yoksa Claude durdurulmaz.
const devralan = (a) => { const L = kayitli(); return a.devir.sira.filter((x) => x !== 'claude' && hazirMi(x).hazir && !(enDolu(L[x])?.yuzde >= a.devir.esik)); };
// Bazı olaylar izin kipini taşımaz, o zaman sohbet kaydına bakılır. Bilinmiyorsa devralan yalnız okur.
const yazabilir = (g) => { const k = g.permission_mode || sohbetOku(g.transcript_path).kip; return !!k && k !== 'plan'; };
const neden = (d) => `Claude'un ${d.ad === 'Hafta' ? 'haftalık' : '5 saatlik'}${d.model ? ` ${d.model}` : ''} limiti %${Math.round(d.yuzde)}`;
// Sürerken yalnız kendi sohbetinin sonucu gelir. Yeni açılan sohbet, projede kimsenin görmediğini de alır.
const sahibi = (o, kok) => (x) => x.claude === String(o || '').replace(/[^\w-]/g, '') || (!!kok && x.sahip === path.resolve(kok));

// Claude yokken yapılanlar, bir kez anlatılır.
function gorulmeyen(oturum, kok) {
  const l = isler(30).filter((x) => x.tur === 'devir' && x.durum !== 'sürüyor' && !x.goruldu && sahibi(oturum, kok)(x)); if (!l.length) return '';
  for (const x of l) { x.goruldu = true; isYaz(x); }
  return `# Sen yokken yapılanlar (Omurga devri)\n\n${l.reverse().map((x) => `**${tarih(x.bas)}, istek:** ${kisalt(x.istek, 400)}\n${kisalt(devirSonucu(x), 1800)}`).join('\n\n')}\n\nDevam etmeden önce bu dosyaların bugünkü haline bak.`;
}
export function dagitimMetni(a = ayarOku()) {
  const [b, l] = kendisi(), komut = [b, ...l].map((x) => `"${x.replace(/\\/g, '/')}"`).join(' ');
  const satir = Object.entries(GOREVLER).map(([k, g]) => { const y = kimYapar(k, a); return `- ${g.ad} (${g.ne}): ${y.ana ? 'sen' : `${MOTOR_ADLARI[y.motor]}${y.model ? `, ${y.model}` : ''} → \`omurga gorev ${k}\``}`; });
  return `Komut: \`${komut}\` (aşağıda kısaca \`omurga\`).\n\n${a.dagitim ? `**Görev dağılımı.** Kullanıcı bunu ayarladı, sormadan uygula:\n${satir.join('\n')}\n\nKullanım: \`omurga gorev <tür> --kok "<proje>" --dosya a.js,b.js --komut "npm test" <<'EOF'\` … iş tarifi … \`EOF\`. Arka planda çalıştır, bu sırada başka dosyada sürdür. Dönen farkı denetle, sorumluluk sende. Beğenmezsen \`omurga geri-al <iş>\`. Tarifini yazmak işi yapmaktan uzun sürecekse kendin yap. "KENDİN YAP" dönerse kendin yap.\n\n` : ''}**Hafıza.** Kalıcı karar ya da tercih duyunca sormadan yaz: \`omurga hatirla --karar "…"\`, her projede geçerliyse \`--genel\`. Şifre ve anahtar yazma. Nerede kalındığı kendiliğinden kaydedilir.`;
}

const OLAY = {
  SessionStart(g) {
    limitTazele(); const b = ozet(g.cwd), s = gorulmeyen(g.session_id, g.cwd);
    return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: kisalt(`# Omurga\n\n${dagitimMetni()}\n\n# Ortak beyin: ${b.proje.ad}\nDosya: ${b.proje.yol.replace(/\\/g, '/')}\n\n${b.metin || 'Bu proje için henüz kayıt yok.'}${s ? `\n\n${s}` : ''}`, 9500) } };
  },
  async UserPromptSubmit(g) {
    limitTazele(); const a = ayarOku(), p = String(g.prompt || '').trim(), d = devirDurumu(g.session_id), dolu = limitDoldu(g.model || '', a);
    const ekle = (m) => (m ? { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: m } } : null);
    // Uygulamanın kendi bildirimleri (<task-notification> gibi) ve / komutları devredilmez.
    if (!dolu || !p || /^[/<]/.test(p) || !devralan(a).length) return ekle(gorulmeyen(g.session_id));
    if (/^devretme\b/i.test(p)) { devirKaydet(g.session_id, { ...d, kapali: dolu.biter || Date.now() + 36e5 }); return ekle(gorulmeyen(g.session_id)); }
    if (d.kapali > Date.now()) return ekle(gorulmeyen(g.session_id));
    const suren = (d.isler || []).map(isOku).find((x) => x?.durum === 'sürüyor'); let is = suren;
    // Süren iş varken gelen istek kaybolmasın: önce biten sonuç, sonra yeni istek.
    if (suren) is = await isiBekle(suren.id, BEKLEME); if (!suren || (is.durum !== 'sürüyor' && !/^(devam|durum|ne oldu|bitti mi|tamam)\b.{0,20}$/i.test(p))) is = await isiBekle(devirBaslat({ oturum: g.session_id, kayit: g.transcript_path, kok: g.cwd, istek: p, neden: neden(dolu), biter: dolu.biter, yaz: yazabilir(g) }).id, suren ? 3e4 : BEKLEME);
    // Önceki iş hâlâ sürüyorsa yeni istek başlamamıştır. Yazılan kaybolmasın diye geri verilir.
    if (suren && is.id === suren.id && is.durum === 'sürüyor') return { decision: 'block', reason: `${neden(dolu)}. ${devirSonucu(is)}\n\nBu isteğin başlamadı, önceki bitince yeniden gönder:\n${p}` };
    return { decision: 'block', reason: `${neden(dolu)}, isteğini devrettim.\n\n${devirSonucu(is)}${is.durum === 'sürüyor' ? '\nBitince "durum" yaz, sonucu göstereyim.' : ''}\n\n(Claude'la sürdürmek için "devretme" yaz.)`, hookSpecificOutput: { hookEventName: 'UserPromptSubmit', suppressOriginalPrompt: true } };
  },
  PostToolUse(g) {
    if (g.agent_id) return null; limitTazele(); const a = ayarOku(), dolu = limitDoldu(g.model || '', a); if (!dolu) return null;
    const d = devirDurumu(g.session_id); if (d.kapali > Date.now() || (d.isler?.length && d.biter > Date.now()) || !devralan(a).length) return null;
    const is = devirBaslat({ oturum: g.session_id, kayit: g.transcript_path, kok: g.cwd, neden: neden(dolu), biter: dolu.biter, yaz: yazabilir(g) });
    return { continue: false, stopReason: `${neden(dolu)}. İşi ${MOTOR_ADLARI[devralan(a)[0]]} devraldı ve arka planda sürdürüyor (iş ${is.id}). Sonucu görmek için "durum" yaz.` };
  },
  Stop(g) {
    const s = sohbetOku(g.transcript_path); if (!s.istekler.length || !s.sonIs) return null;
    durumYaz(calismaYeri(g.cwd, s.sonDosyalar).kok, { kim: 'Claude', istek: s.istekler.at(-1), sonuc: g.last_assistant_message || s.sonCevap, dosyalar: s.sonDosyalar }); return null;
  },
  StopFailure(g) {
    if (g.error !== 'rate_limit' || !ayarOku().devir.acik || !devralan(ayarOku()).length) return null;
    arkada('_limit'); const d = devirDurumu(g.session_id); if (d.kapali > Date.now() || (d.isler || []).map(isOku).some((x) => x?.durum === 'sürüyor' || (x && Date.now() - x.bas < 6e4))) return null;
    devirBaslat({ oturum: g.session_id, kayit: g.transcript_path, kok: g.cwd, neden: "Claude'un limiti doldu", yaz: yazabilir(g) }); return null;
  },
};
export async function kanca() {
  // Omurga'nın çalıştırdığı yapay zekalar kendi kancalarını tetiklemesin.
  if (process.env.OMURGA_ICERDE) return;
  let s = ''; process.stdin.setEncoding('utf8'); for await (const x of process.stdin) s += x;
  try { const g = JSON.parse(s), y = await OLAY[g.hook_event_name]?.(g); if (y) process.stdout.write(JSON.stringify(y)); } catch (e) { gunluk('kanca', e.stack); }
}
