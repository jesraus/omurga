#!/usr/bin/env node
// Omurga: yapay zekaların ortak beyni ve sinir sistemi.
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { EXE, SURUM, tarih } from './src/ortam.mjs';
import { GOREVLER, MOTOR_ADLARI, ayarOku, kimYapar } from './src/ayar.mjs';

const YARDIM = `Omurga ${SURUM}: yapay zekaların ortak beyni ve sinir sistemi

  omurga kur [--evet]               Claude, Codex ve Gemini'ye bağlan
  omurga panel                      Ayar ekranını aç
  omurga gorev <tür> "<iş>"         İşi ayardaki yapay zekaya yaptır
      --kok <klasör> --dosya a,b --komut "npm test" --motor codex --model <ad> --cikti <klasör>
      türler: ${Object.keys(GOREVLER).join(', ')}
  omurga isler | is <no>            Verilen işler
  omurga geri-al <no> [--hepsi]     O işin değiştirdiği dosyaları eski haline getir
  omurga devret "<iş>"              İşi sıradaki yapay zekaya devret
  omurga limit                      Limitlerin ne kadarı gitti
  omurga oku | ara "<söz>"          Ortak beyni oku
  omurga hatirla [--karar|--genel] "<bilgi>"
  omurga durum-yaz "<istek>" "<sonuç>" [--kim Codex]
  omurga ayar                       Görev dağılımını göster
  omurga kaldir                     Bağlantıları sök (beyin kalır)`;

const yazdir = (s) => process.stdout.write(s + '\n');
const olmadi = (m) => { process.stderr.write(m + '\n'); process.exitCode = 1; };
const stdin = async () => { if (process.stdin.isTTY) return ''; let s = ''; process.stdin.setEncoding('utf8'); for await (const x of process.stdin) s += x; return s.trim(); };
const limitMetni = (d) => Object.entries(d).map(([m, x]) => {
  const p = (x.pencereler || []).map((w) => `${w.ad}${w.model ? ` (${w.model})` : ''} %${Math.round(w.yuzde)}${w.biter ? `, ${tarih(w.biter)} yenilenir` : ''}`);
  return `${MOTOR_ADLARI[m]}: ${p.join(' · ') || 'okunamadı'}`;
}).join('\n');

