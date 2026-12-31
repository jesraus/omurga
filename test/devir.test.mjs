import assert from 'node:assert/strict';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { T, iz, izSil, kanca, limitKoy, o, sil, sohbetKaydi, y } from './ortak.mjs';
const { ayarYaz } = await import('../src/ayar.mjs'); const { isler } = await import('../src/isler.mjs'); const { isiBekle, calismaYeri } = await import('../src/devir.mjs'); const { projeDosyasi } = await import('../src/beyin.mjs');
after(sil); const K = path.join(T, 'proje'); let no = 0, S; const kayit = () => path.join(T, `${S}.jsonl`);
const g = (o_, ek) => ({ session_id: S, transcript_path: kayit(), cwd: K, permission_mode: 'default', model: 'claude-opus-5-6', hook_event_name: o_, ...ek });
beforeEach(() => { S = `oturum-${++no}`; izSil(); limitKoy({ claude: [['5 saat', 20]] }); ayarYaz({}); y('proje/AGENTS.md', '# kural'); y('proje/hesap.js', 'a - b\n');
  sohbetKaydi(`${S}.jsonl`, [['user', 'hesap makinesini düzelt'], ['user', '<system-reminder>gizli not</system-reminder>', { isMeta: true }], ['assistant', [{ type: 'text', text: 'Bakıyorum.' }, { type: 'tool_use', name: 'Edit', input: { file_path: path.join(K, 'hesap.js') } }]]]); });
const sonIs = async () => isiBekle(isler(1)[0].id, 15000);

