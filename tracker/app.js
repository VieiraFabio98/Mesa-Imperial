// Esta tela roda no tablet da mesa. No celular (jogador.html) as mesmas funções desenham a tela, mas quem decide é o tablet.
const FONE = 'fone' in document.documentElement.dataset;
const CHAVE = 'mesa-imperial-v2', CHAVE1 = 'mesa-imperial-v1';
const $ = s => document.querySelector(s);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let campos = null; // textos enviados por um celular, no lugar dos campos da tela
const val = s => String((campos ? campos[s.slice(1)] : $(s)?.value) ?? '').trim().slice(0, 60);

let S = Jogo.novo(), hist = [], gaveta = null, aba = 'agora', sel = {}, textos = {};

/* ---------- salvar e retomar ----------
   A partida vai para o navegador e, no aplicativo, também para um arquivo do tablet. Vale a cópia mais nova.
   Junto vão os últimos "desfazer", a gaveta aberta e o que estava sendo digitado. */
// Um arquivo incompleto deixaria a tela em branco, então só entra uma partida com tudo no lugar
function partidaValida(s) {
  return s?.v === 1 && ['preparo', 'estrategia', 'acao', 'status', 'agenda'].includes(s.fase) && ['jog', 'log', 'objs', 'leis'].every(k => Array.isArray(s[k])) && !!s.bens
    && s.jog.every(p => p && Number.isInteger(p.id) && FACCOES.some(f => f.id === p.fac) && Array.isArray(p.cartas) && Number.isFinite(p.pv))
    && (s.fase === 'preparo' || (s.jog.length >= 3 && s.jog.some(p => p.id === s.orador))) && (s.fase !== 'acao' || s.jog.some(p => p.id === s.vez)) && (s.fase !== 'status' || !!s.st) && (s.fase !== 'agenda' || !!s.ag);
}
function ler(txt) { try { const d = JSON.parse(txt); if (d?.v === 2 && partidaValida(d.S)) return d; if (partidaValida(d)) return { v: 2, em: 0, S: d, hist: [], ui: {} }; } catch { } return null; }
function lerLocal() { try { return ler(localStorage.getItem(CHAVE)) || ler(localStorage.getItem(CHAVE1)); } catch { return null; } }
function retomar(d) { S = d.S; hist = d.hist || []; ({ gaveta = null, aba = 'agora', sel = {}, textos = {} } = d.ui || {}); if (gaveta?.t === 'fones') gaveta = null; retomar.em = d.em; S.pid ||= novoPid(); S.desde = Date.now(); }
const novoPid = () => Math.random().toString(36).slice(2, 10);
function salvar() {
  clearTimeout(salvar.t); if (FONE) return;
  andarRelogio(); registrar();
  const txt = JSON.stringify({ v: 2, em: Date.now(), S, historico, hist: hist.slice(-15), ui: { gaveta, aba, sel, textos } });
  let ok = true; try { localStorage.setItem(CHAVE, txt); } catch { ok = false; }
  Canal.guardar(txt).then(g => { if (!ok && !g) avisar('Não foi possível salvar a partida. Use Exportar.'); });
  publicar();
}
const salvarJa = () => { clearTimeout(salvar.t); salvar.t = setTimeout(salvar, 400); };
// Os relógios só andam com a tela ligada e o aplicativo na frente: S.total é a partida, S.corrido o turno atual
const jogando = () => S.fase !== 'preparo' && S.vencedor === null, emTurno = () => jogando() && S.fase === 'acao' && S.vez !== null;
function andarRelogio(n = Date.now(), vale = !document.hidden) { const d = vale ? Math.max(0, n - S.desde) : 0; if (jogando()) S.total = (S.total || 0) + d; if (emTurno()) S.corrido = (S.corrido || 0) + d; S.desde = n; }
const agoraMais = () => document.hidden || !jogando() ? 0 : Math.max(0, Date.now() - S.desde);
const doTurno = () => (S.corrido || 0) + agoraMais();
const tempoDe = x => x === 'geral' ? (S.total || 0) + agoraMais() : (P(x)?.tempo || 0) + (S.fase === 'acao' && S.vez === x ? doTurno() : 0);
// O valor entra por marcarTempos, a cada segundo, sem redesenhar a tela
const tempo = (x, t) => `<span class="tp" title="${t}">${ic('timer')}<span data-tp="${x}"></span></span>`;
function marcarTempos() { document.querySelectorAll('[data-tp]').forEach(i => { const t = relogio(tempoDe(i.dataset.tp === 'geral' ? 'geral' : +i.dataset.tp)); if (i.textContent !== t) i.textContent = t; }); }

/* ---------- celulares ---------- */
// Identifica a decisão na tela; um toque dado em uma tela já ultrapassada é recusado
const momento = () => [S.pid, S.rodada, S.fase, S.vez, S.ato?.tipo, S.ato?.carta, S.ato?.passo, Object.keys(S.ato?.resp || {}).length, S.ato?.comb?.op, S.ato?.comb?.k, S.ato?.comb?.sub, S.ato?.comb?.rod, S.st?.i, S.st?.passo, S.ag?.n, S.ag?.passo, S.ag?.votos.length, S.jog.reduce((n, p) => n + p.cartas.length, 0), S.objs.length, S.reacao ? S.reacao.id : '', S.luta ? [S.luta.at, S.luta.op, S.luta.k, S.luta.rod] : ''].join('|');
let recado = null;
function publicar() { andarRelogio(); Canal.publicar(JSON.stringify({ S: { ...S, log: S.log.slice(0, 40) }, recado })); }
const temBotao = (html, a, x) => { const d = document.createElement('template'); d.innerHTML = html; return [...d.content.querySelectorAll('[data-a]')].some(b => !b.disabled && b.dataset.a === a && b.dataset.x === JSON.stringify(x)); };
const DO_TABLET = ['verPartida', 'historico', 'imagem', 'apagarPartida', 'guiar', 'somOn', 'continuar', 'exportar', 'novaPartida', 'dados', 'stObj', 'stSec', 'tirarLei'], DE_DADOS = ['dAbre', 'dQtd', 'dII', 'dMod', 'dExt', 'rolar', 'redado', 'dLimpa'];
// O celular só pode apertar um botão que o tablet mostraria para aquele jogador agora
function pedidoVale({ eu, a, x, ch }) {
  const p = P(eu); if (S.fase === 'preparo' || S.vencedor !== null || !p || p.fora) return false;
  if (DE_DADOS.includes(a)) return !!(rolavel() && Dados.lados(luta(), S.vez).includes(eu)) && (a === 'dAbre' ? x === eu : temBotao(painelDados(eu), a, x));
  if (a === 'cont') return temBotao(painelConta(p), a, x);
  if (a === 'reagOk') return !S.reacao && REACOES.includes(x);
  return !DO_TABLET.includes(a) && Jogo.foco(S) === eu && ch === momento() && temBotao(palco(), a, x);
}
function pedidoRemoto(txt) {
  let m; try { m = JSON.parse(txt); } catch { return; }
  if (!m || typeof m.a !== 'string') return;
  const responder = t => { recado = { para: String(m.dev), n: Date.now(), t }; };
  if (!pedidoVale(m)) { responder('A mesa já mudou. Confira a tela.'); return publicar(); }
  const meu = { sel, gaveta }, s = m.sel || {}, p = P(m.eu);
  const obj = Number.isInteger(s.obj) && S.objs[s.obj] && !S.objs[s.obj].por.includes(p.id) ? s.obj : null;
  campos = m.campos && typeof m.campos === 'object' ? m.campos : {}; sel = { obj, sec: !!s.sec && p.sec < 3 }; gaveta = { t: 'reacao', id: p.id }; avisar.desvio = responder;
  andarRelogio(); const antes = JSON.stringify(S);
  try { A[m.a](m.x); } finally { campos = null; avisar.desvio = null; gaveta = meu.gaveta; sel = m.a === 'stPont' ? {} : meu.sel; }
  if (!SO_TELA.includes(m.a) && JSON.stringify(S) !== antes) lembrar(antes);
  salvar(); pintarDepois();
}
function avisar(t) { if (avisar.desvio) return avisar.desvio(t); const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('on'), 3200); }

/* ---------- arte oficial (pasta arte/) ---------- */
const emb = id => `<img class="emb" src="arte/${id}-icone.png" alt="">`;
const rosto = id => `<img class="rosto" src="arte/${id}-rosto.jpg" alt="">`;
const retrato = (id, cl = '') => `<div class="retrato ${cl}" aria-hidden="true"><img src="arte/${id}.jpg" alt=""></div>`;
const fac = id => FACCOES.find(f => f.id === id);
const cor = p => p ? CORES.find(c => c[0] === p.cor)[1] : '#ededed';
const P = id => Jogo.p(S, id);
// O combate em andamento: aberto pelo botão Combate (S.luta) ou dentro da ação tática
const luta = () => S.luta || S.ato?.comb || null;
// Dados no aplicativo só quando a mesa pediu os detalhes do combate
const rolavel = () => S.guiado && luta() ? Dados.tipo(luta()) : null;
const atacante = c => c.at ?? S.vez;
const nome = p => `<b style="color:${cor(p)}">${e(p.nome)}</b>`;
const chip = p => `<span class="chip" style="--c:${cor(p)}">${emb(p.fac)}${e(p.nome)}</span>`;
const bt = (a, x, txt, cls = '', extra = '') => `<button class="bt ${cls}" data-a="${a}" data-x='${e(JSON.stringify(x))}' ${extra}>${txt}</button>`;
const btJog = (a, p, x, i) => `<button class="bt jog" style="--c:${cor(p)}" data-a="${a}" data-x='${e(JSON.stringify(x))}'>${i ? ic(i) : ''}${emb(p.fac)}<span>${e(p.nome)}</span></button>`;
// Ícones: ic desenha, ib junta ícone e palavra, dica dá nome ao botão que só tem ícone
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
const ib = (n, txt) => `${ic(n)}<span>${txt}</span>`;
const dica = t => `aria-label="${t}" title="${t}"`;
const so = (n, t) => `<span class="so-ic" role="img" ${dica(t)}>${ic(n)}</span>`;
const vazio = (n, t) => `<p class="vazio nada">${ic(n)}${t}</p>`;
const IC_CARTA = { 1: 'crown', 2: 'bird', 3: 'landmark', 4: 'hammer', 5: 'coins', 6: 'sword', 7: 'atom', 8: 'sun' };
// O que se usa em uma ação ou reação: o valor guardado continua o nome completo
const USOS = { 'Carta de ação': ['zap', 'Carta'], 'Tecnologia': ['atom', 'Tecnologia'], 'Habilidade de facção': ['dna', 'Habilidade'], 'Nota promissória': ['scroll-text', 'Promissória'], 'Nau capitânia': ['rocket', 'Capitânia'], 'Canhão espacial': ['crosshair', 'Canhão'], 'Negociação': ['handshake', 'Negociar'] };
const btUso = (a, t) => bt(a, t, ib(...USOS[t]), 'gr', `title="${t}"`);
const cartinhas = p => p.cartas.map(c => `<i class="${c.usada ? 'usada' : ''}" style="--k:${CARTAS[c.n].cor}" ${c.usada ? 'title="Já usada"' : ''}>${ib(IC_CARTA[c.n], CARTAS[c.n].n)}</i>`).join('');
const portaVoz = p => S.orador === p.id ? '<i class="or" role="img" aria-label="Porta-voz" title="Porta-voz"><img src="arte/porta-voz.png" alt=""></i>' : '';
const relogio = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- registro e pontos ---------- */
function log(id, t) { S.log.unshift({ h: Date.now(), r: S.rodada, id, t }); if (S.log.length > 300) S.log.pop(); }
function pv(id, n, motivo) {
  const p = P(id); p.pv = Math.max(0, Math.min(S.meta, p.pv + n));
  marcarPontos(); log(id, `${n > 0 ? '+' : ''}${n} PV: ${motivo}`);
  if (p.pv >= S.meta && S.vencedor === null) { S.vencedor = id; log(id, 'venceu a partida'); }
}
function pontuar(id, i) { const o = S.objs[i]; if (!o || o.por.includes(id)) return; o.por.push(id); pv(id, o.pts, o.n); }

