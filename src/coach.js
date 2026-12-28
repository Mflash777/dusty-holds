// How to play: a practice gym where each thing is pointed at, then tried. Nothing in it is saved.
// at: what gets the spotlight. read: nothing to do but read it and press Enter.
const read = (title, at, text) => ({ title, at, text, read: true, done: (g, now) => now.next });
const doIt = (title, at, text, done) => ({ title, at, text, done });
const back = (at, key) => doIt('Back to the gym', at, `Press ${key} again, or click the lit button`, (g, now) => now.mode === 'play');

export const PRACTICE = [
  doIt('Walk around', null, 'Walk with W A S D. Look with the mouse', (g, now) => now.walked >= 3),
  read('Holds left', '#count', 'Every hold still covered in chalk, in the whole gym and in this room'),
  doIt('Brush a hold', '#dot', 'Walk to a wall, put the dot on a white hold and hold the click', (g) => g.scrubbed >= 1),
  read('Your job', '#job', 'A small goal that pays you when you finish it'),
  doIt('Keep brushing', '#dot', 'Clean 10 holds', (g) => g.scrubbed >= 10),
  read('Your chalk bag', '#wallet', 'The chalk you brush off goes in this bag. Sell it for money'),
  doIt('Sell it', '#guide', 'Follow this marker to the front desk', (g) => g.sales >= 1),
  doIt('Upgrades', '#kit', 'Press Q to open the upgrade wall', (g, now) => now.mode === 'shop'),
  doIt('Buy one', '#list [data-id="bristles"]', 'Click Stiffer bristles. This practice money is on us', (g) => g.levels.bristles >= 1),
  read('The map', '#map', 'The rooms you have open, and what comes next'),
  back('#closeshop', 'Q'),
  doIt('Achievements', '#kit', 'Press T', (g, now) => now.mode === 'trophies'),
  back('#closetrophies', 'T'),
  doIt('Music', '#kit', 'Press M', (g, now) => now.mode === 'music'),
  back('#closemusic', 'M'),
  doIt('Auto scrub', '#auto', 'Press F and the brush scrubs by itself', (g, now) => now.auto),
  doIt('Pause and settings', '#kit', 'Press Esc', (g, now) => now.mode === 'pause'),
  read('Settings', '#opts', 'Sound, music, mouse speed and graphics. That is everything!'),
];
