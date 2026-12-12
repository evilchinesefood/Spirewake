import {controls, defaults} from './preferences.js';
import {menuSound,wakeSound} from './audio.js';

const $=id=>document.getElementById(id);
const all=(selector,node=document)=>[...node.querySelectorAll(selector)];
const focusable='button:enabled,input:enabled,a[href]';
const typing=$('typing');

function buildOptions(values,apply) {
  const entries=[];
  function refresh() {
    for (const {row,key,input,output} of entries) {
      if (input) {
        input.value=values[key];
        output.value=values[key]+'%';
      } else {
        for (const button of all('button',row)) {
          const active=button.textContent===values[key];
          button.tabIndex=active?0:-1;
          button.setAttribute('aria-pressed',active);
        }
      }
    }
  }
  function change(key,value) {
    values[key]=value;
    refresh();
    try {
      localStorage.setItem('twin-spire-options',JSON.stringify(values));
      $('saved').textContent='Settings saved';
    } catch { $('saved').textContent='Storage blocked · For this session only'; }
    apply(key);
  }
  for (const [key,label,options,max,step] of controls) {
    const row=document.createElement('div');
    $('options').append(row);
    if (!label) {
      row.className='group';
      row.textContent=key;
      continue;
    }
    row.className='option';
    const title=document.createElement('label');
    title.textContent=label;
    row.append(title);
    if (Array.isArray(options)) {
      const items=document.createElement('div');
      items.className='items';
      items.setAttribute('role','group');
      items.setAttribute('aria-label',label);
      row.append(items);
      for (const val of options) {
        const b=document.createElement('button');
        b.textContent=val;
        b.onclick=()=>change(key,val);
        items.append(b);
      }
      entries.push({row,key});
    } else {
      const input=document.createElement('input'), output=document.createElement('output');
      Object.assign(input,{id:key,type:'range',min:options,max,step});
      title.htmlFor=key;
      output.htmlFor.add(key);
      row.append(input,output);
      input.oninput=()=>change(key,+input.value);
      input.onchange=()=>menuSound('select');
      entries.push({row,key,input,output});
    }
  }
  $('defaults').onclick=()=>{
    Object.assign(values,defaults(matchMedia('(prefers-reduced-motion: reduce)').matches));
    change('quality','Auto');
  };
  refresh();
}

