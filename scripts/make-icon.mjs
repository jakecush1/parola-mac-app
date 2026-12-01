// Turns build/icon.svg into build/icon.icns, the app's icon. Only needed after
// changing the drawing; the result is kept in the repository.
//
//   npx electron scripts/make-icon.mjs
//
// Electron draws the SVG; `sips` and `iconutil` (part of macOS) make the sizes
// an .icns file holds.

import { app, BrowserWindow } from 'electron';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'build');
const SIZE = 1024;

app.dock?.hide();

// Not `await app.whenReady()`: Electron holds the ready event back until this file has finished loading.
app.whenReady().then(async () => {
  const window = new BrowserWindow({ width: SIZE, height: SIZE, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  await window.loadFile(path.join(BUILD, 'icon.svg'));
  await new Promise((resolve) => setTimeout(resolve, 300)); // let it paint
  const image = (await window.webContents.capturePage()).resize({ width: SIZE, height: SIZE, quality: 'best' });

  const iconset = path.join(BUILD, 'icon.iconset');
  rmSync(iconset, { recursive: true, force: true });
  mkdirSync(iconset);
  const full = path.join(iconset, 'icon_512x512@2x.png');
  writeFileSync(full, image.toPNG());
  for (const points of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const pixels = points * scale;
      if (pixels === SIZE) continue;
      const name = `icon_${points}x${points}${scale === 2 ? '@2x' : ''}.png`;
      execFileSync('sips', ['-z', String(pixels), String(pixels), full, '--out', path.join(iconset, name)], { stdio: 'ignore' });
    }
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', path.join(BUILD, 'icon.icns')]);
  rmSync(iconset, { recursive: true, force: true });

  console.log('Wrote build/icon.icns');
  app.quit();
});
