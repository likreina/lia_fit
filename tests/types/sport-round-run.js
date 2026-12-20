// Compile-only contract tests. An unused @ts-expect-error fails typecheck,
// so the negative examples verify that errors are not silently accepted.
import {initialRoundRun, stepRoundRun, totalRounds} from '../../assets/js/sport-round-run.js';

const rows = [{work: 30, rest: 10, repeat: 2}];
const state = initialRoundRun();
totalRounds(rows);
stepRoundRun(rows, state, 'start', 1000);
// @ts-expect-error the stored duration is a number of seconds, not display text
totalRounds([{work: '00:30'}]);
// @ts-expect-error an unknown control cannot advance the run
stepRoundRun(rows, state, 'finish-everything', 1000);
// @ts-expect-error the clock input is epoch milliseconds, not an ISO date
stepRoundRun(rows, state, 'start', '2026-12-18');
