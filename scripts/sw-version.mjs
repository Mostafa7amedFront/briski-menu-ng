/* بيختم نسخة الـ service worker بختم بيويت مع كل build،
   عشان أي نشر جديد يمسح الكاش القديم ومحدش يفضل على bundle قديم.
   usage: node scripts/sw-version.mjs   (بيشتغل بعد الثلاث بيلدات) */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { join } from 'path';

const dir = 'dist/briski-ng/browser';
const swPath = join(dir, 'sw.js');

if (!existsSync(swPath)) {
  console.error('sw.js مش موجود في ' + dir + ' - البيلد لسه ما خلصش');
  process.exit(1);
}

const files = readdirSync(dir)
  .filter((f) => /\.(js|css|html)$/.test(f))
  .sort();

const h = createHash('sha1');
for (const f of files) h.update(f).update(readFileSync(join(dir, f)));
const stamp = h.digest('hex').slice(0, 10);

const sw = readFileSync(swPath, 'utf8');
const next = sw.replace(/const CACHE = '[^']*';/, `const CACHE = 'briski-${stamp}';`);

if (next === sw && !sw.includes(`briski-${stamp}`)) {
  console.error('مش لاقي سطر CACHE في sw.js - الختم ما اتطبقش');
  process.exit(1);
}

writeFileSync(swPath, next);
console.log('sw cache version = briski-' + stamp);
