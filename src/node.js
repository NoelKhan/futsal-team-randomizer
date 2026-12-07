// Node entry point: loads the browser scripts (each adds itself to
// globalThis.Futsal) and exports the namespace. index.html does not use this.
import './rng.js';
import './players.js';
import './balance.js';
import './squad-io.js';
import './storage.js';
import './match.js';
import './sample.js';

export const Futsal = globalThis.Futsal;
