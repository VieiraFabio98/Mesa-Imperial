// Dados fixos e regras do jogo base. Sem acesso à tela.
const CORES = [['vermelho', '#ef5350'], ['azul', '#4da3ff'], ['amarelo', '#f5c842'], ['verde', '#4fcb7d'], ['roxo', '#b07cf0'], ['preto', '#aab4c4']];

const CARTAS = {
  1: { n: 'Liderança', cor: '#e5484d', pri: ['Ganha 3 fichas de comando', 'Pode gastar influência: +1 ficha a cada 3'], sec: 'Gastar influência: 1 ficha a cada 3', custo: 'Não gasta ficha' },
  2: { n: 'Diplomacia', cor: '#f08c3a', pri: ['Escolhe um sistema com planeta seu (não Mecatol Rex)', 'Os outros colocam uma ficha de comando ali', 'Desvira seus planetas nesse sistema'], sec: 'Desvirar até 2 planetas', custo: '1 ficha de Estratégia' },
  3: { n: 'Política', cor: '#f0c23a', pri: ['Escolhe o novo porta-voz', 'Compra 2 cartas de ação', 'Olha 2 agendas e devolve ao topo ou ao fundo'], sec: 'Comprar 2 cartas de ação', custo: '1 ficha de Estratégia' },
  4: { n: 'Construção', cor: '#4fbf67', pri: ['Coloca 1 PDS ou 1 doca espacial', 'Coloca mais 1 PDS'], sec: 'Colocar 1 PDS ou 1 doca', custo: '1 ficha de Estratégia, posta no sistema' },
  5: { n: 'Comércio', cor: '#2fc4a7', pri: ['Ganha 3 bens de comércio', 'Repõe suas mercadorias', 'Escolhe quem repõe de graça'], sec: 'Repor mercadorias', custo: '1 ficha de Estratégia' },
  6: { n: 'Guerra', cor: '#3fa9e0', pri: ['Traz 1 ficha sua do mapa para a folha', 'Redistribui as fichas de comando'], sec: 'Produzir em 1 doca do sistema natal', custo: '1 ficha de Estratégia' },
  7: { n: 'Tecnologia', cor: '#5b7cf0', pri: ['Pesquisa 1 tecnologia', 'Pode gastar 6 recursos e pesquisar outra'], sec: 'Pesquisar 1 tecnologia', custo: '1 ficha de Estratégia + 4 recursos' },
  8: { n: 'Imperial', cor: '#a566e8', pri: ['Pode pontuar 1 objetivo público', 'Se controla Mecatol Rex: +1 PV', 'Se não controla: compra 1 objetivo secreto'], sec: 'Comprar 1 objetivo secreto', custo: '1 ficha de Estratégia' },
};

const OBJETIVOS = [
  [1, 'Corner the Market', '4 planetas com o mesmo traço'], [1, 'Develop Weaponry', '2 melhorias de unidade'],
  [1, 'Diversify Research', '2 tecnologias em cada uma de 2 cores'], [1, 'Erect a Monument', 'Gastar 8 recursos'],
  [1, 'Expand Borders', '6 planetas fora de sistemas natais'], [1, 'Found Research Outposts', '3 planetas com especialidade tecnológica'],
  [1, 'Intimidate Council', 'Naves em 2 sistemas adjacentes a Mecatol Rex'], [1, 'Lead from the Front', 'Gastar 3 fichas de Tática ou Estratégia'],
  [1, 'Negotiate Trade Routes', 'Gastar 5 bens de comércio'], [1, 'Sway the Council', 'Gastar 8 de influência'],
  [2, 'Centralize Galactic Trade', 'Gastar 10 bens de comércio'], [2, 'Conquer the Weak', '1 planeta no sistema natal de outro jogador'],
  [2, 'Form Galactic Brain Trust', '5 planetas com especialidade tecnológica'], [2, 'Found a Golden Age', 'Gastar 16 recursos'],
  [2, 'Galvanize the People', 'Gastar 6 fichas de Tática ou Estratégia'], [2, 'Manipulate Galactic Law', 'Gastar 16 de influência'],
  [2, 'Master the Sciences', '2 tecnologias em cada uma das 4 cores'], [2, 'Revolutionize Warfare', '3 melhorias de unidade'],
  [2, 'Subdue the Galaxy', '11 planetas fora de sistemas natais'], [2, 'Unify the Colonies', '6 planetas com o mesmo traço'],
].map(([pts, n, req]) => ({ pts, n, req }));

