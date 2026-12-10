// Copies the single-file Vite build of the game into the Electron app folder.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'game', 'dist', 'index.html');
const dst = path.join(__dirname, '..', 'app', 'index.html');
if (!fs.existsSync(src)) {
  console.error('Game not built. Run `npm ci && npm run build` in game/ first.');
  process.exit(1);
}
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(src, dst);
console.log('Copied game build ->', path.relative(process.cwd(), dst));
