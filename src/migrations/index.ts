import * as sources from './20261226_030000_sources';
import * as playtests from './20261226_010000_playtests';
import * as migration_20261225_090444_initial from './20261225_090444_initial';

export const migrations = [
  {
    up: migration_20261225_090444_initial.up,
    down: migration_20261225_090444_initial.down,
    name: '20261225_090444_initial'
  },
  { up: playtests.up, down: playtests.down, name: '20261226_010000_playtests' },
  { up: sources.up, down: sources.down, name: '20261226_030000_sources' },
];