// Tipo: L = lei, D = diretriz. Voto: fa = a favor/contra, jo = jogador, pl = planeta, ou = outro alvo.
const AGENDAS = [
  'Anti-Intellectual Revolution|L|fa', 'Archived Secret|D|jo', 'Arms Reduction|D|fa', 'Classified Document Leaks|L|ou',
  'Colonial Redistribution|D|pl', 'Committee Formation|L|jo', 'Compensated Disarmament|D|pl', 'Conventions of War|L|fa',
  'Core Mining|L|pl', 'Demilitarized Zone|L|pl', 'Economic Equality|D|fa', 'Enforced Travel Ban|L|fa', 'Executive Sanctions|L|fa',
  'Fleet Regulations|L|fa', 'Holy Planet of Ixth|L|pl', 'Homeland Defense Act|L|fa', 'Imperial Arbiter|L|jo', 'Incentive Program|D|fa',
  'Ixthian Artifact|D|fa', 'Judicial Abolishment|D|ou', 'Minister of Commerce|L|jo', 'Minister of Exploration|L|jo',
  'Minister of Industry|L|jo', 'Minister of Peace|L|jo', 'Minister of Policy|L|jo', 'Minister of Sciences|L|jo', 'Minister of War|L|jo',
  'Miscount Disclosed|D|ou', 'Mutiny|D|fa', 'New Constitution|D|fa', 'Prophecy of Ixth|L|jo', 'Public Execution|D|jo',
  'Publicize Weapon Schematics|L|fa', 'Regulated Conscription|L|fa', 'Representative Government|L|fa', 'Research Team: Biotic|L|pl',
  'Research Team: Cybernetic|L|pl', 'Research Team: Propulsion|L|pl', 'Research Team: Warfare|L|pl', 'Seed of an Empire|D|fa',
  'Senate Sanctuary|L|pl', 'Shard of the Throne|L|jo', 'Shared Research|L|fa', 'Swords to Plowshares|D|fa', 'Terraforming Initiative|L|pl',
  'The Crown of Emphidia|L|jo', 'The Crown of Thalnos|L|jo', 'Unconventional Measures|D|fa', 'Wormhole Reconstruction|L|fa', 'Wormhole Research|D|fa',
].map(s => { const [n, tipo, voto] = s.split('|'); return { n, tipo, voto }; });

