import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = new URL('../examples/mod-menu/', import.meta.url);
const defaultOffline = fileURLToPath(new URL('../examples/offline/index.html', import.meta.url));
const defaultPackage = fileURLToPath(new URL('../packages/web/dist/mod-menu.html', import.meta.url));
const fonts = ['Manrope-200-800.ttf', 'IBMPlexMono-400.ttf'];
const styles = ['styles.css', 'desktop.css', 'preview-host.css'];
const scripts = ['preview-bridge.js', 'app.js', 'desktop.js'];

function replaceOnce(text, marker, replacement) {
  const start = text.indexOf(marker);
  if (start < 0 || text.includes(marker, start + marker.length)) {
    throw new Error(`Expected exactly one mod-menu reference to ${marker}`);
  }
  return text.slice(0, start) + replacement + text.slice(start + marker.length);
}

// The renderer always uses its bundled demo state, even in a host exposing Nova.
function isolatePreviewState(code) {
  return code.replaceAll('window.Nova', 'window.VinePreviewNova');
}

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function buildModMenu({ outFile = defaultOffline, packageFile = defaultPackage, notices = [] } = {}) {
  const names = ['index.html', ...styles, 'preview-host.js', ...scripts, ...fonts.map(name => `assets/${name}`)];
  const files = new Map(await Promise.all(names.map(async name => [name, await readFile(new URL(name, source))])));
  const readText = name => files.get(name).toString('utf8');
  const hashes = [];
  function inlineScript(code) {
    // HTML parsers normalize line endings before hashing inline script text.
    const content = code.replace(/\r\n?/g, '\n').replace(/<\/script/gi, '<\\/script');
    hashes.push(`'sha256-${createHash('sha256').update(content).digest('base64')}'`);
    return `<script>${content}</script>`;
  }

  let html = readText('index.html');
  const bootstrap = html.match(/<script>([^]*?)<\/script>/);
  if (!bootstrap) throw new Error('Missing the original mod-menu theme bootstrap');
  html = replaceOnce(html, bootstrap[0], inlineScript(isolatePreviewState(bootstrap[1])));

  let baseStyle = readText(styles[0]);
  for (const name of fonts) {
    const data = files.get(`assets/${name}`).toString('base64');
    baseStyle = replaceOnce(baseStyle, `./assets/${name}`, `data:font/ttf;base64,${data}`);
  }
  html = replaceOnce(html, '<link rel="stylesheet" href="./styles.css">', `<style>${baseStyle}</style>`);
  html = replaceOnce(html, '<link rel="stylesheet" href="./desktop.css">',
    `<style>${readText(styles[1])}\n${readText(styles[2])}</style>`);

  for (const [index, name] of scripts.entries()) {
    const adapter = index === 0 ? inlineScript(readText('preview-host.js')) : '';
    html = replaceOnce(html, `<script src="./${name}"></script>`,
      adapter + inlineScript(isolatePreviewState(readText(name))));
  }

  const policy = [
    "default-src 'none'", `script-src ${hashes.join(' ')}`, "style-src 'unsafe-inline'", 'img-src data:',
    'font-src data:', "connect-src 'none'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  html = replaceOnce(html, '<meta charset="utf-8">',
    `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><link rel="icon" href="data:,">`);
  if (notices.length) {
    const legal = escapeHtml(notices.map(({ name, text }) => `${name}\n${text}`).join('\n\n'));
    html = replaceOnce(html, '</body>', `<template id="vine-ui-licenses">${legal}</template></body>`);
  }

  await Promise.all([...new Set([outFile, packageFile])].map(async file => {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
  }));
  return html;
}
