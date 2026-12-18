// scripts/checkAll.js — node --check untuk semua file sumber
import { readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const SKIP = ['node_modules', '.env'];

function collect(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP.includes(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...collect(full));
    else if (entry.endsWith('.js')) files.push(full);
  }
  return files;
}

let failCount = 0;
for (const f of collect(ROOT)) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    console.log('OK  ', path.relative(ROOT, f));
  } catch (e) {
    failCount += 1;
    console.error('FAIL', path.relative(ROOT, f), String(e.stderr));
  }
}
process.exit(failCount ? 1 : 0);
