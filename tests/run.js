// Roda todos os testes do motor (sem navegador): node tests/run.js
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
let fail = 0;
fs.readdirSync(__dirname).filter(f => /^test_.*\.js$/.test(f)).sort().forEach(f => {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' });
  const last = (r.stdout || '').trim().split('\n').pop();
  console.log((r.status === 0 ? 'OK     ' : 'FALHOU ') + f + (last ? '  → ' + last : ''));
  if (r.status !== 0) { fail++; console.log((r.stderr || '').split('\n').slice(0, 6).join('\n')); }
});
process.exit(fail ? 1 : 0);
