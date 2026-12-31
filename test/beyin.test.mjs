import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { after, test } from 'node:test';
import { T, cli, o, sil, y } from './ortak.mjs';
const { ara, bolumAl, durumYaz, hatirla, ozet, projeDosyasi } = await import('../src/beyin.mjs');
const { GIZLI_DOSYA, gizle } = await import('../src/gizle.mjs');
after(sil);
y('işler/Çiçek Dükkanı/.git/x'); y('işler/Çiçek Dükkanı/src/a.js'); y('öteki/Çiçek Dükkanı/AGENTS.md');
const A = path.join(T, 'işler/Çiçek Dükkanı'), B = path.join(T, 'öteki/Çiçek Dükkanı');

test('proje alt klasörden de aynı dosyayı bulur, aynı adlı başka proje karışmaz', () => {
  hatirla(path.join(A, 'src'), 'renk mavi', { karar: true }); hatirla(B, 'renk kırmızı', { karar: true });
  assert.equal(projeDosyasi(A).yol, projeDosyasi(path.join(A, 'src')).yol); assert.notEqual(projeDosyasi(A).yol, projeDosyasi(B).yol);
  assert.match(ozet(A).metin, /mavi/); assert.doesNotMatch(ozet(A).metin, /kırmızı/);
});
test('durum yenilenir, başkası devralınca eskisi geçmişe iner, kullanıcının notu durur', () => {
  hatirla(A, 'elle not'); durumYaz(A, { kim: 'Claude', istek: 'sepeti yap', sonuc: 'yarım', dosyalar: [path.join(A, 'src/a.js')] });
  const d = durumYaz(A, { kim: 'ChatGPT (Codex)', istek: 'sepeti bitir', sonuc: 'bitti ## Kararlar' }), m = o(d.yol);
  assert.match(bolumAl(m, 'Nerede kaldık'), /sepeti bitir/); assert.doesNotMatch(bolumAl(m, 'Nerede kaldık'), /sepeti yap/);
  assert.match(bolumAl(m, 'Geçmiş'), /Claude: sepeti yap/); assert.match(bolumAl(m, 'Notlar'), /elle not/); assert.match(bolumAl(m, 'Kararlar'), /mavi/);
});
test('anahtar beyne ve dışarı giden metne yazılmaz', () => {
  const g = ['sk' + '-ant-api03-abcdefghijklmnopqrst', 'gh' + 'p_abcdefghijklmnopqrstuvwxyz0123', 'AI' + 'zaSyA-1234567890abcdefghijklmnopqrstu', 'postgres://ali:cokgizli@host/db', 'password: "hunter2222"'];
  for (const x of g) { const r = gizle(`önce ${x} sonra`); assert.match(r, /\[gizlendi\]/, x); assert.match(r, /önce .* sonra/); }
  hatirla(A, 'anahtar ' + g[0]); assert.doesNotMatch(o(projeDosyasi(A).yol), /abcdefghijklmnopqrst/);
  for (const p of ['a/.env', '.env.local', 'x/server.pem', 'id_rsa', 'C:\\p\\auth.json']) assert.ok(GIZLI_DOSYA.test(p), p); assert.ok(!GIZLI_DOSYA.test('src/environment.ts'));
});
test('genel bilgi her projede görünür, arama Türkçe büyük küçük harfe takılmaz', () => {
  hatirla(A, 'İSTANBUL saatini kullan', { genel: true }); hatirla(B, 'kısa yaz', { genel: true });
  assert.match(ozet(B).metin, /İSTANBUL/); assert.equal(ara('istanbul saatini').length, 1); assert.equal(o('ev/.omurga/beyin/ben.md').match(/^- /gm).length, 2);
});
test('aynı anda yazan on süreç birbirini ezmez', async () => {
  const b = path.join(import.meta.dirname, '../omurga.mjs');
  await Promise.all(Array.from({ length: 10 }, (_, i) => new Promise((ok) => spawn(process.execPath, [b, 'hatirla', '--kok', B, `not-${i}-son`], { stdio: 'ignore' }).on('close', ok))));
  const m = o(projeDosyasi(B).yol); for (let i = 0; i < 10; i++) assert.match(m, new RegExp(`not-${i}-son`));
  assert.ok(!fs.readdirSync(path.join(T, 'ev/.omurga/beyin/projeler')).some((x) => /kilit|yeni$/.test(x)));
});
test('komut satırı okur', () => assert.match(cli(['oku', '--kok', A]).cikti, /sepeti bitir/));
