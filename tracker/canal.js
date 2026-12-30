// Liga a tela do tablet ao que está fora dela: o servidor da mesa e o arquivo da partida.
// No aplicativo usa o plugin mesa-servidor. Com "?teste" na URL usa ferramentas/servidor-teste.js.
const Canal = {
  nativo: false, pode: false, links: [], aparelhos: 0, erro: '', ao: {}, plugin: null, porta: 8437,
  codigo() { let c = null; try { c = localStorage.getItem('mesa-codigo'); if (!c) { c = [...crypto.getRandomValues(new Uint8Array(6))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); localStorage.setItem('mesa-codigo', c); } } catch { } return c || (Canal.reserva ||= Math.random().toString(36).slice(2, 8)); },
  async iniciar(ao) {
    Canal.ao = ao; const cap = window.capacitorExports;
    if (cap?.Capacitor.isNativePlatform()) {
      Canal.nativo = Canal.pode = true; Canal.plugin = cap.registerPlugin('MesaServidor');
      Canal.plugin.addListener('pedido', d => ao.pedido(d.texto));
      Canal.plugin.addListener('aparelhos', d => { Canal.aparelhos = d.n; ao.mudou(); });
      const App = cap.registerPlugin('App'); App.addListener('backButton', () => { if (!ao.voltarBotao()) App.minimizeApp(); });
    } else if (new URLSearchParams(location.search).has('teste')) {
      Canal.pode = true; const pede = (c, d) => fetch('/mestre/' + c, { method: 'POST', body: JSON.stringify(d || {}) }).then(r => r.json());
      Canal.plugin = { iniciar: d => pede('iniciar', d), publicar: d => pede('publicar', d), guardar: d => pede('guardar', d), ler: () => pede('ler') };
      const es = new EventSource('/mestre/eventos'); es.addEventListener('pedido', m => ao.pedido(JSON.parse(m.data))); es.addEventListener('aparelhos', m => { Canal.aparelhos = +m.data; ao.mudou(); });
    }
    if (Canal.pode) ao.mudou();
  },
  async abrir() {
    if (!Canal.pode) return;
    try { const codigo = Canal.codigo(), r = await Canal.plugin.iniciar({ porta: Canal.porta, codigo }); Canal.erro = ''; Canal.links = r.enderecos.map(ip => `http://${ip}:${r.porta}/?m=${codigo}`); Canal.links.pronto = true; }
    catch (x) { Canal.erro = x?.message || 'Não foi possível abrir a mesa na rede.'; }
    Canal.ao.mudou();
  },
  voltar() { return Canal.abrir(); },
  publicar(texto) { Canal.plugin?.publicar({ texto }).catch(() => { }); },
  // Uma gravação por vez; se chegarem várias, só a última interessa
  async guardar(texto) {
    if (!Canal.plugin || !Canal.lido) return false; Canal.fila = texto; if (Canal.gravando) return true;
    Canal.gravando = true; let ok = true;
    while (Canal.fila) { const t = Canal.fila; Canal.fila = null; try { await Canal.plugin.guardar({ texto: t }); } catch { ok = false; } }
    Canal.gravando = false; return ok;
  },
  // Nada é gravado no arquivo antes de ele ser lido uma vez, para não perder a partida guardada
  async ler() { try { return (await Canal.plugin.ler()).texto; } catch { return ''; } finally { Canal.lido = true; } },
  compartilharImagem(nome, base64) { return Canal.plugin.compartilhar({ nome, base64 }); },
  compartilhar(nome, texto) { return Canal.plugin.compartilhar({ nome, texto }).catch(x => avisar(x.message)); },
};
