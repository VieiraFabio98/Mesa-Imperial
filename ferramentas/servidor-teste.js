// Só para desenvolvimento: faz no computador o papel do servidor que roda dentro do tablet (plugins/mesa-servidor).
// Uso: npm run teste, abrir http://localhost:8438/index.html?teste como tablet e o endereço mostrado lá como celular.
// Os caminhos /mestre/* fazem o papel da ponte do Capacitor e só respondem a este computador.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORTA = +process.env.PORTA || 8438, REDE = process.env.REDE === '1', RAIZ = path.join(__dirname, '..', 'tracker'), ARQ = path.join(os.tmpdir(), 'mesa-imperial-teste.json');
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp3: 'audio/mpeg' };
let codigo = null, estado = null; const fones = new Set(), mestres = new Set();
const fluxo = r => r.writeHead(200, { 'Content-Type': TIPOS.html.replace('html', 'event-stream'), 'Cache-Control': 'no-store' });
const mestre = (ev, d) => mestres.forEach(r => r.write(`event: ${ev}\ndata: ${d}\n\n`));
const corpo = (q, max) => new Promise((ok, no) => { let b = []; let n = 0; q.on('data', c => { n += c.length; if (n > max) { no(new Error('grande')); q.destroy(); } b.push(c); }); q.on('end', () => ok(Buffer.concat(b).toString())); });
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(q.socket.remoteAddress), fim = (s, t = '') => { r.writeHead(s); r.end(t); }, sim = codigo && u.searchParams.get('m') === codigo;
  try {
    if (u.pathname.startsWith('/mestre/')) {
      if (!local) return fim(403); const a = u.pathname.slice(8);
      if (a === 'eventos') { fluxo(r); r.write(':\n\n'); mestres.add(r); q.on('close', () => mestres.delete(r)); return; }
      const d = JSON.parse(await corpo(q, 2e7)); let s = {};
      if (a === 'iniciar') { codigo = d.codigo; mestre('aparelhos', fones.size); s = { porta: PORTA, enderecos: REDE ? Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address) : ['127.0.0.1'] }; }
      else if (a === 'publicar') { estado = d.texto; fones.forEach(f => f.write(`data: ${estado}\n\n`)); }
      else if (a === 'guardar') { fs.writeFileSync(ARQ + '.tmp', d.texto); fs.renameSync(ARQ + '.tmp', ARQ); }
      else if (a === 'ler') s = { texto: fs.existsSync(ARQ) ? fs.readFileSync(ARQ, 'utf8') : '' };
      return fim(200, JSON.stringify(s));
    }
    if (u.pathname === '/eventos') { if (!sim) return fim(403); fluxo(r); r.write('retry: 1500\n\n'); if (estado) r.write(`data: ${estado}\n\n`); fones.add(r); mestre('aparelhos', fones.size); q.on('close', () => { fones.delete(r); mestre('aparelhos', fones.size); }); return; }
    if (u.pathname === '/acao' && q.method === 'POST') { if (!sim) return fim(403); mestre('pedido', JSON.stringify(await corpo(q, 16384))); return fim(204); }
    const c = u.pathname === '/' ? '/jogador.html' : u.pathname, tipo = TIPOS[c.split('.').pop()], f = path.join(RAIZ, c);
    if (!tipo || !f.startsWith(RAIZ + path.sep) || !fs.existsSync(f) || (c === '/index.html' && !local)) return fim(404);
    r.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(r);
  } catch { fim(400); }
}).listen(PORTA, REDE ? '0.0.0.0' : '127.0.0.1', () => console.log(`Tablet: http://localhost:${PORTA}/index.html?teste`));
