// Rolagem opcional de dados no combate. Valores do jogo base: [mínimo para acertar, dados por unidade].
// Tipos: esp = combate espacial, ter = combate terrestre, af = barragem anticaça, bomb = bombardeio, sc = canhão espacial.
const UNIDADES = {
  nau: { n: 'Nau capitânia' },
  sol: { n: 'Sol de guerra', esp: [3, 3], bomb: [3, 3] },
  enc: { n: 'Encouraçado', esp: [5, 1], bomb: [5, 1] },
  cru: { n: 'Cruzador', esp: [7, 1], II: { esp: [6, 1] } },
  por: { n: 'Porta-naves', esp: [9, 1] },
  des: { n: 'Destróier', esp: [9, 1], af: [9, 2], II: { esp: [8, 1], af: [6, 3] } },
  cac: { n: 'Caça', esp: [9, 1], II: { esp: [8, 1] } },
  inf: { n: 'Infantaria', ter: [8, 1], II: { ter: [7, 1] } },
  pds: { n: 'PDS', sc: [6, 1], II: { sc: [5, 1] } },
};
const PROPRIAS = {
  arborec: { nau: { esp: [7, 2] } }, letnev: { nau: { esp: [5, 2], bomb: [5, 3] } }, saar: { nau: { esp: [5, 2], af: [6, 4] } },
  muaat: { nau: { esp: [5, 2] } }, hacan: { nau: { esp: [7, 2] } }, sol: { nau: { esp: [5, 2] }, inf: { ter: [7, 1], II: { ter: [6, 1] } } },
  creuss: { nau: { esp: [5, 1] } }, l1z1x: { nau: { esp: [5, 2] }, enc: { esp: [5, 1], bomb: [5, 1], II: { esp: [4, 1], bomb: [4, 1] } } },
  mentak: { nau: { esp: [7, 2] } }, naalu: { nau: { esp: [9, 2] }, cac: { esp: [8, 1], II: { esp: [7, 1] } } }, nekro: { nau: { esp: [9, 2] } },
  sardakk: { nau: { esp: [6, 2] }, enc: { esp: [5, 1], bomb: [4, 2] } }, jolnar: { nau: { esp: [6, 2] } }, winnu: { nau: { esp: [7, 0] } },
  xxcha: { nau: { esp: [7, 2], sc: [5, 3] } }, yin: { nau: { esp: [9, 2] } }, yssaril: { nau: { esp: [5, 2] } },
};
const ROLAGENS = { esp: { 0: 'af', 2: 'esp' }, ter: { 0: 'bomb', 2: 'sc', 3: 'ter' } };

const Dados = {
  tipo: c => ROLAGENS[c.k][c.sub],
  // Bombardeio é só do atacante; canhão defensivo, só do defensor
  lados(c, vez) { vez = c.at ?? vez; const t = Dados.tipo(c); return t === 'bomb' ? [vez] : t === 'sc' ? [c.op] : [vez, c.op]; },
  perfil(p, u, t) { const b = (PROPRIAS[p.fac] || {})[u] || UNIDADES[u]; return (p.up && p.up[u] && b.II && b.II[t]) || b[t] || null; },
  temII: (p, u, t) => { const b = (PROPRIAS[p.fac] || {})[u] || UNIDADES[u]; return !!(b.II && b.II[t]); },
  unidades: (p, t) => Object.keys(UNIDADES).filter(u => Dados.perfil(p, u, t)),
  qtd: (c, id, u) => ((c.q || {})[id] || {})[u] || 0,
  ajuste: (c, id, t) => (c.mod || {})[id + t] || 0,
  extra: (c, id, t) => (c.ext || {})[id + t] || 0,
  // Bônus permanentes valem só para rolagens de combate, não para habilidades de unidade
  bonus(p, c, u, t) {
    if (t !== 'esp' && t !== 'ter') return 0;
    let b = p.fac === 'sardakk' ? 1 : p.fac === 'jolnar' ? -1 : 0;
    if (p.fac === 'sardakk' && t === 'esp' && u !== 'nau' && Dados.qtd(c, p.id, 'nau')) b++;
    return b;
  },
  // Lista de dados a rolar: { u, v } com v já ajustado
  monta(p, inimigo, c) {
    const t = Dados.tipo(c), aj = Dados.ajuste(c, p.id, t), r = [];
    for (const u of Dados.unidades(p, t)) {
      const q = Dados.qtd(c, p.id, u); if (!q) continue;
      let [v, n] = Dados.perfil(p, u, t);
      if (p.fac === 'winnu' && u === 'nau') n = Dados.unidades(inimigo, 'esp').filter(x => x !== 'cac').reduce((s, x) => s + Dados.qtd(c, inimigo.id, x), 0);
      for (let i = 0; i < q * n; i++) r.push({ u, v: Math.max(1, v - aj - Dados.bonus(p, c, u, t)) });
    }
    const melhor = r.reduce((a, b) => !a || b.v < a.v ? b : a, null);
    if (melhor) for (let i = Dados.extra(c, p.id, t); i > 0; i--) r.push({ ...melhor });
    return r;
  },
  d10() { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 250); return b[0] % 10 + 1; },
  // Nau de Jol-Nar: 9 ou 10 natural causa 2 acertos adicionais
  acertos: (p, d) => (d.r >= d.v ? 1 : 0) + (p.fac === 'jolnar' && d.u === 'nau' && d.t === 'esp' && d.r >= 9 ? 2 : 0),
  total: (p, ds) => ds.reduce((s, d) => s + Dados.acertos(p, d), 0),
};
if (typeof module !== 'undefined') module.exports = { Dados, UNIDADES, PROPRIAS };
