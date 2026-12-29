// Junta em tracker/icones.js só os ícones Lucide que o aplicativo usa. Para incluir outro, acrescente na lista e rode de novo.
// Uso: npm pack lucide-static, extrair, e node gerar-icones.js caminho/package/icons
const fs = require('fs'), path = require('path'), de = process.argv[2];
const LISTA = `arrow-right atom bird bomb check chevron-down chevron-up circle-dashed clipboard-check clock coins corner-up-left crosshair crown
dices dna download equal factory flag flame gavel gift hammer hand handshake hourglass landmark layers lock map-pin maximize menu music
orbit package pencil pickaxe plane-landing play plus puzzle qr-code repeat rocket scale scroll-text shield shield-off skip-forward skull smartphone
square sun sword swords target thumbs-down thumbs-up timer trash-2 trophy undo-2 upload user-round users volume-2 volume-x vote wrench x zap`.split(/\s+/);
if (!de) { console.error('Informe a pasta icons do lucide-static'); process.exit(1); }
const miolo = n => fs.readFileSync(path.join(de, n + '.svg'), 'utf8').replace(/<!--.*?-->/s, '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\s*\n\s*/g, '');
fs.writeFileSync(path.join(__dirname, '../tracker/icones.js'), `// Ícones Lucide (licença ISC, em fontes/LICENCA-lucide.txt). Gerado por ferramentas/gerar-icones.js.\nconst ICONES = {\n${LISTA.map(n => `  '${n}': '${miolo(n)}',`).join('\n')}\n};\n`);
