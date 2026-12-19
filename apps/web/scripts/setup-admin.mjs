import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const envPath = path.join(root,'.env.local');
if (existsSync(envPath)) {
  const values = Object.fromEntries(readFileSync(envPath, 'utf8').split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => [line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')]));
  const missing = ['ADMIN_PASSWORD_HASH','ADMIN_SESSION_SECRET'].filter(key => !values[key]);
  if (missing.length || (values.ADMIN_SESSION_SECRET?.length ?? 0) < 32 || !/^[a-f0-9]+:[a-f0-9]{128}$/i.test(values.ADMIN_PASSWORD_HASH || '')) {
    console.error('Incomplete admin configuration. Supply a scrypt salt:hash and a session secret of at least 32 characters in .env.local.');
    process.exit(1);
  }
  console.log('Existing administrator configuration preserved.');
  process.exit(0);
}
const password = randomBytes(15).toString('base64url');
const salt = randomBytes(16).toString('hex');
const hash = scryptSync(password,salt,64).toString('hex');
const secret = randomBytes(48).toString('hex');
mkdirSync(path.join(root,'.data'),{recursive:true});
writeFileSync(envPath,`ADMIN_PASSWORD_HASH=${salt}:${hash}\nADMIN_SESSION_SECRET=${secret}\n`,{mode:0o600});
writeFileSync(path.join(root,'.data','admin-access.txt'),`Локальный кабинет: http://127.0.0.1:3000/admin\nПароль: ${password}\n\nСекретный файл, не публиковать. Пароль хранится на сервере в виде scrypt-хеша.\n`,{mode:0o600});
console.log('Admin configured. Local access details: apps/web/.data/admin-access.txt (not tracked).');
