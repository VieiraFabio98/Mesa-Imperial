// Gera a trilha original de tracker/som/ com instrumentos gravados. O aplicativo não usa este arquivo.
// Uso: node gerar-trilha.js caminho/FluidR3_GM.sf2 [pasta de saída]
// Precisa de fluidsynth e ffmpeg. O banco FluidR3 (licença MIT) vem no pacote soundfont-fluid.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const banco = process.argv[2], saida = process.argv[3] || path.join(__dirname, '../tracker/som');
if (!banco) { console.error('Informe o caminho do banco .sf2'); process.exit(1); }
const TAXA = 44100, DIV = 960, BPM = 104, COMP = 24, TOM = -7; // TOM: semitons abaixo do que está escrito
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trilha-'));

// Canal, programa General MIDI, volume, posição (0 esquerda, 127 direita) e eco. O canal 9 é a percussão de orquestra
const ORQ = {
  celo: [0, 42, 127, 44, 45], celo2: [1, 42, 122, 84, 45], pizz: [2, 45, 92, 56, 40], baixo: [3, 43, 108, 70, 35],
  cordas: [4, 48, 74, 64, 70], trombone: [5, 57, 74, 80, 60], tuba: [6, 58, 108, 72, 50], trompa: [7, 60, 74, 42, 75],
  timpano: [8, 47, 118, 58, 55], bateria: [9, 48, 108, 64, 55], taiko: [10, 116, 116, 64, 50],
};
const BUMBO = 36, CAIXA = 38, PRATO = 49;

function partitura() {
  let s = 20250907; const acaso = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), ev = [];
  // t e d em tempos. Pequenas diferenças de instante e força, como em gente tocando
  const nota = (q, t, n, v, d, solto = 1) => {
    const c = ORQ[q][0], a = Math.max(0, t + (acaso() - .5) * .018 * solto), f = Math.max(1, Math.min(127, Math.round(v * (.93 + acaso() * .14))));
    ev.push([a, 1, [0x90 | c, n, f]], [a + d, 0, [0x80 | c, n, 0]]);
  };
  const tom = (q, t, n, v, d, o) => nota(q, t, n + TOM, v, d, o);
  const rufo = (q, t, n, d, de, ate, passo = .125) => { for (let x = 0; x < d - .001; x += passo) nota(q, t + x, n, de + (ate - de) * x / d, passo * 1.6); };
  return { ev, nota, tom, rufo };
}