/* ---------- contadores de cada jogador ----------
   p.auto é o que as jogadas mudaram; p.mao é o ajuste feito com + e −. Separados para o Desfazer não apagar os ajustes. */
const CONTA = { bens: ['Bens de comércio', 0], merc: ['Mercadorias', 0], tat: ['Fichas de Tática', 3], fro: ['Fichas de Frota', 3], est: ['Fichas de Estratégia', 2], rec: ['Recursos disponíveis', 0], inf: ['Influência disponível', 0] };
const IC_CONTA = { bens: ['coins', 'Bens'], merc: ['package', 'Mercadorias'], tat: ['target', 'Tática'], fro: ['rocket', 'Frota'], est: ['layers', 'Estratégia'], rec: ['pickaxe', 'Recursos'], inf: ['landmark', 'Influência'] };
const maxMerc = p => +(/Mercadorias:<\/b> (\d+)/.exec(fac(p.fac).ref)?.[1] || 9);
const tetoConta = (p, k) => k === 'merc' ? maxMerc(p) : 99;
const conta = (p, k) => Math.max(0, Math.min(tetoConta(p, k), (p.auto?.[k] ?? CONTA[k][1]) + (p.mao?.[k] || 0)));
function somar(p, k, d) { const de = conta(p, k), para = Math.max(0, Math.min(tetoConta(p, k), de + d)); (p.auto ||= {})[k] = (p.auto[k] ?? CONTA[k][1]) + para - de; }
const repor = p => somar(p, 'merc', maxMerc(p));
const resumoConta = p => ['bens', 'merc', 'tat', 'fro', 'est'].map(k => `<span role="img" ${dica(`${CONTA[k][0]}: ${conta(p, k)}`)}>${ic(IC_CONTA[k][0])}${conta(p, k)}</span>`).join('');
const painelConta = p => `<div>${Object.entries(CONTA).map(([k, [n]]) => `<div class="un" title="${n}">${ic(IC_CONTA[k][0])}<span>${IC_CONTA[k][1]}</span>${passo('cont', [p.id, k], conta(p, k), n, k === 'merc' ? maxMerc(p) : 0)}</div>`).join('')}</div>`;

/* ---------- transições ---------- */
function abrirEstrategia() { S.fase = 'estrategia'; S.vez = null; S.ato = null; S.st = null; S.ag = null; S.zero = null; S.jog.forEach(p => { p.cartas = []; p.passou = false; }); }
function abrirAcao() {
  const sobra = Jogo.livres(S); sobra.forEach(n => S.bens[n] = (S.bens[n] || 0) + 1);
  if (sobra.length) log(null, `+1 bem de comércio em ${sobra.map(n => CARTAS[n].n).join(', ')}`);
  const naalu = Jogo.vivos(S).find(p => p.fac === 'naalu'); if (naalu) { S.zero = naalu.id; log(naalu.id, 'usa Telepathic: iniciativa 0'); }
  S.fase = 'acao'; S.vez = Jogo.ordem(S)[0].id; S.ato = null; S.corrido = 0; S.desde = Date.now();
}
function abrirStatus() { S.fase = 'status'; S.vez = null; S.ato = null; S.st = { passo: 0, i: 0 }; log(null, 'Fase de Status'); }
function novaRodada() { S.rodada++; abrirEstrategia(); log(null, `Rodada ${S.rodada}`); }
function abrirAgenda(n) { S.fase = 'agenda'; S.ag = { n, passo: 'revelar', votos: [] }; }
function contarTempo() { andarRelogio(); if (S.fase === 'acao' && S.vez !== null) P(S.vez).tempo += doTurno(); S.corrido = 0; S.desde = Date.now(); }
function fimAcao(denovo) {
  contarTempo(); S.ato = null; if (denovo) { log(S.vez, 'faz outra ação no mesmo turno'); return; }
  const p = Jogo.proximo(S); if (p) S.vez = p.id; else abrirStatus();
}
function pularImpedidos() {
  const f = Jogo.filaVoto(S);
  while (S.ag.votos.length < f.length && f[S.ag.votos.length].fac === 'nekro') { S.ag.votos.push({ id: f[S.ag.votos.length].id, op: null, q: 0, imp: true }); }
  if (S.ag.votos.length >= f.length) S.ag.passo = 'resultado';
}

