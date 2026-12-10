#!/usr/bin/env node
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mime = {
  '.avif': 'image/avif', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.ktx2': 'image/ktx2', '.mjs': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.webm': 'video/webm', '.webp': 'image/webp', '.woff2': 'font/woff2'
};

export function createStaticServer({ root = repositoryRoot } = {}) {
  const rootPath = resolve(root);
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url || '/', 'http://localhost');
      let pathname = decodeURIComponent(url.pathname);
      let file = resolve(rootPath, `.${pathname}`);
      if (file !== rootPath && !file.startsWith(`${rootPath}${sep}`)) {
        response.writeHead(403).end('Forbidden');
        return;
      }
      let info = await stat(file).catch(() => null);
      if (info?.isDirectory()) {
        if (!pathname.endsWith('/')) {
          response.writeHead(308, { Location: `${pathname}/${url.search}` }).end();
          return;
        }
        file = resolve(file, 'index.html');
        info = await stat(file).catch(() => null);
      }
      if (!info?.isFile()) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': mime[extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': 'no-cache',
        'Cross-Origin-Resource-Policy': 'same-origin'
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(file).pipe(response);
    } catch (error) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(String(error.message || error));
    }
  });
}

export async function listen(server, { port = 8080, host = '127.0.0.1' } = {}) {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolveListen);
  });
  const address = server.address();
  return { host, port: typeof address === 'object' && address ? address.port : port };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const value = (name, fallback) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : fallback;
  };
  if (args.includes('--help')) {
    console.log('usage: node scripts/serve.mjs [--port 8080] [--host 127.0.0.1] [--root directory]');
  } else {
    const server = createStaticServer({ root: value('--root', repositoryRoot) });
    const { host, port } = await listen(server, {
      host: value('--host', '127.0.0.1'),
      port: Number(value('--port', process.env.PORT || 8080))
    });
    console.log(`Serving ${repositoryRoot} at http://${host}:${port}/`);
  }
}
