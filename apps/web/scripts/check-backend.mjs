import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, cp, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const root = path.resolve(import.meta.dirname, '..');
await access(path.join(root,'.next/standalone/apps/web/server.js'));
await cp(path.join(root,'public'),path.join(root,'.next/standalone/apps/web/public'),{recursive:true});
await cp(path.join(root,'.next/static'),path.join(root,'.next/standalone/apps/web/.next/static'),{recursive:true});
const data = await mkdtemp(path.join(tmpdir(), 'beautyspace-check-'));
const password = randomBytes(20).toString('hex');
const salt = randomBytes(16).toString('hex');
const base = 'http://127.0.0.1:3098';
const publicOrigin = 'https://xn--e1aganlgfct3kc.xn----7sbbavac4bevfuncq0u.xn--p1ai';
const child = spawn(process.execPath, ['.next/standalone/apps/web/server.js'], {
  cwd: root, env: { ...process.env, HOSTNAME: '127.0.0.1', PORT: '3098', BEAUTYSPACE_DATA_DIR: data, ADMIN_PASSWORD_HASH: `${salt}:${scryptSync(password,salt,64).toString('hex')}`, ADMIN_SESSION_SECRET: randomBytes(48).toString('hex'), ADMIN_ALLOWED_ORIGINS: base }, stdio: ['ignore','pipe','pipe']
});
let logs = '';
child.stdout.on('data', chunk => { logs += chunk; }); child.stderr.on('data', chunk => { logs += chunk; });
async function request(url, method='GET', value, cookie='', source='owner', origin=base) {
  return fetch(base + url, { method, headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Real-IP': source, Cookie: cookie }, body: value === undefined ? undefined : JSON.stringify(value) });
}
try {
  let ready = false;
  for (let i=0;i<120;i++) {
    try { if ((await fetch(base + '/api/appearance')).ok) { ready=true; break; } } catch {}
    if (child.exitCode !== null) throw new Error('Test server exited');
    await delay(500);
  }
  assert.ok(ready, 'Production server starts');
  for(const asset of ['/fonts/Unbounded.ttf','/fonts/GolosText.ttf','/motion/club-loop.mp4']) assert.equal((await request(asset)).status,200);
  assert.equal((await request('/api/leads')).status,401);
  assert.equal((await request('/api/appearance','PUT',{theme:'coffee',decoration:'none'})).status,401);
  for(let i=0;i<10;i++) assert.equal((await request('/api/admin/login','POST',{password:'wrong'},'','other')).status,401);
  assert.equal((await request('/api/admin/login','POST',{password:'wrong'},'','other')).status,429);
  const login = await request('/api/admin/login','POST',{password});
  assert.equal(login.status,200,'Another source can still sign in');
  const cookie = login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
  assert.match(login.headers.get('set-cookie'),/HttpOnly/i);
  assert.equal((await request('/api/design-book')).status,401);
  const design = await (await request('/api/design-book','GET',undefined,cookie)).json();
  const edited = {...design.book,title:'Проверка дизайн-бука'};
  assert.equal((await request('/api/design-book','PUT',{book:edited,version:design.version},cookie,'owner','https://invalid.example')).status,403);
  assert.equal((await request('/api/design-book','PUT',{book:edited,version:design.version},cookie)).status,200);
  assert.equal((await request('/api/design-book','PUT',{book:design.book,version:design.version},cookie)).status,409);
  assert.equal((await (await request('/api/design-book','GET',undefined,cookie)).json()).book.title,edited.title);
  assert.equal((await request('/api/design-book','PUT',{book:{...edited,theme:'bad'},version:design.version+1},cookie)).status,400);
  assert.equal((await request('/admin/design','GET',undefined,cookie)).status,200);
  {
    const latest = await (await request('/api/design-book','GET',undefined,cookie)).json();
    const longBook = { ...latest.book };
    for (const key of ['concept','audience','promise','voice','imagery','motion','print']) longBook[key] = 'Ж'.repeat(2500);
    longBook.title = 'Ж'.repeat(80); longBook.subtitle = 'Ж'.repeat(160);
    assert.ok(Buffer.byteLength(JSON.stringify({ book: longBook, version: latest.version })) > 25000, 'the regression case exceeds the old 25 KB limit');
    assert.equal((await request('/api/design-book','PUT',{book:longBook,version:latest.version},cookie)).status,200,'max-length Cyrillic design book is accepted');
    assert.equal((await (await request('/api/design-book','GET',undefined,cookie)).json()).book.concept.length,2500);
    assert.equal((await request('/api/design-book','PUT',{book:{...longBook,concept:'Ж'.repeat(2501)},version:latest.version+1},cookie)).status,400);
  }

  const admin = await request('/admin', 'GET', undefined, cookie);
  assert.equal(admin.status,200);
  assert.ok((await admin.text()).includes('CRM'));
  const lead = {id:randomBytes(16).toString('hex'),name:'Проверка',contact:'@test',source:'Встреча',status:'Новый',role:'Лиды'};
  assert.equal((await request('/api/leads','POST',lead,'','visitor',publicOrigin)).status,201);
  assert.equal((await request('/api/leads','POST',lead,'','visitor',publicOrigin)).status,201);
  const rows = await (await request('/api/leads','GET',undefined,cookie)).json();
  assert.equal(rows.length,1,'Retried lead is stored once and visible to admin');
  assert.equal((await request('/api/leads','POST',{...lead,name:'Другая заявка'},'','visitor',publicOrigin)).status,409,'same id with different data is rejected');
  assert.equal((await request('/api/leads','GET',undefined,cookie).then(r=>r.json()))[0].name,lead.name,'conflicting retry does not overwrite the lead');
  assert.equal((await request('/api/leads','PATCH',{id:lead.id,role:'Клиенты'},cookie)).status,200,'partial PATCH: role');
  assert.equal((await request('/api/leads','PATCH',{id:lead.id,status:'Связались'},cookie)).status,200,'partial PATCH: status');
  const patched = (await (await request('/api/leads','GET',undefined,cookie)).json())[0];
  assert.equal(patched.role,'Клиенты','partial PATCH does not clobber role');
  assert.equal(patched.status,'Связались','partial PATCH does not clobber status');
  assert.equal((await request('/api/leads','POST',lead,'','visitor',publicOrigin)).status,201,'original retry stays idempotent after admin edits');
  assert.equal((await request('/api/leads','PATCH',{id:lead.id},cookie)).status,400);
  assert.equal((await request('/api/leads','PATCH',{id:lead.id,status:'Неизвестно'},cookie)).status,400);
  assert.equal((await request('/api/leads','PATCH',{id:lead.id,unknown:'x'},cookie)).status,400);
  assert.equal((await request('/api/leads','PATCH',{id:'missing-id',status:'Новый'},cookie)).status,404);
  assert.equal((await request('/api/leads','PATCH',lead)).status,401);
  assert.equal((await request('/api/leads','POST',lead,'','visitor','https://invalid.example')).status,403);
  assert.equal((await request('/api/leads','POST',{...lead,name:''},cookie)).status,400);
  assert.equal((await request('/api/leads','POST',{...lead,contact:'x'.repeat(5000)},cookie)).status,400);
  assert.equal((await request('/api/appearance','PUT',{theme:'unknown',decoration:'none'},cookie)).status,400);
  assert.equal((await request('/api/appearance','PUT',{theme:'coffee',decoration:'none'},cookie,'owner','https://invalid.example')).status,403);
  for (const [i,theme] of ['dim','coffee','sunset','silk','nord'].entries()) {
    const value = {theme,decoration:i%2?'none':'new-year'};
    assert.equal((await request('/api/appearance','PUT',value,cookie)).status,200);
    assert.deepEqual(await (await request('/api/appearance')).json(),value);
    assert.ok((await (await request('/')).text()).includes(`data-theme="${theme}"`));
  }
  await writeFile(path.join(data,'appearance.json'),'{');
  assert.deepEqual(await (await request('/api/appearance')).json(),{theme:'dim',decoration:'new-year'});
  for (const page of ['/','/showcase','/event','/landing']) assert.equal((await request(page)).status,200);
  assert.ok((await (await request('/showcase')).text()).includes('https://xn--80ae6acdbhbidhe.'));
  assert.equal((await request('/api/admin/logout','POST',{},cookie)).status,200);
  console.log('PASS production HTTP: auth, per-source throttling, CSRF, lead persistence/retry/conflict/partial PATCH/validation, design-book max length, five themes, damaged settings and public pages.');
} catch(error) { console.error(logs); throw error; }
finally { if (child.exitCode === null) { child.kill(); await new Promise(resolve => child.once('close',resolve)); } await rm(data,{recursive:true,force:true}); }
