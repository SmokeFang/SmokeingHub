'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const rooms = new Map(), rates = new Map();
const MAX_ROOMS = 200, MAX_CLIENTS = 20, MAX_MESSAGES = 100;
const files = {'/watch.html':['watch.html','text/html; charset=utf-8'], '/watch.js':['watch.js','text/javascript; charset=utf-8'], '/watch.css':['watch.css','text/css; charset=utf-8']};
function send(res, code, data) { res.writeHead(code, {'Content-Type':'application/json', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(data)); }
function readBody(req) { return new Promise((resolve, reject) => { let chunks = [], size = 0; req.on('data', chunk => { size += chunk.length; if (size > 4096) { reject(new Error('too large')); req.destroy(); } else chunks.push(chunk); }); req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(e); } }); req.on('error', reject); }); }
function allowed(req) { const now = Date.now(), ip = req.socket.remoteAddress || 'unknown'; let r = rates.get(ip); if (!r || now - r.time > 60000) { if (!r && rates.size >= 1000) return false; r = {time:now, n:0}; rates.set(ip, r); } return ++r.n <= 120; }
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const origins = new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
if (process.env.PUBLIC_ORIGIN) { const u = new URL(process.env.PUBLIC_ORIGIN); if (u.protocol !== 'https:' || u.origin !== process.env.PUBLIC_ORIGIN) throw new Error('PUBLIC_ORIGIN must be an HTTPS origin'); origins.add(u.origin); }
function parseMedia(raw) { if (typeof raw !== 'string' || raw.length > 2048) return null; let u; try { u = new URL(raw); } catch { return null; } if (u.protocol !== 'https:' || u.username || u.password) return null; const host = u.hostname.toLowerCase(); let id = ''; if (host === 'youtu.be') id = u.pathname.split('/')[1] || ''; else if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {if (u.pathname === '/watch') id = u.searchParams.get('v') || ''; else if (/^\/(embed|shorts)\//.test(u.pathname)) id = u.pathname.split('/')[2] || ''; } if (/^[A-Za-z0-9_-]{11}$/.test(id)) return {kind:'youtube', value:id}; if (/\.(mp4|webm|ogv|m4v)$/i.test(u.pathname)) return {kind:'video', value:u.href}; return null; }
function snapshot(r) { return {media:r.media, position:Math.min(86400, r.position + (r.playing ? (Date.now() - r.updated) / 1000 : 0)), playing:r.playing, messages:r.messages}; }
function broadcast(r) { const data = 'data: ' + JSON.stringify(snapshot(r)) + '\n\n'; for (const client of r.clients) client.write(data); }
function createRoom() { return {media:null, position:0, playing:false, updated:Date.now(), last:Date.now(), messages:[], clients:new Set()}; }
async function handle(req, res) {
    const p = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'GET' && p === '/') { res.writeHead(302, {Location:'/watch.html'}); return res.end(); }
    if (req.method === 'GET' && Object.prototype.hasOwnProperty.call(files, p)) { const f = files[p]; return fs.readFile(path.join(__dirname, f[0]), (err, data) => { if (err) return send(res, 500, {error:'File unavailable'}); res.writeHead(200, {'Content-Type':f[1], 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin'}); res.end(data); }); }
    if (!allowed(req)) return send(res, 429, {error:'Rate limit'});
    const m = p.match(/^\/api\/rooms\/([A-Za-z0-9_-]{22})\/(events|media|control|chat)$/);
    const r = m && rooms.get(m[1]);
    if (req.method === 'GET' && m && m[2] === 'events') {
        if (!r) return send(res, 404, {error:'Room not found'});
        if (r.clients.size >= MAX_CLIENTS) return send(res, 503, {error:'Room full'});
        res.writeHead(200, {'Content-Type':'text/event-stream', 'Cache-Control':'no-store', 'Connection':'keep-alive', 'X-Accel-Buffering':'no'});
        r.last = Date.now(); r.clients.add(res); res.write('data: ' + JSON.stringify(snapshot(r)) + '\n\n');
        const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 20000);
        res.on('close', () => { clearInterval(heartbeat); r.clients.delete(res); r.last = Date.now(); });
        return;
    }
if (req.method !== 'POST' || (!m && p !== '/api/rooms') || (m && m[2] === 'events')) return send(res, 404, {error:'Not found'});
if (!origins.has(req.headers.origin) || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return send(res, 403, {error:'Origin or content type'});
let body; try { body = await readBody(req); } catch { if (!res.destroyed) send(res, 400, {error:'Invalid body'}); return; }
if (!body || typeof body !== 'object' || Array.isArray(body)) return send(res, 400, {error:'Invalid body'});
if (p === '/api/rooms') { if (rooms.size >= MAX_ROOMS) return send(res, 503, {error:'Room limit'}); let id; do { id = crypto.randomBytes(16).toString('base64url'); } while (rooms.has(id)); rooms.set(id, createRoom()); return send(res, 201, {id}); }
if (!r) return send(res, 404, {error:'Room not found'});
if (m[2] === 'media') { const media = parseMedia(body.url); if (!media) return send(res, 400, {error:'Unsupported URL'}); r.media = media; r.position = 0; r.playing = false; r.updated =Date.now(); }
else if (m[2] === 'control') { if (!r.media || typeof body.playing !== 'boolean' || typeof body.position !== 'number' || !Number.isFinite(body.position) || body.position < 0 || body.position > 86400) return send(res, 400, {error:'Invalid control'}); r.position = body.position; r.playing = body.playing; r.updated = Date.now(); }
else if (m[2] === 'chat') { if (typeof body.name !== 'string' || typeof body.text !== 'string' || body.name.length > 32 || body.text.length > 500 || !body.text.trim()) return send(res, 400, {error:'Invalid message'}); r.messages.push({name:body.name.trim() || 'Guest', text:body.text.trim()}); if (r.messages.length > MAX_MESSAGES) r.messages.shift(); }
r.last = Date.now(); broadcast(r); return send(res, 200, {ok:true});

}
setInterval(() => { const now = Date.now(); for (const [id, r] of rooms) if (!r.clients.size && now - r.last > 6 * 3600000) rooms.delete(id); for (const [ip, v] of rates) if (now - v.time > 120000) rates.delete(ip); }, 60000).unref();
const server = http.createServer((req, res) => { handle(req, res).catch(() => { if (!res.headersSent && !res.destroyed) send(res, 500, {error:'Server error'}); else res.destroy(); }); });
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Watch server listening on port ' + port));
