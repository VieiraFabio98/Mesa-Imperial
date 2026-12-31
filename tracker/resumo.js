// Resumo do fim da partida e histórico. O histórico é salvo junto com a partida (veja salvar, em app.js).
let historico = [];
const MAX_HIST = 100;

/* ---------- dados ---------- */
// Guarda os pontos de todos ao fim de cada rodada; partidas antigas começam a contar na rodada em que estavam
function marcarPontos() { if (!S.pvr) { S.pvr = {}; S.pvrDe = S.rodada; } S.pvr[S.rodada] = Object.fromEntries(S.jog.map(p => [p.id, p.pv])); }
function resumo() {
  const g = S.guerras || [], curva = []; let ult = S.pvr && S.pvrDe == null ? Object.fromEntries(S.jog.map(p => [p.id, 0])) : null;
  if (ult) curva.push([0, ult]);
  for (let r = 1; r <= S.rodada; r++) { ult = S.pvr?.[r] || ult; if (ult) curva.push([r, ult]); }
  const jog = S.jog.map(p => { const m = g.filter(x => x.at === p.id || x.df === p.id); return { id: p.id, fac: p.fac, nome: p.nome, cor: p.cor, pv: p.pv, sec: p.sec, fora: !!p.fora, tempo: Math.round(tempoDe(p.id)), lutas: m.length, venceu: m.filter(x => x.v !== 'em' && (x.v === 'at') === (x.at === p.id)).length }; });
  jog.sort((a, b) => (b.id === S.vencedor) - (a.id === S.vencedor) || b.pv - a.pv);
  return { k: S.ini || S.pid, pid: S.pid, fim: S.fim || Date.now(), rod: S.rodada, meta: S.meta, total: Math.round(S.total || 0), ven: S.vencedor, jog, curva };
}
// Chamado a cada salvamento: a partida entra no histórico ao terminar e sai se o fim for desfeito
function registrar() {
  if (S.vencedor === null) { delete S.fim; const i = historico.findIndex(h => h.pid === S.pid); if (i >= 0) historico.splice(i, 1); return; }
  S.fim ||= Date.now(); const r = resumo(), i = historico.findIndex(h => h.k === r.k);
  if (i >= 0) historico[i] = r; else historico = [r, ...historico].sort((a, b) => b.fim - a.fim).slice(0, MAX_HIST);
}
const resumoValido = h => !!h && h.k != null && Number.isFinite(h.fim) && Number.isFinite(h.rod) && Number.isFinite(h.total) && Array.isArray(h.curva) && h.curva.every(c => Array.isArray(c) && c[1]) && Array.isArray(h.jog) && h.jog.length > 0
  && h.jog.every(p => p && FACCOES.some(f => f.id === p.fac) && CORES.some(c => c[0] === p.cor) && Number.isFinite(p.pv)) && h.jog[0].id === h.ven;
function lerHist(txt) { try { const l = JSON.parse(txt)?.historico; return Array.isArray(l) ? l.filter(resumoValido) : []; } catch { return []; } }

