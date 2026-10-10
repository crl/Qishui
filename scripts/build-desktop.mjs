import { build } from 'esbuild';
await build({entryPoints:['desktop/main.ts'],outfile:'desktop-dist/main.cjs',bundle:true,platform:'node',format:'cjs',external:['electron'],target:'node22'});
await build({entryPoints:['desktop/preload.ts'],outfile:'desktop-dist/preload.cjs',bundle:true,platform:'node',format:'cjs',external:['electron'],target:'node22'});
