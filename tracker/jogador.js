// Tela do celular. Mostra o estado que o tablet envia e manda os toques de volta; o tablet decide se valem.
const COD = new URLSearchParams(location.search).get('m') || guarda('codigo') || '';
if (COD) guarda('codigo', COD);
const DEV = guarda('aparelho') || guarda('aparelho', Math.random().toString(36).slice(2, 12));
function guarda(k, v) { try { if (v !== undefined) localStorage.setItem('mesa-' + k, v); return v ?? localStorage.getItem('mesa-' + k); } catch { return v ?? null; } }

let eu = null, pronta = false, ligada = false, recebido = 0, avisoVisto = Date.now(), minhaVez = false, fio = null, travado = 0, ultAg = null;
aba = 'agora';

function ligar() {
  fio?.close(); fio = new EventSource('/eventos?m=' + encodeURIComponent(COD));
  fio.onmessage = ev => {
    const d = JSON.parse(ev.data); S = d.S; S.desde = Date.now(); ligada = pronta = true;
    let g = null; try { g = JSON.parse(guarda('eu')); } catch { }
    eu = S.fase !== 'preparo' && g && g.pid === S.pid && P(g.id) ? g.id : null;
    if (d.recado && d.recado.para === DEV && d.recado.n !== recebido) { if (recebido !== 0 || Date.now() - travado < 5000) avisar(d.recado.t); recebido = d.recado.n; }
    if (!rolavel() && gaveta?.t === 'dados') { gaveta = null; avisar('O combate avançou.'); }
    const vez = eu !== null && Jogo.foco(S) === eu && S.vencedor === null;
    if (vez && !minhaVez) { sel = {}; aba = 'agora'; navigator.vibrate?.([120, 80, 120]); scrollTo(0, 0); }
    minhaVez = vez; document.title = vez ? 'Sua vez! Mesa Imperial' : 'Mesa Imperial';
    const h = S.ultAg?.h || 0; if (h && ultAg !== null && h !== ultAg) avisar(`${S.ultAg.n}: ${S.ultAg.r}`); ultAg = h;
    pintarDepois();
  };
  fio.onerror = () => { const caiu = ligada; ligada = false; if (caiu || !pronta) pintar(); if (fio.readyState === 2) { clearTimeout(ligar.t); ligar.t = setTimeout(ligar, 2500); } };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) ligar(); });

const NA_TELA = {
  aba(x) { aba = x; scrollTo(0, 0); }, fechar() { gaveta = null; }, reagir() { gaveta = { t: 'reacao' }; },
  imagem() { mandarImagem(resumo()); }, stObj(i) { sel.obj = sel.obj === i ? null : i; }, stSec() { sel.sec = !sel.sec; },
  souEu(id) { eu = id; guarda('eu', JSON.stringify({ pid: S.pid, id })); minhaVez = Jogo.foco(S) === id; }, trocar() { eu = null; guarda('eu', ''); },
};
agir = function (a, x) {
  if (a === 'dados') { gaveta = { t: 'dados' }; pintar(); a = 'dAbre'; x = eu; }
  if (NA_TELA[a]) { NA_TELA[a](x); return pintar(); }
  if (!A[a] || eu === null) return;
  if (!ligada) return avisar('Sem conexão com o tablet. Tente de novo em instantes.');
  const cs = {}; document.querySelectorAll('.campo').forEach(i => { cs[i.id] = i.value; });
  travado = Date.now(); if (a === 'reagOk') gaveta = null;
  fetch('/acao?m=' + encodeURIComponent(COD), { method: 'POST', body: JSON.stringify({ dev: DEV, eu, a, x, ch: momento(), campos: cs, sel }) })
    .then(r => { if (!r.ok) throw 0; }).catch(() => avisar('O tablet não respondeu. Tente de novo.'));
  if (a === 'reagOk') pintar();
};

