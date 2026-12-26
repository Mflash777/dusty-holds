// Achievements: earned in any order, kept for good, and each one adds 2% to everything you are paid.
// `now` reads progress from the game; you have it once that reaches `goal`.
const area = (g, id) => g.gym.areas.findIndex((a) => a.id === id);
const steps = (icon, color, now, text, list) => list.map(([goal, name]) => ({ id: `${icon}-${text(1).split(' ')[0]}-${goal}`.toLowerCase(), name, text: text(goal), goal, now, icon, color }));
const n = (v) => v.toLocaleString('en-US');
const room = (id, name, text) => ({ id: 'room-' + id, name, text, goal: 1, now: (g) => (g.areaLeft[area(g, id)] === 0 ? 1 : 0), icon: 'sparkle', color: 'green' });
const board = (id, name, text) => ({ id: 'board-' + id, name, text, goal: 1, now: (g) => (g.gym.panels.find((p) => p.board === id).holds.every((h) => g.left[h.id] <= 0) ? 1 : 0), icon: 'star', color: 'blue' });
const total = (g) => Object.values(g.levels).reduce((a, b) => a + b, 0);

export const ACHIEVEMENTS = [
  ...steps('hold', 'red', (g) => g.scrubbed, (v) => `Clean ${n(v)} holds`, [[25, 'Dusty hands'], [250, 'Elbow grease'], [1000, 'Chalk eater'], [2500, 'Brush for hire'], [5000, 'Halfway up'], [10000, 'Ten thousand'], [15000, 'A nice even number']]),
  ...steps('route', 'blue', (g) => g.routes, (v) => (v === 1 ? 'Clean 1 whole route' : `Clean ${n(v)} whole routes`), [[1, 'First ascent'], [10, 'Warmed up'], [50, 'Local'], [150, 'Route reader'], [300, 'Head setter'], [450, 'Seen it all']]),
  ...steps('pole', 'teal', (g) => g.topGrade, (v) => `Finish a V${v} route`, [[2, 'Off the ground'], [4, 'Getting serious'], [6, 'Crusher'], [8, 'Strong fingers'], [10, 'Double digits'], [11, 'Eleven'], [12, 'Thin air'], [14, 'The hardest thing here']]),
  ...steps('rhythm', 'yellow', (g) => g.flashes, (v) => `Flash ${v} route${v === 1 ? '' : 's'} (one combo, start to top)`, [[1, 'Flash'], [10, 'On sight'], [50, 'Never fell']]),
  ...steps('rhythm', 'orange', (g) => g.best, (v) => `Reach a ${v}-hold combo`, [[25, 'In the groove'], [75, 'Flow state'], [200, 'Cannot stop'], [500, 'Do not blink']]),
  ...steps('star', 'yellow', (g) => g.golds, (v) => `Find ${v} golden hold${v === 1 ? '' : 's'}`, [[1, 'Shiny'], [10, 'Prospector'], [50, 'Gold rush']]),
  ...steps('silver', 'silver', (g) => g.silvers, (v) => `Find ${v} silver hold${v === 1 ? '' : 's'}`, [[1, 'Second place'], [25, 'Silver lining'], [100, 'Full set of cutlery']]),
  ...steps('gift', 'purple', (g) => g.gear.length, (v) => `Find ${v} lost item${v === 1 ? '' : 's'}`, [[1, 'Finders keepers'], [9, 'Lost and found'], [18, 'Nearly everything'], [20, 'Two to go'], [22, 'Everyone got their stuff back']]),
  ...steps('pay', 'green', (g) => g.earned, (v) => `Earn $${v >= 1e6 ? v / 1e6 + ' million' : n(v)} in total`, [[1000, 'Pocket money'], [100000, 'Paid the rent'], [1e7, 'Chalk tycoon'], [1e8, 'Buy the building']]),
  ...steps('helpers', 'pink', (g) => g.levels.helpers, (v) => `Have ${v} helper${v === 1 ? '' : 's'}`, [[1, 'Extra hands'], [5, 'Shift manager'], [10, 'Full crew']]),
  ...steps('training', 'pink', (g) => g.helped, (v) => `Let helpers clean ${n(v)} holds`, [[500, 'Delegating'], [3000, 'Feet up']]),
  ...steps('bristles', 'red', total, (v) => `Own ${v} upgrade levels`, [[20, 'Kitted out'], [50, 'Gear nerd'], [90, 'Fully loaded']]),
  { id: 'pole-max', name: 'Sky hook', text: 'Extend the brush all the way', goal: 6, now: (g) => g.levels.pole, icon: 'pole', color: 'teal' },
  { id: 'tool-max', name: 'Industrial strength', text: 'Own the vacuum', goal: 3, now: (g) => g.levels.tool, icon: 'tool3', color: 'teal' },
  { id: 'hose-max', name: 'Long arm', text: 'Extend the vacuum to V11', goal: 3, now: (g) => g.levels.hose, icon: 'hose', color: 'teal' },
  { id: 'hose-top', name: 'Nothing out of reach', text: 'Extend the vacuum all the way to V14', goal: 6, now: (g) => g.levels.hose, icon: 'hose', color: 'teal' },
  board('lunar', 'Moonlight', 'Clean the whole moon board'), board('glow', 'Lights on', 'Clean the whole kilter board'),
  room('front', 'Good first impression', 'Clean every hold in the Front Room'), room('kids', 'Nap time', 'Clean every hold in the Kids\' Room'), room('training', 'Rest day', 'Clean every hold in the Training Room'),
  room('mid', 'Rolling stone', 'Clean every hold in the Boulder Hall'), room('loft', 'Top floor', 'Clean every hold in The Loft'), room('night', 'Night shift', 'Clean every hold in the Night Room'),
  room('garden', 'Green fingers', 'Clean every hold in The Greenhouse'), room('great', 'Greatness', 'Clean every hold in The Great Hall'), room('pit', 'Rock bottom', 'Clean every hold in The Pit'), room('cave', 'Spelunker', 'Clean every hold in The Cave'), room('tower', 'King of the castle', 'Clean every hold in The Tower'),
  { id: 'escape', name: 'Home for the holidays', text: 'Find the key and get out of the gym', goal: 1, now: (g) => g.free, icon: 'door', color: 'orange' },
  { id: 'season-2', name: 'Back for more', text: 'Start a second season', goal: 2, now: (g) => g.season, icon: 'sparkle', color: 'orange' },
];