// Etapas: nome curto, explicação (fica atrás do ?) e ícone
const PASSOS_TAT = [['Ativar', 'Não pode ter ficha de comando sua no sistema. Se ele já é seu, ou está vazio, toque em Ninguém.', 'orbit'], ['Mover', 'Depois do movimento, quem tem Space Cannon ao alcance pode atirar.', 'rocket'], ['Combate', 'Se dois jogadores têm naves no sistema, o combate é obrigatório.', 'swords'], ['Invadir', 'Escreva o planeta e toque em quem o defende. Se ninguém defende, ele é seu. Repita para cada planeta.', 'flag'], ['Produzir', 'Usa Production das unidades no sistema ativo.', 'factory']];
// O mesmo, em poucas palavras, para quem só acompanha a ação tática
const SO_TATICA = ['ponha 1 ficha de comando sua no sistema', 'leve naves para lá', 'se há naves de dois jogadores, lutem', 'desça as forças terrestres nos planetas', 'use as docas do sistema'];
const SUB_ESP = [
  ['Barragem', 'Destróieres e afins atiram nos caças. Só na primeira rodada.', 'zap'],
  ['Recuar?', 'O defensor decide primeiro. Se ele anunciar retirada, o atacante não pode.', 'flag'],
  ['Dados', 'O atacante faz todas as rolagens antes do defensor.', 'dices'],
  ['Acertos', 'Cada um escolhe suas perdas e pode usar Sustain Damage.', 'flame'],
  ['Retirada', 'Quem anunciou vai para um sistema adjacente válido.', 'corner-up-left'],
];
const SUB_TER = [
  ['Bombardeio', 'Naves com Bombardment atiram nas forças do planeta.', 'bomb'],
  ['Desembarque', 'O atacante escolhe quantas forças terrestres descem.', 'plane-landing'],
  ['Canhão', 'PDS do planeta atiram nas forças que desceram.', 'crosshair'],
  ['Dados', 'Um dado por força terrestre, simultâneo.', 'dices'],
  ['Acertos', 'Cada um remove suas perdas. Não há retirada.', 'flame'],
];
const PASSOS_STATUS = [
  ['Pontuar', 'Até 1 público e 1 secreto por jogador, em ordem de iniciativa.', 'trophy'],
  ['Revelar objetivo', 'O porta-voz revela o próximo. O estágio II só vem depois de todo o estágio I.', 'target', 'Objetivo', 'Novo objetivo'],
  ['Comprem 1 carta de ação', 'Em ordem de iniciativa. Limite de 7 na mão.', 'zap', 'Carta', 'Carta +1'],
  ['Retirem as fichas do mapa', 'Todas as fichas de comando do mapa voltam aos reforços.', 'map-pin', 'Mapa', 'Limpar o mapa'],
  ['Ganhem 2 fichas', 'Cada jogador ganha 2 e reorganiza Tática, Frota e Estratégia.', 'plus', 'Fichas', 'Fichas +2'],
  ['Desvirem as cartas', 'Desvire planetas, tecnologias e demais cartas exauridas.', 'sun', 'Desvirar'],
  ['Reparem as unidades', 'Todas as unidades danificadas voltam ao normal.', 'wrench', 'Reparar'],
  ['Devolvam as estratégias', 'As cartas de estratégia voltam para a mesa.', 'layers', 'Devolver', 'Devolver cartas'],
];
const COMPONENTES = ['Carta de ação', 'Tecnologia', 'Habilidade de facção', 'Nota promissória', 'Nau capitânia'];
const REACOES = ['Carta de ação', 'Canhão espacial', 'Tecnologia', 'Habilidade de facção', 'Nota promissória', 'Negociação'];

/* O que a mesa pode ligar em Opções. Com tudo desligado, o aplicativo só acompanha a rodada:
   quem joga, o que está fazendo e quantos pontos tem. Cada chave ligada acrescenta as perguntas dela. */
const OPCOES = [
  ['combate', 'swords', 'Combate', 'Quem luta, quem venceu e música'],
  ['etapas', 'rocket', 'Etapas', 'Cada passo do turno e do fim da rodada'],
  ['secund', 'layers', 'Secundárias', 'Pergunta a cada um se usa'],
  ['contas', 'coins', 'Fichas e bens', 'Contadores de cada jogador'],
  ['objs', 'target', 'Objetivos', 'Quais saíram e quem pontuou'],
  ['votos', 'vote', 'Votação', 'Agendas, votos e leis'],
  ['reacoes', 'hand', 'Reações', 'Cartas fora da vez e trocas'],
];