// O palco do tablet, sem os botões que não são deste jogador
function palcoFone(meu) {
  const d = document.createElement('template'); d.innerHTML = palco();
  d.content.querySelectorAll('[data-a]').forEach(b => { if (!meu || ['continuar', 'exportar', 'novaPartida'].includes(b.dataset.a)) { if (b.classList.contains('carta')) b.disabled = true; else b.remove(); } });
  if (!meu) d.content.querySelectorAll('.mesa-bts').forEach(b => b.remove());
  d.content.querySelectorAll('.sub').forEach(x => { if (!x.querySelector('button')) x.remove(); });
  return d.innerHTML;
}
const COLUNAS = [['esp', 'rocket', 'Espaço'], ['ter', 'flag', 'Solo'], ['af', 'zap', 'Anticaça'], ['bomb', 'bomb', 'Bombardeio'], ['sc', 'crosshair', 'Canhão']];
function tabelaUnidades(p) {
  const nada = { q: {} }, cel = (u, t) => { const b = Dados.perfil(p, u, t); if (!b) return ''; const v = b[0] - Dados.bonus(p, nada, u, t); return `${v}+${b[1] > 1 ? ` ×${b[1]}` : ''}`; };
  return Object.keys(UNIDADES).map(u => { const l = COLUNAS.map(([t, i, n]) => [so(i, n), cel(u, t)]).filter(x => x[1]); return l.length ? `<tr><td>${UNIDADES[u].n}${p.up?.[u] ? ' II' : ''}</td><td>${l.map(([n, v]) => `<span class="val">${n}${v}</span>`).join('')}</td></tr>` : ''; }).join('');
}
function fAgora(p) {
  const meu = minhaVez && S.vencedor === null, c = luta(), rola = rolavel() && Dados.lados(c, S.vez).includes(p.id);
  return palcoFone(meu) + `<div class="f-acoes">${rola && !meu ? bt('dados', 0, ib('dices', c.rol?.[p.id] ? 'Meus dados' : 'Rolar'), 'forte') : ''}${S.vencedor === null && !S.reacao && !p.fora ? bt('reagir', 0, ib('hand', 'Reagir')) : ''}</div>${S.vencedor !== null ? `<div class="f-corpo fim-jogo">${vResumo(resumo())}${bt('imagem', null, ib('download', 'Baixar imagem'), 'forte')}</div>` : ''}`;
}
function fFaccao(p) {
  const f = fac(p.fac), feitos = S.objs.filter(o => o.por.includes(p.id));
  return `<div class="f-corpo"><img class="capa" src="arte/${p.fac}.jpg" alt=""><section><h2>${emb(p.fac)} ${e(f.nome)}</h2><p class="nums"><span role="img" ${dica(`${p.pv} de ${S.meta} pontos`)}>${ic('trophy')}${p.pv}/${S.meta}</span><span role="img" ${dica(`${p.sec} de 3 secretos`)}>${ic('target')}${p.sec}/3</span>${tempo(p.id, 'Seu tempo nos turnos')}<span class="cts">${portaVoz(p)}</span></p></section>
    <section><header class="com-aj"><h2>Contadores</h2>${ajuda('Já entram sozinhos: ficha de Tática ao ativar um sistema, ficha de Estratégia na secundária, bens das cartas e a carta Comércio. O resto, ajuste aqui.')}</header>${painelConta(p)}</section>
    ${p.cartas.length ? `<section><h2>Estratégia</h2>${p.cartas.map(({ n, usada }) => `<div class="obj" style="--k:${CARTAS[n].cor}"><span class="ic-k">${ic(IC_CARTA[n])}</span><div><b>${CARTAS[n].n}${usada ? ' ' + so('check', 'Usada') : ''}</b>${CARTAS[n].pri.map(x => `<small>${x}</small>`).join('')}</div></div>`).join('')}</section>` : ''}
    <section><h2>Unidades</h2><table class="f-tab"><tbody>${tabelaUnidades(p)}</tbody></table></section>
    ${feitos.length ? `<section><h2>Pontuados</h2>${feitos.map(o => `<div class="obj"><em>${o.pts}</em><div><b>${e(o.n)}</b><small>${e(o.req)}</small></div></div>`).join('')}</section>` : ''}
    <section><h2>Facção</h2><div class="ref">${f.ref}</div></section>${bt('trocar', 0, ib('users', 'Trocar jogador'), 'leve')}</div>`;
}
function fMesa(p) {
  const ord = S.jog.slice().sort((a, b) => b.pv - a.pv);
  return `<div class="f-corpo"><section><header class="com-aj"><h2>Rodada ${S.rodada}</h2><span class="nums">${tempo('geral', 'Tempo de partida')}</span></header>${ord.map(q => `<div class="f-placar" style="--c:${cor(q)}">${rosto(q.fac)}<div>${nome(q)}${q.id === p.id ? ' (você)' : ''}${q.fora ? ' ' + so('skull', 'Eliminado') : q.passou && S.fase === 'acao' ? ' ' + so('skip-forward', 'Passou') : ''}<small class="nums">${resumoConta(q)}${tempo(q.id, 'Tempo nos turnos')}</small><span class="cts">${portaVoz(q)}${cartinhas(q)}</span></div><b>${q.pv}</b></div>`).join('')}</section>
    <section><h2>Objetivos</h2>${S.objs.map(o => `<div class="obj"><em>${o.pts}</em><div><b>${e(o.n)}</b><small>${e(o.req)}</small></div>${o.por.includes(p.id) ? so('check', 'Você já pontuou') : so('circle-dashed', 'Você ainda não pontuou')}</div>`).join('') || vazio('target', 'Nenhum objetivo')}</section>
    ${S.leis.length ? `<section><h2>Leis</h2>${S.leis.map(l => `<div class="obj"><div><b>${e(l.n)}</b>${l.r ? `<small>${e(l.r)}</small>` : ''}</div></div>`).join('')}</section>` : ''}
    ${S.ultAg ? `<section><h2>Última votação</h2><div class="obj"><div><b>${e(S.ultAg.n)}: ${e(S.ultAg.r)}</b>${S.ultAg.votos.map(v => `<small>${nome(P(v.id))} deu ${v.q} para ${e(v.op)}</small>`).join('') || '<small>Ninguém votou</small>'}</div></div></section>` : ''}
    ${S.guerras?.length ? `<section><h2>Guerra</h2>${placarGuerra()}</section>` : ''}
    <section><h2>Aconteceu</h2><ol class="log">${S.log.slice(0, 20).map(l => { const q = l.id != null ? P(l.id) : null; return `<li>${icLog(l.t)}<span>${q ? nome(q) + ' ' : ''}${e(l.t)}</span></li>`; }).join('')}</ol></section></div>`;
}
function gavetaFone(p) {
  if (!gaveta) return '';
  const [t, c] = gaveta.t === 'dados' ? [(luta().k === 'esp' ? SUB_ESP : SUB_TER)[luta().sub][0], painelDados(p.id)] : ['Reagir', `<div class="menu">${REACOES.map(r => btUso('reagOk', r)).join('')}</div>${campo('Carta ou assunto', 'detR')}`];
  return `<div class="veu" data-a="fechar" data-x="0"></div><div class="gav" role="dialog" aria-modal="true" aria-label="${t}"><header><h2>${t}</h2>${bt('fechar', 0, ic('x'), 'leve quad', dica('Fechar'))}</header><div class="rol">${c}</div></div>`;
}
const espera = (t, i) => `<div class="f-quem"><h1>${t}</h1><p>${i}</p></div>`;

