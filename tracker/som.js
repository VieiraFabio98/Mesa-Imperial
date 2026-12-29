// Música de combate. Toca só no tablet.
// A trilha é original, feita por ferramentas/gerar-trilha.js. Quem quiser usa músicas próprias, guardadas no tablet (IndexedDB).
const Som = {
  cfg: { on: true, vol: 7, fonte: 'app' }, lista: [], teste: '', prontas: {}, tocando: null, chave: '', mudou() { },
  // Duração exata da volta. O arquivo tem sobra nas pontas, igual ao outro lado da emenda, então o silêncio que o MP3 põe no início não aparece
  volta: 24 * 4 * 60 / 104,
  // Guarda a promessa: quem pedir a mesma música duas vezes espera a mesma leitura
  buffer(n) { return Som.prontas[n] ||= fetch(`som/${n}.mp3`).then(r => r.arrayBuffer()).then(a => Som.ctx().decodeAudioData(a)).catch(x => { delete Som.prontas[n]; throw x; }); },
  ctx() {
    if (!Som.c) { Som.c = new (window.AudioContext || window.webkitAudioContext)(); Som.geral = Som.c.createGain(); Som.geral.connect(Som.c.destination); Som.geral.gain.value = Som.ganho(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } }
    if (Som.c.state !== 'running' && !document.hidden) Som.c.resume().catch(() => { });
    return Som.c;
  },
  ganho: () => Som.cfg.on ? (Som.cfg.vol / 10) ** 1.6 : 0,
  mudar(x) {
    const fonte = Som.cfg.fonte; Object.assign(Som.cfg, x); try { localStorage.setItem('mesa-som', JSON.stringify(Som.cfg)); } catch { }
    if (Som.c) Som.geral.gain.setTargetAtTime(Som.ganho(), Som.c.currentTime, .05);
    if (Som.tocando && fonte !== Som.cfg.fonte) { const k = Som.tocando.k; Som.parar(.3); Som.tocar(k); }
  },
  preparar() {
    try { Object.assign(Som.cfg, JSON.parse(localStorage.getItem('mesa-som')) || {}); } catch { }
    // Navegadores só liberam o som depois de um toque
    document.addEventListener('pointerdown', () => { if (Som.c || Som.chave) Som.ctx(); }, true);
    document.addEventListener('visibilitychange', () => { if (!Som.c) return; if (document.hidden) { Som.tocando?.el?.pause(); Som.c.suspend(); } else { Som.ctx(); Som.tocando?.el?.play().catch(() => { }); } });
    Som.banco('readonly', b => b.getAll()).then(l => { Som.lista = l || []; if (l?.length) Som.mudou(); }, () => { });
  },
  // Chamado a cada desenho da tela: a música acompanha o combate que está aberto, inclusive depois de Desfazer
  seguir(c) {
    const chave = c ? [c.k, c.at, c.op].join() : ''; if (chave === Som.chave) return; Som.chave = chave;
    if (chave) { Som.teste = ''; Som.parar(.2); Som.tocar(c.k); } else if (!Som.teste) Som.parar(1);
  },
  async tocar(k) {
    const vez = Som.vez = (Som.vez || 0) + 1, c = Som.ctx(), g = c.createGain(), t = { k, g }; Som.tocando = t; g.connect(Som.geral);
    const minha = Som.cfg.fonte === 'minhas' && Som.sortear();
    if (minha) {
      try {
        t.url = URL.createObjectURL(minha.arq); t.el = new Audio(t.url); t.el.loop = true; c.createMediaElementSource(t.el).connect(g); g.gain.value = 1; await t.el.play(); return;
      } catch { Som.solta(t); if (vez !== Som.vez) return; avisar(`Não consegui tocar ${minha.nome}. Usando a trilha do aplicativo.`); }
    }
    let b; try { b = await Som.buffer('combate'); } catch { return; }
    if (vez !== Som.vez || Som.tocando !== t) return;
    t.src = c.createBufferSource(); t.src.buffer = b; t.src.loop = true; t.src.loopStart = .25; t.src.loopEnd = .25 + Som.volta; t.src.connect(g); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, c.currentTime + .25); t.src.start(0, .25);
  },
  sortear() { const l = Som.lista.length > 1 ? Som.lista.filter(m => m.id !== Som.ultima) : Som.lista, m = l[Math.floor(Math.random() * l.length)]; Som.ultima = m?.id; return m; },
  solta(t) { try { t.src?.stop(); } catch { } if (t.el) { t.el.pause(); t.el.removeAttribute('src'); } if (t.url) URL.revokeObjectURL(t.url); t.el = t.src = t.url = null; },
  parar(s) { const t = Som.tocando; Som.vez = (Som.vez || 0) + 1; Som.tocando = null; if (!t) return; t.g.gain.cancelScheduledValues(Som.c.currentTime); t.g.gain.setTargetAtTime(0, Som.c.currentTime, s / 4); setTimeout(() => { Som.solta(t); t.g.disconnect(); }, s * 1000 + 150); },
  // Fim do combate: a música some depressa e entra a vinheta
  async fim(r) {
    Som.parar(.4); const n = r === 'em' ? 'empate' : 'vitoria', c = Som.ctx(); let b; try { b = await Som.buffer(n); } catch { return; }
    if (Som.chave) return; const s = c.createBufferSource(); s.buffer = b; s.connect(Som.geral); s.start(c.currentTime + .12);
  },
  testar(k) { Som.parar(.3); Som.teste = k; if (k) Som.tocar(k); }, pararTeste() { if (Som.teste) Som.testar(''); },
  // músicas próprias
  banco(modo, faz) {
    return new Promise((ok, erro) => {
      const p = indexedDB.open('mesa-musicas', 1); p.onupgradeneeded = () => p.result.createObjectStore('musicas', { keyPath: 'id' }); p.onerror = () => erro(p.error);
      p.onsuccess = () => { const tx = p.result.transaction('musicas', modo), q = faz(tx.objectStore('musicas')); tx.oncomplete = () => { p.result.close(); ok(q?.result); }; tx.onerror = tx.onabort = () => { p.result.close(); erro(tx.error); }; };
    });
  },
  async juntar(arqs) {
    let n = 0; navigator.storage?.persist?.().catch(() => { });
    for (const a of arqs) {
      if (a.type && !/^(audio|video)\//.test(a.type)) continue;
      const m = { id: Date.now().toString(36) + n, nome: a.name.replace(/\.[^.]+$/, '').slice(0, 60), arq: new Blob([await a.arrayBuffer()], { type: a.type || 'audio/mpeg' }) };
      try { await Som.banco('readwrite', b => b.put(m)); Som.lista.push(m); n++; } catch { }
    }
    return n;
  },
  tirar(id) { Som.lista = Som.lista.filter(m => m.id !== id); Som.banco('readwrite', b => b.delete(id)).catch(() => { }); },
};
