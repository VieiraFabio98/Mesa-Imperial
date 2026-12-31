// Junta em tracker/icones.js só os ícones Lucide que o aplicativo usa. Para incluir outro, acrescente na lista e rode de novo.
// Uso: npm pack lucide-static, extrair, e node gerar-icones.js caminho/package/icons
const fs = require('fs'), path = require('path'), de = process.argv[2];
const LISTA = `arrow-right atom bird bomb check chevron-down chevron-up circle-dashed clipboard-check clock coins corner-up-left crosshair crown
dices dna download equal factory flag flame gavel gift hammer hand handshake hourglass landmark layers lock map-pin maximize menu music
orbit package pencil pickaxe plane-landing play plus puzzle qr-code repeat rocket scale scroll-text shield shield-off skip-forward skull smartphone
square sun sword swords target thumbs-down thumbs-up timer trash-2 trophy undo-2 upload user-round users volume-2 volume-x vote wrench x zap`.split(/\s+/);
if (!de) { console.error('Informe a pasta icons do lucide-static'); process.exit(1); }
// Desenhados para este aplicativo, no mesmo traço
const NOSSOS = { frota: '<path d="m12 3 3 6H9z" /><path d="m5.5 13 3 6h-6z" /><path d="m18.5 13 3 6h-6z" />' };
NOSSOS.opcoes = '<path d="M4 7h8" /><path d="M18 7h2" /><path d="M4 17h2" /><path d="M12 17h8" /><circle cx="15" cy="7" r="3" /><circle cx="9" cy="17" r="3" />';
const miolo = n => fs.readFileSync(path.join(de, n + '.svg'), 'utf8').replace(/<!--.*?-->/s, '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\s*\n\s*/g, '');
fs.writeFileSync(path.join(__dirname, '../tracker/icones.js'), `// Ícones Lucide (licença ISC, em fontes/LICENCA-lucide.txt). Gerado por ferramentas/gerar-icones.js.\nconst ICONES = {\n${LISTA.map(n => `  '${n}': '${miolo(n)}',`).concat(Object.entries(NOSSOS).map(([n, d]) => `  '${n}': '${d}',`)).join('\n')}\n};\n`);
