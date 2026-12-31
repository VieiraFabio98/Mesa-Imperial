// Tela do celular. Mostra o estado que o tablet envia e manda os toques de volta; o tablet decide se valem.
const COD = new URLSearchParams(location.search).get('m') || guarda('codigo') || '';
if (COD) guarda('codigo', COD);
const DEV = guarda('aparelho') || guarda('aparelho', Math.random().toString(36).slice(2, 12));
function guarda(k, v) { try { if (v !== undefined) localStorage.setItem('mesa-' + k, v); return v ?? localStorage.getItem('mesa-' + k); } catch { return v ?? null; } }

let eu = null, pronta = false, ligada = false, recebido = 0, avisoVisto = Date.now(), minhaVez = false, fio = null, travado = 0, ultAg = null;
aba = 'agora';
// Último toque ou rolagem: enquanto a pessoa mexe em outra aba, a tela não troca sozinha debaixo do dedo
let mexeuEm = 0, surgiu = 0;
for (const t of ['pointerdown', 'touchmove', 'wheel', 'keydown']) addEventListener(t, () => { mexeuEm = Date.now(); }, { passive: true, capture: true });

function ligar() {
  fio?.close(); fio = new EventSource('/eventos?m=' + encodeURIComponent(COD));
  fio.onmessage = ev => {
    const d = JSON.parse(ev.data); S = d.S; S.desde = Date.now(); ligada = pronta = true;
    let g = null; try { g = JSON.parse(guarda('eu')); } catch { }
    eu = S.fase !== 'preparo' && g && g.pid === S.pid && P(g.id) ? g.id : null;
    if (d.recado && d.recado.para === DEV && d.recado.n !== recebido) { if (recebido !== 0 || Date.now() - travado < 5000) avisar(d.recado.t); recebido = d.recado.n; }
    if (gaveta?.t === 'reacao' && !quer('reacoes')) gaveta = null; if (aba === 'obj' && !quer('objs') && !S.objs.length) aba = 'agora';
    if (!rolavel() && gaveta?.t === 'dados') { gaveta = null; avisar('O combate avançou.'); }
    const vez = eu !== null && Jogo.foco(S) === eu && S.vencedor === null;
    if (vez && !minhaVez) { sel = {}; navigator.vibrate?.([120, 80, 120]); if (aba === 'agora' || Date.now() - mexeuEm > 4000) { aba = 'agora'; scrollTo(0, 0); } }
    minhaVez = vez; document.title = vez ? 'Sua vez! Mesa Imperial' : 'Mesa Imperial';
    const h = S.ultAg?.h || 0; if (h && ultAg !== null && h !== ultAg) avisar(`${S.ultAg.n}: ${S.ultAg.r}`); ultAg = h;
    pintarDepois();
  };
  fio.onerror = () => { const caiu = ligada; ligada = false; if (caiu || !pronta) pintar(); if (fio.readyState === 2) { clearTimeout(ligar.t); ligar.t = setTimeout(ligar, 2500); } };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ligar(); });

const NA_TELA = {
  porque(k) { avisar(PORQUE[k]); },
  aba(x) { aba = x; scrollTo(0, 0); }, registro() { aba = 'mesa'; setTimeout(() => $('.log')?.closest('section').scrollIntoView()); }, verJog(id) { gaveta = { t: 'jogador', id }; }, fechar() { gaveta = null; }, reagir() { gaveta = { t: 'reacao' }; },
  imagem() { mandarImagem(resumo()); }, stObj(i) { sel.obj = sel.obj === i ? null : i; }, stSec() { sel.sec = !sel.sec; },
  souEu(id) { eu = id; guarda('eu', JSON.stringify({ pid: S.pid, id })); minhaVez = Jogo.foco(S) === id; }, trocar() { eu = null; guarda('eu', ''); },
};
agir = function (a, x) {
  if (a === 'dados') { gaveta = { t: 'dados' }; pintar(); a = 'dAbre'; x = eu; }
  if (NA_TELA[a]) { NA_TELA[a](x); return pintar(); }
  if (!A[a] || eu === null) return;
  if (!ligada) return avisar('Sem conexão com o tablet. Tente de novo em instantes.');
  const cs = {}; document.querySelectorAll('.campo').forEach(i => { cs[i.id] = i.value; });
  const abre = a === 'reagOk' || a === 'negCom'; travado = Date.now(); if (abre) { gaveta = null; aba = 'agora'; scrollTo(0, 0); }
  fetch('/acao?m=' + encodeURIComponent(COD), { method: 'POST', body: JSON.stringify({ dev: DEV, eu, a, x, ch: momento(), campos: cs, sel }) })
    .then(r => { if (!r.ok) throw 0; }).catch(() => avisar('O tablet não respondeu. Tente de novo.'));
  if (abre) pintar();
};

