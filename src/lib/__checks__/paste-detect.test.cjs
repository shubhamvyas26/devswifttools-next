// Self-check for paste-anything detection: node site/detect.test.cjs
const assert = require('node:assert');
const D = require('../paste-detect.js');
const cases = {
  json: '{"a":1,"b":[true,null]}',
  json5: "{a: 1, // note\n b: 'x',}",
  yaml: 'service: billing\nretries: 3\nregions:\n  - eu-west-1\n  - us-east-2',
  xml: '<?xml version="1.0"?><note><to>Ops</to></note>',
  html: '<div class="x"><p>Hi</p></div>',
  sql: 'select id, name from users where active = 1 order by name',
  csv: 'id,name,role\n1,Ada,admin\n2,Linus,dev',
  md: '# Release notes\n\n- Faster **diff**\n- New [docs](/docs)',
  b64: 'aGVsbG8gZnJvbSBEZXZTd2lmdFRvb2xz',
  b64img: 'data:image/png;base64,iVBORw0KGgo=',
  text: 'correct horse battery staple',
  empty: '   '
};
for (const [want, input] of Object.entries(cases)) assert.strictEqual(D.detect(input), want, `detect(${JSON.stringify(input)})`);
assert.deepStrictEqual(D.parseYAML(cases.yaml), { service: 'billing', retries: 3, regions: ['eu-west-1', 'us-east-2'] });
assert.deepStrictEqual(D.parseYAML('items:\n  - name: a\n    n: 1\n  - name: b\n    n: 2'), { items: [{ name: 'a', n: 1 }, { name: 'b', n: 2 }] });
assert.deepStrictEqual(JSON.parse(D.json5ToJSON(cases.json5)), { a: 1, b: 'x' });
assert.deepStrictEqual(D.parseCSV(cases.csv), [{ id: 1, name: 'Ada', role: 'admin' }, { id: 2, name: 'Linus', role: 'dev' }]);
assert.strictEqual(D.toCSV([{ a: 1, b: 'x,y' }]), 'a,b\n1,"x,y"');
assert.ok(D.formatSQL("select a, b from t left join u on t.id = u.id where x = 'from here'").includes("LEFT JOIN u\n  ON t.id = u.id\nWHERE x = 'from here'"));
D.transform('text', 'abc').then(r => {
  assert.strictEqual(r.views[0].text, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  console.log('detect.js self-check: all passed');
});
