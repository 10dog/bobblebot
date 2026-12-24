// Runs the computer player's move search off the main thread. bot.js talks to it through thinkAsync().
import { TUNE, Match } from './rules.js';
import { think } from './bot.js';

onmessage = ({ data: { id, match, team, level, tune } }) => {
  Object.assign(TUNE, tune); // the debug sliders change these on the page, not in here
  postMessage({ id, plan: think(Match.from(match), team, level) });
};
