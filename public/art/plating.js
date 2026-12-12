import {DoubleSide} from 'three';
import {casing} from './foundry.js';

// The same hatch artwork repeats across both versions of the deck.
export function plating() {
  const deck=casing('hatch').clone();
  deck.vertexColors=true;
  deck.side=DoubleSide;
  deck.roughness=.7;
  deck.metalness=.61;
  return deck;
}
