import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registry} from '../vendor/tipcore-0.1.5/registry/products.generated.mjs';
import {registry as previous} from '../vendor/tipcore-0.1.3/registry/products.generated.mjs';
import {validateRegistry, menuModel} from '../vendor/tipcore-0.1.5/registry/registry.mjs';
import {registryForHost} from '../vendor/tipcore-0.1.5/registry/preview-routing.mjs';
const pin=JSON.parse(readFileSync('vendor/tipcore-0.1.5/PIN.json','utf8'));
for(const f of pin.files){const bytes=readFileSync(f.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);}
assert.equal(pin.tipCoreVersion,'0.1.5');assert.equal(registry.registryVersion,'1.2.0');
assert.deepEqual(validateRegistry(registry),[]);
assert.deepEqual(registry,JSON.parse(readFileSync('vendor/tipcore-0.1.5/registry/products.json','utf8')));
assert.deepEqual(registry.products,previous.products,'Every product record, URL, status, source and identity preserved');
assert.deepEqual(registry.menuProductIds,previous.menuProductIds);
assert.deepEqual(registry.pillars.map(p=>[p.id,p.name,p.promise]),[['games','TIP Games','Play the Game'],['studio','TIP Studio','Build the Bag'],['tipos','TIP Training','Build the Player']]);
assert.equal(registry.pillars[2].offeringName,'TIPTraining');
assert.equal(registry.products.some(p=>['tipduel','tiptraining'].includes(p.id)),false);
for(const id of registry.menuProductIds){const model=menuModel(registryForHost(registry,'gavinolearygh.github.io'),id);assert.deepEqual(model.groups.flatMap(g=>g.products).map(p=>p.id),registry.menuProductIds);assert.equal(model.groups[2].name,'TIP Training');}
console.log('PASS exact 0.1.5 registry pin, stable IDs/routes/statuses and seven products; TIPTraining is not a product.');
