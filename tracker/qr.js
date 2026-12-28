// Gerador de QR code: modo byte, correção L, versões 3 a 5 (até 106 caracteres). Basta para o endereço da mesa.
const QR = {
  VERSOES: { 3: [55, 15], 4: [80, 20], 5: [108, 26] },
  correcao(dados, n) {
    const exp = [], log = []; for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
    const mul = (a, b) => a && b ? exp[(log[a] + log[b]) % 255] : 0;
    let g = [1]; for (let i = 0; i < n; i++) { const r = Array(g.length + 1).fill(0); g.forEach((c, j) => { r[j] ^= c; r[j + 1] ^= mul(c, exp[i]); }); g = r; }
    const r = [...dados, ...Array(n).fill(0)];
    for (let i = 0; i < dados.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }
    return r.slice(dados.length);
  },
  matriz(texto) {
    const bytes = [...new TextEncoder().encode(texto)], v = [3, 4, 5].find(k => bytes.length + 2 <= QR.VERSOES[k][0]);
    if (!v) throw new Error('Endereço longo demais para o QR code');
    const [nd, nc] = QR.VERSOES[v], T = 17 + 4 * v;
    const bits = []; const por = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
    por(4, 4); por(bytes.length, 8); bytes.forEach(b => por(b, 8)); por(0, Math.min(4, nd * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let k = 0; d.length < nd; k++) d.push(k % 2 ? 17 : 236);
    const fluxo = [...d, ...QR.correcao(d, nc)].flatMap(b => [7, 6, 5, 4, 3, 2, 1, 0].map(i => b >> i & 1));
    const m = Array.from({ length: T }, () => Array(T).fill(null)), poe = (y, x, c) => { if (y >= 0 && x >= 0 && y < T && x < T) m[y][x] = c ? 1 : 0; };
    for (const [cy, cx] of [[3, 3], [3, T - 4], [T - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.max(Math.abs(y), Math.abs(x)); poe(cy + y, cx + x, r !== 2 && r !== 4); }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) poe(T - 7 + y, T - 7 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
    for (let i = 8; i < T - 8; i++) { m[6][i] = m[i][6] = i % 2 ? 0 : 1; }
    // Formato: correção L (01), máscara 0
    let f = 1 << 3, r = f << 10; for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << (i - 10); f = (f << 10 | r) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const b = f >> i & 1;
      poe(i < 6 ? i : i < 8 ? i + 1 : T - 15 + i, 8, b);
      poe(8, i < 8 ? T - 1 - i : i === 8 ? 7 : 14 - i, b);
    }
    poe(T - 8, 8, 1);
    let k = 0;
    for (let x = T - 1, sobe = true; x > 0; x -= 2, sobe = !sobe) { if (x === 6) x--; for (let i = 0; i < T; i++) { const y = sobe ? T - 1 - i : i; for (const c of [x, x - 1]) if (m[y][c] === null) m[y][c] = (fluxo[k++] || 0) ^ ((y + c) % 2 === 0 ? 1 : 0); } }
    return m;
  },
  svg(texto) { const m = QR.matriz(texto), n = m.length; return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR code do endereço da mesa"><path d="${m.flatMap((l, y) => l.map((c, x) => c ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`; },
};
if (typeof module !== 'undefined') module.exports = { QR };
