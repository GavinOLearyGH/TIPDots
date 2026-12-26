import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const read=p=>readFileSync(p);
const upstream=process.argv[2];assert.ok(upstream,'Supply the pinned TIPCore checkout');
const pin=JSON.parse(read('vendor/tipcore-0.5.0/PIN.json'));
const manifest=JSON.parse(read(resolve(upstream,'dist/bundle-manifest.json')));
assert.equal(manifest.tipCoreVersion,pin.tipCoreVersion);
assert.equal(manifest.dailyTouchVersion,pin.dailyTouchVersion);
assert.equal(manifest.registryVersion,pin.registryVersion);
assert.equal(manifest.activityStatusVersion,'1.2.0');
assert.equal(manifest.designSystemVersion,'1.1.0');
for(const f of pin.files){
 assert.equal(manifest.sha256[f.upstreamPath],f.sha256,f.upstreamPath);
 assert.deepEqual(read(f.path),read(resolve(upstream,f.upstreamPath)),f.path);
}
console.log('All 12 pinned files (Daily Touch slice and generated registry) match pinned TIPCore bundle manifest and source bytes.');
