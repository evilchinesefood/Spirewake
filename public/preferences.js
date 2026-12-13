// Values are also used to validate stored preferences from previous builds.
export const controls = [
  ['Display'],
  ['quality','Graphics', ['Auto','Fast','High']],
  ['motion','Reduce motion',['Off','On']],
  ['fps','FPS counter',['Off','On']],
  ['Combat HUD'],
  ['size','HUD size',['Small','Normal','Large']],
  ['reticle','Crosshair',['White','Amber','Mint']],
  ['feed','Kill feed',['Off','On']],
  ['Sound & input'],
  ['volume','Master volume',0,100,5],
  ['announcer','Announcer',['Off','Key calls','Full']],
  ['sensitivity','Mouse sensitivity',25,200,5],
  ['stick','Controller sensitivity',25,200,5],
];

export function defaults(reduced) {
  return {quality:'Auto',motion:reduced?'On':'Off',fps:'On',size:'Normal',
    reticle:'White',feed:'On',volume:100,announcer:'Key calls',sensitivity:100,stick:100};
}

export function readSettings(storage,reduced) {
  const values=defaults(reduced);
  try {
    const saved=JSON.parse(storage.getItem('twin-spire-options') || '{}');
    if (storage.getItem('twin-spire-sound')==='off') values.volume=0;
    for (const [key,,options,max,step] of controls) {
      if (options===undefined) continue;
      const value=saved[key];
      if (Array.isArray(options) ? options.includes(value) :
          Number.isInteger(value) && value>=options && value<=max && value%step===0) values[key]=value;
    }
  } catch { /* Restricted storage or a corrupt record leaves safe defaults. */ }
  return values;
}

export function stick(value) {
  const amount=Math.min(1,Math.abs(value||0));
  return amount<.18 ? 0 : Math.sign(value)*((amount-.18)/.82)**1.4;
}
