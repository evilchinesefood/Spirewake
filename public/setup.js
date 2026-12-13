import {rules,styles,DIFFICULTIES} from '../shared/rules.js';
import {mapName} from './match-options.js';

const $=id=>document.getElementById(id);
const difficultyHints={
  easy:'Bots react slowly and miss more often.',
  normal:'Bots react faster and track moving targets better.',
  hard:'Bots react quickly, even at long range.',
};

export function setupMenu(initial,onChange) {
  let current;
  const choices=[];
  function addChoice(key,value,label,image) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset[key]=value;
    if (image) {
      const img=document.createElement('img');
      img.alt='';
      img.src='art/baked/'+image+'.webp';
      button.append(img);
    }
    const title=document.createElement('span');
    title.textContent=label;
    button.append(title);
    button.onclick=()=>{
      if (current[key]===value) return;
      set({...current,[key]:value});
      onChange({...current});
    };
    $(key+'-choices').append(button);
    choices.push({button,key,value});
  }
  styles.forEach((name,i)=>addChoice('style',i,name,'pilot'+i));
  for (const id of ['spire','reactor']) addChoice('map',id,mapName(id),'map-'+id);
  for (const [id,rule] of Object.entries(rules)) addChoice('mode',id,rule.name);
  for (const [id,label] of Object.entries(DIFFICULTIES)) addChoice('difficulty',id,label);

  function set({map,mode,style,difficulty}) {
    if (current && current.map===map && current.mode===mode && current.style===style && current.difficulty===difficulty) return;
    current={map,mode,style,difficulty};
    for (const {button,key,value} of choices) {
      const active=current[key]===value;
      button.tabIndex=active?0:-1;
      button.setAttribute('aria-pressed',active);
    }
    const arena=mapName(map);
    const [first,last]=arena.split(' ');
    const {name,limit,seconds}=rules[mode];
    const format=mode==='dm'?'8 players':'4v4';
    const target=mode==='ctf'?'captures':'frags';
    $('mode-info').textContent=format+' · '+limit+' '+target+' · '+seconds/60+' min · Bots fill empty slots';
    $('difficulty-info').textContent=difficultyHints[difficulty];
    $('lobby-difficulty').textContent=$('pause-difficulty').textContent=DIFFICULTIES[difficulty]+' bots';
    document.body.dataset.arena=map;
    document.title=arena+' • '+name+' • Unreal Quake 2026';
    $('world').setAttribute('aria-label',arena+' arena');
    $('arena-title').setAttribute('aria-label',arena);
    $('arena-first').textContent=first;
    $('arena-last').textContent=last;
    $('lobby-format').textContent=format;
    $('lobby-mode').textContent=name;
    $('profile-image').src='art/baked/pilot'+style+'.webp';
    $('profile-style').textContent=styles[style];
    $('pause-map').textContent=arena;
    $('pause-mode').textContent=name;
    $('pause-style').textContent=styles[style];
  }
  set(initial);
  return {set};
}
