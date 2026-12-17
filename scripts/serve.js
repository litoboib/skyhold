// Tiny static file server for local preview: `npm start`, then open http://localhost:8080
const http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.resolve(__dirname, '..'),
  port = +process.env.PORT || 8080;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};
// Serves the project folder on a port; the tests use it too (tests/lib.js).
function serve(port, quiet) {
  return http
    .createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(root, p);
      if (!file.startsWith(root + path.sep)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end('Not found');
        }
        res.writeHead(200, {
          'Content-Type': types[path.extname(file)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(data);
      });
    })
    .listen(port, () => quiet || console.log(`Skyhold running at http://localhost:${port}`));
}
if (require.main === module) serve(port);
module.exports = serve;
