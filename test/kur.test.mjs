import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { T, cli, o, sil, y } from './ortak.mjs';
const { claudeCoz, codexCoz, enDolu, geminiCoz, tazele } = await import('../src/limit.mjs');
after(sil);
const ESKI = { model: 'opus', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'benim.sh' }] }], PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'duvar.py' }] }] } };
test('kurulum mevcut ayarı korur, iki kez kurulunca çoğalmaz, kaldırınca iz kalmaz', () => {
  y('ev/.claude/settings.json', JSON.stringify(ESKI)); y('ev/.codex/AGENTS.md', '# Benim kurallarım\n'); y('ev/.gemini/x');
  assert.equal(cli(['kur']).kod, 1); assert.deepEqual(JSON.parse(o('ev/.claude/settings.json')), ESKI); // onaysız kurmaz
  for (let i = 0; i < 2; i++) assert.equal(cli(['kur', '--evet']).kod, 0);
  const s = JSON.parse(o('ev/.claude/settings.json')); assert.equal(s.model, 'opus'); assert.equal(s.hooks.Stop.length, 2); assert.equal(s.hooks.Stop[0].hooks[0].command, 'benim.sh'); assert.equal(s.hooks.UserPromptSubmit.length, 1);
  const h = s.hooks.UserPromptSubmit[0].hooks[0]; assert.ok(fs.existsSync(h.args[0])); assert.doesNotMatch(o('ev/.claude/skills/omurga/SKILL.md'), /\{\{/); assert.equal(o('ev/.codex/AGENTS.md').match(/omurga:basla/g).length, 1); assert.match(o('ev/.gemini/GEMINI.md'), /Omurga/);
  assert.equal(cli(['kaldir']).kod, 0); assert.deepEqual(JSON.parse(o('ev/.claude/settings.json')), ESKI); assert.equal(o('ev/.codex/AGENTS.md'), '# Benim kurallarım\n'); assert.ok(!fs.existsSync(path.join(T, 'ev/.claude/skills/omurga'))); assert.ok(fs.existsSync(path.join(T, 'ev/.omurga/beyin')));
});
test('bozuk Claude ayarına dokunmaz', () => { y('ev/.claude/settings.json', '{bozuk'); const r = cli(['kur', '--evet']); assert.equal(r.kod, 1); assert.match(r.hata, /Dokunmadım/); assert.equal(o('ev/.claude/settings.json'), '{bozuk'); assert.ok(!fs.existsSync(path.join(T, 'ev/.claude/skills/omurga'))); });
test('kullanıcının kendi omurga skill\'i yedeklenir, eklediği dosya silinmez', () => {
  y('ev/.claude/settings.json', '{}'); y('ev/.claude/skills/omurga/SKILL.md', '---\nname: omurga\n---\nbenim'); y('ev/.claude/skills/omurga/not.txt', 'kalsın');
  cli(['kur', '--evet']); assert.match(o('ev/.claude/skills/omurga/SKILL.md.omurga-yedek'), /benim/); cli(['kaldir']); assert.equal(o('ev/.claude/skills/omurga/not.txt'), 'kalsın'); assert.ok(!fs.existsSync(path.join(T, 'ev/.claude/skills/omurga/SKILL.md')));
});
test('limitler okunur', async () => {
  const d = await tazele(); assert.equal(enDolu(d.claude, 'claude-opus-5-6').yuzde, 10); assert.equal(enDolu(d.claude, 'claude-fable-5-2').yuzde, 100); assert.equal(enDolu(d.gemini).yuzde, 60);
  assert.equal(claudeCoz({ rate_limits: { five_hour: { utilization: 12, resets_at: '2099-01-01T00:00:00Z' } } })[0].yuzde, 12); assert.equal(claudeCoz({}), null); assert.equal(geminiCoz('hata'), null);
  assert.deepEqual(codexCoz({ primary: { used_percent: 80, window_minutes: 300, resets_at: 1 }, secondary: { used_percent: 42, window_minutes: 10080, resets_at: 4e9 } }).map((x) => x.yuzde), [0, 42]);
});