/* ---------- gráfico: a mesma conta serve para a tela (SVG) e para a imagem (canvas) ---------- */
function geometria(r, W, H, dir, passo, topo = 12, base = 28, esq = 28) {
  const rs = r.curva.map(c => c[0]), r0 = rs[0], r1 = rs.at(-1), max = Math.max(r.meta, ...r.jog.map(p => p.pv)), n = r.jog.length;
  const x = v => esq + (W - esq - dir) * (r1 === r0 ? 1 : (v - r0) / (r1 - r0)), y = v => topo + (H - topo - base) * (1 - v / max);
  // Empatados andam lado a lado, a 2 px um do outro, para nenhuma linha sumir
  const linhas = r.jog.map((p, i) => ({ p, pts: r.curva.map(([t, v]) => [x(t), y(v[p.id] ?? 0) + (i - (n - 1) / 2) * 2]) }));
  const rot = linhas.map(l => ({ p: l.p, x: l.pts.at(-1)[0], y0: l.pts.at(-1)[1], y: l.pts.at(-1)[1] })).sort((a, b) => a.y - b.y);
  rot.forEach((t, i) => { if (i) t.y = Math.max(t.y, rot[i - 1].y + passo); });
  let lim = H - base; for (let i = rot.length - 1; i >= 0; i--) { rot[i].y = Math.min(rot[i].y, lim); lim = rot[i].y - passo; }
  const grade = []; for (let v = 0; v <= max; v += 2) grade.push([v, y(v)]);
  return { linhas, rot, grade, eixo: rs.map(v => [v ? 'R' + v : 'Início', x(v)]), esq, fim: W - dir };
}
const curto = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
function grafico(r) {
  if (r.curva.length < 2) return '';
  const W = FONE ? 340 : 800, H = FONE ? 240 : 280, g = geometria(r, W, H, FONE ? 112 : 168, 18);
  return `<h3 class="com-ic">${ib('trophy', 'Pontos por rodada')}</h3><svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pontos de cada jogador por rodada. Os números estão na tabela abaixo do gráfico.">
    ${g.grade.map(([v, y]) => `<path class="gr" d="M${g.esq} ${y}H${g.fim}"/><text x="${g.esq - 8}" y="${y + 4}" text-anchor="end">${v}</text>`).join('')}${g.eixo.map(([t, x]) => `<text x="${x}" y="${H - 6}" text-anchor="middle">${t}</text>`).join('')}
    ${g.linhas.slice().reverse().map(l => `<polyline points="${l.pts.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}" stroke="${cor(l.p)}"/>`).join('')}
    ${g.rot.map(t => `<path d="M${t.x} ${t.y0}L${t.x + 14} ${t.y}" stroke="${cor(t.p)}" fill="none"/><circle cx="${t.x + 16}" cy="${t.y}" r="4" fill="${cor(t.p)}"/><text class="no" x="${t.x + 25}" y="${t.y + 4.5}">${e(curto(t.p.nome, FONE ? 9 : 16))} ${t.p.pv}</text>`).join('')}</svg>
    <details class="numeros"><summary>${ib('chevron-down', 'Ver números')}</summary><div class="rola"><table class="guerra-tab"><thead><tr><th></th>${g.eixo.map(([t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${r.jog.map(p => `<tr><td>${nome(p)}</td>${r.curva.map(c => `<td>${c[1][p.id] ?? 0}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

/* ---------- telas ---------- */
const dia = h => new Date(h).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
// Só vira destaque o que tem dono claro: valor acima de zero e no máximo dois empatados
function destaques(r) {
  const itens = [], mais = (icone, t, valor, mostra) => { const m = Math.max(...r.jog.map(valor)), q = r.jog.filter(p => valor(p) === m); if (m > 0 && q.length <= 2) itens.push([icone, t, q, mostra(m)]); };
  const salto = p => Math.max(0, ...r.curva.slice(1).map((c, i) => (c[1][p.id] ?? 0) - (r.curva[i][1][p.id] ?? 0)));
  mais('swords', 'Mais combates vencidos', p => p.venceu, v => v); mais('flame', 'Mais pontos em uma rodada', salto, v => '+' + v);
  mais('target', 'Mais objetivos secretos', p => p.sec, v => v); mais('timer', 'Mais tempo nos turnos', p => p.tempo >= 1000 ? p.tempo : 0, relogio);
  return itens;
}
function vResumo(r) {
  const p = r.jog[0], d = destaques(r);
  return `<div class="ficha" style="--c:${cor(p)}"><img class="capa" src="arte/${p.fac}.jpg" alt="">${emb(p.fac)}<div><b>${e(p.nome)}</b><small class="nums"><span role="img" ${dica(`${p.pv} pontos`)}>${ic('trophy')}${p.pv} PV</span><span role="img" ${dica(`${r.rod} rodadas`)}>${ic('repeat')}${r.rod}</span><span role="img" ${dica('Tempo de partida: ' + relogio(r.total))}>${ic('timer')}${relogio(r.total)}</span><span>${dia(r.fim)}</span></small></div></div>
    ${d.length ? `<div class="destaques">${d.map(([i, t, q, v]) => `<div>${ic(i)}<span><small>${t}</small>${q.map(nome).join(' e ')}</span><b>${v}</b></div>`).join('')}</div>` : ''}
    ${grafico(r)}
    <h3 class="com-ic">${ib('users', 'Placar final')}</h3><table class="guerra-tab placar"><thead><tr><th></th><th>PV</th><th>Secretos</th><th title="Vencidos, do total">Combates</th><th>Tempo</th></tr></thead><tbody>${r.jog.map(q => `<tr><td><span>${emb(q.fac)}${nome(q)}${q.fora ? so('skull', 'Eliminado') : ''}</span></td><td>${q.pv}</td><td>${q.sec}</td><td>${q.venceu}/${q.lutas}</td><td>${relogio(q.tempo)}</td></tr>`).join('')}</tbody></table>`;
}
const partidaDe = k => k === null ? (S.vencedor !== null ? resumo() : null) : historico.find(h => h.k === k) || null;
function gResumo(k, r) {
  return `<div class="linha">${k !== null ? bt('historico', 0, ib('corner-up-left', 'Partidas'), 'leve') : ''}${bt('imagem', k, ib('upload', Canal.nativo ? 'Compartilhar imagem' : 'Baixar imagem'), 'forte')}${k !== null && r.pid !== S.pid ? bt('apagarPartida', k, ib('trash-2', 'Apagar'), 'leve perigo') : ''}</div>${vResumo(r)}`;
}
function gHistorico() {
  if (!historico.length) return vazio('clock', 'As partidas terminadas aparecem aqui');
  const v = {}; historico.forEach(h => { const n = h.jog[0].nome, k = n.toLowerCase(); (v[k] ||= { n, q: 0 }).q++; });
  const campeoes = Object.values(v).sort((a, b) => b.q - a.q).slice(0, 5);
  return `${historico.length > 1 ? `<h3 class="com-ic">${ib('trophy', 'Vitórias')}</h3><div class="linha">${campeoes.map(c => `<span class="chip">${e(c.n)} <b>${c.q}</b></span>`).join('')}</div>` : ''}
    <div class="hist">${historico.map(h => { const p = h.jog[0]; return `<button data-a="verPartida" data-x='${e(JSON.stringify(h.k))}' style="--c:${cor(p)}">${rosto(p.fac)}<span>${nome(p)}<small>${e(fac(p.fac).nome)}</small></span><span class="nums"><span>${dia(h.fim)}</span><span title="Jogadores">${so('users', 'Jogadores')}${h.jog.length}</span><span title="Rodadas">${so('repeat', 'Rodadas')}${h.rod}</span><span title="Tempo de partida">${so('timer', 'Tempo de partida')}${relogio(h.total)}</span></span></button>`; }).join('')}</div>`;
}

/* ---------- imagem para mandar no grupo ---------- */
async function desenhar(r) {
  const W = 1080, H = 1350, M = 56, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), p = r.jog[0];
  const foto = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  const T = (t, px, py, f, k = '#ededed', al = 'left', max) => { x.font = f; x.fillStyle = k; x.textAlign = al; x.fillText(t, px, py, max); };
  const tit = (n, w = 600) => `${w} ${n}px "Saira Condensed", "Arial Narrow", sans-serif`, txt = (n, w = 400) => `${w} ${n}px Saira, "Segoe UI", sans-serif`;
  await Promise.all([tit(40), tit(40, 700), txt(24), txt(24, 600)].map(f => document.fonts.load(f).catch(() => { })));
  const [arte, ...embs] = await Promise.all([foto(`arte/${p.fac}.jpg`), ...r.jog.map(q => foto(`arte/${q.fac}-icone.png`))]);
  x.fillStyle = '#141415'; x.fillRect(0, 0, W, H);
  const A0 = 500; if (arte) { const e2 = W / arte.width, h = arte.height * e2; x.save(); x.beginPath(); x.rect(0, 0, W, A0); x.clip(); x.drawImage(arte, 0, -(h - A0) * .14, W, h); x.restore(); }
  const g = x.createLinearGradient(0, 140, 0, A0); g.addColorStop(0, '#14141500'); g.addColorStop(1, '#141415'); x.fillStyle = g; x.fillRect(0, 140, W, A0 - 140 + 1);
  T(p.nome, M, 440, tit(112, 700), cor(p), 'left', W - 2 * M);
  T(`Conquista o trono com ${p.pv} pontos`, M, 492, txt(34), '#ededed', 'left', W - 2 * M);
  T(`${dia(r.fim)}  ·  ${r.rod} ${r.rod > 1 ? 'rodadas' : 'rodada'}  ·  ${relogio(r.total)} de jogo`, M, 536, txt(26), '#a1a1a6');
  const cols = [['PV', 640], ['Secretos', 760], ['Combates', 890], ['Tempo', W - M]], y0 = 596, L = 54;
  cols.forEach(([t, cx]) => T(t, cx, y0, txt(20), '#a1a1a6', 'right'));
  r.jog.forEach((q, i) => {
    const y = y0 + 44 + i * L; x.fillStyle = '#ededed1a'; x.fillRect(M, y - 34, W - 2 * M, 1); x.fillStyle = cor(q); x.fillRect(M, y - 22, 4, 30);
    if (embs[i]) { const a = Math.min(34 / embs[i].width, 34 / embs[i].height); x.drawImage(embs[i], M + 18, y - 24, embs[i].width * a, embs[i].height * a); }
    T(q.nome + (q.fora ? ' (eliminado)' : ''), M + 66, y + 3, tit(34), '#ededed', 'left', 420);
    [q.pv, q.sec, `${q.venceu}/${q.lutas}`, relogio(q.tempo)].forEach((v, j) => T(String(v), cols[j][1], y + 3, tit(32), j ? '#a1a1a6' : '#ededed', 'right'));
  });
  if (r.curva.length > 1) {
    const top = 990; T('Pontos por rodada', M, top, tit(30)); x.save(); x.translate(M, top + 16);
    const GW = W - 2 * M, GH = H - top - 48, k = geometria(r, GW, GH, 250, 30, 16, 40, 40);
    k.grade.forEach(([v, y]) => { x.fillStyle = '#ededed1a'; x.fillRect(k.esq, y, k.fim - k.esq, 1); T(String(v), k.esq - 12, y + 7, txt(20), '#a1a1a6', 'right'); });
    k.eixo.forEach(([t, ex]) => T(t, ex, GH - 6, txt(20), '#a1a1a6', 'center')); x.lineWidth = 4; x.lineJoin = x.lineCap = 'round';
    k.linhas.slice().reverse().forEach(l => { x.strokeStyle = cor(l.p); x.beginPath(); l.pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); });
    k.rot.forEach(t => { x.strokeStyle = x.fillStyle = cor(t.p); x.lineWidth = 2; x.beginPath(); x.moveTo(t.x, t.y0); x.lineTo(t.x + 20, t.y); x.stroke(); x.beginPath(); x.arc(t.x + 24, t.y, 7, 0, 7); x.fill(); T(`${curto(t.p.nome, 14)} ${t.p.pv}`, t.x + 40, t.y + 8, txt(24), '#ededed', 'left', 205); });
    x.restore();
  }
  return c;
}
async function mandarImagem(r) {
  try {
    const c = await desenhar(r), n = `mesa-imperial-${new Date(r.fim).toLocaleDateString('sv')}.png`;
    if (!FONE && Canal.nativo) return await Canal.compartilharImagem(n, c.toDataURL('image/png').split(',')[1]);
    const u = URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/png'))), l = document.createElement('a'); l.href = u; l.download = n; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); avisar('Imagem salva nos downloads. É só mandar no grupo.');
  } catch { avisar('Não foi possível criar a imagem.'); }
}