pintar = function () {
  const ch = momento() + eu + aba, mesma = ch === pintar.ch, foco = document.activeElement?.id, rol = $('.gav .rol')?.scrollTop, txt = {};
  document.querySelectorAll('.campo').forEach(i => { if (i.value) txt[i.id] = i.value; }); pintar.ch = ch;
  const p = eu !== null ? P(eu) : null;
  let h;
  if (!COD) h = espera('Falta o código da mesa', 'Abra esta página pelo QR code que aparece no tablet, em Menu, Conectar celulares.');
  else if (!pronta) h = espera('Procurando a mesa', 'Confira se o celular está no mesmo Wi-Fi do tablet e se o aplicativo está aberto nele.');
  else if (S.fase === 'preparo') h = espera('Mesa encontrada', 'A partida ainda está sendo montada no tablet. Esta tela avança sozinha.');
  else if (!p) h = `<div class="f-quem"><h1>Quem é você?</h1>${S.jog.map(q => `<button class="bt jog" style="--c:${cor(q)}" data-a="souEu" data-x="${q.id}">${emb(q.fac)}<span>${e(q.nome)}</span></button>`).join('')}</div>`;
  else {
    const f = Jogo.foco(S), q = f != null ? P(f) : null;
    h = `<div class="fone" style="--c:${cor(p)}"><header class="f-topo ${minhaVez ? 'vez' : ''}">${rosto(p.fac)}<span class="jn"><b>${e(p.nome)}</b><small>${S.vencedor !== null ? 'Fim da partida' : minhaVez ? 'Sua vez' : q ? `Vez de ${e(q.nome)}` : 'Todos os jogadores'}</small></span><span class="pvs"><b>${p.pv}</b><small>PV</small></span></header>
      ${ligada ? '' : '<p class="f-faixa" role="status">Sem conexão com o tablet. Tentando de novo.</p>'}<button class="f-conta" data-a="aba" data-x='"faccao"' aria-label="Meus contadores">${Object.keys(IC_CONTA).map(k => `<span title="${CONTA[k][0]}">${ic(IC_CONTA[k][0])}<b>${conta(p, k)}</b></span>`).join('')}</button>${{ agora: fAgora, faccao: fFaccao, mesa: fMesa }[aba](p)}
      <nav class="f-abas">${[['agora', 'Agora', ic('clock')], ['faccao', 'Facção', emb(p.fac)], ['mesa', 'Mesa', ic('users')]].map(([k, n, i]) => bt('aba', k, `${i}<span>${n}</span>`, aba === k ? 'on' : '', `aria-pressed="${aba === k}"`)).join('')}</nav></div>`;
  }
  por('#app', h); por('#gaveta', p && pronta ? gavetaFone(p) : '');
  if (mesma) Object.entries(txt).forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
  if (rol) { const r = $('.gav .rol'); if (r) r.scrollTop = rol; }
  tique();
};
tique = marcarTempos; setInterval(tique, 1000);
document.addEventListener('keydown', ev => { if (ev.key === 'z' && (ev.ctrlKey || ev.metaKey)) ev.stopImmediatePropagation(); }, true);
pintar(); if (COD) ligar();
