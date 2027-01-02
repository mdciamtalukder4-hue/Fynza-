// Static server for the built app that sends the SAME security headers as Vercel (from vercel.json), so tests run with the real Content-Security-Policy.
// Usage: node srvh.cjs [port] [headers-json-file]   (default 8766, ../../vercel.json)
// Only one directive is removed for local tests: "upgrade-insecure-requests" (it would turn http://localhost into https and break the local copy).
const http = require('http'); const fs = require('fs'); const path = require('path');
const port = +process.argv[2] || 8766;
const conf = JSON.parse(fs.readFileSync(process.argv[3] || path.join(__dirname, '../../vercel.json'), 'utf8'));
const root = process.env.DIST || '/home/claude/fynza-web/fynza-web/dist';
const hdr = {}; (conf.headers.find((h) => h.source === '/(.*)') || { headers: [] }).headers.forEach((h) => { hdr[h.key] = h.value.replace(/;?\s*upgrade-insecure-requests/, ''); });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg' };
http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', ...hdr }); fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log('headers server on ' + port));