function compasso(p, m, t) {
  const parte = Math.floor(m / 8), i = m % 8, raiz = [38, 38, 34, 34, 31, 31, 39, 33][i], calmo = parte === 2 && i < 4;
  const acorde = [[50, 57, 62, 65], [50, 57, 62, 65], [46, 53, 58, 62], [46, 53, 58, 65], [43, 50, 55, 58], [43, 50, 58, 62], [51, 58, 63, 67], [45, 52, 57, 61]][i];
  const des = [0, 0, 12, 0, 3, 0, 12, 7, 0, 0, 12, 0, 3, 7, 10, 7], terca = raiz === 38 || raiz === 31 ? 3 : 4;
  const fundo = raiz + TOM < 28 ? raiz + 12 : raiz; // o contrabaixo não desce além do mi
  // Violoncelos em semicolcheias, divididos em dois grupos; o pizzicato marca o ataque
  for (let n = 0; n < 16; n++) {
    const x = raiz + 12 + (des[n] === 3 ? terca : des[n]), v = (n % 4 ? 94 : 120) - (calmo ? 24 : 0), y = x + TOM < 36 ? x + 12 : x;
    p.tom(n % 2 ? 'celo2' : 'celo', t + n / 4, y, v, .23); if (n % 4 === 0) p.tom('celo2', t + n / 4, y, v - 10, .3);
    if (n % 2 === 0) p.tom('pizz', t + n / 4, y, v - 14, .3);
  }
  p.tom('baixo', t, fundo, calmo ? 82 : 104, 1.95); p.tom('baixo', t + 2, fundo, calmo ? 74 : 96, 1.95);
  p.tom('cordas', t, fundo, 70, 4.05); p.tom('cordas', t, fundo + 7, 60, 4.05);
  // Tambores
  if (!calmo) [0, 1.5, 2, 3, 3.5].forEach((x, n) => { p.nota('taiko', t + x, n ? 45 : 40, [116, 78, 100, 82, 90][n], .9); if (n % 2 === 0) p.nota('bateria', t + x, BUMBO, [112, 0, 92, 0, 84][n], .9); });
  else p.nota('bateria', t, BUMBO, 92, 1.5);
  if (parte && !calmo) [1, 3].forEach(x => p.nota('bateria', t + x, CAIXA, 58, .3));
  p.tom('timpano', t, raiz + TOM < 29 ? raiz + 12 : raiz, calmo ? 70 : 104, 1.6);
  if (i % 4 === 0) p.nota('bateria', t, PRATO, i ? 50 : 72, 4);
  if (i === 7) { p.rufo('timpano', t + 2, 33 + TOM + 12, 2, 50, 112); for (let n = 0; n < 4; n++) p.nota('taiko', t + 3 + n / 4, 43 + n, 82 + n * 10, .4); }
  // Trombones e tuba levam o tema; as trompas dobram uma oitava acima
  if (parte === 0 && i % 2 === 0) { p.tom('trompa', t, acorde[0], 62, 7.6); p.tom('trompa', t, acorde[1], 56, 7.6); }
  if (parte === 1) {
    const [n, d] = [[62, 3], [65, 1], [58, 3], [62, 1], [67, 3], [65, 1], [63, 2], [61, 2]][i], n2 = [65, 62, 62, 60, 65, 62, 58, 57][i];
    [[n, 0, d], [n2, d, 4 - d]].forEach(([x, em, dur]) => { p.tom('trombone', t + em, x - 12, 104, dur * .94); p.tom('trompa', t + em, x, 76, dur * .94); });
    p.tom('tuba', t, fundo, 92, 3.7);
  }
  if (parte === 2) {
    acorde.slice(0, 3).forEach(n => p.tom('cordas', t, n, 64, 4.05));
    if (calmo) p.tom('trompa', t, acorde[1], 66, 3.8);
    else { [[0, 1.3, 0], [1.5, .4, 1], [2, 1.7, 2]].forEach(([em, d, k]) => { p.tom('trombone', t + em, acorde[k] - (k ? 12 : 0), 110, d); p.tom('tuba', t + em, fundo, 100, d); p.tom('trompa', t + em, acorde[k], 84, d); }); }
  }
  if (m === 7 || m === 19 || m === 23) p.rufo('bateria', t, 59, 4, 8, 58); // prato em rufo cresce até o compasso seguinte
}

function vinheta(p, empate) {
  p.nota('bateria', 0, BUMBO, 120, 2); p.nota('taiko', 0, 40, 118, 2); p.tom('timpano', 0, 38, 116, 2);
  const toca = (t, ns, d, v) => ns.forEach((n, i) => p.tom(['tuba', 'trombone', 'trombone', 'trompa'][i], t, n, v, d, .4));
  if (empate) { toca(0, [38, 45, 50, 57], 2.6, 92); return; }
  toca(0, [38, 50, 57, 62], .5, 104); toca(.6, [38, 50, 57, 62], .25, 92); toca(1, [43, 50, 55, 62], .85, 108); toca(2, [38, 50, 54, 57], 2.8, 116);
  p.rufo('timpano', 1, 45 + TOM, 1, 60, 110); p.nota('bateria', 2, BUMBO, 120, 2); p.nota('bateria', 2, PRATO, 84, 4); p.nota('taiko', 2, 40, 118, 2);
}

