#!/usr/bin/env node

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function serve(req, res) {
    let filePath = req.url === '/' ? '/index.html' : req.url;
    filePath = path.join(ROOT, filePath);

    // Security: prevent directory traversal
    if (!filePath.startsWith(ROOT)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404);
                res.end('Not found');
            } else {
                res.writeHead(500);
                res.end('Server error');
            }
            return;
        }

        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    });
}

const server = http.createServer(serve);

server.listen(PORT, () => {
    const url = `http://localhost:${PORT}`;
    console.log(`
  ╭─────────────────────────────────────╮
  │                                     │
  │   Lumen - Device Preview Tool       │
  │                                     │
  │   Running at: ${url.padEnd(20)}│
  │                                     │
  │   Press Ctrl+C to stop              │
  │                                     │
  ╰─────────────────────────────────────╯
`);

    // Try to open browser
    const platform = process.platform;
    const cmd = platform === 'darwin' ? 'open' :
                platform === 'win32' ? 'start' : 'xdg-open';

    require('child_process').exec(`${cmd} ${url}`, (err) => {
        if (err) {
            console.log(`  Open ${url} in your browser`);
        }
    });
});
