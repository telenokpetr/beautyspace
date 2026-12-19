import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:3000';
const headers = {'Content-Type':'application/json',Origin:base};
const original = await fetch(`${base}/api/appearance`).then(r=>r.json());
const unauthorized = await fetch(`${base}/api/appearance`,{method:'PUT',headers,body:JSON.stringify({theme:'coffee',decoration:'none'})});
assert.equal(unauthorized.status,401,'Visitors cannot change appearance');
const invalidLogin = await fetch(`${base}/api/admin/login`,{method:'POST',headers,body:JSON.stringify({password:'invalid-test-password'})});
assert.equal(invalidLogin.status,401);
const loginPage = await fetch(`${base}/admin/appearance`).then(r=>r.text());
assert.ok(loginPage.includes('Пароль администратора'),'Settings require admin login');
assert.ok(!loginPage.includes('01 / Палитра сайта'),'Theme controls are not rendered to visitors');
const access = await readFile(path.resolve(import.meta.dirname,'../.data/admin-access.txt'),'utf8');
const password = access.match(/^Пароль: (.+)$/m)?.[1];
assert.ok(password,'Local credential file exists');
const login = await fetch(`${base}/api/admin/login`,{method:'POST',headers,body:JSON.stringify({password})});
assert.equal(login.status,200,'Admin login works');
const cookie = login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
const adminHeaders = {...headers,Cookie:cookie};
try {
  const forbidden = await fetch(`${base}/api/appearance`,{method:'PUT',headers:{...adminHeaders,Origin:'https://invalid.example'},body:JSON.stringify(original)});
  assert.equal(forbidden.status,403,'Cross-origin changes are rejected');
  const invalid = await fetch(`${base}/api/appearance`,{method:'PUT',headers:adminHeaders,body:JSON.stringify({theme:'unknown',decoration:'none'})});
  assert.equal(invalid.status,400,'Unregistered themes are rejected');
  for (const [i,theme] of ['dim','coffee','sunset','silk','nord'].entries()) {
    const value = {theme,decoration:i%2?'none':'new-year'};
    const response = await fetch(`${base}/api/appearance`,{method:'PUT',headers:adminHeaders,body:JSON.stringify(value)});
    assert.equal(response.status,200);
    assert.deepEqual(await fetch(`${base}/api/appearance`).then(r=>r.json()),value);
    const publicPage = await fetch(base).then(r=>r.text());
    assert.ok(publicPage.includes(`data-theme="${theme}"`),`${theme} is rendered for visitors`);
    assert.ok(publicPage.includes(`data-decoration="${value.decoration}"`));
  }
  const adminPage = await fetch(`${base}/admin/appearance`,{headers:{Cookie:cookie}}).then(r=>r.text());
  assert.ok(adminPage.includes('01 / Палитра сайта'),'Authorized admin sees palette controls');
  console.log('PASS: protected admin, invalid password, CSRF, validation, all five themes, both decorations, public rendering.');
} finally {
  const restored = await fetch(`${base}/api/appearance`,{method:'PUT',headers:adminHeaders,body:JSON.stringify(original)});
  assert.equal(restored.status,200,'Original settings restored');
  await fetch(`${base}/api/admin/logout`,{method:'POST',headers:adminHeaders});
}
