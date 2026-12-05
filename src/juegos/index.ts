import { makeCampo } from './campo';
import { makeJerico } from './jerico';
import { makeTorre } from './torre';
import type { AdventureId, Engine } from './motor';

export function makeEngine(id:AdventureId, seed:number):Engine {
  return id==='campo' ? makeCampo(seed) : id==='jerico' ? makeJerico(seed) : makeTorre(seed);
}
export { adventures, GameShell, LiveView, Ghosts, fmtTime, type AdventureId, type Rival } from './motor';