// O palco do tablet, sem os botões que não são deste jogador
function palcoFone(meu) {
  const d = document.createElement('template'); d.innerHTML = palco();
  d.content.querySelectorAll('[data-a]').forEach(b => { if (b.dataset.a === 'pvm' && S.fase === 'status' && JSON.parse(b.dataset.x)[0] === eu) return; if (!meu || ['continuar', 'exportar', 'novaPartida', 'agDesc', 'pontos'].includes(b.dataset.a)) { if (b.classList.contains('carta')) b.disabled = true; else b.remove(); } });
  if (!meu) d.content.querySelectorAll('.mesa-bts').forEach(b => b.remove());
  // O cabeçalho já diz "Seu voto" ou "Pontue": o título repetido só empurraria as opções para fora da tela
  if (meu && ['Vota', 'Pontua'].includes(papel()[1])) d.content.querySelector('.quem')?.remove();
  d.content.querySelectorAll('.sub,.opcs,.poem').forEach(x => { if (!x.querySelector('button') && !x.matches('.fica,.fichas')) x.remove(); });
  // Quem só acompanha vê a última jogada: é a confirmação de que ela foi registrada
  if (!meu && S.log[0] && S.vencedor === null) { const l = S.log[0], p = l.id != null ? P(l.id) : null; d.content.querySelector('.cena')?.insertAdjacentHTML('afterend', `<button class="ultima" data-a="registro" data-x="0" title="Ver o que aconteceu" style="--c:${p ? cor(p) : 'var(--txt2)'}">${icLog(l.t)}<span>${p ? nome(p) + ' ' : ''}${e(l.t)}</span>${ic('chevron-down')}</button>`); }
  return d.innerHTML;
}
const COLUNAS = [['esp', 'rocket', 'Espaço'], ['ter', 'flag', 'Solo'], ['af', 'zap', 'Anticaça'], ['bomb', 'bomb', 'Bombardeio'], ['sc', 'crosshair', 'Canhão']];
function tabelaUnidades(p) {
  const nada = { q: {} }, cel = (u, t) => { const b = Dados.perfil(p, u, t); if (!b) return ''; const v = b[0] - Dados.bonus(p, nada, u, t); return `${v}+${b[1] > 1 ? ` ×${b[1]}` : ''}`; };
  return Object.keys(UNIDADES).map(u => { const l = COLUNAS.map(([t, i, n]) => [so(i, n), cel(u, t)]).filter(x => x[1]); return l.length ? `<tr><td>${UNIDADES[u].n}${p.up?.[u] ? ' II' : ''}</td><td>${l.map(([n, v]) => `<span class="val">${n}${v}</span>`).join('')}</td></tr>` : ''; }).join('');
}
function fAgora(p) {
  const meu = minhaVez && S.vencedor === null, c = luta(), rola = rolavel() && Dados.lados(c, S.vez).includes(p.id);
  // As fichas da fase de status esperam por cada um: a mesa pode seguir e a pessoa ainda põe as dela.
  // O quadro fica sempre no alto, para os botões não mudarem de lugar quando a vez chega
  const deve = porFichas(p) || tirarFichas(p), agoraMesmo = quer('contas') && S.fase === 'status' && S.st.passo === 4, naPergunta = meu && S.ato?.passo === 'pri' && FICHAS_CARTA[S.ato.carta];
  const suas = S.vencedor === null && !p.fora && !naPergunta && (agoraMesmo || deve) ? `<div class="f-corpo suas"><section aria-label="Suas fichas"><div class="tit-f">${dizFichas(p, true)}${deve ? bt('ficOk', p.id, ic('x'), 'leve quad', dica('Deixar como está')) : ''}</div><div class="fichas">${tresFichas(p)}</div></section></div>` : '';
  return suas + palcoFone(meu) + (rola && !meu ? `<div class="mesa-bts">${bt('dados', 0, ib('dices', c.rol?.[p.id] ? 'Meus dados' : 'Rolar'), 'forte')}</div>` : '') + `${S.vencedor !== null ? `<div class="f-corpo fim-jogo">${vResumo(resumo())}${bt('imagem', null, ib('download', 'Baixar imagem'), 'forte')}</div>` : ''}`;
}
function fFaccao(p) {
  const f = fac(p.fac);
  return `<div class="f-corpo"><img class="capa" src="arte/${p.fac}.jpg" alt=""><section><h2>${emb(p.fac)} ${e(f.nome)}</h2><p class="nums"><span role="img" ${dica(`${p.pv} de ${S.meta} pontos`)}>${ic('trophy')}${p.pv}/${S.meta}</span>${secretos(p)}${tempo(p.id, 'Seu tempo nos turnos')}<span class="cts">${portaVoz(p, true)}</span></p></section>
    ${!quer('contas') ? '' : `<section><header class="com-aj"><h2>Contadores</h2>${quer('reacoes') ? bt('reagOk', 'Negociação', ib('handshake', 'Negociar'), 'mini', S.vencedor === null && !S.reacao && !p.fora ? '' : 'disabled') : ''}${ajuda('Já entram sozinhos: ficha de Tática ao ativar um sistema, ficha de Estratégia na secundária, bens das cartas, das trocas e dos objetivos, e a carta Comércio. O resto, ajuste aqui.')}</header>${painelConta(p)}</section>`}
    <section><h2>Facção</h2><div class="ref">${f.ref}</div></section>
    ${p.cartas.length ? `<section><h2>Estratégia</h2>${p.cartas.map(({ n, usada }) => `<div class="obj" style="--k:${CARTAS[n].cor}"><span class="ic-k">${ic(IC_CARTA[n])}</span><div><b>${CARTAS[n].n}${usada ? ' ' + so('check', 'Usada') : ''}</b>${CARTAS[n].pri.map(x => `<small>${x}</small>`).join('')}</div></div>`).join('')}</section>` : ''}
    <section><h2>Unidades</h2><table class="f-tab"><tbody>${tabelaUnidades(p)}</tbody></table></section>${bt('trocar', 0, ib('users', 'Trocar jogador'), 'leve')}</div>`;
}
function fObjetivos(p) {
  return `<div class="f-corpo"><section><header class="com-aj"><h2>Objetivos</h2><span class="nums"><span>${ic('target')}${p.sec}/3 secretos</span></span></header>${S.objs.map(o => `<div class="obj"><em>${o.pts}</em><div><b>${e(o.n)}</b><small>${e(o.req)}</small>${o.por.length ? `<div class="linha">${o.por.map(id => chip(P(id))).join('')}</div>` : ''}</div>${o.por.includes(p.id) ? so('check', 'Você já pontuou') : so('circle-dashed', 'Você ainda não pontuou')}</div>`).join('') || vazio('target', 'Nenhum objetivo')}</section></div>`;
}
function fMesa(p) {
  const ord = S.jog.slice().sort((a, b) => b.pv - a.pv);
  return `<div class="f-corpo"><section><header class="com-aj"><h2>Placar</h2><span class="nums">Rodada ${S.rodada} ${tempo('geral', 'Tempo de partida')}</span></header>${ord.map(q => `<button class="f-placar" style="--c:${cor(q)}" data-a="${q.id === p.id ? 'aba' : 'verJog'}" data-x='${q.id === p.id ? '"faccao"' : q.id}'>${rosto(q.fac)}<span><span class="l1"><span>${nome(q)}${q.id === p.id ? ' (você)' : ''}${q.fora ? ' ' + so('skull', 'Eliminado') : q.passou && S.fase === 'acao' ? ' ' + so('skip-forward', 'Passou') : ''}</span><span class="cts">${portaVoz(q)}${cartinhas(q)}</span></span><small class="nums">${quer('contas') ? resumoConta(q) : ''}${tempo(q.id, 'Tempo nos turnos')}</small></span><span class="pvs"><b>${q.pv}</b>${q.id === p.id || q.fora || S.vencedor !== null || !quer('reacoes') ? '' : so('handshake', 'Negociar')}</span></button>`).join('')}</section>
    ${S.leis.length ? `<section><h2>Leis</h2>${S.leis.map(l => `<div class="obj"><div><b>${e(l.n)}</b>${l.r ? `<small>${e(l.r)}</small>` : ''}</div></div>`).join('')}</section>` : ''}
    ${S.ultAg ? `<section><h2>Última votação</h2><div class="obj"><div><b>${e(S.ultAg.n)}: ${e(S.ultAg.r)}</b>${S.ultAg.votos.map(v => `<small>${nome(P(v.id))} deu ${v.q} para ${e(v.op)}</small>`).join('') || '<small>Ninguém votou</small>'}</div></div></section>` : ''}
    ${S.guerras?.length ? `<section><h2>Combates</h2>${placarGuerra()}</section>` : ''}
    <section><h2>Aconteceu</h2><ol class="log">${S.log.slice(0, 20).map(l => { const q = l.id != null ? P(l.id) : null; return `<li style="--c:${q ? cor(q) : 'var(--txt2)'}">${icLog(l.t)}<span>${q ? nome(q) + ' ' : ''}${e(l.t)}</span></li>`; }).join('')}</ol></section></div>`;
}
const secretos = p => quer('objs') || p.sec ? `<span role="img" ${dica(`${p.sec} de 3 secretos`)}>${ic('target')}${p.sec}/3</span>` : '';
const contas = p => Object.keys(IC_CONTA).filter((k, i) => i < 5 || conta(p, k)).map(k => `<span title="${CONTA[k][0]}"><span>${ic(IC_CONTA[k][0])}<b>${conta(p, k)}</b></span><small>${IC_CONTA[k][1]}</small></span>`).join('');
// Cartão de outro jogador: o que ele tem e o atalho para negociar com ele
function cartao(q, p) {
  const f = fac(q.fac);
  return `<div class="ficha" style="--c:${cor(q)}"><img class="capa" src="arte/${q.fac}.jpg" alt="">${emb(q.fac)}<div><b>${e(f.nome)}</b><small class="nums"><span role="img" ${dica(`${q.pv} de ${S.meta} pontos`)}>${ic('trophy')}${q.pv}/${S.meta}</span>${secretos(q)}${tempo(q.id, 'Tempo nos turnos')}</small></div></div>
    ${quer('reacoes') ? bt('negCom', q.id, ib('handshake', 'Negociar'), 'forte', S.reacao || S.vencedor !== null || q.fora || p.fora ? 'disabled' : '') : ''}${quer('contas') ? `<div class="f-conta">${contas(q)}</div>` : ''}<div class="ref">${f.ref}</div>`;
}
function gavetaFone(p) {
  if (!gaveta) return '';
  const [t, c] = gaveta.t === 'jogador' ? [e(P(gaveta.id).nome), cartao(P(gaveta.id), p)] : gaveta.t === 'dados' ? [(luta().k === 'esp' ? SUB_ESP : SUB_TER)[luta().sub][0], painelDados(p.id)] : ['Reagir', comOQue()];
  return `<div class="veu" data-a="fechar" data-x="0"></div><div class="gav" role="dialog" aria-modal="true" aria-label="${t}"><header><h2>${t}</h2>${bt('fechar', 0, ic('x'), 'leve quad', dica('Fechar'))}</header><div class="rol">${c}</div></div>`;
}
const abasFone = p => [['agora', 'Agora', ic('clock')], ...(quer('objs') || S.objs.length ? [['obj', 'Objetivos', ic('target')]] : []), ['faccao', 'Facção', emb(p.fac)], ['mesa', 'Mesa', ic('users')]];
const espera = (t, i) => `<div class="f-quem"><h1>${t}</h1><p>${i}</p></div>`;