function midi(ev) {
  const vl = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; }, us = Math.round(6e7 / BPM);
  const d = [0, 0xff, 0x51, 3, us >> 16, us >> 8 & 255, us & 255];
  for (const [c, prog, vol, pan, eco] of Object.values(ORQ)) d.push(0, 0xc0 | c, prog, 0, 0xb0 | c, 7, vol, 0, 0xb0 | c, 10, pan, 0, 0xb0 | c, 91, eco, 0, 0xb0 | c, 93, 0);
  let ult = 0; for (const [t, , b] of ev.map(e => [Math.round(e[0] * DIV), e[1], e[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) { d.push(...vl(t - ult), ...b); ult = t; }
  d.push(0, 0xff, 0x2f, 0); const n = d.length;
  return Buffer.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, DIV >> 8, DIV & 255, 77, 84, 114, 107, n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255, ...d]);
}

// Toca com o banco de instrumentos e finaliza: menos agudo, um pouco mais de corpo onde o tablet responde, volume firme
function tocar(nome, ev, ganho) {
  const f = x => path.join(tmp, nome + x); fs.writeFileSync(f('.mid'), midi(ev));
  execFileSync('fluidsynth', ['-ni', '-q', '-r', TAXA, '-g', '0.5', '-C', '0', '-R', '1', '-o', 'synth.reverb.room-size=0.8', '-o', 'synth.reverb.damp=0.5', '-o', 'synth.reverb.width=0.9', '-o', 'synth.reverb.level=0.8', '-o', 'synth.polyphony=512', '-T', 'wav', '-O', 'float', '-F', f('.wav'), banco, f('.mid')], { stdio: 'ignore' });
  const filtros = `highpass=f=38,equalizer=f=300:t=q:w=0.9:g=2,highshelf=f=1100:g=-6,lowpass=f=5500:p=1,acompressor=threshold=0.12:ratio=3:attack=12:release=180,volume=${ganho}dB,alimiter=limit=0.85:level=0:attack=4:release=80`;
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f('.wav'), '-af', filtros, '-ar', TAXA, '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7)));
}
const gravar = (nome, x) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', TAXA, '-ac', '2', '-i', '-', '-b:a', '160k', path.join(saida, nome + '.mp3')], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) });

// Combate: toca três voltas iguais e guarda a do meio, que já começa com o eco da anterior
{
  const p = partitura(); for (let m = 0; m < COMP; m++) compasso(p, m, m * 4);
  const L = COMP * 4, tudo = [0, 1, 2].flatMap(v => p.ev.map(([t, o, b]) => [t + v * L, o, b])), x = tocar('combate', tudo, 9), n = Math.round(L * 60 / BPM * TAXA), F = 1300;
  const volta = x.slice(2 * n, 4 * n); for (let i = 0; i < F; i++) for (let k = 0; k < 2; k++) volta[2 * i + k] = x[4 * n + 2 * i + k] * (1 - i / F) + volta[2 * i + k] * (i / F);
  // Sai com 0,5 s do fim antes e 0,5 s do começo depois, para a repetição não ter emenda (ver Som.volta em som.js)
  const s = TAXA / 2, r = new Float32Array((n + 2 * s) * 2); for (let i = 0; i < n + 2 * s; i++) for (let k = 0; k < 2; k++) r[2 * i + k] = volta[2 * ((i - s + n) % n) + k];
  gravar('combate', r);
}
for (const nome of ['vitoria', 'empate']) {
  const p = partitura(); vinheta(p, nome === 'empate'); const n = Math.round(4.6 * TAXA), r = new Float32Array(n * 2); r.set(tocar(nome, p.ev, nome === 'empate' ? 14 : 12).subarray(0, n * 2));
  for (let i = 0; i < TAXA; i++) for (let k = 0; k < 2; k++) r[2 * (n - 1 - i) + k] *= i / TAXA;
  gravar(nome, r);
}
fs.rmSync(tmp, { recursive: true });
