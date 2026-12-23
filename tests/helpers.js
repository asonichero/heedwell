// Loading the browser scripts in Node for tests: a tiny canvas stand-in (the painters only need putImageData) and globalThis as window.
const path = require('path');
globalThis.window = globalThis;
globalThis.ImageData = class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } };
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData() {}, drawImage() {} }) }) };
const load = f => require(path.join(__dirname, '..', f));
module.exports = { load };
