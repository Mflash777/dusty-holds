// The program plays the same index.html as the browser version. Copy the latest one in before each build.
const { copyFileSync } = require('node:fs');
const { join } = require('node:path');
copyFileSync(join(__dirname, '..', 'index.html'), join(__dirname, 'game.html'));
