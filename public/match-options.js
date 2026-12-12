import {rules,styles} from '../shared/rules.js';

export const mapName=key=>key==='reactor'?'The Reactor':'Twin Spire';
export function matchOptions(url,storage){
  let saved;
  try{saved=JSON.parse(storage?.getItem('twin-spire-match')||'{}');}catch{}
  const map=url.searchParams.get('map')??saved?.map;
  const mode=url.searchParams.get('mode')??saved?.mode;
  const style=saved?.style;
  return {map:map==='reactor'?'reactor':'spire',
    mode:typeof mode==='string'&&Object.hasOwn(rules,mode)?mode:'ctf',
    style:Number.isInteger(style)&&styles[style]?style:0};
}

export function roomOptions(url,{map,mode}){
  url.searchParams.set('map',map);
  url.searchParams.set('mode',mode);
  return url;
}
