// Gera dados.js a partir do arquivo de regras. Uso: node gerar-dados.js
const fs = require('fs'), path = require('path');
const md = fs.readFileSync(path.join(__dirname, '..', 'regras-twilight-imperium.md'), 'utf8');

const FAC = [
  ['arborec', 'The Arborec', 'Arborec'], ['letnev', 'The Barony of Letnev', 'Letnev'],
  ['saar', 'The Clan of Saar', 'Saar'], ['muaat', 'The Embers of Muaat', 'Muaat'],
  ['hacan', 'The Emirates of Hacan', 'Hacan'], ['sol', 'The Federation of Sol', 'Sol'],
  ['creuss', 'The Ghosts of Creuss', 'Creuss'], ['l1z1x', 'The L1Z1X Mindnet', 'L1Z1X'],
  ['mentak', 'The Mentak Coalition', 'Mentak'], ['naalu', 'The Naalu Collective', 'Naalu'],
  ['nekro', 'The Nekro Virus', 'Nekro'], ['sardakk', "Sardakk N'orr", "N'orr"],
  ['jolnar', 'The Universities of Jol-Nar', 'Jol-Nar'], ['winnu', 'The Winnu', 'Winnu'],
  ['xxcha', 'The Xxcha Kingdom', 'Xxcha'], ['yin', 'The Yin Brotherhood', 'Yin'],
  ['yssaril', 'The Yssaril Tribes', 'Yssaril'],
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s).replace(/&lt;br&gt;/g, '')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');

function html(bloco) {
  let out = '', nivel = 0;
  for (const l of bloco.split('\n')) {
    const m = l.match(/^(\s*)- (.*)$/);
    const alvo = m ? (m[1].length >= 2 ? 2 : 1) : 0;
    if (!m && !l.trim()) continue;
    while (nivel < alvo) { out += '<ul>'; nivel++; }
    while (nivel > alvo) { out += '</ul>'; nivel--; }
    out += m ? `<li>${inline(m[2])}</li>` : `<p>${inline(l)}</p>`;
  }
  while (nivel-- > 0) out += '</ul>';
  return out;
}

const faccoes = FAC.map(([id, nome, curto]) => {
  const i = md.indexOf(`\n### ${nome}\n`);
  if (i < 0) throw new Error('Facção não encontrada nas regras: ' + nome);
  const ini = i + nome.length + 6;
  return { id, nome, curto, ref: html(md.slice(ini, md.indexOf('\n### ', ini)).trim()) };
});

fs.writeFileSync(path.join(__dirname, 'dados.js'),
  '// Arquivo gerado por gerar-dados.js\nwindow.FACCOES = ' + JSON.stringify(faccoes, null, 1) + ';\n');
console.log(faccoes.length + ' facções geradas');
