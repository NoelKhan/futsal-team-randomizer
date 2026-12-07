#!/usr/bin/env node
// Split a squad file from the command line, with the same engine as the web app.
//   node bin/split.js <squad.csv|json|txt> [--teams N | --size N] [--seed S] [--json]
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

import { Futsal as F } from '../src/node.js';

function parseArgs(argv) {
  const opts = { file: null, teams: 0, teamSize: 0, seed: 'futsal', json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--teams') {
      opts.teams = Number(argv[++i]);
    } else if (a === '--size') {
      opts.teamSize = Number(argv[++i]);
    } else if (a === '--seed') {
      opts.seed = argv[++i];
    } else if (a === '--json') {
      opts.json = true;
    } else if (a === '-h' || a === '--help') {
      opts.help = true;
    } else {
      opts.file = a;
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help || !opts.file) {
  process.stdout.write('usage: node bin/split.js <squad file> [--teams N | --size N] [--seed S] [--json]\n');
  process.exit(opts.help ? 0 : 64);
}

try {
  const squad = F.io.parseAny(readFileSync(opts.file, 'utf8'), basename(opts.file).replace(/\.[^.]+$/, ''));
  const result = F.balance.splitTeams(squad.players, {
    teams: opts.teams,
    teamSize: opts.teamSize,
    seed: opts.seed,
    together: squad.together,
    apart: squad.apart,
  });
  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    const lines = [`${squad.name}: ${squad.players.length} players, seed "${result.seed}"`];
    result.teams.forEach((t, i) => {
      lines.push('', `Team ${i + 1}  total ${t.total}  keepers ${t.keepers}`);
      t.players.forEach((p) => lines.push(`  ${p.name.padEnd(18)} ${String(p.rating).padStart(4)}  ${p.position}`));
    });
    lines.push('', `Gap between strongest and weakest team: ${result.spread}`);
    process.stdout.write(lines.join('\n') + '\n');
  }
} catch (e) {
  process.stderr.write(`error: ${e.message}\n`);
  process.exit(1);
}
