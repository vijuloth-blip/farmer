// Exercise the production submit handler with synthetic HTTP responses and no network.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../web-app/js/production.js'), 'utf8');

async function submit(status, response) {
  const fields = new Map();
  const handlers = new Map();
  function field(id) {
    if (!fields.has(id)) fields.set(id, {
      value: '', hidden: true, addEventListener(event, handler) { this[event] = handler; },
      focus() {}, reset() {}
    });
    return fields.get(id);
  }
  const calls = [];
  const fetch = async url => {
    const path = url.pathname;
    calls.push(path);
    const login = path === '/api/v1/admin/auth/login';
    const body = login ? response : {success:true, data: path.endsWith('question')
      ? {id:'fixture', left:2, right:3} : {enabled:false}};
    return {ok: !login || status === 200, status: login ? status : 200,
        headers: {get: ()=>'application/json'}, json: async ()=>body};
  };
  vm.runInNewContext(source, {
    URL, AbortSignal, location:new URL('https://local.invalid/'), fetch,
    document:{getElementById:field, querySelector:()=>({content:'/api/v1/'})},
    window:{location:{origin:'https://local.invalid'}, addEventListener() {}}
  });
  await new Promise(resolve=>setImmediate(resolve));
  field('portal').value = 'admin';
  field('identifier').value = 'fixture';
  field('password').value = 'fixture';
  assert.equal(typeof field('login-form').submit, 'function');
  await field('login-form').submit({preventDefault() {}});
  assert.ok(calls.includes('/api/v1/admin/auth/login'), JSON.stringify({calls,status:field('login-status').textContent,portal:field('portal').value,id:field('identifier').value,pass:field('password').value,api:field('login-fields').disabled}));
  assert.equal(calls.includes('/api/v1/session'), false);
  assert.equal(field('portal-view').hidden, true);
  return field('login-status').textContent;
}

for (const [message, code, expected] of [
  ['Admin privileges required','PORTAL_MISMATCH',/assigned portal/],
  ['Temporary password expired; request Admin reset','TEMP_PASSWORD_EXPIRED',/authorized administrator/],
  ['MFA policy does not block sign-in','MFA_SETUP_REQUIRED',/^Access denied/],
  ['Contact your administrator to change your password','PASSWORD_CHANGE_REQUIRED',/password change/]
]) test(code, async () => {
  assert.match(await submit(403,{message}), expected);
  assert.match(await submit(403,{errors:[code]}), expected);
});
test('empty 403 and server error do not imply a role failure', async () => {
  assert.match(await submit(403,null), /without a reason/);
  assert.match(await submit(500,null), /server logs/);
});
test('unknown denial never renders server text', async () => {
  assert.match(await submit(403,{message:'untrusted'}), /^Access denied/);
});
test('a farmer token never opens admin', async () => {
  assert.match(await submit(200,{success:true,data:{token:'fixture',role:'FARMER'}}), /could not complete/);
});