test('limit boşken hiçbir şey devredilmez', () => { assert.equal(kanca(g('PostToolUse')), null); assert.equal(kanca(g('UserPromptSubmit', { prompt: 'x' })), null); assert.equal(iz().length, 0); });
test('işin ortasında %99: Claude durur, Codex aynı sohbetle devralır, bir kez', async () => {
  limitKoy({ claude: [['5 saat', 99]] }); const r = kanca(g('PostToolUse')); assert.equal(r.continue, false); assert.match(r.stopReason, /%99.*Codex/);
  assert.equal(kanca(g('PostToolUse')), null); const is = await sonIs(); assert.equal(is.durum, 'bitti'); assert.equal(o('proje/hesap.js'), 'a + b\n'); assert.equal(iz().length, 1);
  assert.match(iz()[0].g, /hesap makinesini düzelt/); assert.doesNotMatch(iz()[0].g, /gizli not/); assert.match(iz()[0].g, /AGENTS\.md/); assert.match(iz()[0].g, /push/); assert.match(o(projeDosyasi(K).yol), /ChatGPT \(Codex\)/);
});
test('limit doluyken yazılan istek Codex cevabıyla döner, ikinci istek aynı sohbeti sürdürür', () => {
  limitKoy({ claude: [['Hafta', 100]] }); const r = kanca(g('UserPromptSubmit', { prompt: 'toplamayı onar' })); assert.equal(r.decision, 'block'); assert.match(r.reason, /Codex düzeltti\./); assert.match(r.reason, /haftalık/);
  kanca(g('UserPromptSubmit', { prompt: 'bir de çarpma ekle' })); assert.equal(iz().length, 2); assert.ok(iz()[1].arg.includes('resume')); assert.equal(iz()[1].g, 'bir de çarpma ekle');
});
test('limit açılınca Claude yapılanı öğrenir, yalnız bir kez', () => {
  limitKoy({ claude: [['Hafta', 100]] }); kanca(g('UserPromptSubmit', { prompt: 'onar' })); limitKoy({ claude: [['Hafta', 1]] });
  assert.match(kanca(g('UserPromptSubmit', { prompt: 'selam' })).hookSpecificOutput.additionalContext, /Sen yokken[\s\S]*Codex düzeltti/); assert.equal(kanca(g('UserPromptSubmit', { prompt: 'selam' })), null);
});
test('sonuç aynı projedeki başka açık sohbete gitmez, yeni açılana gider', () => {
  limitKoy({ claude: [['Hafta', 100]] }); kanca(g('UserPromptSubmit', { prompt: 'onar' })); limitKoy({ claude: [['Hafta', 1]] });
  assert.equal(kanca(g('UserPromptSubmit', { prompt: 'selam', session_id: 'baska' })), null); assert.match(kanca(g('SessionStart', { session_id: 'yeni-acilan' })).hookSpecificOutput.additionalContext, /Sen yokken/);
});
test('Codex de doluysa sıradaki denenir, kimse yoksa açıkça söylenir', () => {
  limitKoy({ claude: [['Hafta', 100]] }); const r = kanca(g('UserPromptSubmit', { prompt: 'onar' }), { SAHTE_CODEX: 'limit' }); assert.match(r.reason, /Devir olmadı: ChatGPT.*usage limit.*DeepSeek: DEEPSEEK_API_KEY/);
  ayarYaz({ devir: { sira: ['codex', 'gemini'] } }); S = 'yeni'; sohbetKaydi('yeni.jsonl', [['user', 'x']]); assert.match(kanca(g('UserPromptSubmit', { prompt: 'onar' }), { SAHTE_CODEX: 'limit' }).reason, /Neon düzeltti/);
});
test('devretme, kapalı ayar, komutlar ve uygulama bildirimleri Claude\'da kalır', () => {
  limitKoy({ claude: [['Hafta', 100]] }); for (const p of ['/clear', '<task-notification>x</task-notification>', 'devretme', 'sen sürdür']) assert.equal(kanca(g('UserPromptSubmit', { prompt: p })), null, p);
  assert.equal(kanca(g('PostToolUse')), null); S = 'kapali'; ayarYaz({ devir: { acik: false } }); assert.equal(kanca(g('UserPromptSubmit', { prompt: 'x' })), null); assert.equal(iz().length, 0);
});
test('başka modelin limiti, süresi geçmiş limit ve alt ajan devir başlatmaz', async () => {
  limitKoy({ claude: [['Hafta', 100, 'Fable'], ['5 saat', 100, '', Date.now() - 1000]] }); assert.equal(kanca(g('PostToolUse')), null); assert.match(kanca(g('PostToolUse', { model: 'claude-fable-5-2' })).stopReason, /Fable/); await sonIs();
  S = 'alt'; limitKoy({ claude: [['Hafta', 100]] }); assert.equal(kanca(g('PostToolUse', { agent_id: 'a' })), null);
});
test('plan kipinde devralan da yalnız okur', async () => { limitKoy({ claude: [['Hafta', 100]] }); kanca(g('UserPromptSubmit', { prompt: 'onar', permission_mode: 'plan' })); assert.ok(iz()[0].arg.includes('read-only')); assert.equal(o('proje/hesap.js'), 'a - b\n'); });
test('kipi bildirmeyen olayda sohbet kaydına bakılır, plan kipinde devralan yazamaz', async () => {
  sohbetKaydi(`${S}.jsonl`, [['user', 'onar', { permissionMode: 'plan' }]]); kanca(g('StopFailure', { error: 'rate_limit', permission_mode: undefined })); await sonIs(); assert.ok(iz()[0].arg.includes('read-only')); assert.equal(o('proje/hesap.js'), 'a - b\n');
});
test('devralacak herkesin limiti doluysa Claude durdurulmaz', () => { limitKoy({ claude: [['Hafta', 100]], codex: [['Hafta', 100]] }); assert.equal(kanca(g('PostToolUse')), null); assert.equal(kanca(g('UserPromptSubmit', { prompt: 'x' })), null); });
test('limit hatasıyla kesilen iş devredilir, başka hata devredilmez', async () => { kanca(g('StopFailure', { error: 'server_error' })); assert.equal(isler(5).some((x) => x.claude === S), false); kanca(g('StopFailure', { error: 'rate_limit' })); assert.equal((await sonIs()).durum, 'bitti'); });
test('oturum başı: görev dağılımı ve nerede kaldık gelir', () => {
  kanca(g('Stop', { last_assistant_message: 'Toplama düzeldi.' })); const m = kanca(g('SessionStart', { source: 'startup' })).hookSpecificOutput.additionalContext;
  assert.match(m, /Ufak kodlama.*Gemini.*neon.*omurga gorev kucuk-kod/); assert.match(m, /Büyük kodlama.*: sen/); assert.match(m, /hesap makinesini düzelt/); assert.match(m, /Toplama düzeldi/); assert.ok(m.length < 9600);
});
test('iş yapılmayan sohbet eski durumu ezmez', () => { kanca(g('Stop', { last_assistant_message: 'İş bitti.' })); sohbetKaydi(`${S}.jsonl`, [['user', 'teşekkürler'], ['assistant', [{ type: 'text', text: 'Rica ederim' }]]]); kanca(g('Stop', {})); assert.doesNotMatch(o(projeDosyasi(K).yol), /teşekkürler/); });
test('kendi çalıştırdığı yapay zekada kanca susar, bozuk girdi Claude\'u durdurmaz', () => { limitKoy({ claude: [['Hafta', 100]] }); assert.equal(kanca(g('PostToolUse'), { OMURGA_ICERDE: '1' }), null); assert.equal(kanca({ hook_event_name: 'Stop', transcript_path: '/yok' }), null); });
test('iş başka klasördeyse devir oraya gider, ayar klasörüne gitmez', () => { y('bos/x'); const yer = calismaYeri(path.join(T, 'bos'), [path.join(process.env.OMURGA_KULLANICI, '.claude/settings.json'), path.join(K, 'hesap.js')]); assert.equal(yer.kok, K); assert.deepEqual(yer.ekler, [path.join(T, 'bos')]); });
