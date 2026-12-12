const assert=require('node:assert/strict');
const {headers,plan,csv}=require('../docs/brand-sheet.js');
const brands=[{id:10001,limits:[0.8,0.9,0.92]},{id:10002,limits:[0.85,null,null]}];
const rows=csv('\ufeff'+headers.join(',')+'\r\n10001,"0",,不参与\r\n10002,1,,');
const result=plan(rows,brands);
assert.deepEqual(result.map(r=>r.limits),[[0,0.9,null],[1,null,null]]);
assert.deepEqual(brands[0].limits,[0.8,0.9,0.92]);
for(const line of [['10002','不参与'],['101','1'],['10001','1.01'],['10001','-1'],['10001','abc'],['10001','','','']]){
  assert.ok(plan([headers,line],brands)[0].error);
}
assert.ok(plan([...rows,rows[1]],brands).at(-1).error);
assert.throws(()=>plan([['品牌名称']],brands));
assert.throws(()=>plan([headers],brands));
assert.throws(()=>csv('"123'));
console.log('12 import checks passed');
