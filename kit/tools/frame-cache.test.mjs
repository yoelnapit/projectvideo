import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { frameCache } from './frame-cache.mjs';

test('partial resume checks each frame against its own inputs and bytes', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'videoai-cache-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const web = path.join(dir,'web'), dest = path.join(dir,'frames');
  await mkdir(web);
  await mkdir(dest);
  const asset = path.join(web,'beats.json');
  const a = path.join(dest,'f0000.jpg'), b = path.join(dest,'f0001.jpg');
  await writeFile(asset,'{}');
  const open = (width=540) => frameCache(web,dest,{width});
  const initial = await open();
  await writeFile(a,'legacy');
  assert.equal(await initial.matches(a), false);
  await initial.save(a, Buffer.from('A'));
  await initial.save(b, Buffer.from('B'));
  assert.equal(await (await open()).matches(a), true);
  assert.equal(await (await open(1080)).matches(a), false);
  await writeFile(asset,'{"lift":51}');
  const revised = await open();
  assert.equal(await revised.matches(a), false);
  await revised.save(a, Buffer.from('new'));
  assert.equal(await revised.matches(b), false);
  await writeFile(a,'corrupt');
  assert.equal(await revised.matches(a), false);
  await assert.rejects(frameCache(web,web,{}), /outside/);
});

test('frame-local grades keep adjacent receipts reusable',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'videoai-grade-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const web=path.join(dir,'web'), dest=path.join(dir,'frames');
 await mkdir(web);await mkdir(dest);
 const a=path.join(dest,'f0000.jpg'),b=path.join(dest,'f0001.jpg');
 const c=await frameCache(web,dest,{width:360});
 await c.save(a,Buffer.from('A'),{sat:.9});
 await c.save(b,Buffer.from('B'));
 assert.equal(await c.matches(a,{sat:.9}),true);
 assert.equal(await c.matches(a,{sat:1}),false);
 assert.equal(await c.matches(a),false);
 assert.equal(await c.matches(b),true);
});
