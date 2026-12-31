import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { T, cli, iz, izSil, limitKoy, o, sil, y } from './ortak.mjs';
const { gorevVer, sonucMetni } = await import('../src/gorev.mjs'); const { isGeriAl } = await import('../src/isler.mjs'); const { ayarYaz, ayarOku } = await import('../src/ayar.mjs');
after(sil); const K = path.join(T, 'proje'), BOZUK = 'module.exports = (a, b) => a - b;\n', DENEME = 'node -e "process.exit(require(\'./hesap.js\')(2,3)===5?0:1)"';
beforeEach(() => { izSil(); limitKoy({}); for (const k of ['SAHTE_AGY', 'SAHTE_CODEX', 'DEEPSEEK_API_KEY']) delete process.env[k]; ayarYaz({}); y('proje/hesap.js', BOZUK); y('proje/baska.js', '// eski\n'); y('proje/.env', 'GIZLI=1'); });

test('ufak iş Neon ile yapılır, fark döner, geri alınır', async () => {
  const r = await gorevVer({ tur: 'kucuk-kod', istek: 'topla', kok: K, dosyalar: ['hesap.js'], komut: DENEME });
  assert.equal(r.is.durum, 'bitti'); assert.equal(r.is.motor, 'gemini'); assert.equal(r.is.model, 'gemini-5-neon-medium'); // eski ad yeni sürümde aynı aileye gider
  assert.match(sonucMetni(r), /-module.exports = \(a, b\) => a - b;\n\+module.exports = \(a, b\) => a \+ b;/); assert.match(sonucMetni(r), /geçti/);
  assert.ok(iz()[0].arg.includes('--sandbox')); assert.ok(!iz()[0].arg.some((x) => /dangerous|bypass/.test(x)));
  assert.deepEqual(isGeriAl(r.is.id).alinan, [path.join(K, 'hesap.js')]); assert.equal(o('proje/hesap.js'), BOZUK);
});
test('sonradan elle değişen dosya geri alınmaz', async () => {
  const r = await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K }); y('proje/hesap.js', 'elle\n');
  assert.equal(isGeriAl(r.is.id).atlanan.length, 1); assert.equal(o('proje/hesap.js'), 'elle\n');
});
test('geri alınan hal saklanır, proje dışına bağlanan klasöre yazılmaz', async () => {
  y('proje/alt/a.js', 'eski'); const { cek, geriAl, karsilastir } = await import('../src/anlik.mjs'), bir = cek(K); y('proje/alt/a.js', 'yeni hal'); const d = karsilastir(bir, path.join(T, 'yedek'));
  assert.equal(geriAl(d, path.join(T, 'yedek'), K).alinan.length, 1); assert.equal(o('proje/alt/a.js'), 'eski'); assert.equal(o('yedek/geri-alinan/0-a.js'), 'yeni hal');
  y('dis/a.js', 'yeni hal'); fs.rmSync(path.join(K, 'alt'), { recursive: true }); fs.symlinkSync(path.join(T, 'dis'), path.join(K, 'alt'), 'junction');
  assert.equal(geriAl(d, path.join(T, 'yedek'), K).atlanan.length, 1); assert.equal(o('dis/a.js'), 'yeni hal'); fs.rmSync(path.join(K, 'alt'));
});
test('geri alma, işe verilmeyen dosyaya açıkça istenmedikçe dokunmaz', async () => {
  process.env.SAHTE_AGY = 'tasan'; const r = await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K, dosyalar: ['hesap.js'] });
  assert.deepEqual(isGeriAl(r.is.id).disari, [path.join(K, 'baska.js')]); assert.equal(o('proje/hesap.js'), BOZUK); assert.equal(o('proje/baska.js'), '// değişti\n');
  isGeriAl(r.is.id, true); assert.equal(o('proje/baska.js'), '// eski\n');
});
test('deneme geçmezse aynı yapay zekaya bir daha düzelttirir', async () => {
  process.env.SAHTE_AGY = 'yarim'; const r = await gorevVer({ tur: 'test', istek: 'x', kok: K, komut: DENEME });
  assert.equal(r.is.durum, 'bitti'); assert.equal(iz().length, 2); assert.ok(iz()[1].arg.includes('--conversation'));
});
test('eli boş dönen yapay zekanın işi sıradakine geçer', async () => {
  process.env.SAHTE_AGY = 'bos'; const r = await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K, dosyalar: ['hesap.js'], komut: DENEME });
  assert.equal(r.is.durum, 'bitti'); assert.equal(r.is.motor, 'codex'); assert.match(sonucMetni(r), /Gemini.*değiştirmeden döndü/);
});
test('limiti dolan atlanır: hem işin ortasında hem baştan', async () => {
  process.env.SAHTE_AGY = 'limit'; let r = await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K }); assert.equal(r.is.motor, 'codex'); assert.equal(r.is.durum, 'bitti'); assert.equal(iz().length, 2);
  izSil(); limitKoy({ gemini: [['Hafta', 100]] }); r = await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K }); assert.deepEqual(iz().map((x) => x.kim), ['codex']);
  limitKoy({ gemini: [['Hafta', 100]], codex: [['5 saat', 99]] }); assert.match(sonucMetni(await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K })), /KENDİN YAP/);
});
test('istenmeyen dosya değişirse uyarır', async () => { process.env.SAHTE_AGY = 'tasan'; assert.match(sonucMetni(await gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K, dosyalar: ['hesap.js'] })), /DİKKAT.*baska\.js/); });
test('araştırma yalnız okur, büyük iş ana yapay zekada kalır, görsel çıkmazsa bitti denmez', async () => {
  let r = await gorevVer({ tur: 'inceleme', istek: 'bak', kok: K }); assert.ok(iz()[0].arg.includes('read-only')); assert.equal(o('proje/hesap.js'), BOZUK); assert.equal(r.is.durum, 'bitti');
  assert.ok((await gorevVer({ tur: 'buyuk-kod', istek: 'x', kok: K })).kendin); r = await gorevVer({ tur: 'gorsel', istek: 'ikon', kok: K }); assert.equal(r.is.durum, 'hata'); assert.match(r.is.hata, /görsel/);
});
test('gizli dosya yedeklenmez, anahtar başka yapay zekaya geçmez', async () => {
  process.env.DEEPSEEK_API_KEY = 'x'; await gorevVer({ tur: 'inceleme', istek: 'token=abcdef123456', kok: K }); assert.equal(iz()[0].anahtar, false); assert.equal(iz()[0].icerde, '1'); assert.doesNotMatch(iz()[0].g, /abcdef123456/); assert.match(iz()[0].g, /\.env/);
});
test('aynı klasöre iki iş sırayla girer', async () => { const l = await Promise.all([1, 2].map(() => gorevVer({ tur: 'kucuk-kod', istek: 'x', kok: K }))); assert.ok(l.every((r) => r.is.durum === 'bitti')); assert.equal(l.filter((r) => r.is.degisen.length).length, 1); assert.deepEqual(fs.readdirSync(path.join(T, 'ev/.omurga/kilit')), []); });
test('bozuk ayar varsayılana döner', () => { y('ev/.omurga/ayar.json', '{bozuk'); assert.equal(ayarOku().devir.esik, 99); assert.equal(ayarOku().devir.acik, false); assert.equal(ayarOku().dagitim, false); const a = ayarYaz({ ana: 'yok', devir: { esik: 5, sira: ['codex', 'rm -rf', 'codex'] }, gorevler: { test: { motor: 'codex', model: 'a b;c' } } }); assert.equal(a.ana, 'claude'); assert.equal(a.devir.esik, 50); assert.deepEqual(a.devir.sira, ['codex']); assert.deepEqual(a.gorevler.test, { motor: 'codex', model: '' }); });
test('komut satırı: iş stdin ile de verilir, bilinmeyen tür açıkça söylenir', () => { const r = cli(['gorev', 'kucuk-kod', '--kok', K, '--dosya', 'hesap.js'], 'topla düzelt'); assert.match(r.cikti, /BİTTİ/); assert.match(iz()[0].g, /topla düzelt/); assert.equal(cli(['gorev', 'yok', 'x']).kod, 1); });