/* ---------- ações do usuário ---------- */
const A = {
  // preparo
  fac(id) { const i = S.jog.findIndex(p => p.fac === id); if (i >= 0) S.jog.splice(i, 1); else { if (S.jog.length >= 6) return avisar('O jogo base vai até 6 jogadores.'); const livre = CORES.find(c => !S.jog.some(p => p.cor === c[0])); S.jog.push({ id: 1 + Math.max(0, ...S.jog.map(p => p.id)), fac: id, nome: '', cor: livre[0], pv: 0, sec: 0, cartas: [], passou: false, tempo: 0 }); } if (!P(S.orador)) S.orador = S.jog[0]?.id ?? 0; },
  cor([id, c]) { const p = P(id), o = S.jog.find(q => q.cor === c); if (o) o.cor = p.cor; p.cor = c; },
  mover([id, d]) { const i = S.jog.findIndex(p => p.id === id), j = i + d; if (j < 0 || j >= S.jog.length) return; [S.jog[i], S.jog[j]] = [S.jog[j], S.jog[i]]; },
  orador(id) { S.orador = id; },
  sortear() { S.orador = S.jog[Math.floor(Math.random() * S.jog.length)].id; avisar(`Porta-voz: ${P(S.orador).nome || fac(P(S.orador).fac).curto}`); },
  meta(n) { S.meta = n; },
  comecar() {
    if (S.jog.length < 3) return avisar('Escolha pelo menos 3 facções.');
    S.jog.forEach((p, i) => { p.id = i; p.eraOrador = false; p.nome = p.nome || fac(p.fac).curto; });
    S.jog.forEach((p, i) => { const base = p.nome; let k = 2; while (S.jog.some((q, j) => j < i && q.nome === p.nome)) p.nome = `${base} ${k++}`; });
    S.orador = S.jog.findIndex(p => p.orig === S.oradorTmp); if (S.orador < 0) S.orador = 0;
    S.jog.forEach(p => { delete p.orig; delete p.eraOrador; }); delete S.oradorTmp;
    S.ini = Date.now(); S.pvr = {}; log(null, 'A partida começou'); abrirEstrategia();
  },
  // estratégia
  pegar(n) {
    const p = Jogo.quemEscolhe(S); if (!p || !Jogo.livres(S).includes(n)) return;
    p.cartas.push({ n, usada: false }); const b = S.bens[n] || 0; delete S.bens[n]; somar(p, 'bens', b);
    log(p.id, `escolhe ${CARTAS[n].n}${b ? ` e ganha ${b} ${b > 1 ? 'bens' : 'bem'} de comércio` : ''}`);
    if (!Jogo.quemEscolhe(S)) abrirAcao();
  },
  // ação
  est(n) { S.ato = { tipo: 'est', carta: n, passo: 'pri', resp: {}, gratis: [] }; log(S.vez, `usa ${CARTAS[n].n}`); },
  tat() { S.ato = { tipo: 'tat', passo: 0, sis: '' }; },
  comp() { S.ato = { tipo: 'comp', passo: 'escolha' }; },
  voltar() { S.ato = null; },
  passar() { const p = P(S.vez); if (!Jogo.podePassar(p)) return; p.passou = true; log(p.id, 'passou'); fimAcao(); },
  novoOrador(id) { S.orador = id; S.ato.orador = id; log(id, 'é o novo porta-voz'); },
  gratis(id) { const g = S.ato.gratis, i = g.indexOf(id); i < 0 ? g.push(id) : g.splice(i, 1); },
  impObj(i) { pontuar(S.vez, i); S.ato.fezObj = true; },
  impMec(sim) { if (sim) pv(S.vez, 1, 'Mecatol Rex (Imperial)'); else log(S.vez, 'compra 1 objetivo secreto'); S.ato.fezMec = true; },
  priOk() { const d = val('#det'); if (S.ato.carta === 5) { somar(P(S.vez), 'bens', 3); repor(P(S.vez)); } if (d) log(S.vez, `${CARTAS[S.ato.carta].n}: ${d}`); S.ato.passo = 'sec'; S.ato.gratis.forEach(id => { S.ato.resp[id] = true; repor(P(id)); log(id, `repõe mercadorias de graça`); }); },
  sec(sim) { const p = Jogo.quemSecundaria(S); if (!p) return; S.ato.resp[p.id] = sim; const n = S.ato.carta; if (sim && n !== 1 && !(n === 5 && p.fac === 'hacan')) somar(p, 'est', -1); if (sim && n === 5) repor(p); if (sim) log(p.id, `usa a secundária de ${CARTAS[S.ato.carta].n}`); },
  secFim() { fimEst(false); }, secFimMais() { fimEst(true); },
  ativar(alvo) { const d = val('#det'); somar(P(S.vez), 'tat', -1); S.ato.sis = d; S.ato.alvo = alvo; S.ato.passo = 1; log(S.vez, `ativa ${d || 'um sistema'}${alvo !== null ? ` de ${P(alvo).nome}` : ''}`); },
  mov(sim) { S.ato.passo = 2; S.ato.moveu = sim; log(S.vez, sim ? 'move naves' : 'não move naves'); },
  semComb() { S.ato.passo = 3; },
  comb([k, op]) { S.ato.comb = { k, at: S.vez, op, sub: 0, rod: 1, pl: k === 'ter' ? val('#det') : '' }; log(S.vez, k === 'esp' ? `inicia combate espacial contra ${P(op).nome}` : `invade ${S.ato.comb.pl || 'um planeta'} de ${P(op).nome}`); },
  sub() { const c = S.ato.comb; c.sub++; if (c.sub > 4) { c.rod++; c.sub = c.k === 'esp' ? 1 : 3; c.rol = null; } if (Dados.tipo(c)) c.rol = null; },
  // dados (opcional)
  dados() { gaveta = { t: 'dados' }; }, dAbre(id) { const c = luta(); (c.abriu ||= {})[id] = c.rod + '/' + c.sub; },
  dQtd([id, u, d]) { const c = luta(), q = ((c.q ||= {})[id] ||= {}); q[u] = Math.max(0, Math.min(30, (q[u] || 0) + d)); },
  dII([id, u]) { const p = P(id); (p.up ||= {})[u] = !p.up[u]; },
  dMod([id, d]) { const c = luta(), k = id + Dados.tipo(c); (c.mod ||= {})[k] = Math.max(-5, Math.min(5, (c.mod[k] || 0) + d)); },
  dExt([id, d]) { const c = luta(), k = id + Dados.tipo(c); (c.ext ||= {})[k] = Math.max(0, Math.min(5, (c.ext[k] || 0) + d)); },
  rolar(id) {
    const c = luta(), p = P(id), t = Dados.tipo(c), ds = Dados.monta(p, P(id === atacante(c) ? c.op : atacante(c)), c).map(d => ({ ...d, t, r: Dados.d10() }));
    if (!ds.length) return; (c.rol ||= {})[id] = ds; (c.ja ||= {})[id] = true; const h = Dados.total(p, ds);
    log(id, `rola ${ds.length} ${ds.length > 1 ? 'dados' : 'dado'}: ${h} ${h === 1 ? 'acerto' : 'acertos'}`);
  },
  redado([id, i]) { const p = P(id), ds = luta().rol[id], de = ds[i].r; ds[i].r = Dados.d10(); const h = Dados.total(p, ds); log(id, `rola 1 dado de novo (${de} virou ${ds[i].r}): ${h} ${h === 1 ? 'acerto' : 'acertos'}`); },
  dLimpa(id) { delete luta().rol[id]; },
  vence(r) {
    const c = luta(), at = P(atacante(c)), df = P(c.op), onde = c.k === 'esp' ? 'combate espacial' : `invasão de ${c.pl || 'um planeta'}`;
    if (r === 'at') log(at.id, `vence: ${onde} contra ${df.nome}`); else if (r === 'df') log(df.id, `defende com sucesso: ${onde}`); else log(null, `Empate: ${onde}`);
    (S.guerras ||= []).push({ r: S.rodada, k: c.k, at: at.id, df: df.id, v: r });
    const a = S.ato, daAcao = a?.tipo === 'tat' && at.id === S.vez && (!S.luta || a.passo === 1 || a.passo === 2);
    if (S.luta) S.luta = null; else a.comb = null;
    // Vencer ou perder o combate espacial decide se a ação tática segue para a invasão
    if (c.k === 'esp' && daAcao) a.passo = r === 'at' ? 3 : 4;
    if (COM_SOM) Som.fim(r);
  },
  // combate aberto pelo botão, fora das etapas da ação tática
  lutar() { const a = S.ato?.tipo === 'tat' ? S.ato : null; gaveta = { t: 'luta', at: S.vez, df: a?.alvo ?? null, k: a?.passo === 3 ? 'ter' : 'esp' }; },
  lAt(id) { gaveta.at = id; if (gaveta.df === id) gaveta.df = null; }, lDf(id) { gaveta.df = id; }, lK(k) { gaveta.k = k; },
  lOk() {
    const { at, df, k } = gaveta, pl = val('#detL'); if (luta() || at == null || df == null || at === df) return;
    S.luta = { k, at, op: df, sub: k === 'esp' ? 2 : 3, rod: 1, pl }; gaveta = null;
    log(at, k === 'esp' ? `inicia combate espacial contra ${P(df).nome}${pl ? ` em ${pl}` : ''}` : `invade ${pl || 'um planeta'} de ${P(df).nome}`);
  },
  lRod() { S.luta.rod++; S.luta.rol = null; }, lCanc() { S.luta = null; log(null, 'Combate cancelado'); },
  // som
  guiar() { S.guiado = !S.guiado; }, som() { gaveta = { t: 'som' }; }, somOn() { Som.mudar({ on: !Som.cfg.on }); }, somVol(d) { Som.mudar({ vol: Math.max(1, Math.min(10, Som.cfg.vol + d)) }); }, somFonte(f) { Som.mudar({ fonte: f }); }, somTesta(k) { Som.testar(k); }, somTira(id) { Som.tirar(id); }, somMais() { $('#musicas').click(); },
  conquista() { const d = val('#det'); log(S.vez, `assume ${d || 'um planeta'} sem resistência`); S.ato.conq = (S.ato.conq || 0) + 1; },
  custodios() { S.custodios = true; pv(S.vez, 1, 'removeu os custódios de Mecatol Rex'); log(null, 'A Fase de Agenda está liberada'); },
  prod() { S.ato.passo = 4; },
  produz(x) { const d = val('#det'); if (x.p) log(S.vez, `produz ${d || 'unidades'}`); fimAcao(x.mais); },
  compTipo(t) { S.ato.kind = t; S.ato.passo = 'uso'; },
  compOk(x) { const d = val('#det'); log(S.vez, `usa ${S.ato.kind.toLowerCase()}${d ? ': ' + d : ''}`); fimAcao(x.mais); },
  compCanc() { const d = val('#det'); log(S.vez, `teve cancelada: ${d || S.ato.kind.toLowerCase()}`); S.ato = null; },
  // reação
  reagir() { gaveta = { t: 'reacao' }; }, reagQuem(id) { gaveta.id = id; },
  reagOk(t) { S.reacao = { id: gaveta.id, t, d: val('#detR') }; log(gaveta.id, `${t === 'Negociação' ? 'abre negociação' : 'reage com ' + t.toLowerCase()}${S.reacao.d ? ': ' + S.reacao.d : ''}`); gaveta = null; },
  reagFim() { S.reacao = null; },
  // status
  stObj(i) { sel.obj = sel.obj === i ? null : i; }, stSec() { sel.sec = !sel.sec; },
  stPont() {
    const p = Jogo.ordem(S)[S.st.i], topo = S.log[0];
    if (sel.obj != null) pontuar(p.id, sel.obj);
    if (sel.sec && S.vencedor === null) { p.sec++; pv(p.id, 1, 'objetivo secreto'); }
    if (S.log[0] === topo) log(p.id, 'não pontua'); sel = {};
    if (++S.st.i >= Jogo.vivos(S).length) S.st.passo = 1;
  },
  revelar() { const o = OBJETIVOS.find(x => x.n === val('#novoObj')); if (!o) return; S.objs.push({ ...o, por: [] }); log(S.orador, `revela ${o.n}`); if (S.fase === 'status') S.st.passo = 2; },
  semObj() { const o = Jogo.ordem(S), m = Math.max(...o.map(p => p.pv)); S.vencedor = o.find(p => p.pv === m).id; log(S.vencedor, 'vence com mais pontos: não há objetivos para revelar'); },
  stOk() { if (S.st.passo < 7) { S.st.passo++; return; } if (S.custodios) { S.st = null; S.zero = null; S.jog.forEach(p => { p.cartas = []; p.passou = false; }); abrirAgenda(1); log(null, 'Fase de Agenda'); } else novaRodada(); },
  // agenda
  agRev() { const n = val('#agNome'), a = AGENDAS.find(x => x.n.toLowerCase() === n.toLowerCase()); Object.assign(S.ag, { nome: a ? a.n : n || 'Agenda', tipo: a ? a.tipo : val('#agTipo'), voto: a ? a.voto : val('#agVoto'), passo: 'voto', votos: [] }); log(S.orador, `revela a agenda ${S.ag.nome}`); pularImpedidos(); },
  agDesc() { log(null, `${S.ag.nome} foi descartada`); S.ag = { n: S.ag.n, passo: 'revelar', votos: [] }; },
  votar(op) { const q = Math.floor(Number(val('#qtd'))), o = op || val('#det'); if (!o) return avisar('Informe em quem ou no que está votando.'); if (!(q > 0)) return avisar('Informe a quantidade de votos.'); const id = Jogo.foco(S); S.ag.votos.push({ id, op: o, q }); log(id, `dá ${q} ${q > 1 ? 'votos' : 'voto'} para ${o}`); pularImpedidos(); },
  abster() { const id = Jogo.foco(S); S.ag.votos.push({ id, op: null, q: 0 }); log(id, 'se abstém'); pularImpedidos(); },
  resolver(op) {
    const r = op || val('#det'); if (!r) return avisar('Informe o resultado escolhido.');
    log(null, `${S.ag.nome}: ${r}`); S.ultAg = { n: S.ag.nome, r, h: Date.now(), votos: S.ag.votos.filter(v => v.q).map(({ id, op, q }) => ({ id, op, q })) }; if (S.ag.tipo === 'L' && r !== 'Contra') S.leis.push({ n: S.ag.nome, r: r === 'A favor' ? '' : r });
    if (S.ag.n === 1) abrirAgenda(2); else { log(null, 'Todos preparam seus planetas'); novaRodada(); }
  },
  tirarLei(i) { log(null, `Lei descartada: ${S.leis[i].n}`); S.leis.splice(i, 1); },
  // gaveta do jogador
  ver(id) { gaveta = { t: 'jog', id }; }, menu() { gaveta = { t: 'menu' }; }, fones() { gaveta = { t: 'fones' }; Canal.abrir(); }, fechar() { if (gaveta?.t === 'som' && COM_SOM) Som.pararTeste(); gaveta = null; },
  cont([id, k, d]) { const p = P(id), de = conta(p, k), para = Math.max(0, Math.min(tetoConta(p, k), de + d)); const base = p.auto?.[k] ?? CONTA[k][1]; (p.mao ||= {})[k] = para - base; },
  pvm([id, n]) { pv(id, n, 'ajuste manual'); },
  gObj([id, i]) { pontuar(id, i); }, gSec(id) { P(id).sec++; pv(id, 1, 'objetivo secreto'); },
  gOrador(id) { S.orador = id; log(id, 'é o novo porta-voz'); }, gZero(id) { S.zero = id; log(id, 'recebe a ficha 0 de iniciativa'); },
  gFora(id) {
    const p = P(id); if (S.fase !== 'acao' || S.ato || S.luta) return avisar('Elimine um jogador na Fase de Ação, entre uma ação e outra.');
    if (S.orador === id) S.orador = Jogo.horario(S, id)[0].id;
    if (S.vez === id) { p.passou = true; const q = Jogo.proximo(S); p.fora = true; p.cartas = []; if (q) S.vez = q.id; else abrirStatus(); } else { p.fora = true; p.cartas = []; }
    if (S.zero === id) S.zero = null; if (S.reacao?.id === id) S.reacao = null; log(id, 'foi eliminado'); gaveta = null;
    if (Jogo.vivos(S).length === 1) S.vencedor = Jogo.vivos(S)[0].id;
  },
  aba(x) { aba = x; },
  continuar() { S.vencedor = null; },
  // resumo e histórico (resumo.js)
  verPartida(k) { gaveta = { t: 'resumo', k }; }, historico() { gaveta = { t: 'historico' }; }, imagem(k) { const r = partidaDe(k); if (r) mandarImagem(r); },
  apagarPartida(k) { if (!confirm('Apagar esta partida do histórico? Não dá para desfazer.')) return; historico = historico.filter(h => h.k !== k); gaveta = { t: 'historico' }; },
  novaPartida() { if (S.fase !== 'preparo' && !confirm(S.vencedor !== null ? 'Começar outra partida? O resumo desta fica no Histórico.' : 'Começar outra partida? A atual será apagada e não entra no Histórico. Exporte antes se quiser guardar.')) return; S = Jogo.novo(); S.pid = novoPid(); hist = []; gaveta = null; },
};
function fimEst(mais) { P(S.vez).cartas.find(c => c.n === S.ato.carta).usada = true; fimAcao(mais); }
const COM_SOM = !FONE && typeof Som !== 'undefined';
const SO_TELA = ['verPartida', 'historico', 'imagem', 'apagarPartida', 'guiar', 'lutar', 'lAt', 'lDf', 'lK', 'som', 'somOn', 'somVol', 'somFonte', 'somTesta', 'somTira', 'somMais', 'cont', 'dados', 'dAbre', 'dQtd', 'dII', 'dMod', 'dExt', 'reagir', 'reagQuem', 'stObj', 'stSec', 'ver', 'menu', 'fones', 'fechar', 'aba'];
function lembrar(antes) { hist.push(antes); if (hist.length > 80) hist.shift(); }

