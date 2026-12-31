// Claude Code sohbet kaydından işin özünü çıkarır: ne istendi, ne yapıldı, hangi dosyalar değişti.
import { kisalt, sonunuOku } from './ortam.mjs';

const YAZAN = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
// Uygulamanın araya koyduğu notlar kullanıcının sözü değildir.
const temizle = (s) => String(s).replace(/<(system-reminder|command-[a-z]+|local-command-[a-z]+|task-notification|ide_[a-z_]+)\b[^>]*>[\s\S]*?<\/\1>/g, '').trim();
export function sohbetOku(p) {
  const s = { istekler: [], konusma: [], dosyalar: [], sonDosyalar: [], sonIs: 0, model: '', sonCevap: '', kip: '' }; if (!p) return s;
  const dosya = new Set(); let son = new Set();   // son: kullanıcının son isteğinden sonra değişenler
  for (const x of sonunuOku(p).split('\n')) {
    let o; try { o = JSON.parse(x); } catch { continue; }
    if (o.permissionMode && !o.isSidechain) s.kip = o.permissionMode;
    if (o.isSidechain || o.isMeta || !o.message) continue;
    const c = o.message.content, l = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
    if (o.type === 'user') {
      const m = temizle(l.filter((b) => b.type === 'text').map((b) => b.text).join('\n')); if (!m || o.isCompactSummary) continue;
      s.istekler.push(m); son = new Set(); s.sonIs = 0; s.konusma.push(['Kullanıcı', m]);
    } else if (o.type === 'assistant') {
      if (o.message.model && !o.message.model.startsWith('<')) s.model = o.message.model;
      for (const b of l) {
        if (b.type === 'text' && b.text.trim()) { s.konusma.push(['Claude', b.text.trim()]); s.sonCevap = b.text.trim(); }
        else if (b.type === 'tool_use') { s.sonIs++; const f = YAZAN.has(b.name) && (b.input?.file_path || b.input?.notebook_path); if (f) for (const d of [dosya, son]) { d.delete(f); d.add(f); } }
      }
    }
  }
  s.dosyalar = [...dosya].reverse(); s.sonDosyalar = [...son].reverse(); return s;
}
// Son konuşma, sondan başa sığdığı kadar. Kullanıcının sözü daha uzun tutulur.
export function konusmaMetni(s, sinir = 24e3) {
  const l = []; let n = 0;
  for (const [kim, m] of [...s.konusma].reverse()) { const x = `**${kim}:** ${kisalt(m, kim === 'Kullanıcı' ? 4000 : 1500)}`; if (n + x.length > sinir) break; n += x.length; l.push(x); }
  return l.reverse().join('\n\n');
}
