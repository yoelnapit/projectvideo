import { createHash } from 'node:crypto';
import { readFile, readdir, mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const digest = data => createHash('sha256').update(data).digest('hex');

// Per-frame provenance keeps partial rerenders from blessing older frames.
export async function frameCache(root, dest, settings) {
  const rel = path.relative(root, dest);
  if (!rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)))
    throw Error('Keep frame output outside the web folder.');
  const files = [];
  async function visit(dir) {
    for (const name of (await readdir(dir, {withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
      const file = path.join(dir, name.name);
      if (name.isDirectory()) await visit(file);
      else if (name.isFile()) files.push([path.relative(root,file), digest(await readFile(file))]);
      else throw Error('Expected regular scene assets: ' + file);
    }
  }
  await visit(root);
  const key = digest(JSON.stringify([settings, files]));
  const folder = path.join(dest, '.videoai');
  await mkdir(folder, {recursive:true});
  const receipt = file => path.join(folder, path.basename(file) + '.sha256');
  return {
    async matches(file,local=null) {
      const stamp=local===null?key:digest(JSON.stringify([key,local]));
      try {
        const saved = await readFile(receipt(file), 'utf8');
        return saved.startsWith(stamp + ' ') && saved === stamp + ' ' + digest(await readFile(file));
      } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
      }
    },
    async save(file, bytes,local=null) {
      const stamp=local===null?key:digest(JSON.stringify([key,local]));
      for (const [target, data] of [[file, bytes], [receipt(file), stamp + ' ' + digest(bytes)]]) {
        const temp = target + '.' + process.pid + '.partial';
        await writeFile(temp, data);
        await rename(temp, target);
      }
    }
  };
}
