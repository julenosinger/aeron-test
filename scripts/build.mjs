import {copyFile, cp, mkdir, rm} from 'node:fs/promises';
import {nav} from '../src/domain.mjs';

const src = new URL('../src/', import.meta.url);
const dist = new URL('../dist/', import.meta.url);
const source = new URL('index.html', src);

await rm(dist, {recursive:true, force:true});
await cp(src, dist, {
 recursive:true,
 filter:path => !path.endsWith('.d.ts'),
});

for (const [, pages] of nav) {
 for (const [path] of pages) {
  if (path === 'overview') continue;
  const target = new URL(path+'/', dist);
  await mkdir(target, {recursive:true});
  await copyFile(source, new URL('index.html', target));
 }
}
