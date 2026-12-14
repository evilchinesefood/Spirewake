import {cp,readFile,writeFile,mkdir,readdir,access,rm} from 'node:fs/promises';
import {build} from 'esbuild';
import {join,sep} from 'node:path';
// One deployment identity per installation. Keep it out of the public checkout.
const manifest = process.env.SITE_PROJECT_ID
  ? {project_id:process.env.SITE_PROJECT_ID,d1:'DB'}
  : JSON.parse(await readFile('.openai/hosting.json','utf8'));
if(!manifest.project_id || manifest.d1!=='DB' || manifest.static)throw Error('Expected a Worker site with the DB binding.');
// Drop previous build output so renamed assets cannot leak into a release.
await rm('dist',{recursive:true,force:true});
const root='dist/client';
await mkdir(root,{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/.openai/hosting.json',JSON.stringify(manifest,null,2)+'\n');
await cp('drizzle','dist/drizzle',{recursive:true});
// Keep the optional replay viewers out of the hosted game on every platform.
const media=new Set(['afterburn','gunfire','ironbound','reactor','replay']);
await cp('public',root,{recursive:true,filter:src=>!media.has(src.split(sep)[1])});
for(const folder of ['game','shared'])await cp(folder,join(root,folder),{recursive:true});
await mkdir(join(root,'vendor'),{recursive:true});
for(const file of ['three.module.js','three.core.js'])await cp('node_modules/three/build/'+file,join(root,'vendor',file));
await cp('node_modules/three/LICENSE',join(root,'vendor/three-license.txt'));
for(const file of ['CREDITS.md','ASSETS.md','CHARACTERS.md','NOTICES.md'])await cp(file,join(root,file));
for(const file of await readdir(root,{recursive:true})){
  if(!file.endsWith('.js')||file.startsWith('vendor/'))continue;
  const path=join(root,file);
  const src=await readFile(path,'utf8');
  const out=src.replace(/from (['"])three\1/g,"from '/vendor/three.module.js'");
  if(out!==src)await writeFile(path,out);
}
const index=join(root,'index.html');
await writeFile(index,(await readFile(index,'utf8')).replace(/\s*<script type="importmap">.*?<\/script>/,''));
await build({
  entryPoints:['worker/entry.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',
  outfile:'dist/server/index.js',logLevel:'info'
});
for(const file of ['art/baked/map-reactor.webp','vendor/three.module.js','game/match.js','shared/rules.js','client.js','match-worker.js'])await access(join(root,file));
