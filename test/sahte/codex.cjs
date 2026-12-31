// Sahte Codex: ortam değişkenine göre düzeltir, limit hatası verir ya da bekler.
const fs = require('node:fs'); let g = '';
process.stdin.on('data', (d) => (g += d)).on('end', () => {
  const y = (o) => console.log(JSON.stringify(o)), n = process.env.SAHTE_CODEX || 'duzelt';
  if (process.env.SAHTE_IZ) fs.appendFileSync(process.env.SAHTE_IZ, JSON.stringify({ kim: 'codex', arg: process.argv.slice(2), g, anahtar: !!process.env.DEEPSEEK_API_KEY, icerde: process.env.OMURGA_ICERDE }) + '\n');
  y({ type: 'thread.started', thread_id: 'codex-1' });
  if (n === 'limit') { y({ type: 'turn.failed', error: { message: "You've hit your usage limit." } }); process.exit(1); }
  if (fs.existsSync('hesap.js') && process.argv.includes('workspace-write')) fs.writeFileSync('hesap.js', fs.readFileSync('hesap.js', 'utf8').replace('a - b', 'a + b'));
  y({ type: 'item.completed', item: { type: 'agent_message', text: 'Codex düzeltti.' } }); y({ type: 'turn.completed' });
});