pintar = function () {
  const ch = momento() + eu + aba, mesma = ch === pintar.ch, foco = document.activeElement?.id, rol = $('.gav .rol')?.scrollTop, txt = {};
  document.querySelectorAll('.campo').forEach(i => { if (i.value) txt[i.id] = i.value; }); pintar.ch = ch;
  const p = eu !== null ? P(eu) : null;
  let h;
  if (!COD) h = espera('Falta o código da mesa', 'Abra esta página pelo QR code que aparece no tablet, em Menu, Celulares.');
  else if (!pronta) h = espera('Procurando a mesa', 'Confira se o celular está no mesmo Wi-Fi do tablet e se o aplicativo está aberto nele.');
  else if (S.fase === 'preparo') h = espera('Mesa encontrada', 'A partida ainda está sendo montada no tablet. Esta tela avança sozinha.');
  else if (!p) h = `<div class="f-quem"><h1>Quem é você?</h1>${S.jog.map(q => `<button class="bt jog" style="--c:${cor(q)}" data-a="souEu" data-x="${q.id}">${emb(q.fac)}<span>${e(q.nome)}</span></button>`).join('')}</div>`;
  else {
    const f = Jogo.foco(S), q = f != null ? P(f) : null;
    h = `<div class="fone aba-${aba}${minhaVez && S.vencedor === null ? ' minha' : ''}" style="--c:${cor(p)}"><header class="f-topo ${minhaVez ? 'vez' : ''}" ${minhaVez && aba !== 'agora' ? 'data-a="aba" data-x=\'"agora"\' role="button"' : ''}>${rosto(p.fac)}<span class="jn"><b>${S.vencedor !== null ? 'Fim da partida' : minhaVez ? papel()[2] : !q ? (S.fase === 'status' && S.st.passo === 0 ? 'Marque seus pontos' : 'Todos os jogadores') : papel()[1] === 'Decide' ? `Vez de ${e(q.nome)}` : `${e(q.nome)} ${papel()[3] || papel()[1].toLowerCase()}`}</b><small>${e(p.nome)}</small></span><span class="pvs"><b>${p.pv}</b><small>PV</small></span></header>
      ${ligada ? '' : '<p class="f-faixa" role="status">Sem conexão com o tablet. Tentando de novo.</p>'}${quer('contas') ? `<button class="f-conta" data-a="aba" data-x='"faccao"' aria-label="Meus contadores">${contas(p)}</button>` : ''}${{ agora: fAgora, obj: fObjetivos, faccao: fFaccao, mesa: fMesa }[aba](p)}
      <nav class="f-abas">${abasFone(p).map(([k, n, i]) => bt('aba', k, `${i}<span>${n}</span>`, aba === k ? 'on' : '', `aria-pressed="${aba === k}"`)).join('')}${quer('reacoes') ? bt('reagir', 0, ib('hand', 'Reagir'), 'reage', S.vencedor === null && !S.reacao && !p.fora ? '' : 'disabled') : ''}</nav></div>`;
  }
  const tinha = !!$('.suas'); por('#app', h, mesma); if (!mesma) trocou = Date.now(); if (tinha !== !!$('.suas')) surgiu = trocou = Date.now(); por('#gaveta', p && pronta ? gavetaFone(p) : '');
  if (mesma) Object.entries(txt).forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
  if (rol) { const r = $('.gav .rol'); if (r) r.scrollTop = rol; }
  tique();
};
tique = marcarTempos; setInterval(tique, 1000);
// O quadro das fichas acabou de aparecer: o dedo ainda mirava o que estava ali antes
document.addEventListener('click', ev => { if (ev.target.closest('.suas') && Date.now() - surgiu < folga) ev.stopImmediatePropagation(); }, true);
document.addEventListener('keydown', ev => { if (ev.key === 'z' && (ev.ctrlKey || ev.metaKey)) ev.stopImmediatePropagation(); }, true);
pintar(); if (COD) ligar();