const KOMUT = {
  async kanca() { await (await import('./src/kanca.mjs')).kanca(); },
  async _limit() { await (await import('./src/limit.mjs')).tazele(); },
  async _devir([id]) { await (await import('./src/devir.mjs')).devirYurut(id); },
  async panel(_, v) { await (await import('./src/panel.mjs')).panelAc({ port: Number(v.port) || 0, tarayici: !v.acma }); },

  async kur(_, v) {
    const { kur, durumOku } = await import('./src/kur.mjs');
    yazdir(`Bulunanlar:\n${Object.values(durumOku().motorlar).map((x) => `  ${x.hazir ? '✓' : '–'} ${x.ad}${x.neden ? ` (${x.neden})` : ''}`).join('\n')}

Kurulum Claude Code ayarına kanca, skill klasörüne Omurga, Codex ve Gemini talimatına kısa bir not ekler. Eski dosyaların yedeği alınır.
Bundan sonra dağıtılan işlerin metni ve ilgili dosyalar, seçili yapay zekaların şirketlerine (Google, OpenAI, DeepSeek) sorulmadan gider.
Claude'un limiti %99 olunca sohbetin son bölümü de devralana gider. İkisi de panelden kapatılır.
`);
    if (!v.evet) {
      if (!process.stdin.isTTY) return olmadi('Onaylamak için: omurga kur --evet');
      const r = readline.createInterface({ input: process.stdin, output: process.stdout }), c = await r.question('Kurulsun mu? (e/h) '); r.close();
      if (!/^e/i.test(c.trim())) return olmadi('Kurulmadı.');
    }
    yazdir(kur().join('\n') + '\n\nHazır. Yeni açtığın Claude sohbetinde çalışır. Ayar ekranı: omurga panel');
  },
  async kaldir() { yazdir((await import('./src/kur.mjs')).kaldir().join('\n')); },

  async gorev([tur, ...s], v) {
    const { gorevVer, sonucMetni } = await import('./src/gorev.mjs');
    const dosyalar = (v.dosya || []).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean);
    const r = await gorevVer({ tur, istek: s.join(' ').trim() || await stdin(), kok: v.kok || process.cwd(), dosyalar, komut: v.komut, motor: v.motor, model: v.model, cikti: v.cikti });
    yazdir(sonucMetni(r)); if (r.is?.durum === 'hata') process.exitCode = 1;
  },
  async isler() {
    const { isler } = await import('./src/isler.mjs');
    yazdir(isler(20).map((x) => `${x.id}  ${x.durum.padEnd(8)} ${(GOREVLER[x.tur]?.ad || 'Devir').padEnd(16)} ${(MOTOR_ADLARI[x.motor] || '-').padEnd(22)} ${x.istek.replace(/\s+/g, ' ').slice(0, 70)}`).join('\n') || 'Henüz iş yok.');
  },
  async is([id]) {
    const { isOku, isKlasoru } = await import('./src/isler.mjs'), i = isOku(id); if (!i) return olmadi('Böyle bir iş yok.');
    if (i.tur === 'devir') return yazdir((await import('./src/devir.mjs')).devirSonucu(i));
    if (i.durum === 'sürüyor') return yazdir(`Sürüyor: ${MOTOR_ADLARI[i.motor]}`);
    const { farkMetni } = await import('./src/anlik.mjs'), { sonucMetni } = await import('./src/gorev.mjs');
    yazdir(sonucMetni({ is: i, fark: farkMetni(i.degisen || [], `${isKlasoru(id)}/yedek`, i.kok) }));
  },
  async 'geri-al'([id], v) {
    const r = (await import('./src/isler.mjs')).isGeriAl(id, v.hepsi); if (!r) return olmadi('Geri alınacak bir şey yok.');
    yazdir(`Geri alındı: ${r.alinan.join(', ') || 'hiçbiri'}${r.atlanan.length ? `\nSonradan değiştiği için dokunmadım: ${r.atlanan.join(', ')}` : ''}${r.disari.length ? `\nİşin dosya listesinde yok, başkası değiştirmiş olabilir: ${r.disari.join(', ')}\nOnları da almak için --hepsi ekle.` : ''}`);
  },
  async devret(s, v) {
    const { devirBaslat, isiBekle, devirSonucu } = await import('./src/devir.mjs'), istek = s.join(' ').trim() || await stdin(); if (!istek) return olmadi('Ne yapılacağını yaz.');
    const is = await isiBekle(devirBaslat({ oturum: `elle-${Date.now()}`, kayit: v.kayit, kok: v.kok || process.cwd(), istek, neden: 'kullanıcı devretti', yaz: true }).id, 60 * 6e4);
    yazdir(devirSonucu(is)); if (is.durum === 'hata') process.exitCode = 1;
  },
  async limit() { yazdir(limitMetni(await (await import('./src/limit.mjs')).tazele())); },

  async oku(_, v) { const b = (await import('./src/beyin.mjs')).ozet(v.kok || process.cwd()); yazdir(`Proje: ${b.proje.ad}\nDosya: ${b.proje.yol}\n\n${b.metin || 'Bu proje için henüz kayıt yok.'}`); },
  async ara(s) { yazdir((await import('./src/beyin.mjs')).ara(s.join(' ')).map((x) => `${x.ad}:${x.satir}  ${x.metin}`).join('\n') || 'Bulunamadı.'); },
  async hatirla(s, v) {
    const m = s.join(' ').trim() || await stdin(); if (!m) return olmadi('Ne hatırlanacağını yaz.');
    yazdir('Kaydedildi: ' + (await import('./src/beyin.mjs')).hatirla(v.kok || process.cwd(), m, { genel: v.genel, karar: v.karar, kim: v.kim }));
  },
  async 'durum-yaz'([istek, sonuc], v) {
    if (!istek || !sonuc) return olmadi('Kullanım: omurga durum-yaz "<istek>" "<sonuç>"');
    yazdir('Kaydedildi: ' + (await import('./src/beyin.mjs')).durumYaz(v.kok || process.cwd(), { kim: v.kim || 'Başka yapay zeka', istek, sonuc }).yol);
  },
  async ayar() {
    const a = ayarOku(), satir = Object.entries(GOREVLER).map(([k, g]) => { const y = kimYapar(k, a); return `  ${g.ad.padEnd(16)} ${MOTOR_ADLARI[y.motor]}${y.model ? ` · ${y.model}` : ''}`; });
    yazdir(`Ana yapay zeka: ${MOTOR_ADLARI[a.ana]}\n${satir.join('\n')}\nDağıtım: ${a.dagitim ? 'açık' : 'kapalı'}\nDevir: ${a.devir.acik ? `%${a.devir.esik} olunca ${a.devir.sira.map((x) => MOTOR_ADLARI[x]).join(', sonra ')}` : 'kapalı'}`);
  },
};

async function basla() {
  const [ad = EXE ? 'panel' : 'yardim', ...kalan] = process.argv.slice(2);
  if (['yardim', '-h', '--help', 'help'].includes(ad)) return yazdir(YARDIM);
  if (['-v', '--version', 'surum'].includes(ad)) return yazdir(SURUM);
  if (!Object.hasOwn(KOMUT, ad)) return olmadi(`Bilinmeyen komut: ${ad}\n\n${YARDIM}`);
  const m = { type: 'string' }, b = { type: 'boolean' };
  const { values, positionals } = parseArgs({ args: kalan, allowPositionals: true, options: { kok: m, dosya: { ...m, multiple: true }, komut: m, motor: m, model: m, cikti: m, kim: m, kayit: m, port: m, evet: b, genel: b, karar: b, acma: b, hepsi: b } });
  await KOMUT[ad](positionals, values);
}
basla().catch((e) => olmadi(`Omurga: ${e.message}`));
