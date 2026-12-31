import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { T, o, sil, y } from './ortak.mjs';
const { girisAdresi, sunucu } = await import('../src/panel.mjs'), { hatirla } = await import('../src/beyin.mjs');
const s = sunucu(); let port, anahtar, cerez, ilkGiris;
const iste = (yol, { yontem = 'GET', baslik = {}, govde } = {}) => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', path: yol, method: yontem, headers: baslik }, (r) => { let g = ''; r.on('data', (d) => (g += d)).on('end', () => ok({ kod: r.statusCode, g, cerez: r.headers['set-cookie']?.[0].split(';')[0] })); }); q.on('error', no); q.end(govde); });
const api = async (yol, g) => { const r = await iste('/api/' + yol, { yontem: g ? 'POST' : 'GET', baslik: { 'x-omurga': anahtar }, govde: g && JSON.stringify(g) }); return { kod: r.kod, ...JSON.parse(r.g) }; };
before(async () => { await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); port = s.address().port; const u = new URL(girisAdresi(port)), r = await iste(u.pathname + u.search); anahtar = /omurga-panel" content="(\w+)"/.exec(r.g)[1]; cerez = r.cerez; ilkGiris = u.pathname + u.search; });
after(() => { s.closeAllConnections(); s.close(); sil(); });

test('anahtarsız, başka siteden gelen ve dosya yolu deneyen istek reddedilir', async () => {
  assert.equal((await iste('/api/durum')).kod, 403); assert.equal((await iste('/', { baslik: { host: 'kotu.com' } })).kod, 403);
  assert.equal((await iste('/api/durum', { baslik: { 'x-omurga': anahtar, origin: 'https://kotu.com' } })).kod, 403);
  for (const p of ['/../src/ayar.mjs', '/%2e%2e/package.json', '/yazi/', '/ayar.json']) assert.equal((await iste(p)).kod, 404, p);
  for (const ad of ['../ayar', '..\\..\\x', 'yok']) assert.equal((await api('beyin', { ad })).kod, 404, ad); assert.equal((await api('is', { id: '../../x' })).kod, 404);
});
test('sayfa yalnız tek kullanımlık adresle ya da çerezle açılır', async () => { assert.equal((await iste('/')).kod, 403); assert.equal((await iste(ilkGiris)).kod, 403); const r = await iste('/', { baslik: { cookie: cerez } }); assert.equal(r.kod, 200); assert.match(r.g, new RegExp(anahtar)); });
test('ayar kaydedilir, bozuk değer düzeltilir', async () => { const r = await api('ayar', { ayar: { devir: { esik: 90, sira: ['deepseek', 'codex', 'x'] }, gorevler: { gorsel: { motor: 'gemini' } } } }); assert.equal(r.ayar.devir.esik, 90); assert.deepEqual(r.ayar.devir.sira, ['deepseek', 'codex']); assert.equal(JSON.parse(o('ev/.omurga/ayar.json')).gorevler.gorsel.motor, 'gemini'); });
test('beyin düzenlenir, bu arada değişen dosyanın üstüne yazılmaz', async () => {
  y('p/AGENTS.md'); hatirla(path.join(T, 'p'), 'ilk'); const a = await api('beyin', { ad: 'p' }); assert.match(a.metin, /ilk/);
  assert.equal((await api('beyin-yaz', { ad: 'p', metin: a.metin + '\nelle\n', surum: a.surum })).kod, 200); assert.equal((await api('beyin-yaz', { ad: 'p', metin: 'ezdi', surum: a.surum })).kod, 409); assert.match((await api('beyin', { ad: 'p' })).metin, /elle/);
});
test('sohbet: mesaj motora gider, yanıt ve oturum döner, boş ve tanınmayan reddedilir', async () => {
  const r = await api('sohbet', { motor: 'gemini', mesaj: 'merhaba' });
  assert.equal(r.kod, 200); assert.equal(r.metin, 'Neon düzeltti.'); assert.equal(r.oturum, 'agy-1');
  assert.equal((await api('sohbet', { motor: 'gemini', mesaj: '   ' })).kod, 400);
  assert.equal((await api('sohbet', { motor: 'yok', mesaj: 'x' })).kod, 400);
});