const Jogo = {
  novo() {
    return { v: 1, op: {}, fase: 'preparo', rodada: 1, meta: 10, jog: [], orador: 0, bens: {}, custodios: false, vez: null, zero: null, ato: null, reacao: null, st: null, ag: null, objs: [], leis: [], log: [], vencedor: null, desde: Date.now() };
  },
  p: (S, id) => S.jog.find(p => p.id === id),
  vivos: S => S.jog.filter(p => !p.fora),
  duas: S => S.jog.length <= 4,
  // Sentido horário a partir de um jogador (exclusive ou inclusive)
  horario(S, id, incluir) {
    const i = S.jog.findIndex(p => p.id === id), n = S.jog.length, r = [];
    for (let k = incluir ? 0 : 1; k < n + (incluir ? 0 : 1); k++) { const p = S.jog[(i + k) % n]; if (!p.fora && (incluir || p.id !== id)) r.push(p); }
    return r;
  },
  inic: (S, p) => S.zero === p.id ? 0 : p.cartas.length ? Math.min(...p.cartas.map(c => c.n)) : 99,
  ordem(S) { return Jogo.vivos(S).slice().sort((a, b) => Jogo.inic(S, a) - Jogo.inic(S, b)); },
  // Lista de escolhas da fase de estratégia; duas voltas com 3 ou 4 jogadores
  filaEscolha(S) { const v = Jogo.horario(S, S.orador, true); return Jogo.duas(S) ? [...v, ...v] : v; },
  quemEscolhe(S) { const q = Jogo.filaEscolha(S), feitas = S.jog.reduce((t, p) => t + (p.fora ? 0 : p.cartas.length), 0); return q[feitas] || null; },
  livres(S) { const u = S.jog.flatMap(p => p.cartas.map(c => c.n)); return Object.keys(CARTAS).map(Number).filter(n => !u.includes(n)); },
  podePassar: p => p.cartas.length > 0 && p.cartas.every(c => c.usada),
  proximo(S) {
    const o = Jogo.ordem(S), i = o.findIndex(p => p.id === S.vez);
    for (let k = 1; k <= o.length; k++) { const p = o[(i + k) % o.length]; if (!p.passou) return p; }
    return null;
  },
  quemSecundaria(S) { return S.op?.secund && S.ato?.resp ? Jogo.horario(S, S.vez).find(p => S.ato.resp[p.id] === undefined) || null : null; },
  // Etapas da fase de status que o aplicativo acompanha; a última lembra tudo o que ele não pergunta
  passosStatus(S) {
    const { objs, contas, etapas } = S.op || {}, r = objs ? [0, 1] : [0];
    return etapas ? [...r, 2, 3, 4, 5, 6, 7] : contas ? [...r, 4, 7] : objs ? [...r, 7] : r;
  },
  // Quantos objetivos públicos já deveriam estar na mesa: dois no começo e um por rodada
  quantosObjs: S => Math.min(10, 1 + S.rodada + (S.fase === 'agenda' || (S.fase === 'status' && S.st.passo > 1) ? 1 : 0)),
  filaVoto: S => Jogo.horario(S, S.orador).concat(Jogo.p(S, S.orador)),
  apuracao(S) {
    const t = {};
    for (const v of S.ag.votos) if (v.q > 0) t[v.op] = (t[v.op] || 0) + v.q;
    return Object.entries(t).sort((a, b) => b[1] - a[1]);
  },
  // Quem está decidindo agora. É o que a tela destaca.
  foco(S) {
    if (S.vencedor !== null) return S.vencedor;
    if (S.reacao) return S.reacao.id;
    if (S.luta) return S.luta.at;
    if (S.fase === 'estrategia') { const p = Jogo.quemEscolhe(S); return p ? p.id : S.orador; }
    if (S.fase === 'acao') {
      if (S.ato && S.ato.tipo === 'est' && S.ato.passo === 'sec') { const p = Jogo.quemSecundaria(S); if (p) return p.id; }
      return S.vez;
    }
    if (S.fase === 'status') return S.st.passo === 0 ? (S.op?.objs ? (Jogo.ordem(S)[S.st.i] || {}).id : null) : S.st.passo === 1 ? S.orador : null;
    if (S.fase === 'agenda') return S.op?.votos && S.ag.passo === 'voto' ? Jogo.filaVoto(S)[S.ag.votos.length].id : S.orador;
    return null;
  },
};
if (typeof module !== 'undefined') module.exports = { Jogo, OPCOES, CARTAS, OBJETIVOS, AGENDAS };
