#!/usr/bin/env node
// Optional: serve the app on http://127.0.0.1:8765 (opening index.html directly works too).
//   node scripts/serve.js [port]
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.argv[2] || process.env.PORT) || 8765;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  try {
    if (statSync(file).isDirectory()) {
      file = join(file, 'index.html');
    }
    statSync(file);
  } catch {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': (types[extname(file)] || 'text/plain') + '; charset=utf-8' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => process.stdout.write(`serving on http://127.0.0.1:${port}/\n`));
