// Local preview for native ES modules and module workers. Run from the repo root.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css',
  svg: 'image/svg+xml', json: 'application/manifest+json'
};
createServer(async (req, res) => {
  const file = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  if (/^\/(index\.html|manifest\.json|(js|assets|css)\/[\w-]+\.(js|css|svg))$/.test(file)) {
    try {
      const body = await readFile('.' + file);
      res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] });
      return res.end(body);
    } catch { /* Missing asset */ }
  }
  res.writeHead(404).end();
}).listen(8080, '127.0.0.1', () => console.log('http://127.0.0.1:8080/'));
