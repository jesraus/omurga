// Her test dosyası kendi boş ev klasöründe çalışır, gerçek ayarlara dokunmaz.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
export const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'omurga test ')));
const s = (x) => path.join(import.meta.dirname, 'sahte', x);
Object.assign(process.env, { OMURGA_KULLANICI: path.join(T, 'ev'), OMURGA_EV: path.join(T, 'ev', '.omurga'), CODEX_HOME: path.join(T, 'ev', '.codex'), OMURGA_KOMUT_CLAUDE: s('claude.cjs'), OMURGA_KOMUT_CODEX: s('codex.cjs'), OMURGA_KOMUT_AGY: s('agy.cjs'), SAHTE_IZ: path.join(T, 'iz.jsonl') });
for (const k of ['DEEPSEEK_API_KEY', 'OMURGA_ICERDE', 'CLAUDE_CONFIG_DIR']) delete process.env[k];
fs.mkdirSync(process.env.OMURGA_EV, { recursive: true });
export const y = (p, m = '') => { const f = path.join(T, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, m); return f; };
export const o = (p) => fs.readFileSync(path.isAbsolute(p) ? p : path.join(T, p), 'utf8');
export const iz = () => { try { return o('iz.jsonl').trim().split('\n').map((x) => JSON.parse(x)); } catch { return []; } };
export const izSil = () => fs.rmSync(path.join(T, 'iz.jsonl'), { force: true });
export const cli = (arg, input = '', env = {}) => { const r = spawnSync(process.execPath, [path.join(import.meta.dirname, '..', 'omurga.mjs'), ...arg], { input, encoding: 'utf8', env: { ...process.env, ...env }, cwd: T, timeout: 30000 }); return { kod: r.status, cikti: r.stdout, hata: r.stderr }; };
export const kanca = (g, env) => { const r = cli(['kanca'], JSON.stringify(g), env); return r.cikti ? JSON.parse(r.cikti) : null; };
export const limitKoy = (d) => y('ev/.omurga/limit.json', JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, l]) => [k, { t: Date.now(), pencereler: l.map(([ad, yuzde, model = '', biter = Date.now() + 36e5]) => ({ ad, yuzde, model, biter })) }]))));
export const sohbetKaydi = (p, l) => y(p, l.map(([tip, c, ek]) => JSON.stringify({ type: tip, message: { role: tip, content: c, ...(tip === 'assistant' && { model: 'claude-opus-5-6' }) }, ...ek })).join('\n') + '\n');
export const sil = () => { for (let i = 0; i < 10; i++) try { fs.rmSync(T, { recursive: true, force: true }); return; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } };
