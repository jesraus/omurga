const fs = require('node:fs'); const a = process.argv.slice(2);
if (a[0] === 'models') { console.log('Fetching available models...\ngemini-5-neon-medium\tNeon\ngemini-5-neon-high\tNeon H'); process.exit(); }
if (a[0] === 'usage') { console.log('Gemini Models\tWeekly Limit Remaining\t40%\t2099-01-01T00:00:00Z\nGemini Models\tFive Hour Limit Remaining\t90%\t2099-01-01T00:00:00Z'); process.exit(); }
let g = ''; process.stdin.on('data', (d) => (g += d)).on('end', () => {
  const y = (o) => console.log(JSON.stringify(o)), n = process.env.SAHTE_AGY || 'duzelt', m = JSON.parse(g.trim()).message.content;
  if (process.env.SAHTE_IZ) fs.appendFileSync(process.env.SAHTE_IZ, JSON.stringify({ kim: 'agy', arg: a, g: m }) + '\n');
  y({ event: 'init', conversation_id: 'agy-1' });
  if (n === 'limit') { y({ event: 'result', result: { status: 'ERROR', error: 'RESOURCE_EXHAUSTED: quota' } }); return; }
  if (n === 'bos') { y({ event: 'result', result: { conversation_id: 'agy-1', status: 'SUCCESS', response: 'İzin verilmedi.' } }); return; }
  if (n === 'yarim' && !a.includes('--conversation')) fs.writeFileSync('hesap.js', 'module.exports = (a, b) => a * b;\n');
  else if (a.includes('accept-edits')) { fs.writeFileSync('hesap.js', 'module.exports = (a, b) => a + b;\n'); if (n === 'tasan') fs.writeFileSync('baska.js', '// değişti\n'); }
  y({ event: 'result', result: { conversation_id: 'agy-1', status: 'SUCCESS', response: 'Neon düzeltti.' } });
});
