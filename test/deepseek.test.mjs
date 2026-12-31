import assert from 'node:assert/strict';
import path from 'node:path';
import { after, test } from 'node:test';
import { T, iz, o, sil, y } from './ortak.mjs';
const { MOTORLAR } = await import('../src/motorlar.mjs');
const { GOREVLER, ayarYaz, kimYapar } = await import('../src/ayar.mjs');
const { gorevVer } = await import('../src/gorev.mjs');
after(sil);

test('deepseek ucu, modeli ve küçük modeli ortam değişkeniyle değişir', () => {
  for (const k of ['OMURGA_DEEPSEEK_URL', 'OMURGA_DEEPSEEK_KUCUK']) delete process.env[k];
  assert.match(MOTORLAR.deepseek.ortam().ANTHROPIC_BASE_URL, /api\.deepseek\.com/);
  process.env.OMURGA_DEEPSEEK_URL = 'https://api.ornek.com/anthropic'; process.env.OMURGA_DEEPSEEK_KUCUK = 'kucuk-model';
  const e = MOTORLAR.deepseek.ortam();
  assert.equal(e.ANTHROPIC_BASE_URL, 'https://api.ornek.com/anthropic'); assert.equal(e.ANTHROPIC_SMALL_FAST_MODEL, 'kucuk-model');
  for (const k of ['OMURGA_DEEPSEEK_URL', 'OMURGA_DEEPSEEK_KUCUK']) delete process.env[k];
});
test('güvenlik görevi salt okunur ve varsayılanı DeepSeek', () => {
  assert.equal(GOREVLER.guvenlik.yazar, false);
  assert.equal(kimYapar('guvenlik', ayarYaz({})).motor, 'deepseek');
});
test('güvenlik işi yalnız okur, dışarıya saldırmamayı ve dosya:satır yazmayı söyler', async () => {
  const dosya = 'const q = "SELECT " + req.body.x;\n'; y('proje/app.js', dosya);
  const r = await gorevVer({ tur: 'guvenlik', istek: 'projeyi denetle', kok: path.join(T, 'proje'), motor: 'gemini' });
  assert.equal(r.is.durum, 'bitti'); assert.ok(iz()[0].arg.includes('plan')); assert.equal(o('proje/app.js'), dosya);
  assert.match(iz()[0].g, /saldırı|exploit/); assert.match(iz()[0].g, /dosya:satır/);
});
