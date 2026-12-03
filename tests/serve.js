import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.md': 'text/plain',
  '.svg': 'image/svg+xml',
};

export function createStaticServer(prefix = '/') {
  // Serve the same public asset set that the Pages workflow uploads.
  const allowed = /^(index\.html|favicon\.svg|css\/[a-z-]+\.css|js\/[a-z-]+\.js|data\/[a-z-]+\.json|docs\/[a-z-]+\.md)$/;
  return createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    const relative = path.startsWith(prefix) ? path.slice(prefix.length) || 'index.html' : '';
    if (request.method !== 'GET' || !allowed.test(relative)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const file = await readFile(new URL(`../${relative}`, import.meta.url));
      const extension = relative.slice(relative.lastIndexOf('.'));
      response.writeHead(200, {
        'Content-Type': `${mimeTypes[extension]}; charset=utf-8`,
        'X-Content-Type-Options': 'nosniff',
      }).end(file);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4173);
  createStaticServer().listen(port, '127.0.0.1', () => {
    console.log(`ESTA is available at http://127.0.0.1:${port}/`);
  });
}