// The on-screen keyboard only opens when a gamepad selects a text field.
function keyboard() {
  let field;
  const output=typing.querySelector('output');
  function type(key) {
    if (key==='OK') {
      field.value=output.value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      typing.close();
    } else if (key==='⌫') {
      output.value=output.value.slice(0,-1);
    } else if (output.value.length<field.maxLength) {
      output.value+=key==='␣'?' ':key;
    }
  }
  for (const key of [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-','␣','⌫','OK']) {
    const button=document.createElement('button');
    button.textContent=key;
    button.onclick=()=>type(key);
    typing.querySelector('div').append(button);
  }
  return {type,edit(input) {
    field=input;
    output.value=input.value;
    typing.querySelector('h3').textContent=input.labels[0].textContent;
    all('button',typing)[37].disabled=input.id==='room';
    typing.showModal();
  }};
}

export function createMenus(values,actions) {
  buildOptions(values,actions.apply);
  const keyboardInput=keyboard();
  let mode='lobby',page='',pad=false,restore=null;
  const screen=()=>$(page||mode);
  const onBoard=()=>$('scores').hidden===false;
  const inGame=()=>mode==='playing'&&!onBoard();
  const feedback=$('lobby-feedback');

  function setActive(element,focus=false) {
    if (!element) return;
    for (const item of all('.current,.pad-focus')) item.classList.remove('current','pad-focus');
    if (element.matches('.action')) element.classList.add('current');
    if (focus) {
      element.focus({preventScroll:true});
      element.scrollIntoView({block:'nearest',inline:'nearest'});
      if (pad) element.classList.add('pad-focus');
    }
  }
  function hints() {
    const lines=pad ? [['D-pad','Navigate'],['A','Select'],['B','Back']] :
      [['↑ ↓','Navigate'],['Enter','Select'],['Esc','Back']];
    if (page==='setup' && pad) lines.push(['Menu','Play']);
    if (page==='settings'||page==='setup') lines[0]=[pad?'D-pad':'↑ ↓  ← →','Adjust'];
    if (mode==='lobby'&&!page) lines.pop();
    $('hints').innerHTML=lines.map(([key,label])=>'<span><kbd>'+key+'</kbd>'+label+'</span>').join('');
  }
  function device(gamepad) {
    if (pad===gamepad) return;
    pad=gamepad;
    document.body.classList.toggle('gamepad',pad);
    if (!pad) for (const item of all('.pad-focus')) item.classList.remove('pad-focus');
    $('alt-key').textContent=pad?'LT':'RMB';
    const [hook,jet]=all('#gear b');
    hook.textContent=pad?'RB':'Q';
    jet.textContent=pad?'LB':'E';
    hints();
  }
  function show(next='',target) {
    page=next;
    if (page) document.body.dataset.page=page;
    else delete document.body.dataset.page;
    for (const el of $('pages').children) el.hidden=el.id!==(page||mode);
    $('profile').hidden=mode!=='lobby'||!!page;
    $('live').hidden=mode!=='pause';
    $('room-info').hidden=mode!=='pause'&&!page;
    document.querySelector('footer button').hidden=mode!=='lobby'||!!page;
    hints();
    $('pages').scrollTop=0;
    if (mode==='playing'||mode==='results') {document.activeElement.blur();return;}
    const first=target||screen().querySelector('nav button:enabled,.items [aria-pressed=true],input,.back');
    setActive(first,true);
  }
  function open(next,from) {
    restore=from;
    show(next,next==='setup'?$('callsign'):next==='settings'?$('settings').querySelector('[aria-pressed=true]'):null);
    menuSound('open');
  }
  function back() {
    menuSound('back');
    if (typing.open) return typing.close();
    if (onBoard()) return actions.closeBoard();
    if (page==='invite-panel'&&mode==='lobby') {
      restore=document.querySelector('button[data-page=setup]');
      return show('setup',$('invite'));
    }
    if (page) {
      if (page==='setup') actions.acceptSetup(true);
      feedback.textContent='';
      return show('',restore);
    }
    if (mode==='pause') actions.resume(pad);
  }
  function copyInvite(button) {
    if (!actions.acceptSetup(false)) return;
    const link=actions.invite();
    const fallback=()=>{
      open('invite-panel',button);
      $('invite-link').value=link;
      $('invite-link').select();
    };
    if (!navigator.clipboard?.writeText) return fallback();
    navigator.clipboard.writeText(link).then(()=>{
      const label=button.querySelector('span');
      label.textContent='Invite copied';
      setTimeout(()=>label.textContent='Copy invite',1800);
    },fallback);
  }
  function targets() {
    if (typing.open) return all('button',typing);
    if (onBoard()) return $('board-back').hidden?[]:[$('board-back')];
    return [...all(focusable,screen()).filter(el=>el.tabIndex!==-1),
      ...all('#profile,footer button').filter(el=>!el.hidden)];
  }
  function move(delta) {
    const items=targets();
    const index=items.indexOf(document.activeElement);
    if (!items.length) return;
    let next=index<0?0:(index+delta+items.length)%items.length;
    if (items[next].disabled) next=(next+Math.sign(delta)+items.length)%items.length;
    setActive(items[next],true);
    menuSound('hover');
  }
  function adjust(delta) {
    const current=document.activeElement;
    if (current.matches('input[type=range]')) {
      if (delta>0) current.stepUp(); else current.stepDown();
      current.dispatchEvent(new Event('input'));
      menuSound('hover');
    } else if (current.closest('.items,.choices')) {
      const buttons=all('button',current.parentNode);
      const next=buttons[(buttons.indexOf(current)+delta+buttons.length)%buttons.length];
      next.click();
      setActive(next,true);
    } else move(delta);
  }

  $('join-form').onsubmit=e=>{e.preventDefault();actions.start(pad);};
  $('join').onclick=$('play').onclick=()=>actions.start(pad);
  $('resume').onclick=()=>actions.resume(pad);
  $('view-scores').onclick=actions.scores;
  $('leave').onclick=actions.leave;
  $('board-back').onclick=back;
  for (const el of all('[data-invite]')) el.onclick=()=>copyInvite(el);
  for (const el of all('button[data-page]')) el.onclick=()=>open(el.dataset.page,el);
  for (const el of all('[data-back]')) el.onclick=back;
  document.addEventListener('pointerdown',()=>{device(false);wakeSound();});
  document.addEventListener('pointermove',e=>{
    if (inGame()) return;
    const item=e.target.closest('nav .action:enabled');
    if (item && !item.classList.contains('current')) {
      device(false);
      setActive(item,true);
    }
  });
  document.addEventListener('pointerover',e=>{
    const el=e.target.closest('button:enabled,a');
    if (!el||el.contains(e.relatedTarget)||inGame()) return;
    if (el.matches('.pair .action')) setActive(el);
    menuSound('hover');
  });
  document.addEventListener('focusin',e=>{
    if (e.target.matches('.action')) setActive(e.target);
  });
  document.addEventListener('click',e=>{
    if (e.target.closest('button:not([data-page],[data-back],#board-back),a')) menuSound('select');
  });
  document.addEventListener('keydown',e=>{
    if (inGame()||e.defaultPrevented) return;
    device(false);
    wakeSound();
    const field=e.target.matches('input:not([type=range])');
    if (e.key==='Escape') {
      e.preventDefault();
      if (!e.repeat) back();
    } else if (['ArrowDown','ArrowUp'].includes(e.key)) {
      e.preventDefault();
      move((e.key==='ArrowDown'?1:-1)*(typing.open?8:1));
    } else if (!field&&['ArrowRight','ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      adjust(e.key==='ArrowRight'?1:-1);
    } else if (e.key==='Enter'&&field&&!typing.open) {
      e.preventDefault();
      if (e.target.id==='invite-link') back();
      else if (!e.repeat) actions.start(false);
    } else if (e.key==='Enter'&&e.target===document.body) {
      e.preventDefault();
      if (!e.repeat) targets()[0]?.click();
    } else if (e.key==='Tab') {
      e.preventDefault();
      move(e.shiftKey?-1:1);
    }
  });
  function command(key) {
    device(true);
    if (key==='cancel') return back();
    if (onBoard() && key==='start') return;
    if (key==='up'||key==='down') return move((key==='up'?-1:1)*(typing.open?8:1));
    if (key==='left'||key==='right') return adjust(key==='left'?-1:1);
    if (typing.open) {
      if (key==='start') return keyboardInput.type('OK');
      if (key==='erase') return keyboardInput.type('⌫');
    } else if (key==='start') {
      if (page==='setup') return actions.start(true);
      if (page) return back();
      if (mode==='pause') return actions.resume(true);
      if (mode==='lobby') return actions.start(true);
    }
    if (key!=='select') return;
    const active=targets().includes(document.activeElement)?document.activeElement:targets()[0];
    if (active?.matches('input:not([type=range],[readonly])')) keyboardInput.edit(active);
    else active?.click();
  }
  return {device,command,show,back,mode(value){
    if (typing.open) typing.close();
    mode=value;
    show();
  }};
}
