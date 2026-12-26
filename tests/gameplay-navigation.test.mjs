import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
test('V0.1J.2 preserves existing gameplay, motion, save, producer and normal header sources',()=>{
 const protectedFiles=JSON.parse(readFileSync('tests/gameplay-navigation-protected.json'));
 for(const [file,sha] of Object.entries(protectedFiles))assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),sha,file);
 const html=readFileSync('index.html','utf8'),footer=html.match(/<div class="under-table" id="game-controls"[^>]*>(.*?)<\/div>/)[1];
 assert.ok(!footer.includes('id="menu"')&&!footer.includes('id="restart"'));
 assert.ok(html.includes('aria-controls="game-menu-dialog"'));assert.ok(html.includes('<dialog id="game-menu-dialog"'));
});
