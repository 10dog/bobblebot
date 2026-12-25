// Copies only the files players need into dist/, so notes and server code stay out of the website.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/bobblecars', { recursive: true });
for (const f of ['index.html', 'style.css', 'src']) cpSync(f, `dist/bobblecars/${f}`, { recursive: true });