function agir(a, x) {
  andarRelogio();
  if (a === 'desfazer') { if (!hist.length) return; const { total, guiado } = S, mao = Object.fromEntries(S.jog.map(p => [p.id, p.mao])), pid = S.pid, eraPreparo = S.fase === 'preparo'; S = JSON.parse(hist.pop()); if (S.pid === pid && S.fase !== 'preparo' && !eraPreparo) { S.jog.forEach(p => { p.mao = mao[p.id]; }); S.total = total; } S.guiado = guiado; S.desde = Date.now(); sel = {}; if (S.fase === 'preparo') gaveta = null; salvar(); return pintar(); }
  if (a === 'exportar') { if (Canal.nativo) return Canal.compartilhar(`mesa-imperial-rodada-${S.rodada}.json`, JSON.stringify(S)); const u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = `mesa-imperial-rodada-${S.rodada}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); return; }
  if (a === 'importar') return $('#arq').click();
  if (a === 'telaCheia') return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => avisar('O navegador não permitiu tela cheia.'));
  if (S.fase === 'preparo') { guardarNomes(); if (a === 'comecar') { S.jog.forEach(p => p.orig = p.id); S.oradorTmp = S.orador; } }
  const antes = JSON.stringify(S), { guiado } = S;
  A[a](x);
  if (a === 'novaPartida') S.guiado = guiado;
  if (!SO_TELA.includes(a) && a !== 'novaPartida' && JSON.stringify(S) !== antes) lembrar(antes);
  salvar(); pintar();
}
function guardarNomes() { S.jog.forEach(p => { const i = document.getElementById('nome-' + p.id); if (i) p.nome = i.value.trim(); }); }

/* ---------- telas ---------- */
function preparo() {
  return `<div class="prep">
  <header class="prep-topo"><div><h1>Mesa Imperial</h1><p>Facções na ordem dos assentos, em sentido horário</p></div>
    <div class="linha">${Canal.pode ? bt('fones', 0, ib('smartphone', 'Celulares'), 'leve') : ''}${historico.length ? bt('historico', 0, ib('clock', 'Histórico'), 'leve') : ''}${bt('importar', 0, ib('upload', 'Importar'), 'leve')}<div class="seg" role="group" aria-label="Pontos para vencer">${[10, 14].map(n => bt('meta', n, n + ' PV', S.meta === n ? 'on' : '')).join('')}</div></div></header>
  <div class="prep-corpo"><section class="grade-fac" aria-label="Facções">${FACCOES.map(f => { const i = S.jog.findIndex(p => p.fac === f.id), p = S.jog[i]; return `<button class="fac ${p ? 'on' : ''}" style="--c:${p ? cor(p) : '#7f8ba3'}" data-a="fac" data-x='"${f.id}"' aria-pressed="${!!p}"><img class="fundo ${f.id}" src="arte/${f.id}.jpg" alt="">${emb(f.id)}<span>${e(f.nome)}</span>${p ? `<em>${i + 1}</em>` : ''}</button>`; }).join('')}</section>
  <section class="assentos"><h2>Assentos</h2>${S.jog.length ? S.jog.map((p, i) => `<div class="assento" style="--c:${cor(p)}">${rosto(p.fac)}<div class="as-meio"><input id="nome-${p.id}" value="${e(p.nome)}" placeholder="${e(fac(p.fac).curto)}" maxlength="16" aria-label="Nome de quem joga com ${e(fac(p.fac).nome)}">
      <div class="cores">${CORES.map(c => `<button class="corb ${p.cor === c[0] ? 'on' : ''}" style="--k:${c[1]}" data-a="cor" data-x='${JSON.stringify([p.id, c[0]])}' aria-label="Cor ${c[0]}" title="${c[0]}"></button>`).join('')}</div></div>
      <div class="as-fim">${bt('orador', p.id, '<img src="arte/porta-voz.png" alt="">', S.orador === p.id ? 'mini pv on' : 'mini pv', dica(S.orador === p.id ? 'Porta-voz' : 'Tornar porta-voz') + ` aria-pressed="${S.orador === p.id}"`)}<div>${bt('mover', [p.id, -1], ic('chevron-up'), 'mini', `aria-label="Subir" ${i ? '' : 'disabled'}`)}${bt('mover', [p.id, 1], ic('chevron-down'), 'mini', `aria-label="Descer" ${i < S.jog.length - 1 ? '' : 'disabled'}`)}</div></div></div>`).join('') : vazio('users', 'De 3 a 6 facções')}
    <div class="linha fim">${bt('sortear', 0, ib('dices', 'Porta-voz'), 'leve', `title="Sortear porta-voz" aria-label="Sortear porta-voz" ${S.jog.length ? '' : 'disabled'}`)}${bt('comecar', 0, S.jog.length < 3 ? ib('users', `Faltam ${3 - S.jog.length}`) : ib('play', 'Começar'), 'forte', S.jog.length < 3 ? 'disabled' : '')}</div></section></div></div>`;
}

const FASES = [['estrategia', 'Estratégia', 'layers'], ['acao', 'Ação', 'rocket'], ['status', 'Status', 'clipboard-check'], ['agenda', 'Agenda', 'gavel']];
function topo() {
  return `<header class="topo"><div class="rod"><small>Rodada</small><b>${S.rodada}</b>${tempo('geral', 'Tempo de partida')}</div>
  <ol class="fases">${FASES.map(([k, n, i]) => { const trava = k === 'agenda' && !S.custodios; return `<li class="${S.fase === k ? 'on' : ''} ${trava ? 'trava' : ''}" ${S.fase === k ? 'aria-current="step"' : ''} ${trava ? 'title="Abre depois dos custódios"' : ''}>${ib(trava ? 'lock' : i, n)}</li>`; }).join('')}</ol>
  <div class="linha">${S.fase === 'acao' && S.vencedor === null && !luta() ? bt('lutar', 0, ib('swords', 'Combate'), 'guerra', S.reacao ? 'disabled' : '') : ''}${bt('reagir', 0, ib('hand', 'Reagir'), 'leve', S.reacao || S.vencedor !== null ? 'disabled' : '')}${bt('desfazer', 0, ic('undo-2'), 'leve quad', `${dica('Desfazer')} ${hist.length ? '' : 'disabled'}`)}${bt('menu', 0, ic('menu'), 'leve quad', dica('Menu'))}</div></header>`;
}
function faixa() {
  const ac = S.fase === 'acao', st = S.fase === 'status', f = Jogo.foco(S), prox = ac ? Jogo.proximo(S) : null;
  const lista = ac || st ? Jogo.ordem(S) : S.fase === 'agenda' ? Jogo.filaVoto(S) : Jogo.horario(S, S.orador, true);
  return `<nav class="faixa" aria-label="Jogadores">${lista.concat(S.jog.filter(p => p.fora)).map(p => {
    const ini = Jogo.inic(S, p), est = p.fora ? ib('skull', 'Fora') : p.id === f ? (S.vencedor !== null ? ib('trophy', 'Venceu') : ib('hourglass', 'Decide')) : ac && p.id === S.vez ? ib('play', 'Em turno') : p.passou && ac ? ib('skip-forward', 'Passou') : prox && prox.id === p.id && p.id !== S.vez ? ib('arrow-right', 'Próximo') : '';
    return `<button class="jogador ${p.id === f ? 'foco' : ''} ${ac && p.id === S.vez ? 'vez' : ''} ${(p.passou && ac) || p.fora ? 'off' : ''}" style="--c:${cor(p)}" data-a="ver" data-x="${p.id}">
    <span class="ini">${ini < 99 ? ini : ''}</span>${rosto(p.fac)}<span class="jn"><b>${e(p.nome)}</b><small>${est || (p.nome === fac(p.fac).curto ? '' : e(fac(p.fac).curto))}</small></span>
    <span class="pvs"><b>${p.pv}</b><small>PV</small></span>
    <span class="cts">${portaVoz(p)}${cartinhas(p)}${tempo(p.id, 'Tempo nos turnos')}</span>
    <span class="barra"><span style="transform:scaleX(${p.pv / S.meta})"></span></span></button>`;
  }).join('')}</nav>`;
}

// Estrutura comum do palco: quem, o que decide, contexto e botões
// Uma frase só dispensa o ponto final
const frase = s => s.replace(/^([^.]*)\.$/, '$1');
// Explicação de regra: fica guardada atrás do ? e não ocupa a tela
const ajuda = t => `<details class="ajuda"><summary ${dica('Como funciona')}>?</summary><div>${t}</div></details>`;
function cena({ id, acima = '', verbo, info = '', aj = '', corpo = '', bts = '' }) {
  const p = id != null ? P(id) : null;
  return `<section class="palco ${p ? 'com-ret' : ''}" style="--c:${cor(p)}">${p ? retrato(p.fac) : ''}
  <div class="cena">${acima ? `<div class="acima">${acima}</div>` : ''}
  <div class="quem"><div>${p ? `<h1>${emb(p.fac)}${e(p.nome)}</h1>` : ''}<p class="verbo ${p ? '' : 'solo'}">${verbo}</p></div></div>
  ${info ? `<p class="info">${frase(info)}</p>` : ''}${corpo}</div>${aj ? ajuda(aj) : ''}
  <div class="mesa-bts">${bts}</div></section>`;
}
const campo = (ph, id = 'det') => `<input class="campo" id="${id}" placeholder="${e(ph)}" aria-label="${e(ph)}" maxlength="60" autocomplete="off">`;
// Linha de rota: cada etapa é um ponto do trajeto. O nome da atual vai no título da tela
const rota = (ps, i) => `<ol class="rota">${ps.map(([n, , icone], k) => `<li class="${k < i ? 'feito' : k === i ? 'on' : ''}" ${dica(n)} ${k === i ? 'aria-current="step"' : ''}>${ic(icone)}</li>`).join('')}</ol>`;
const depois = p => `${so('arrow-right', 'Depois')}${nome(p)}`;
const outros = id => Jogo.horario(S, id);

function palco() {
  if (S.vencedor !== null) { const p = P(S.vencedor); return cena({ id: p.id, verbo: `${ic('crown')}Conquista o trono`, info: `${p.pv} pontos, rodada ${S.rodada}, ${relogio(S.total || 0)} de partida`, bts: bt('continuar', 0, ib('undo-2', 'Continuar'), 'leve') + bt('novaPartida', 0, ib('plus', 'Nova partida')) + bt('verPartida', null, ib('trophy', 'Ver resumo'), 'forte') }); }
  if (S.reacao) { const r = S.reacao, n = r.t === 'Negociação'; return cena({ id: r.id, acima: S.vez !== null && S.vez !== r.id ? `${so('hourglass', 'Turno em espera')}${nome(P(S.vez))}` : '', verbo: `${ic(USOS[r.t]?.[0] || 'hand')}${n ? 'Negocia' : USOS[r.t]?.[1] || e(r.t)}`, info: r.d ? `<strong class="dest">${e(r.d)}</strong>` : '', bts: bt('reagFim', 0, ib('check', 'Pronto'), 'forte') }); }
  if (S.luta) return combate(P(S.luta.at), S.luta, '');
  return { estrategia: pEst, acao: pAcao, status: pStatus, agenda: pAgenda }[S.fase]();
}
function pEst() {
  const p = Jogo.quemEscolhe(S), liv = Jogo.livres(S), q = Jogo.filaEscolha(S), i = S.jog.reduce((t, x) => t + x.cartas.length, 0);
  const seg = Jogo.duas(S) && i >= q.length / 2;
  if (S.rodada === 1 && S.objs.length < 2) return cena({ id: S.orador, acima: `${S.objs.length + 1} de 2`, verbo: `${ic('target')}Revela objetivo`, bts: selObj(1) + bt('revelar', 0, ib('check', 'Revelar'), 'forte') });
  return cena({ id: p.id, acima: Jogo.duas(S) ? (seg ? 'Segunda carta' : 'Primeira carta') : `${i + 1} de ${q.length}`, verbo: `${ic('layers')}Escolhe a estratégia`, info: q[i + 1] ? depois(q[i + 1]) : '',
    aj: `<ul>${Object.values(CARTAS).map(c => `<li><b>${c.n}</b>: ${c.pri[0]}</li>`).join('')}</ul>`,
    corpo: `<div class="cartas">${Object.entries(CARTAS).map(([n, c]) => { const d = S.jog.find(x => x.cartas.some(k => k.n == n)); return `<button class="carta ${d ? 'pega' : ''}" style="--k:${c.cor};--d:${cor(d)}" data-a="pegar" data-x="${n}" title="${e(c.pri[0])}" ${liv.includes(+n) ? '' : 'disabled'}><span class="arte-c topo-c"><img src="arte/carta${n}-topo.jpg" alt="Carta ${n}"><b>${c.n}</b></span><span class="c-ic">${d ? `${emb(d.fac)}<small>${e(d.nome)}</small>` : ic(IC_CARTA[n])}${S.bens[n] ? `<i role="img" ${dica(`Mais ${S.bens[n]} de bens de comércio`)}>${ic('coins')}+${S.bens[n]}</i>` : ''}</span></button>`; }).join('')}</div>` });
}
function pAcao() {
  const p = P(S.vez), a = S.ato, por = `${so('hourglass', 'Turno em andamento')}${nome(p)}`;
  const fim = (acao, x) => bt(acao, x, ib('check', 'Concluir'), 'forte');
  const voltar = bt('voltar', 0, ib('undo-2', 'Voltar'), 'leve'), denovo = (acao, x) => bt(acao, x, ib('repeat', 'Fleet Logistics'), 'leve', 'title="Agir de novo"');
  if (!a) {
    const cs = p.cartas.filter(c => !c.usada), ok = Jogo.podePassar(p), prox = Jogo.proximo(S);
    const opc = (acao, x, i, n, extra = '') => `<button class="bt gr" data-a="${acao}" data-x="${x}" ${extra}>${ib(i, n)}</button>`;
    return cena({ id: p.id, verbo: 'Escolhe a ação', info: prox && prox.id !== p.id ? depois(prox) : `${ic('skip-forward')}Os outros já passaram`,
      aj: `<ul><li><b>Estratégia</b>: usa a sua carta</li><li><b>Tática</b>: ativar, mover, lutar, invadir e produzir</li><li><b>Componente</b>: carta, tecnologia ou habilidade</li><li><b>Passar</b>: sai da fase de ação. Antes, use sua carta de estratégia</li></ul>`,
      bts: cs.map(c => opc('est', c.n, IC_CARTA[c.n], CARTAS[c.n].n, `style="--k:${CARTAS[c.n].cor}" title="Ação estratégica"`)).join('') + opc('tat', 0, 'rocket', 'Tática') + opc('comp', 0, 'puzzle', 'Componente') +
        opc('passar', 0, ok ? 'skip-forward' : 'lock', 'Passar', ok ? '' : 'disabled title="Antes, use sua carta de estratégia"') });
  }
  if (a.tipo === 'est') {
    const c = CARTAS[a.carta], tag = `<span class="tag" style="--k:${c.cor}">${ib(IC_CARTA[a.carta], c.n)}</span>`;
    if (a.passo === 'pri') {
      let ex = '', trava = false;
      if (a.carta === 3) { ex = `<div class="sub"><h3>${a.orador != null ? `${ic('check')}Porta-voz: ${nome(P(a.orador))}` : 'Novo porta-voz'}</h3><div class="linha">${a.orador != null ? '' : Jogo.vivos(S).filter(x => x.id !== S.orador).map(x => btJog('novoOrador', x, x.id)).join('')}</div></div>`; trava = a.orador == null; }
      if (a.carta === 5) ex = `<div class="sub"><h3>${ib('gift', 'Repõe de graça')}</h3><div class="linha">${outros(p.id).map(x => `<button class="bt jog ${a.gratis.includes(x.id) ? 'on' : ''}" style="--c:${cor(x)}" data-a="gratis" data-x="${x.id}" aria-pressed="${a.gratis.includes(x.id)}">${emb(x.fac)}<span>${e(x.nome)}</span></button>`).join('')}</div></div>`;
      if (a.carta === 8) { const os = S.objs.map((o, i) => [o, i]).filter(([o]) => !o.por.includes(p.id)); ex = `<div class="sub"><h3>${ib(a.fezObj ? 'check' : 'target', a.fezObj ? 'Pontuado' : 'Pontuar')}</h3><div class="linha">${a.fezObj ? '' : os.map(([o, i]) => bt('impObj', i, `${e(o.n)} <em>+${o.pts}</em>`)).join('')}</div>${a.fezMec ? '' : `<h3>${ib('orbit', 'Controla Mecatol Rex?')}</h3><div class="linha">${bt('impMec', true, ib('check', 'Sim: +1 PV'))}${bt('impMec', false, ib('x', 'Não: 1 secreto'))}</div>`}</div>`; trava = !a.fezMec; }
      return cena({ id: p.id, acima: tag, verbo: 'Resolve a primária', corpo: `<div class="pri"><span class="arte-c"><img src="arte/carta${a.carta}.jpg" alt=""><b>${c.n}</b></span><ul class="passos">${c.pri.map(x => `<li>${x}</li>`).join('')}</ul></div>${ex}`, bts: ([2, 4, 7].includes(a.carta) ? campo({ 2: 'Sistema', 4: 'Construção', 7: 'Tecnologias' }[a.carta]) : '') + bt('priOk', 0, trava ? 'Falta responder' : ib('check', 'Pronto'), 'forte', trava ? 'disabled' : '') + (Object.keys(a.resp).length || a.orador != null || a.fezObj || a.fezMec ? '' : voltar) });
    }
    const q = Jogo.quemSecundaria(S), resp = `<div class="resps">${outros(p.id).map(x => `<div style="--c:${cor(x)}" class="${a.resp[x.id] === undefined ? (q && q.id === x.id ? 'on' : '') : a.resp[x.id] ? 'sim' : 'nao'}">${rosto(x.fac)}<b>${e(x.nome)}</b><small>${a.resp[x.id] === undefined ? (q && q.id === x.id ? so('hourglass', 'Decidindo') : so('circle-dashed', 'Aguarda')) : a.gratis.includes(x.id) ? so('gift', 'De graça') : a.resp[x.id] ? so('check', 'Usa') : so('x', 'Recusa')}</small></div>`).join('')}</div>`;
    if (q) return cena({ id: q.id, acima: `${por} ${tag}`, verbo: 'Usa a secundária?', info: `<strong>${c.sec}</strong><span class="custo" title="Custo">${ib('coins', c.custo)}</span>`, corpo: resp, bts: bt('sec', true, ib('check', 'Usar'), 'forte') + bt('sec', false, ib('x', 'Recusar')) });
    return cena({ id: p.id, acima: tag, verbo: `${ic('check')}Concluída`, corpo: resp, bts: fim('secFim', 0) + denovo('secFimMais', 0) });
  }
  if (a.tipo === 'comp') {
    if (a.passo === 'escolha') return cena({ id: p.id, verbo: `${ic('puzzle')}Componente`, bts: COMPONENTES.map(t => btUso('compTipo', t)).join('') + voltar });
    return cena({ id: p.id, verbo: `${ic(USOS[a.kind][0])}${USOS[a.kind][1]}`, aj: 'Resolva o efeito por completo. Se for cancelada, a ação do turno não é gasta.', bts: campo('Qual?') + fim('compOk', { mais: false }) + bt('compCanc', 0, ib('x', 'Cancelada')) + denovo('compOk', { mais: true }) });
  }
  // tática
  if (a.comb) return combate(p, a.comb, a.sis);
  const onde = [a.sis && `<span class="tag">${ic('orbit')}${e(a.sis)}</span>`, a.alvo != null && `<span class="tag" title="Dono do sistema">${emb(P(a.alvo).fac)}${nome(P(a.alvo))}</span>`].filter(Boolean).join(' ');
  const etapa = o => cena({ id: p.id, acima: rota(PASSOS_TAT, a.passo) + onde, verbo: PASSOS_TAT[a.passo][0], aj: PASSOS_TAT[a.passo][1], ...o }), rival = (acao, x, i) => outros(p.id).map(q => btJog(acao, q, x(q), i)).join('');
  if (a.passo === 0) return etapa({ bts: campo('Sistema') + bt('ativar', null, ib('orbit', 'Livre'), 'forte', 'title="Sistema livre ou próprio"') + `<span class="div">De:</span>` + rival('ativar', q => q.id) + voltar });
  if (a.passo === 1) return etapa({ bts: bt('mov', true, ib('rocket', 'Chegaram'), 'forte') + bt('mov', false, ib('x', 'Não moveu')) });
  if (a.passo === 2) return etapa({ verbo: 'Combate?', bts: bt('semComb', 0, ib('shield-off', 'Sem combate'), 'forte') + rival('comb', q => ['esp', q.id], 'swords') });
  if (a.passo === 3) return etapa({ info: a.conq ? `${ic('flag')}${a.conq} ${a.conq > 1 ? 'planetas' : 'planeta'}` : '', bts: campo('Planeta') + bt('conquista', 0, ib('flag', 'Sem defesa')) + rival('comb', q => ['ter', q.id], 'swords') + (S.custodios ? '' : bt('custodios', 0, '<img src="arte/custodios.png" alt=""><span>Custódios +1</span>', 'ouro', 'title="Remove os custódios: +1 PV"')) + bt('prod', 0, ib('arrow-right', 'Produzir'), 'forte') });
  return etapa({ bts: campo('Unidades') + bt('produz', { p: 1, mais: false }, ib('check', 'Produziu'), 'forte') + bt('produz', { p: 0, mais: false }, ib('x', 'Nada')) + denovo('produz', { p: 0, mais: true }) });
}
const face = (p, d, x) => { const h = Dados.acertos(p, d), dica = `${UNIDADES[d.u].n}: tirou ${d.r}, acerta com ${d.v}+`; return x ? `<button class="dado ${h ? 'ok' : ''}" data-a="redado" data-x='${JSON.stringify(x)}' title="${dica}" aria-label="${dica}. Rolar de novo">${d.r}</button>` : `<i class="dado ${h ? 'ok' : ''}" title="${dica}">${d.r}</i>`; };
const nAcertos = h => `<b>${h}</b> ${h === 1 ? 'acerto' : 'acertos'}`;
function placar(p, c) {
  const ds = c.rol && c.rol[p.id]; if (!ds) return '';
  return `<p class="acertos">${nAcertos(Dados.total(p, ds))}</p>${ds.length <= 10 ? `<div class="dadinhos">${ds.map(d => face(p, d)).join('')}</div>` : ''}`;
}
const passo = (a, x, v, rot, max) => `<span class="passo">${bt(a, [...x, -1], '−', 'mini', `aria-label="Menos ${rot}"`)}<b>${v}${max ? `<small>/${max}</small>` : ''}</b>${bt(a, [...x, 1], '+', 'mini', `aria-label="Mais ${rot}"`)}</span>`;
function painelDados(so) {
  const c = luta(), t = Dados.tipo(c), comb = t === 'esp' || t === 'ter';
  return `<div class="mesa-dados">${Dados.lados(c, S.vez).filter(id => so == null || id === so).map(id => {
    const p = P(id), ini = P(id === atacante(c) ? c.op : atacante(c)), ds = c.rol && c.rol[id], topo = `<h3>${emb(p.fac)}${nome(p)}</h3>`;
    if (ds) return `<section style="--c:${cor(p)}">${topo}<p class="acertos">${nAcertos(Dados.total(p, ds))}</p><div class="dadinhos">${ds.map((d, i) => face(p, d, [id, i])).join('')}</div><div class="linha">${bt('dLimpa', id, ib('pencil', 'Unidades'), 'leve')}${ajuda('Toque em um dado para rolar só ele de novo.')}</div></section>`;
    const n = Dados.monta(p, ini, c).length, aj = Dados.ajuste(c, id, t);
    return `<section style="--c:${cor(p)}">${topo}${c.ja?.[id] ? `<p class="vazio nada">${ic('skull')}Tire as perdas</p>` : ''}${Dados.unidades(p, t).map(u => { const [v] = Dados.perfil(p, u, t), k = Dados.perfil(p, u, t)[1], up = p.up && p.up[u]; return `<div class="un"><span>${UNIDADES[u].n}<small>${Math.max(1, v - aj - Dados.bonus(p, c, u, t))}+${k > 1 ? ` ×${k}` : k === 0 ? ', 1 por nave inimiga' : ''}</small></span>${Dados.temII(p, u, t) ? bt('dII', [id, u], 'II', up ? 'mini on' : 'mini', `aria-pressed="${!!up}" aria-label="${UNIDADES[u].n} melhorada"`) : ''}${passo('dQtd', [id, u], Dados.qtd(c, id, u), UNIDADES[u].n)}</div>`; }).join('')}
      <div class="un aj"><span>Modificador<small>${comb && Dados.bonus(p, c, 'nau', t) ? 'Facção já somada' : !comb && ['sardakk', 'jolnar'].includes(p.fac) ? 'Sem o da facção' : ''}</small></span>${passo('dMod', [id], (aj > 0 ? '+' : '') + aj, 'modificador')}</div>
      ${comb ? '' : `<div class="un aj"><span>Dados extras</span>${passo('dExt', [id], Dados.extra(c, id, t), 'dados extras')}</div>`}
      ${bt('rolar', id, ib('dices', n ? `Rolar ${n}` : 'Escolha unidades'), 'forte', n ? '' : 'disabled')}</section>`;
  }).join('')}</div>`;
}
const btSom = () => bt('somOn', 0, ic(Som.cfg.on ? 'volume-2' : 'volume-x'), 'som quad', dica(Som.cfg.on ? 'Silenciar música' : 'Ligar música'));
// Sem os detalhes, a tela só mostra quem luta e pergunta quem venceu; na mesa, o botão Detalhes traz etapas e dados
const btDetalhes = () => bt('guiar', 0, ib('dices', 'Detalhes'), S.guiado ? 'leve on' : 'leve', `title="Etapas e dados do combate" aria-pressed="${!!S.guiado}"`);
function combate(at, c, sis) {
  const livre = !!S.luta, df = P(c.op), subs = c.k === 'esp' ? SUB_ESP : SUB_TER, [n, d] = subs[c.sub];
  const lado = (p, papel, i) => `<div class="lado" style="--c:${cor(p)}"><h1>${emb(p.fac)}${e(p.nome)}</h1><small>${ib(i, papel)}</small>${S.guiado ? placar(p, c) : ''}</div>`, rola = rolavel(), lugar = c.pl || sis;
  // Alguém rolando pelo aplicativo e o outro lado ainda não: avisa antes de avançar
  const falta = rola ? Dados.lados(c, S.vez).filter(id => !c.rol?.[id] && (Object.keys(c.rol || {}).length || c.abriu?.[id] === c.rod + '/' + c.sub)).map(P) : [];
  return `<section class="palco luta" style="--c:${cor(at)};--c2:${cor(df)}">${retrato(at.fac)}${retrato(df.fac, 'dir')}<div class="cena"><div class="acima">${livre || !S.guiado ? '' : rota(subs, c.sub)}<span class="tag">${ib(c.k === 'esp' ? 'orbit' : 'flag', (c.k === 'esp' ? 'Combate espacial' : 'Invasão') + (lugar ? `: ${e(lugar)}` : ''))}</span>${S.guiado ? ` <span class="rd">rodada ${c.rod}</span>` : ''}</div>
  <div class="duelo">${lado(at, 'Ataca', 'swords')}<div class="x" aria-hidden="true">${ic('swords')}</div>${lado(df, 'Defende', 'shield')}</div>
  ${livre || !S.guiado ? '' : `<p class="verbo solo">${n}</p>`}</div>${ajuda(!S.guiado ? 'Lutem na mesa e toquem em quem venceu. O botão Detalhes, no tablet, traz as etapas e os dados.' : livre ? 'Rolem na mesa ou no aplicativo e toquem em quem venceu.' : d)}
  <div class="mesa-bts">${falta.length ? `<p class="espera" title="Falta rolar">${so('hourglass', 'Falta rolar')}${falta.map(nome).join(' e ')}</p>` : ''}${!S.guiado ? '' : livre ? bt('lRod', 0, ib('repeat', 'Rodada'), '', 'title="Mais uma rodada"') : bt('sub', 0, falta.length ? ib('skip-forward', 'Avançar') : c.sub === 4 ? ib('repeat', 'Rodada') : ib('arrow-right', subs[c.sub + 1][0]), falta.length ? '' : 'forte')}${rola ? bt('dados', 0, ib('dices', c.rol ? 'Dados' : 'Rolar')) : ''}<span class="div venceu">${ic('trophy')}Quem venceu?</span>${btJog('vence', at, 'at')}${btJog('vence', df, 'df')}${bt('vence', 'em', ib('equal', 'Empate'))}${livre ? bt('lCanc', 0, ib('x', 'Cancelar'), 'leve') : ''}${FONE ? '' : btDetalhes()}</div>${COM_SOM ? btSom() : ''}</section>`;
}
const selObj = e2 => { const usados = S.objs.map(o => o.n), g = OBJETIVOS.filter(o => !usados.includes(o.n) && o.pts === e2); return `<select class="campo" id="novoObj" aria-label="Objetivo revelado">${g.map(o => `<option value="${e(o.n)}">${e(o.n)}: ${e(o.req)}</option>`).join('')}</select>`; };
function pStatus() {
  const k = S.st.passo, [t, d] = PASSOS_STATUS[k], tr = rota(PASSOS_STATUS, k);
  if (k === 0) {
    const p = Jogo.ordem(S)[S.st.i], os = S.objs.map((o, i) => [o, i]).filter(([o]) => !o.por.includes(p.id)), algo = sel.obj != null || sel.sec;
    return cena({ id: p.id, acima: `${tr}<span>${S.st.i + 1} de ${Jogo.vivos(S).length}</span>`, verbo: t, aj: d + ' ' + ( p.fac === 'saar' ? 'Os Saar pontuam mesmo sem controlar o sistema natal.' : 'Objetivos públicos exigem controlar todos os planetas do sistema natal.'),
      bts: os.map(([o, i]) => `<button class="bt opc ${sel.obj === i ? 'on' : ''}" data-a="stObj" data-x="${i}" aria-pressed="${sel.obj === i}"><b>${e(o.n)} <em>+${o.pts}</em></b><small>${e(o.req)}</small></button>`).join('') + `<button class="bt opc ${sel.sec ? 'on' : ''}" data-a="stSec" data-x="0" aria-pressed="${!!sel.sec}" ${p.sec >= 3 ? 'disabled' : ''}><b>Secreto <em>+1</em></b><small>${p.sec}/3</small></button>` + bt('stPont', 0, algo ? ib('check', 'Confirmar') : ib('x', 'Nada'), 'forte') });
  }
  if (k === 1) { const n1 = S.objs.filter(o => o.pts === 1).length, acabou = S.objs.length >= 10; return cena({ id: S.orador, acima: tr, verbo: acabou ? 'Fim dos objetivos' : `Revela estágio ${n1 < 5 ? 'I' : 'II'}`, aj: acabou ? 'O jogo termina agora. Vence quem tem mais pontos; a iniciativa desempata.' : d, bts: acabou ? bt('semObj', 0, ib('trophy', 'Encerrar'), 'forte') : selObj(n1 < 5 ? 1 : 2) + bt('revelar', 0, ib('check', 'Revelar'), 'forte') }); }
  return cena({ acima: tr, verbo: t, aj: d, bts: bt('stOk', 0, k < 7 ? ib('check', 'Feito') : S.custodios ? ib('gavel', 'Agenda') : ib('arrow-right', 'Nova rodada'), 'forte') });
}
function pAgenda() {
  const g = S.ag, tag = `<span class="tag">${ib('gavel', `${g.n} de 2`)}</span>`;
  if (g.passo === 'revelar') return cena({ id: S.orador, acima: tag, verbo: 'Revela agenda', aj: 'Escolha na lista. Se a agenda não for do jogo base, o aplicativo pergunta o tipo dela.', bts: `<input class="campo" id="agNome" list="ags" placeholder="Nome da agenda" aria-label="Nome da agenda" autocomplete="off"><datalist id="ags">${AGENDAS.map(a => `<option value="${e(a.n)}">`).join('')}</datalist><span class="fora-lista" hidden><select class="campo curto" id="agTipo" aria-label="Tipo"><option value="L">Lei</option><option value="D">Diretriz</option></select><select class="campo curto" id="agVoto" aria-label="Votação"><option value="fa">A favor ou contra</option><option value="jo">Eleger jogador</option><option value="pl">Eleger planeta</option><option value="ou">Outro alvo</option></select></span>${bt('agRev', 0, ib('check', 'Revelar'), 'forte')}` });
  const ap = Jogo.apuracao(S), max = ap[0]?.[1] || 1, corOp = o => cor(S.jog.find(p => g.voto === 'jo' && p.nome === o)) ;
  const ops = g.voto === 'fa' ? ['A favor', 'Contra'] : g.voto === 'jo' ? Jogo.vivos(S).map(p => p.nome) : ap.map(x => x[0]);
  const urna = `<div class="urna">${(ops.length ? ops : ['Nenhum voto ainda']).map(o => { const q = ap.find(x => x[0] === o)?.[1] || 0; return `<div class="${q && q === max ? 'lider' : ''}"><span>${e(o)}</span><span class="bv"><i style="transform:scaleX(${q / max});background:${corOp(o)}"></i></span><b>${q}</b></div>`; }).join('')}</div>
    <div class="resps">${Jogo.filaVoto(S).map((p, i) => { const v = g.votos[i]; return `<div style="--c:${cor(p)}" class="${v ? (v.q ? 'sim' : 'nao') : i === g.votos.length ? 'on' : ''}">${rosto(p.fac)}<b>${e(p.nome)}</b><small>${v ? (v.imp ? so('lock', 'Não vota') : v.q ? `${v.op === 'A favor' ? so('thumbs-up', 'A favor') : v.op === 'Contra' ? so('thumbs-down', 'Contra') : e(v.op)} ${v.q}` : so('x', 'Abstém')) : i === g.votos.length ? so('hourglass', 'Votando') : so('circle-dashed', 'Aguarda')}</small></div>`; }).join('')}</div>`;
  const tit = `${tag} <strong>${e(g.nome)}</strong> ${g.tipo === 'L' ? 'Lei' : 'Diretriz'}`;
  if (g.passo === 'voto') return cena({ id: Jogo.foco(S), acima: tit, verbo: `${ic('vote')}Vota`, aj: 'Exaure planetas e soma a influência. Bens de comércio não valem.', corpo: urna,
    bts: `<input class="campo curto" id="qtd" type="number" min="1" inputmode="numeric" placeholder="Votos" aria-label="Quantidade de votos">` + (g.voto === 'fa' || g.voto === 'jo' ? ops.map(o => { const p = g.voto === 'jo' && S.jog.find(x => x.nome === o); return p ? btJog('votar', p, o) : bt('votar', o, ib(o === 'A favor' ? 'thumbs-up' : 'thumbs-down', o), 'forte'); }).join('') : campo('Em qual?') + bt('votar', '', ib('vote', 'Votar'), 'forte')) + bt('abster', 0, ib('x', 'Abster')) + (g.votos.some(v => v.q) ? '' : bt('agDesc', 0, ib('trash-2', 'Descartar'), 'leve')) });
  const lid = ap.filter(x => x[1] === max && ap.length), emp = lid.length !== 1, alvo = ap.length ? lid.map(x => x[0]) : ops;
  return cena({ id: emp ? S.orador : null, acima: tit, verbo: emp ? `${ic('scale')}Desempata` : `${ic('gavel')}${e(lid[0][0])}`, aj: emp ? 'Empate, ou ninguém votou. O porta-voz escolhe.' : g.tipo === 'L' && lid[0][0] !== 'Contra' ? 'A lei passa a valer.' : 'Resolva o efeito e descarte a agenda.', corpo: urna,
    bts: emp ? (alvo.length ? alvo.map(o => bt('resolver', o, e(o), 'forte')).join('') : campo('Resultado') + bt('resolver', '', ib('check', 'Confirmar'), 'forte')) : bt('resolver', lid[0][0], ib(g.n === 1 ? 'check' : 'arrow-right', g.n === 1 ? 'Próxima agenda' : 'Nova rodada'), 'forte') });
}

// Vitórias, derrotas e empates de cada um, e o par que mais se enfrentou
function placarGuerra() {
  const g = S.guerras || []; if (!g.length) return vazio('swords', 'Nenhum combate');
  const lin = S.jog.map(p => { const m = g.filter(x => x.at === p.id || x.df === p.id), v = m.filter(x => x.v !== 'em' && (x.v === 'at') === (x.at === p.id)).length, em = m.filter(x => x.v === 'em').length; return { p, v, em, d: m.length - v - em, at: g.filter(x => x.at === p.id).length }; }).filter(l => l.v + l.d + l.em).sort((a, b) => b.v - a.v || a.d - b.d);
  const par = {}; g.forEach(x => { const k = [x.at, x.df].sort((a, b) => a - b).join(); par[k] = (par[k] || 0) + 1; });
  const [k, n] = Object.entries(par).sort((a, b) => b[1] - a[1])[0], [a, b] = k.split(',').map(i => P(+i)), at = Math.max(...lin.map(l => l.at)), bravos = lin.filter(l => l.at === at);
  return `<table class="guerra-tab"><thead><tr><th></th><th>${so('trophy', 'Venceu')}</th><th>${so('skull', 'Perdeu')}</th><th>${so('equal', 'Empate')}</th></tr></thead><tbody>${lin.map(l => `<tr><td>${nome(l.p)}</td><td>${l.v}</td><td>${l.d}</td><td>${l.em}</td></tr>`).join('')}</tbody></table>
    ${n > 1 ? `<p class="fato" title="Maior rivalidade">${so('flame', 'Maior rivalidade')}${nome(a)} × ${nome(b)}<b>${n}</b></p>` : ''}${bravos.length === 1 ? `<p class="fato" title="Quem mais atacou">${so('swords', 'Quem mais atacou')}${nome(bravos[0].p)}<b>${at}</b></p>` : ''}`;
}
// O ícone de cada linha do histórico sai do próprio texto
const TIPOS_LOG = [[/PV|venceu a partida|vence com mais/, 'trophy'], [/combate|^invade|^vence:|^defende|^Empate/i, 'swords'], [/^rola /, 'dices'], [/objetivo|^revela|^não pontua/, 'target'], [/porta-voz/, 'users'], [/negocia/, 'handshake'], [/^reage/, 'hand'], [/^passou|abstém/, 'skip-forward'], [/^ativa/, 'target'], [/^(não )?move/, 'rocket'], [/^assume/, 'flag'], [/^produz/, 'factory'], [/eliminado|cancelada/, 'skull'], [/bens?( |$)/, 'coins'], [/^escolhe|secundária/, 'layers'], [/vot|Agenda|Lei|descartada|: (A favor|Contra)$/, 'gavel'], [/^usa/, 'zap'], [/^(Rodada|Fase|A partida|Todos)/, 'play']];
const icLog = t => ic(TIPOS_LOG.find(([r]) => r.test(t))?.[1] || 'circle-dashed');
function lateral() {
  const hora = h => new Date(h).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `<aside class="lado-dir"><div class="seg abas" role="group">${[['agora', 'Agora', 'clock'], ['obj', 'Objetivos', 'target'], ['leis', `Leis${S.leis.length ? ' ' + S.leis.length : ''}`, 'scale'], ['guerra', 'Guerra', 'swords']].map(([k, n, i]) => bt('aba', k, ib(i, n), aba === k ? 'on' : '', `aria-pressed="${aba === k}"`)).join('')}</div><div class="rol">` +
    (aba === 'agora' ? `<ol class="log">${S.log.slice(0, 80).map((l, i) => { const p = l.id != null ? P(l.id) : null; return `<li style="--c:${p ? cor(p) : 'transparent'}" class="${i ? '' : 'novo'} ${p ? '' : 'geral'}">${icLog(l.t)}<span>${p ? nome(p) + ' ' : ''}${e(l.t)}</span><time>${hora(l.h)}</time></li>`; }).join('')}</ol>`
      : aba === 'obj' ? (S.objs.length ? S.objs.map(o => `<div class="obj"><em>${o.pts}</em><div><b>${e(o.n)}</b><small>${e(o.req)}</small><div class="linha">${o.por.map(id => chip(P(id))).join('') || ''}</div></div></div>`).join('') : vazio('target', 'Nenhum objetivo'))
        : aba === 'guerra' ? placarGuerra() : S.leis.length ? S.leis.map((l, i) => `<div class="obj"><div><b>${e(l.n)}</b>${l.r ? `<small>${e(l.r)}</small>` : ''}</div>${bt('tirarLei', i, ic('trash-2'), 'mini quad', dica('Descartar lei'))}</div>`).join('') : vazio('scale', 'Nenhuma lei')) + '</div></aside>';
}

function painelFones() {
  if (!Canal.pode) return '<p class="info">Funciona no aplicativo instalado no tablet. Aqui no navegador, a mesa não consegue abrir a rede para os celulares.</p>';
  if (Canal.erro) return `<p class="info">${e(Canal.erro)}</p>${bt('fones', 0, 'Tentar de novo', 'forte')}`;
  if (!Canal.links.length) return `<p class="info">${Canal.links.pronto ? 'O tablet não está em nenhuma rede. Conecte ao Wi-Fi, ou ligue o ponto de acesso do tablet, e tente de novo.' : 'Abrindo a mesa na rede.'}</p>${bt('fones', 0, 'Tentar de novo')}`;
  const [l, ...mais] = Canal.links;
  return `<p class="info">Mesmo Wi-Fi do tablet. Aponte a câmera.</p><div class="qr">${QR.svg(l)}</div><p class="endereco">${e(l)}</p>
    <p class="info nada">${ib('smartphone', Canal.aparelhos ? `${Canal.aparelhos} na mesa` : 'Nenhum ainda')}</p>${mais.length ? `<p class="vazio">Se não abrir, tente: ${mais.map(e).join(' ou ')}</p>` : ''}`;
}
function pGaveta() {
  if (!gaveta) return '';
  let t = '', c = '';
  if (gaveta.t === 'dados') { const k = luta(); if (!rolavel()) { gaveta = null; return ''; } t = (k.k === 'esp' ? SUB_ESP : SUB_TER)[k.sub][0]; c = painelDados(); }
  if (gaveta.t === 'menu') { t = 'Menu'; c = `<div class="menu">${bt('fones', 0, ib('qr-code', `Celulares${Canal.aparelhos ? ` (${Canal.aparelhos})` : ''}`), 'gr')}${Canal.nativo ? '' : bt('telaCheia', 0, ib('maximize', 'Tela cheia'), 'gr')}${COM_SOM ? bt('som', 0, ib('music', 'Música'), 'gr') : ''}${bt('historico', 0, ib('clock', 'Histórico'), 'gr')}${bt('exportar', 0, ib('download', 'Exportar'), 'gr')}${bt('importar', 0, ib('upload', 'Importar'), 'gr')}${bt('novaPartida', 0, ib('plus', 'Nova partida'), 'gr perigo')}</div><div class="un" title="Etapas e dados do combate">${ic('dices')}<span>Detalhes do combate</span>${bt('guiar', 0, S.guiado ? 'Ligados' : 'Desligados', S.guiado ? 'mini on' : 'mini', `aria-pressed="${!!S.guiado}"`)}</div><p class="vazio nada">${ic('check')}A partida é salva sozinha</p>`; }
  if (gaveta.t === 'historico') { t = 'Histórico'; c = gHistorico(); }
  if (gaveta.t === 'resumo') { const r = partidaDe(gaveta.k); if (!r) { gaveta = null; return ''; } t = 'Resumo da partida'; c = gResumo(gaveta.k, r); }
  if (gaveta.t === 'luta') {
    if (S.fase !== 'acao' || luta()) { gaveta = null; return ''; }
    const { at, df, k } = gaveta, quem = (a, sel, fora) => `<div class="quem-luta">${Jogo.vivos(S).filter(p => p.id !== fora).map(p => `<button class="${sel === p.id ? 'on' : ''}" style="--c:${cor(p)}" data-a="${a}" data-x="${p.id}" aria-pressed="${sel === p.id}">${rosto(p.fac)}<b>${e(p.nome)}</b></button>`).join('')}</div>`;
    t = 'Combate'; c = `<div class="seg" role="group" aria-label="Tipo de combate">${bt('lK', 'esp', ib('rocket', 'Espacial'), k === 'esp' ? 'on' : '')}${bt('lK', 'ter', ib('flag', 'Terrestre'), k === 'ter' ? 'on' : '')}</div>
      <h3 class="com-ic">${ib('swords', 'Ataca')}</h3>${quem('lAt', at)}<h3 class="com-ic">${ib('shield', 'Defende')}</h3>${quem('lDf', df, at)}
      ${campo(k === 'esp' ? 'Sistema' : 'Planeta', 'detL')}${bt('lOk', 0, ib('swords', df == null ? 'Falta quem defende' : 'Começar'), 'forte', df == null ? 'disabled' : '')}`;
  }
  if (gaveta.t === 'som') {
    const s = Som.cfg, ms = Som.lista; t = 'Música';
    c = `<div class="un">${ic('music')}<span>Combate</span>${bt('somOn', 0, ib(s.on ? 'volume-2' : 'volume-x', s.on ? 'Ligada' : 'Muda'), s.on ? 'mini on' : 'mini', `aria-pressed="${s.on}"`)}</div>
      <div class="un">${ic('volume-2')}<span>Volume</span><span class="passo">${bt('somVol', -1, '−', 'mini', 'aria-label="Diminuir volume"')}<b>${s.vol}</b>${bt('somVol', 1, '+', 'mini', 'aria-label="Aumentar volume"')}</span></div>
      <div class="seg" role="group" aria-label="Qual música">${bt('somFonte', 'app', ib('music', 'Original'), s.fonte === 'app' ? 'on' : '')}${bt('somFonte', 'minhas', ib('user-round', 'Minhas'), s.fonte === 'minhas' ? 'on' : '')}</div>
      ${s.fonte === 'app' ? '' : `${ms.length ? `<div>${ms.map(m => `<div class="un"><span>${e(m.nome)}</span>${bt('somTira', m.id, ic('trash-2'), 'mini quad', `aria-label="Tirar ${e(m.nome)}"`)}</div>`).join('')}</div>` : vazio('music', 'Uma é sorteada a cada combate')}${bt('somMais', 0, ib('plus', 'Adicionar'))}`}
      <div class="linha">${Som.teste ? bt('somTesta', '', ib('square', 'Parar'), 'forte') : bt('somTesta', 'esp', ib('play', 'Ouvir'))}${ajuda('Toca só no tablet. Se não sair som, confira o volume dele.')}</div>`;
  }
  if (gaveta.t === 'fones') { t = 'Celulares'; c = painelFones(); }
  if (gaveta.t === 'reacao') { t = 'Quem reage?'; c = `<div class="linha">${Jogo.vivos(S).map(p => `<button class="bt jog ${gaveta.id === p.id ? 'on' : ''}" style="--c:${cor(p)}" data-a="reagQuem" data-x="${p.id}">${emb(p.fac)}<span>${e(p.nome)}</span></button>`).join('')}</div>${gaveta.id != null ? `<div class="menu">${REACOES.map(r => btUso('reagOk', r)).join('')}</div>${campo('Carta ou assunto', 'detR')}` : ''}`; }
  if (gaveta.t === 'jog') {
    const p = P(gaveta.id); t = e(p.nome);
    c = `<div class="ficha" style="--c:${cor(p)}"><img class="capa" src="arte/${p.fac}.jpg" alt="${e(fac(p.fac).nome)}">${emb(p.fac)}<div><b>${e(fac(p.fac).nome)}</b><small class="nums">${tempo(p.id, 'Tempo nos turnos')}<span role="img" ${dica(`Secretos: ${p.sec} de 3`)}>${ic('target')}${p.sec}/3</span></small></div></div>
    ${p.fora ? `<p class="vazio nada">${ic('skull')}Eliminado</p>` : `<div class="linha pvl">${bt('pvm', [p.id, -1], '−1', '', 'aria-label="Tirar 1 ponto"')}<b>${p.pv} PV</b>${bt('pvm', [p.id, 1], '+1', '', 'aria-label="Dar 1 ponto"')}</div>
    <div class="linha">${bt('gSec', p.id, ib('target', 'Secreto +1'), 'mini', p.sec >= 3 ? 'disabled' : '')}${S.orador !== p.id ? bt('gOrador', p.id, '<img src="arte/porta-voz.png" alt=""><span>Porta-voz</span>', 'mini', 'title="Tornar porta-voz"') : ''}${S.fase === 'acao' && S.zero !== p.id ? bt('gZero', p.id, '<b>0</b><span>Iniciativa</span>', 'mini', 'title="Dar a ficha 0 de iniciativa"') : ''}${bt('gFora', p.id, ib('skull', 'Eliminar'), 'mini perigo')}</div>
    ${painelConta(p)}
    ${S.objs.some(o => !o.por.includes(p.id)) ? `<h3 class="com-ic">${ib('target', 'Pontuar')}</h3><div class="linha">${S.objs.map((o, i) => o.por.includes(p.id) ? '' : bt('gObj', [p.id, i], `${e(o.n)} +${o.pts}`, 'mini')).join('')}</div>` : ''}`}
    <div class="ref">${fac(p.fac).ref}</div>`;
  }
  return `<div class="veu" data-a="fechar" data-x="0"></div><div class="gav ${['dados', 'luta', 'resumo', 'historico'].includes(gaveta.t) ? 'larga' : ''}" role="dialog" aria-modal="true" aria-label="${t}"><header><h2>${t}</h2>${bt('fechar', 0, ic('x'), 'leve quad', dica('Fechar'))}</header><div class="rol">${c}</div></div>`;
}

// Só troca o que mudou: redesenhar um botão com o dedo em cima dele faz o toque se perder
function por(onde, html) { if (por[onde] === html) return; por[onde] = html; $(onde).innerHTML = html; }
// Mudança vinda de fora espera o dedo sair da tela
let dedo = 0;
const soltar = () => { dedo = 0; if (pintarDepois.falta) { pintarDepois.falta = false; pintar(); } };
document.addEventListener('pointerdown', () => { dedo = Date.now(); }, true);
for (const f of ['pointerup', 'pointercancel']) document.addEventListener(f, () => setTimeout(soltar, 30), true);
function pintarDepois() { if (dedo && Date.now() - dedo < 1500) { pintarDepois.falta = true; clearTimeout(pintarDepois.t); pintarDepois.t = setTimeout(soltar, 1500); } else pintar(); }
function pintar() {
  const rol = $('.gav .rol')?.scrollTop, foco = document.activeElement, fa = foco?.dataset?.a, fx = foco?.dataset?.x;
  const txt = {}; document.querySelectorAll('.campo').forEach(i => { if (i.value) txt[i.id] = i.value; });
  if (!pintar.ch) Object.assign(txt, textos); const fid = foco?.classList?.contains('campo') ? foco.id : '';
  const ch = momento(), mesma = ch === pintar.ch || !pintar.ch, briga = !!luta() && !S.reacao && S.vencedor === null, comeca = briga && pintar.ch && !pintar.briga; pintar.briga = briga;
  por('#app', S.fase === 'preparo' ? preparo() : `<div class="jogo ${mesma ? '' : 'entra'} ${briga ? 'em-luta' : ''} ${comeca ? 'comeca' : ''}">${topo()}${briga ? '' : faixa()}<main>${palco()}${briga ? '' : lateral()}</main></div>`);
  por('#gaveta', pGaveta());
  if (mesma) Object.entries(txt).forEach(([id, v]) => { const i = document.getElementById(id); if (i && (i.tagName !== 'SELECT' || [...i.options].some(o => o.value === v))) i.value = v; });
  pintar.ch = ch; textos = mesma ? txt : {};
  if (fid) document.getElementById(fid)?.focus({ preventScroll: true });
  if (rol) { const r = $('.gav .rol'); if (r) r.scrollTop = rol; }
  if (fa) [...document.querySelectorAll(`[data-a="${fa}"]`)].find(b => b.dataset.x === fx)?.focus({ preventScroll: true });
  $('.jogador.foco')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (COM_SOM) Som.seguir(briga ? luta() : null);
  foraDaLista(); tique();
}
function tique() { marcarTempos(); let t = $('#tempo'); const cx = $('.palco .cena'); if (!cx || S.fase !== 'acao' || S.vez === null || S.vencedor !== null) { t?.remove(); return; } if (!t) { t = document.createElement('div'); t.id = 'tempo'; $('.palco').append(t); } const r = relogio(doTurno()); if (!t.firstChild) t.innerHTML = `${ic('timer')}<span></span>`; t.title = 'Tempo do turno'; t.lastChild.textContent = r; }

document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && !b.disabled) agir(b.dataset.a, JSON.parse(b.dataset.x)); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && gaveta) agir('fechar'); if (ev.key === 'z' && (ev.ctrlKey || ev.metaKey) && !/INPUT|SELECT/.test(ev.target.tagName)) { ev.preventDefault(); agir('desfazer'); } });
const foraDaLista = () => { const f = $('.fora-lista'); if (f) { const n = val('#agNome').toLowerCase(); f.hidden = !n || AGENDAS.some(a => a.n.toLowerCase().includes(n)); } };
document.addEventListener('input', ev => { if (ev.target.id === 'agNome') foraDaLista(); if (ev.target.id?.startsWith('nome-')) { guardarNomes(); salvarJa(); } else if (ev.target.classList?.contains('campo')) { textos[ev.target.id] = ev.target.value; salvarJa(); } });
const arq = Object.assign(document.createElement('input'), { type: 'file', id: 'arq', accept: '.json,application/json', hidden: true });
arq.onchange = async () => { try { const s = JSON.parse(await arq.files[0].text()); if (!partidaValida(s)) throw 0; hist.push(JSON.stringify(S)); S = s; S.pid = novoPid(); S.desde = Date.now(); gaveta = null; salvar(); pintar(); avisar('Partida importada.'); } catch { avisar('Esse arquivo não é uma partida exportada daqui.'); } arq.value = ''; };
document.body.append(arq);
if (COM_SOM) {
  const mus = Object.assign(document.createElement('input'), { type: 'file', id: 'musicas', accept: 'audio/*', multiple: true, hidden: true });
  mus.onchange = async () => { const n = await Som.juntar([...mus.files]); avisar(n ? `${n} ${n > 1 ? 'músicas adicionadas' : 'música adicionada'}.` : 'Nenhuma música pôde ser guardada.'); mus.value = ''; pintar(); };
  document.body.append(mus); Som.mudou = () => pintar(); Som.preparar();
}

if (!FONE) {
  // Um salto entre dois tiques quer dizer que o tablet dormiu: esse tempo não conta como turno
  let ultimo = Date.now(), n = 0;
  setInterval(() => { const h = Date.now(), salto = h - ultimo; ultimo = h; if (salto > 10000) S.desde = h; tique(); if (++n % 15 === 0 && jogando() && !document.hidden) salvar(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { const n = Date.now(); andarRelogio(n, n - ultimo < 10000); salvar(); } else { ultimo = S.desde = Date.now(); Canal.voltar(); tique(); } });
  addEventListener('pagehide', salvar);
  const local = lerLocal(); if (local) retomar(local); else S.pid = novoPid();
  try { historico = lerHist(localStorage.getItem(CHAVE)); } catch { }
  pintar();
  Canal.iniciar({ pedido: pedidoRemoto, mudou() { if (gaveta && ['fones', 'menu'].includes(gaveta.t)) pintar(); }, voltarBotao() { if (gaveta) { agir('fechar'); return true; } return false; } }).then(async () => {
    const txt = await Canal.ler(), d = ler(txt); if (!historico.length) historico = lerHist(txt);
    if (d && d.em > (retomar.em || 0)) { retomar(d); historico = lerHist(txt); pintar.ch = null; pintar(); }
    salvar(); Canal.abrir();
  });
}
