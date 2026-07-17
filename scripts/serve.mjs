import { createServer } from 'node:http';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(process.argv[2] || 'dist');
const PORT = Number(process.env.PORT || process.argv[3] || 4173);

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath.split('?')[0]);
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(root, normalized);
  return filePath.startsWith(root) ? filePath : path.join(root, 'index.html');
}

const server = createServer(async (request, response) => {
  try {
    const requestedPath = request.url === '/' ? '/index.html' : request.url || '/index.html';
    let filePath = safeJoin(ROOT, requestedPath);
    let stat = await fs.stat(filePath).catch(() => null);

    if (!stat || stat.isDirectory()) {
      filePath = path.join(ROOT, 'index.html');
      stat = await fs.stat(filePath);
    }

    response.writeHead(200, {
      'Content-Type': TYPES[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': filePath.endsWith('content.json') ? 'no-cache' : 'public, max-age=300'
    });
    createReadStream(filePath).pipe(response);
  } catch (error) {
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(error.message);
  }
});

server.listen(PORT, () => {
  console.log(`Preview running at http://localhost:${PORT}`);
});
