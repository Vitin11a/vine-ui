import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModMenu } from './build-mod-menu.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.join(root, 'packages/web');
const { version } = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));

const out = path.join(pkg, 'dist');
await fs.mkdir(out, { recursive: true });
const notices = [{ name: 'Vine-UI-LICENSE.txt', text: await fs.readFile(path.join(root, 'LICENSE'), 'utf8') }];
for (const name of (await fs.readdir(path.join(pkg, 'assets'))).filter(name => /\.txt$/i.test(name)).sort()) {
  notices.push({ name, text: await fs.readFile(path.join(pkg, 'assets', name), 'utf8') });
}
await fs.mkdir(path.join(out, 'licenses'), { recursive: true });
for (const notice of notices) await fs.writeFile(path.join(out, 'licenses', notice.name), notice.text);
await fs.copyFile(path.join(root, 'LICENSE'), path.join(pkg, 'LICENSE'));
const shared = {
  bundle: true,
  target: ['es2022'],
  platform: 'browser',
  loader: { '.css': 'text', '.ttf': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl' },
  legalComments: 'eof',
  logLevel: 'warning',
  banner: { js: '/*! Vine UI ' + version + ' | MIT. Beautiful UI adaptations / Phosphor icons: MIT. Embedded Manrope / IBM Plex Mono: OFL-1.1. See licenses/ and THIRD_PARTY_NOTICES.md. */' }
};
await build({ ...shared, entryPoints: [path.join(pkg, 'src/index.js')], outfile: path.join(out, 'index.js'), format: 'esm' });
await build({ ...shared, entryPoints: [path.join(pkg, 'src/index.js')], outfile: path.join(out, 'vine-ui.global.js'), format: 'iife', globalName: 'VineUI' });
await fs.copyFile(path.join(pkg, 'src/index.d.ts'), path.join(out, 'index.d.ts'));
for (const file of ['components.d.ts', 'motion.d.ts']) await fs.copyFile(path.join(pkg, 'src', file), path.join(out, file));
await fs.writeFile(path.join(out, 'style.css'), (await fs.readFile(path.join(pkg, 'src/style.css'), 'utf8')) + '\n' + (await fs.readFile(path.join(pkg, 'src/select.css'), 'utf8')));

const gallery = path.join(root, 'examples/gallery');
const webDist = path.join(root, 'examples/web/dist');
await fs.mkdir(gallery, { recursive: true });
await fs.mkdir(webDist, { recursive: true });
const demo = await build({
  ...shared,
  stdin: { contents: 'import {mountDemo} from "./examples/web/demo.js"; window.vineDemo = mountDemo(document.body);', resolveDir: root, sourcefile: 'vine-demo-entry.js' },
  write: false, format: 'iife'
});
const js = demo.outputFiles[0].text;
await fs.writeFile(path.join(gallery, 'demo.js'), js);
await fs.writeFile(path.join(webDist, 'demo.js'), js);
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const legal = `<template id="vine-ui-licenses">${escape(notices.map(notice => `${notice.name}\n${notice.text}`).join('\n\n'))}</template>`;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="color-scheme" content="dark light"><title>Vine UI — interactive demo</title><style>html,body{margin:0;min-height:100%;background:#090909;font:14px system-ui;color:#eee}body{min-height:100vh;min-height:100dvh}*{box-sizing:border-box}</style></head><body>${legal}<script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`;
await fs.writeFile(path.join(gallery, 'index.html'), html);
await buildModMenu({ notices });
console.log('Built original mod-menu quickstart, component gallery, SDK bundles and declarations.');
