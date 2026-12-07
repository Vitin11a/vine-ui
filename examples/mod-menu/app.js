(() => {
  'use strict';
    var PAGES = [
    { id: 'home', name: 'Home', icon: 0xf015 },
    { id: 'aim', name: 'Combat', icon: 0xf05b },
    { id: 'vis', name: 'ESP', icon: 0xf06e },
    { id: 'world', name: 'Farm', icon: 0xf0ac },
    { id: 'misc', name: 'Misc', icon: 0xf013 },
    { id: 'hud', name: 'Performance', icon: 0xf390 },
    { id: 'configs', name: 'Config', icon: 0xf0c7, more: true }
  ];
  var PAGE_NAME = {
  "home": "Home",
  "aim": "Combat",
  "vis": "ESP",
  "world": "Farm",
  "misc": "Misc",
  "hud": "Performance",
  "configs": "Config"
};

  var GROUPS = {
  "aim": [
    [
      "Defense",
      [
        "reaction",
        "npc_godmode",
        "player_godmode",
        "player_god20"
      ]
    ],
    [
      "Attack",
      [
        "npc_hitkill",
        "player_hitkill",
        "player_reach",
        "npc_reach"
      ]
    ],
    [
      "Utility",
      [
        "pvp_observe",
        "fast_roll"
      ]
    ]
  ],
  "misc": [
    [
      "Movement",
      [
        "noclip",
        "run_attack",
        "always_run"
      ]
    ],
    [
      "Resources",
      [
        "energy",
        "backpack",
        "armor",
        "fast_eat",
        "rage"
      ]
    ],
    [
      "Performance",
      [
        "fps",
        "high_fps",
        "low_graphics",
        "pvp_boost",
        "fast_ui"
      ]
    ]
  ],
  "vis": [
    [
      "ESP",
      [
        "esp"
      ]
    ]
  ],
  "world": [
    [
      "Farm",
      [
        "auto_quest",
        "auto_loot",
        "auto_spawn"
      ]
    ]
  ]
};
  var LABELS = {
  "auto_quest": "AutoQuest",
  "auto_loot": "AutoLoot",
  "auto_spawn": "AutoFarm",
  "reaction": "NoStun",
  "npc_godmode": "God Mode (NPC)",
  "player_godmode": "God Mode (PvP)",
  "player_god20": "HP Lock (20%)",
  "npc_hitkill": "HitKill (NPC)",
  "player_hitkill": "HitKill (PvP)",
  "pvp_observe": "Damage Monitor",
  "player_reach": "Reach (PvP)",
  "npc_reach": "Reach (NPC)",
  "fast_roll": "No Roll Delay",
  "energy": "Infinite Energy",
  "backpack": "Infinite Backpack",
  "noclip": "NoClip",
  "run_attack": "Run & Attack",
  "always_run": "AutoRun",
  "armor": "Infinite Armor",
  "fast_eat": "Fast Eat",
  "rage": "Infinite Rage",
  "esp": "ESP",
  "fps": "Show FPS",
  "high_fps": "Unlock FPS",
  "low_graphics": "Low Graphics",
  "pvp_boost": "FPS Boost",
  "fast_ui": "Fast UI"
};
  var SCOPE = {
  "auto_quest": "Quests with verified tags",
  "auto_loot": "Loot NPCs and gather items",
  "auto_spawn": "Spawns NPCs and collects loot automatically",
  "reaction": "Prevents stun when taking damage",
  "npc_godmode": "Immunity to NPC attacks",
  "player_godmode": "Immunity to player attacks",
  "player_god20": "Locks health at 20%",
  "npc_hitkill": "Lethal damage to NPCs",
  "player_hitkill": "Lethal damage to players",
  "pvp_observe": "Reads remote damage values without changing them",
  "player_reach": "Hit range against players",
  "npc_reach": "Hit range against NPCs",
  "fast_roll": "Removes the delay between rolls",
  "energy": "Prevents energy drain",
  "backpack": "Local inventory capacity",
  "noclip": "Pass through solid objects",
  "run_attack": "Attack while running",
  "always_run": "Always run",
  "armor": "Armor durability",
  "fast_eat": "Consume items instantly",
  "rage": "Unlimited rage",
  "esp": "Actor bounding boxes and health",
  "fps": "Frame rate counter",
  "high_fps": "Frame rate limit",
  "low_graphics": "Minimum graphics quality",
  "pvp_boost": "Rendering priority",
  "fast_ui": "Disables interface animations"
};
  var BOOST = ['Balanced', 'Performance', 'Potato / Ultra Low', 'Ultra / Smooth'];
  var BOOST_KEYS = ['pvp_balanced', 'pvp_performance', 'pvp_potato', 'pvp_ultra'];
  var PRESETS = [
    { name: 'PvP', detail: "One-hit kills, attack range, and target monitoring in one profile.", color: '#3962e7', tags: ['7 modules', '1 tap'],
      keys: ['player_hitkill', 'player_reach', 'npc_reach', 'reaction', 'pvp_observe', 'player_godmode', 'esp'] },
    { name: 'Farm', detail: "Questing, gathering, and spawning with protection from NPCs.", color: '#d7384e', tags: ['6 modules', '1 tap'],
      keys: ['auto_quest', 'auto_loot', 'auto_spawn', 'npc_hitkill', 'npc_godmode', 'fast_ui'] },
    { name: 'Optimizer', detail: "Frame rate, rendering, and memory settings for emulators.", color: '#289977', tags: ['5 modules', '1 tap'],
      keys: ['fps', 'high_fps', 'low_graphics', 'pvp_boost', 'fast_ui'] }
  ];
  const $ = id => document.getElementById(id);
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const storage = {
    get(key, fallback) { try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session remains usable. */ } }
  };
  const root = document.documentElement, canvas = $('canvas'), content = $('content'), popup = $('popup');
  const smoothScrollers=new Map(),reducedScroll=matchMedia('(prefers-reduced-motion:reduce)');
  function cancelSmoothScroll(node){const motion=smoothScrollers.get(node);if(motion?.frame){cancelAnimationFrame(motion.frame);motion.frame=0;motion.last=0;}}
  const nativeNpcPicker=globalThis.CSS?.supports?.('appearance','base-select')===true;
  const nativeHost = window.Nova.__preview !== true && typeof window.Nova.resize === 'function';
  const logoMotion=matchMedia('(prefers-reduced-motion:reduce)');
  function syncLogoMotion(){document.querySelectorAll('.mod-mark').forEach(mark=>{if(document.hidden||logoMotion.matches||mark.closest('[hidden]'))mark.pauseAnimations?.();else mark.unpauseAnimations?.();});}
  logoMotion.addEventListener('change',syncLogoMotion);document.addEventListener('visibilitychange',syncLogoMotion);
  syncLogoMotion();
  root.dataset.host=nativeHost?'android':'browser';
  if(nativeHost)root.style.zoom='1';
  const state = JSON.parse(window.Nova.state());
  const fps=()=>Number.isFinite(state.game_fps_avg)&&state.game_fps_avg>0?Math.round(state.game_fps_avg):'—';
  const modules = new Map();
  const included = new Map(state.modules.map(item => [item.key, item]));
  const catalogue = Object.entries(GROUPS).flatMap(([section, groups]) => groups.flatMap(([groupName, keys]) => keys.map(key => {
    const item = included.get(key);
    const m = { key, section, group:groupName, label:LABELS[key], scope:SCOPE[key], available:item?.available === true, on:!!(item?.requested || item?.value), reason:item?.error || '' };
    modules.set(key, m); return m;
  })));
  const list = value => Array.isArray(value) ? value : [];
  const keys = value => [...new Set(list(value).filter(key => modules.has(key)))];
  const favorites = new Set(keys(storage.get('nova-favorites', [])));
  const uid = () => (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
  const configs = list(storage.get('nova-configs', [])).filter(c => c && typeof c.name === 'string' && c.name.trim() && Array.isArray(c.keys)).map(c => ({id:uid(), name:c.name, keys:keys(c.keys)}));
  const saveConfigs = () => storage.set('nova-configs', configs.map(({name,keys})=>({name,keys})));
  const active = () => catalogue.filter(m=>m.on);
  const normalize = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
  const unavailable = m => m.reason || 'This module is unavailable in the preview.';
  const moduleCount = (count, label = 'module') => count + ' ' + label + (count === 1 ? '' : 's');
  const icons = {"home":"house","aim":"solid-hand-fist","vis":"solid-eye","world":"solid-leaf","misc":"solid-cubes","hud":"gauge","configs":"solid-gear","active":"zap","favorites":"star","search":"search","min":"minus","theme":"moon","sun":"sun","more":"ellipsis","close":"x","back":"arrow-left","next":"chevron-right","copy":"copy","edit":"pencil","trash":"trash-2","settings":"sliders-horizontal","reset":"rotate-ccw","collapse":"chevrons-left","refresh":"refresh-cw"};
  icons.shirt='solid-shirt';icons.star=icons.favorites;icons.eye=icons.vis;
  function el(tag,cls,text) {const value=document.createElement(tag); if(cls)value.className=cls; if(text!==undefined)value.textContent=text; return value;}
  function append(parent,...children) {parent.append(...children); return parent;}
  function icon(name) {
    const node=el('span','icon');node.setAttribute('aria-hidden','true');
    const id=icons[name]||icons.configs;
    const solid=id.startsWith('solid-');
    node.innerHTML='<svg viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="'+(solid?'none':'currentColor')+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#mod-icon-'+id+'" width="24" height="24"></use></svg>';
    return node;
  }
  function btn(act,title,cls='icon-btn',glyph=null,label='') {
    const b=el('button',cls); b.type='button'; b.dataset.act=act;b.title=title;b.setAttribute('aria-label',title);
    if(glyph)b.append(icon(glyph)); if(label)b.append(el('span','',label));return b;
  }
  function navButton(page,label,cls='nav-btn',glyph=page) {
    const b=btn(cls==='nav-btn'?'nav':'open',label,cls,glyph);b.dataset.page=page;b.removeAttribute('title');b.append(el('span','nav-label',label));return b;
  }
  function empty(title,detail,action) {const box=append(el('div','empty'),el('h2','',title),el('p','',detail));if(action)box.append(action);return box;}
  const pageHeadings=new WeakMap();
  function sectionHead(page,title,extra) {const label=el('h1','',title);label.id='sectionTitle';const h=append(el('header','section-head'),label);if(extra)h.append(extra);pageHeadings.set(page,h);}
  function group(title,extra) {const h=append(el('div','group-heading'),el('h2','',title));if(extra)h.append(extra);return h;}
  const nav=$('nav');
  ['aim','misc','vis','world','configs'].forEach(id=>nav.append(navButton(id,PAGE_NAME[id])));
  const themeBtn=btn('theme','Toggle theme','icon-btn','theme','AMOLED');themeBtn.id='themeToggle';
  const searchBtn=btn('search','Search modules','secondary','search','Search');
  for (const b of [searchBtn]) {b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','popup');}
  const toolbar=el('div','button-row config-actions');toolbar.id='toolbar';
  toolbar.append(searchBtn,themeBtn);
  const hookSupported=!nativeHost||typeof window.Nova.hookUiState==='function';
  let hookPrefs=storage.get('mod-hook-ui',{enabled:true,size:1});
  if(nativeHost&&hookSupported)try{hookPrefs=JSON.parse(window.Nova.hookUiState());}catch{}
  hookPrefs={enabled:hookPrefs?.enabled!==false,size:clamp(Math.round(Number(hookPrefs?.size)||0),0,2)};
  const hookPreview=document.createElement('button');hookPreview.type='button';hookPreview.id='hookPreview';hookPreview.textContent='Hook';hookPreview.hidden=true;hookPreview.setAttribute('aria-label','Hook preview. Drag or use arrow keys to move.');document.body.append(hookPreview);
  let hookPosition=storage.get('mod-hook-position',null),hookDrag=null,hookDragged=false;
  function placeHook(){
    if(nativeHost)return;
    const v=visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;
    hookPosition={x:clamp(Number.isFinite(hookPosition?.x)?hookPosition.x:x+w-hookPreview.offsetWidth-12,x+6,Math.max(x+6,x+w-hookPreview.offsetWidth-6)),y:clamp(Number.isFinite(hookPosition?.y)?hookPosition.y:y+h*.42,y+6,Math.max(y+6,y+h-hookPreview.offsetHeight-6))};
    hookPreview.style.left=Math.round(hookPosition.x)+'px';hookPreview.style.top=Math.round(hookPosition.y)+'px';
  }
  function syncHookUi(reset=false){
    storage.set('mod-hook-ui',hookPrefs);
    if(nativeHost){if(hookSupported)try{window.Nova.tools('hook-ui',JSON.stringify({...hookPrefs,dark:root.dataset.novaTheme==='dark',reset}));}catch{}return;}
    hookPreview.hidden=!hookPrefs.enabled;hookPreview.style.width=[64,80,96][hookPrefs.size]+'px';hookPreview.style.height=(hookPrefs.size===2?48:44)+'px';
    if(reset)hookPosition=null;
    if(hookPrefs.enabled)placeHook();
  }
  hookPreview.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;hookDragged=false;hookDrag={id:e.pointerId,x:e.clientX,y:e.clientY,base:{...hookPosition}};hookPreview.setPointerCapture(e.pointerId);});
  hookPreview.addEventListener('pointermove',e=>{if(!hookDrag||hookDrag.id!==e.pointerId)return;const dx=e.clientX-hookDrag.x,dy=e.clientY-hookDrag.y;if(!hookDragged&&Math.hypot(dx,dy)<4)return;hookDragged=true;hookPosition={x:hookDrag.base.x+dx,y:hookDrag.base.y+dy};placeHook();});
  const endHookDrag=()=>{if(hookDrag){hookDrag=null;storage.set('mod-hook-position',hookPosition);if(hookDragged)$('announce').textContent='Hook position updated.';}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])hookPreview.addEventListener(type,endHookDrag);
  hookPreview.addEventListener('click',()=>{if(hookDragged){hookDragged=false;return;}toast('Hook preview · actions run in the game');});
  hookPreview.addEventListener('keydown',e=>{const d={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(!d)return;e.preventDefault();hookPosition={x:hookPosition.x+d[0],y:hookPosition.y+d[1]};placeHook();storage.set('mod-hook-position',hookPosition);$('announce').textContent='Hook position updated.';});
  window.addEventListener('resize',()=>{if(!hookPreview.hidden)placeHook();});
  window.addEventListener('nova-scale',()=>syncHookUi());
  const themePreference=matchMedia('(prefers-color-scheme:dark)');
  function savedTheme(){try{return localStorage.getItem('nova-preview-color-scheme');}catch{return null;}}
  function followTheme(){const pref=savedTheme();theme(['dark','light'].includes(pref)?pref:('dark'));}
  function theme(value,pin=false) {
    root.dataset.novaTheme=value;themeBtn.setAttribute('aria-pressed',String(value==='dark'));
    themeBtn.firstChild.replaceWith(icon(value==='dark'?'theme':'sun'));
    themeBtn.lastChild.textContent=value==='dark'?'Dark':'Light';
    themeBtn.setAttribute('aria-label',value==='dark'?'Switch to light theme':'Switch to dark theme');
    themeBtn.removeAttribute('title');
    document.querySelector('meta[name=color-scheme]').content=value;
    if(pin)try {localStorage.setItem('nova-preview-color-scheme',value);}catch{}
    syncHookUi();
  }
  followTheme();themePreference.addEventListener('change',followTheme);
  window.addEventListener('storage',e=>{if(e.key==='nova-preview-color-scheme'||e.key===null)followTheme();});
  root.dataset.density=storage.get('nova-density','compact')==='comfortable'?'comfortable':'compact';
  let route='aim', popupAnchor=null, popupMode='', minimized=false, speed=clamp(Number(state.noclip_speed)||0,0,10);
  let profile=clamp((Number(state.boost_profile)||1)-1,0,BOOST.length-1), spawn={...state.spawn_loop,quantity:clamp(Math.round(Number(state.spawn_loop?.quantity)||1),1,100)};
  const pages=new Map(), history=new Map(), returnTo=new Map();
  const textBindings=[], rowBindings=[], filterBindings=[], cfgRows=new Map();
  function bind(fn) {const t=el('span');textBindings.push([t,fn]);return t;}
  function card(m) {
    const r=el('div','module');r.dataset.module=m.key;
    const go=btn('gear','Open '+m.label,'inspect');go.dataset.key=m.key;go.removeAttribute('title');
    const badge=append(el('span','module-icon'),icon(m.section));
    const desc=el('span','scope',m.scope);const copy=append(el('span','inspect-copy'),el('span','label',m.label),desc);
    go.append(badge,copy);
    const fav=btn('favorite','Add to favorites: '+m.label,'icon-btn fav','star');fav.dataset.key=m.key;
    const tog=btn('toggle','Enable '+m.label,'toggle');tog.dataset.key=m.key;tog.setAttribute('role','switch');tog.append(el('span','switch-track'));
    r.append(go,tog,fav);rowBindings.push({m,r,fav,tog,desc});return r;
  }
  function filtered(page,pool,predicate,emptyTitle,emptyText,action) {
    const wrap=el('div','cards module-list');const rows=pool.map(m=>[m,card(m)]); rows.forEach(([,node])=>wrap.append(node));
    const none=empty(emptyTitle,emptyText,action); page.append(wrap,none);filterBindings.push({wrap,rows,predicate,none});
  }
  let avatarSubscribed = false, avatarPending = null, avatarDecoding = false;
  let avatarSequence = -1, avatarGeneration = 0, avatarLastFrame = 0, avatarTimer = 0;
  let avatarPicture = null, avatarStatus = null, avatarSlot = null;
  function characterPreview() {
    avatarSlot = el('div','character-preview');
    avatarSlot.dataset.status = 'waiting';
    avatarPicture = el('img');
    avatarPicture.id = 'characterPreview';
    avatarPicture.alt = 'Your equipped character';
    avatarPicture.hidden = true;
    avatarPicture.draggable = false;
    avatarStatus = el('span','character-status','Waiting');
    avatarStatus.id = 'characterStatus';
    avatarSlot.append(avatarPicture, avatarStatus);
    return avatarSlot;
  }
  function avatarState(status) {
    if (!avatarSlot) return;
    avatarSlot.dataset.status = status;
    avatarStatus.hidden = status === 'live';
    avatarStatus.textContent = status === 'paused' ? 'Preview paused' :
      status === 'error' ? 'Unavailable' : 'Waiting';
  }
  function syncCharacterPreview() {
    const next = route === 'home' && !minimized && !document.hidden;
    if (next === avatarSubscribed) return;
    avatarSubscribed = next;
    avatarGeneration++;
    avatarPending = null;
    clearInterval(avatarTimer);
    if (!next) {
      avatarState('paused');
    } else {
      avatarState('waiting');
      avatarLastFrame = Date.now();
      avatarTimer = setInterval(() => {
        if (Date.now() - avatarLastFrame > 5000) avatarState('waiting');
      }, 2000);
    }
    try {
      if (typeof window.Nova?.characterPreview === 'function') window.Nova.characterPreview(next);
    } catch {
      avatarState('error');
    }
  }
  function receiveCharacterFrame(frame) {
    if (!avatarSubscribed || !frame || typeof frame !== 'object') return;
    if (frame.status && frame.status !== 'live') {
      avatarPending = null;
      avatarState(frame.status === 'error' ? 'error' : 'waiting');
      return;
    }
    const image = frame.image, sequence = frame.sequence;
    if (!Number.isSafeInteger(sequence) || sequence < 0 || sequence <= avatarSequence ||
        typeof image !== 'string' || image.length > 1572864 ||
        !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(image)) return;
    if (avatarPending && sequence <= avatarPending.sequence) return;
    avatarPending = { image, sequence };
    decodeCharacterFrame();
  }
  function decodeCharacterFrame() {
    if (avatarDecoding || !avatarPending || !avatarSubscribed) return;
    const frame = avatarPending, generation = avatarGeneration;
    avatarPending = null;
    avatarDecoding = true;
    const picture = new Image();
    picture.onload = () => {
      if (avatarSubscribed && generation === avatarGeneration && frame.sequence > avatarSequence &&
          picture.naturalWidth > 0 && picture.naturalWidth <= 1024 && picture.naturalHeight <= 1024) {
        avatarSequence = frame.sequence;
        avatarLastFrame = Date.now();
        avatarPicture.src = frame.image;
        avatarPicture.hidden = false;
        avatarState('live');
      }
      avatarDecoding = false;
      decodeCharacterFrame();
    };
    picture.onerror = () => {
      avatarDecoding = false;
      if (generation === avatarGeneration) avatarState('error');
      decodeCharacterFrame();
    };
    picture.src = frame.image;
  }
  window.addEventListener('nova-character-preview', event => receiveCharacterFrame(event.detail));
  document.addEventListener('visibilitychange', syncCharacterPreview);
  window.addEventListener('pagehide', () => {
    clearInterval(avatarTimer);
    avatarSubscribed = false;
    avatarGeneration++;
    avatarPending = null;
    try {
      if (typeof window.Nova?.characterPreview === 'function') window.Nova.characterPreview(false);
    } catch {}
  });

  function makeHome(page) {
    sectionHead(page,'Home');
    const player=append(el('div','player-copy'),el('strong','','Player'),append(el('p','muted'),bind(()=>catalogue.some(m=>m.available)?'Game connected':'Waiting for game')));
    page.append(append(el('div','player-summary'),characterPreview(),player),group('Active modules',navButton('active','View all','text-btn',null)));
    filtered(page,catalogue,m=>active().includes(m),'No active modules','Choose a section to enable a module.',navButton('aim','Browse modules','text-btn',null));
  }
  function modulesPage(page,id) {
    const fav=id==='favorites',on=id==='active',special=fav||on;
    const pool=special?catalogue:catalogue.filter(m=>m.section===id);
    const predicate=m=>fav?favorites.has(m.key):on?m.on:true;
    sectionHead(page,special?(fav?'Favorites':'Active'):PAGE_NAME[id],append(el('span','pill'),bind(()=>moduleCount(pool.filter(predicate).length))));
    if(special){
      filtered(page,pool,predicate,fav?'No favorites':'No active modules',fav?'Star a module to find it here.':'Open a section to choose a module.',navButton('aim','Open Combat','text-btn',null));
    }else{
      const names=[...new Set(pool.map(m=>m.group))];
      names.forEach((name,index)=>{
        const area=el('section','module-group');
        if(names.length>1){const title=el('h2','module-group-title',name),count=el('span','module-group-count',pool.filter(m=>m.group===name).length);count.setAttribute('aria-hidden','true');title.append(count);title.id='group-'+id+'-'+index;area.setAttribute('aria-labelledby',title.id);area.append(title);}
        filtered(area,pool.filter(m=>m.group===name),predicate,'Empty section','Open a section to choose a module.',navButton('aim','Open Combat','text-btn',null));
        page.append(area);
      });
    }
    if(id==='world'){
      const skin=btn('skin','Open SkinChanger','setting-row skin-launcher','shirt','SkinChanger');skin.lastChild.className='setting-label';skin.removeAttribute('title');skin.append(el('span','setting-value','Open'),icon('next'));
      page.append(group('Spawn'),spawnControls('world'),skin);
    }else if(id==='hud')page.append(group('Boost'),boostControls('hud'));
  }
  function boostControls(prefix){
    const label=el('label','','Performance profile'),select=el('select');select.id=prefix+'BoostProfile';label.htmlFor=select.id;select.dataset.act='boost';
    BOOST.forEach((v,i)=>select.add(new Option(v,i)));select.value=profile;
    return append(el('div','settings-card panel-line'),label,select);
  }
  function spawnControls(prefix){
    const card=el('div','settings-card spawn-panel'),fields=el('div','spawn-fields'),npc=el('select');npc.id=prefix+'SpawnNpc';npc.dataset.act='pick';npc.add(new Option('Select NPC','-1'));
    (spawn.types||[]).forEach((v,i)=>npc.add(new Option(v.name,i)));npc.value=spawn.selected;
    npc.className='npc-select';npc.name=prefix+'Npc';
    let picker=npc;
    if(!nativeNpcPicker){
      npc.hidden=true;npc.tabIndex=-1;npc.setAttribute('aria-hidden','true');
      picker=btn('npc-picker','Choose NPC','spawn-npc-picker');picker.id=prefix+'NpcPicker';picker.dataset.selectId=npc.id;picker.removeAttribute('title');picker.removeAttribute('aria-label');
      picker.setAttribute('aria-haspopup','listbox');picker.setAttribute('aria-expanded','false');picker.setAttribute('aria-controls','popup');
      const value=append(el('span','npc-picker-label'),bind(()=>spawn.types?.[spawn.selected]?.name||'Select NPC'));value.id=prefix+'NpcValue';picker.append(value,icon('next'));
      picker.setAttribute('aria-labelledby',prefix+'NpcLabel '+value.id);
    }
    const nl=el('label','','NPC');nl.id=prefix+'NpcLabel';nl.htmlFor=picker.id;
    const npcField=append(el('div','spawn-field spawn-field-npc'),nl,picker);if(picker!==npc)npcField.append(npc);
    const lvl=el('input');lvl.type='number';lvl.inputMode='numeric';lvl.enterKeyHint='done';lvl.id=prefix+'SpawnLevel';lvl.dataset.act='level';lvl.min=1;lvl.max=9999;lvl.placeholder='Auto';lvl.value=spawn.level||'';
    const ll=el('label','','Level');ll.htmlFor=lvl.id;
    const quantity=el('input');quantity.type='number';quantity.inputMode='numeric';quantity.enterKeyHint='done';quantity.id=prefix+'SpawnQuantity';quantity.dataset.act='quantity';quantity.min=1;quantity.max=100;quantity.step=1;quantity.value=spawn.quantity;
    const ql=el('label','','Quantity');ql.htmlFor=quantity.id;
    fields.append(npcField,append(el('div','spawn-field'),ll,lvl),append(el('div','spawn-field'),ql,quantity));
    card.append(fields,btn('spawn','Spawn selected NPC','primary spawn-submit','world','Spawn NPC'));
    return card;
  }
  function detailPage(page,m) {
    page.dataset.detail='true';
    const back=btn('done','Back to section','text-btn','back','Back');page.append(back);
    sectionHead(page,m.label,el('span','pill',PAGE_NAME[m.section]));
    const entry=card(m);entry.querySelector('.inspect').disabled=true;entry.querySelector('.inspect').style.opacity='1';page.append(append(el('div','cards'),entry));
    page.append(group('Availability'),append(el('div','settings-card'),bind(()=>m.available?'Available':unavailable(m))));
    if(m.key==='noclip') {
      const label=el('label','','Speed');label.htmlFor='noclipSpeed';
      const range=el('input');range.id='noclipSpeed';range.type='range';range.min=0;range.max=10;range.step=1;range.value=speed;range.dataset.act='speed';
      const out=el('output','pill',speed);out.id='speedValue';out.htmlFor='noclipSpeed';
      page.append(append(el('div','settings-card'),append(el('div','panel-line'),label,out),range,append(el('div','range-bounds'),el('span','','0'),el('span','','10'))));
    }
    if(m.key==='pvp_boost')page.append(boostControls('inspect'));
    if(m.key==='auto_spawn')page.append(spawnControls('inspect'));
  }
  function pageFor(id) {if(pages.has(id))return pages.get(id);const page=el('section','page');page.dataset.view=id;page.hidden=true;
    if(id==='home')makeHome(page);else if(id==='configs')makeConfigs(page);else if(id.startsWith('module:'))detailPage(page,modules.get(id.slice(7)));else modulesPage(page,id);
    content.append(page);pages.set(id,page);return page;
  }
  function refresh() {
    const focus=document.activeElement,focusedRow=focus?.closest('.module');
    const focusedList=focusedRow && filterBindings.find(view=>view.wrap===focusedRow.parentElement);
    const oldIndex=focusedList?.rows.findIndex(([,node])=>node===focusedRow);
    textBindings.forEach(([node,fn])=>{const value=String(fn());if(node.textContent!==value)node.textContent=value;});
    rowBindings.forEach(({m,r,fav,tog,desc})=>{
      r.dataset.on=String(m.on);fav.setAttribute('aria-pressed',String(favorites.has(m.key)));
      fav.title=(favorites.has(m.key)?'Remove from favorites: ':'Add to favorites: ')+m.label;fav.setAttribute('aria-label',fav.title);
      tog.setAttribute('aria-checked',String(m.on));tog.setAttribute('aria-disabled',String(!m.available&&!m.on));
      tog.title=!m.available&&!m.on?unavailable(m):(m.on?'Disable ':'Enable ')+m.label;tog.setAttribute('aria-label',tog.title);
      desc.textContent=m.scope;desc.hidden=!m.scope;r.dataset.available=String(m.available);
    });
    filterBindings.forEach(({wrap,rows,predicate,none})=>{let n=0;for(const [m,node] of rows){node.hidden=!predicate(m);if(!node.hidden)n++;}wrap.hidden=!n;none.hidden=!!n;});
    if(focusedList && focusedRow.hidden && pages.get(route)?.contains(focusedRow)){
      const ordered=[...focusedList.rows.slice(oldIndex+1),...focusedList.rows.slice(0,oldIndex).reverse()];
      const neighbor=ordered.find(([,node])=>!node.hidden)?.[1];
      const control=neighbor?.querySelector('[data-act="'+focus.dataset.act+'"]')||focusedList.none.querySelector('button')||content;
      control.focus({preventScroll:true});control.scrollIntoView({block:'nearest'});
    }
    if(pages.has('configs')){syncConfigs();syncInterfaceSettings();}
    $('hud').textContent=fps()+' FPS · '+active().length+' active';
  }
  function navigate(id,origin,restore=false) {
    if(!['home','aim','vis','world','misc','hud','configs','favorites','active'].includes(id)&&!(id.startsWith('module:')&&modules.has(id.slice(7))))return;
    cancelSmoothScroll(content);
    const previous=pages.get(route), focused=origin && previous?.contains(origin)?origin:previous?.contains(document.activeElement)?document.activeElement:history.get(route)?.focus;
    history.set(route,{scroll:content.scrollTop,focus:focused});
    if(id.startsWith('module:')&&route!==id)returnTo.set(id,route);
    closePopup(false);const next=pageFor(id);if(previous)previous.hidden=true;next.hidden=false;$('sectionBar').replaceChildren(pageHeadings.get(next));$('sectionBar').hidden=['aim','misc','vis','world'].includes(id);route=id;syncCharacterPreview();
    nav.querySelectorAll('button').forEach(b=>{if(b.dataset.page===(id.startsWith('module:')?modules.get(id.slice(7)).section:id))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    refresh();const saved=history.get(id);content.scrollTo({top:saved?.scroll||0,behavior:'instant'});
    next.classList.remove('enter');void next.offsetHeight;next.classList.add('enter');
    if(saved?.focus?.isConnected && !saved.focus.closest('[hidden]'))saved.focus.focus({preventScroll:true});
    else if(restore||id.startsWith('module:'))(next.querySelector('[data-act=done]')||content).focus({preventScroll:true});
  }
  function toast(msg){const n=$('toast');n.textContent=msg;n.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>n.classList.remove('show'),2000);positionToast();}
  function applySet(selected){const set=new Set(selected);catalogue.forEach(m=>{if(m.available||m.on)m.on=set.has(m.key)&&m.available;});refresh();}
  let editingId=null, conflictId=null, deleted=null;
  function makeConfigs(page) {
    sectionHead(page,'Config',el('span','pill','v2.061'));
    searchBtn.className='setting-search';searchBtn.lastChild.textContent='Search modules';searchBtn.removeAttribute('title');
    toolbar.replaceChildren(searchBtn);
    const settings=el('div','settings-card interface-settings');
    themeBtn.className='setting-row';themeBtn.lastChild.className='setting-value';
    themeBtn.insertBefore(el('span','setting-label','Theme'),themeBtn.lastChild);
    const density=btn('density','Change display density','setting-row','settings','Density');density.lastChild.className='setting-label';
    const densityValue=el('span','setting-value');densityValue.id='densityValue';density.append(densityValue);
    const hud=btn('showcase','Toggle HUD','setting-row toggle','eye','HUD');hud.id='interfaceHud';hud.lastChild.className='setting-label';hud.setAttribute('role','switch');hud.append(el('span','switch-track'));
    const reset=btn('reset','Reset window','setting-row setting-reset','reset','Reset window');reset.lastChild.className='setting-label';
    for(const control of [themeBtn,density,hud,reset])control.removeAttribute('title');
    settings.append(themeBtn,density,hud,reset);page.append(toolbar,group('Interface'),settings);
    const hookSettings=el('div','settings-card interface-settings');
    const hookToggle=btn('hook-visible','Show Hook button','setting-row toggle','active','Hook button');hookToggle.id='hookVisible';hookToggle.lastChild.className='setting-label';hookToggle.setAttribute('role','switch');hookToggle.append(el('span','switch-track'));
    const hookSize=btn('hook-size','Change Hook size','setting-row','settings','Button size');hookSize.lastChild.className='setting-label';const hookSizeValue=el('span','setting-value');hookSizeValue.id='hookSizeValue';hookSize.append(hookSizeValue);
    const hookReset=btn('hook-reset','Reset Hook position','setting-row','reset','Reset position');hookReset.lastChild.className='setting-label';
    for(const b of [hookToggle,hookSize,hookReset]){b.removeAttribute('title');b.disabled=!hookSupported;}
    hookSettings.append(hookToggle,hookSize,hookReset);page.append(group('Hook'),hookSettings,group('Saved profiles'));
    const form=el('form','cfg-field');form.id='cfgForm';form.noValidate=true;
    const name=el('input');name.id='cfg-name';name.autocomplete='off';name.placeholder='e.g. My profile';name.maxLength=48;name.enterKeyHint='done';name.setAttribute('aria-describedby','cfgHelp');
    const label=el('label','','Configuration name');label.htmlFor=name.id;
    const save=btn('cfg-save','Save configuration','primary',null,'Save');save.type='submit';
    const update=btn('cfg-update','Update existing configuration','secondary',null,'Update existing');update.hidden=true;
    const cancel=btn('cfg-cancel','Cancel editing','text-btn',null,'Cancel');cancel.hidden=true;
    const help=el('p','field-help');help.id='cfgHelp';help.setAttribute('aria-live','polite');
    form.append(label,append(el('div','button-row'),name,save,update,cancel),help);
    form.addEventListener('submit',event=>{event.preventDefault();submitConfig(false);});
    const shelf=el('div','cards');shelf.id='cfgList';
    const none=empty('No saved configurations','Choose your modules and save the selection with a name.',navButton('aim','Choose modules','text-btn',null));none.id='cfgEmpty';
    const undo=btn('cfg-undo','Undo deletion','secondary','reset','Undo deletion');undo.id='cfgUndo';undo.hidden=true;
    page.append(form,group('My configurations',undo),shelf,none,group('Presets'));
    const built=el('div','cards');
    PRESETS.forEach((p,i)=>{const b=btn('preset','Apply '+p.name,'preset');b.dataset.index=i;b.append(icon('configs'),el('span','label',p.name),el('span','muted',moduleCount(p.keys.length)),icon('next'));built.append(b);});page.append(built);
  }
  function syncInterfaceSettings(){
    if($('densityValue'))$('densityValue').textContent=root.dataset.density==='compact'?'Compact':'Comfortable';
    if($('interfaceHud'))$('interfaceHud').setAttribute('aria-checked',String(showHud));
    if($('hookVisible'))$('hookVisible').setAttribute('aria-checked',String(hookPrefs.enabled));
    if($('hookSizeValue'))$('hookSizeValue').textContent=hookSupported?['Small','Medium','Large'][hookPrefs.size]:'Update app';
  }
  function syncConfigs(){
    const shelf=$('cfgList');
    for(const [id,node] of cfgRows)if(!configs.some(c=>c.id===id)){node.remove();cfgRows.delete(id);}
    configs.forEach((c,i)=>{
      let node=cfgRows.get(c.id);
      if(!node){node=el('div','config');node.dataset.configId=c.id;const actions=el('div','actions');
        for(const [act,title,glyph] of [['cfg-apply','Apply',null],['cfg-rename','Rename','edit'],['cfg-duplicate','Duplicate','copy'],['cfg-del','Delete','trash']]){
          const b=btn(act,title,glyph?'icon-btn':'text-btn',glyph,glyph?'':'Apply');b.dataset.id=c.id;actions.append(b);
        }
        node.append(el('strong'),actions);cfgRows.set(c.id,node);
      }
      node.firstChild.textContent=c.name;
      for(const b of node.querySelectorAll('button'))b.setAttribute('aria-label',b.title+' '+c.name);
      if(shelf.children[i]!==node)shelf.insertBefore(node,shelf.children[i]||null);
    });
    shelf.hidden=!configs.length;$('cfgEmpty').hidden=!!configs.length;$('cfgUndo').hidden=!deleted;
  }
  function cfgNotice(message='',invalid=false){const n=$('cfgHelp');n.textContent=message;n.classList.toggle('invalid',invalid);$('cfg-name').setAttribute('aria-invalid',String(invalid));}
  function cfgMode(id=null){
    editingId=id;conflictId=null;
    const form=$('cfgForm'),b=form.querySelector('[data-act=cfg-save]');
    b.lastChild.textContent=id?'Rename':'Save';b.title=id?'Rename configuration':'Save configuration';b.setAttribute('aria-label',b.title);
    form.querySelector('[data-act=cfg-update]').hidden=true;form.querySelector('[data-act=cfg-cancel]').hidden=!id;
    cfgNotice();
  }
  function submitConfig(update) {
    const input=$('cfg-name'),name=input.value.trim(),identity=normalize(name);
    if(!name||name.length>48){cfgNotice(!name?'Enter a name before saving.':'Use 48 characters or fewer.',true);input.focus();return;}
    const existing=configs.find(c=>normalize(c.name)===identity),current=configs.find(c=>c.id===editingId);
    if(update&&(!existing||existing.id!==conflictId)){
      conflictId=null;$('cfgForm').querySelector('[data-act=cfg-update]').hidden=true;cfgNotice('The configuration changed. Check the name and try again.');return;
    }
    if(existing && existing!==current){
      if(current){cfgNotice('Another configuration already uses this name.',true);return;}
      if(!update||conflictId!==existing.id){conflictId=existing.id;cfgNotice('This name already exists. Confirm to update the saved modules.');$('cfgForm').querySelector('[data-act=cfg-update]').hidden=false;return;}
      existing.keys=active().map(m=>m.key);
    }else if(current){current.name=name;}else{configs.push({id:uid(),name,keys:active().map(m=>m.key)});}
    saveConfigs();cfgMode();input.value='';refresh();cfgNotice(current?'Configuration renamed.':update?'Configuration updated.':'Configuration saved.');
  }
  let undoTimer;
  function configAction(act,id){
    const index=configs.findIndex(c=>c.id===id),c=configs[index];
    if(act==='cfg-undo'&&deleted){
      if(configs.some(item=>normalize(item.name)===normalize(deleted.c.name))){cfgNotice('Rename the configuration with this name before restoring the deleted one.',true);return;}
      clearTimeout(undoTimer);configs.splice(Math.min(deleted.index,configs.length),0,deleted.c);deleted=null;saveConfigs();refresh();cfgNotice('Deletion undone.');return;
    }
    if(act==='cfg-update'){submitConfig(true);return;}
    if(act==='cfg-cancel'){cfgMode();$('cfg-name').value='';return;}
    if(!c)return;
    if(act==='cfg-apply'){applySet(c.keys);toast('Applied configuration: '+c.name);return;}
    if(act==='cfg-rename'){cfgMode(c.id);const n=$('cfg-name');n.value=c.name;n.focus();n.select();return;}
    if(act==='cfg-duplicate'){let n=1,name;do{const suffix=n===1?' (copy)':' (copy '+n+')';name=c.name.slice(0,48-suffix.length)+suffix;n++;}while(configs.some(x=>normalize(x.name)===normalize(name)));configs.splice(index+1,0,{id:uid(),name,keys:[...c.keys]});cfgNotice('Configuration duplicated.');}
    if(act==='cfg-del'){clearTimeout(undoTimer);deleted={index,c};configs.splice(index,1);if(editingId===id){cfgMode();$('cfg-name').value='';}if(conflictId===id){conflictId=null;$('cfgForm').querySelector('[data-act=cfg-update]').hidden=true;}cfgNotice('Configuration deleted.');undoTimer=setTimeout(()=>{deleted=null;syncConfigs();},10000);}
    saveConfigs();refresh();if(act==='cfg-del')$('cfgUndo').focus({preventScroll:true});
  }
  const bubble=$('bubble'),grip=$('previewHeader'),resize=$('resizeHandle');
  function syncSidebar(){const folded=canvas.dataset.folded==='true',button=$('sidebarToggle');button.setAttribute('aria-expanded',String(!folded));button.setAttribute('aria-label',folded?'Expand navigation':'Collapse navigation');button.title=button.getAttribute('aria-label');button.firstChild.textContent='';}
  delete canvas.dataset.folded;
  syncSidebar();
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
  function savedBox(key,fields) {const s=storage.get(key,null);return s&&fields.every(f=>finite(s[f]))?s:null;}
  let layout=savedBox(nativeHost?'nova-window-android-compact-v1':'nova-window-compact-v1',['x','y','w','h']),bubbleLayout=savedBox(nativeHost?'nova-bubble-android-v2':'nova-bubble-layout',['x','y']);
  let actual=null,bubbleActual=null,drag=null,suppressClick=null,showHud=false;
  const geomKey=nativeHost?'nova-window-android-compact-v1':'nova-window-compact-v1',bubbleKey=nativeHost?'nova-bubble-android-v2':'nova-bubble-layout';
  if(!nativeHost&&!matchMedia('(pointer:coarse)').matches&&!storage.get('mod-panel-proportion-v2',false)){
    if(layout&&layout.w>760){layout={...layout,w:580,h:Math.min(layout.h,420)};storage.set(geomKey,layout);}
    storage.set('mod-panel-proportion-v2',true);
  }
  function bounds(){
    if(nativeHost){const style=getComputedStyle(root),w=parseFloat(style.getPropertyValue('--nova-max-width'))||Math.max(innerWidth,320),h=parseFloat(style.getPropertyValue('--nova-max-height'))||Math.max(innerHeight,330);return{x:0,y:0,right:Math.max(1,w),bottom:Math.max(1,h),w:Math.max(1,w),h:Math.max(1,h)};}
    const v=window.visualViewport, inset=getComputedStyle($('insets'));
    const x=(v?.offsetLeft||0)+Math.max(6,parseFloat(inset.paddingLeft)||0),y=(v?.offsetTop||0)+Math.max(6,parseFloat(inset.paddingTop)||0);
    const right=(v?.offsetLeft||0)+(v?.width||innerWidth)-Math.max(6,parseFloat(inset.paddingRight)||0);
    const bottom=(v?.offsetTop||0)+(v?.height||innerHeight)-Math.max(6,parseFloat(inset.paddingBottom)||0);
    return {x,y,right,bottom,w:Math.max(1,right-x),h:Math.max(1,bottom-y)};
  }
  function fitWindow(input,b) {
    const touch=nativeHost||matchMedia('(pointer:coarse)').matches;
    const compactHeight=Math.min(touch?320:400,b.h);
    const w=clamp(input?.w??Math.min(touch?440:580,b.w),Math.min(300,b.w),b.w);
    const h=clamp(input?.h??compactHeight,Math.min(224,b.h),Math.min(600,b.h));
    const x=nativeHost?0:clamp(input?.x??(b.x+(b.w-w)/2),b.x,b.right-w);
    const y=nativeHost?0:clamp(input?.y??(b.y+(b.h-h)/2),b.y,b.bottom-h);
    return{x,y,w,h};
  }
  function fitBubble(input,b){if(nativeHost)return{x:0,y:0,w:44,h:44};const w=Math.min(44,b.w),h=Math.min(44,b.h);return{x:clamp(input?.x??b.x+6,b.x,b.right-w),y:clamp(input?.y??b.y+8,b.y,b.bottom-h),w,h};}
  function paint(node,box){node.style.left=box.x+'px';node.style.top=box.y+'px';node.style.width=box.w+'px';node.style.height=box.h+'px';}
  function positionToast(){
    const frame=minimized?bubbleActual:actual;if(!frame)return;
    const rect=minimized?null:content.getBoundingClientRect();
    const r=rect?{x:rect.x,y:rect.y,w:rect.width,h:rect.height}:frame;
    const b=bounds(),n=$('toast');n.style.maxWidth=Math.max(1,Math.min(340,r.w-16,b.w-16))+'px';
    const nr=n.getBoundingClientRect();n.style.left=clamp(r.x+(r.w-nr.width)/2,b.x,b.right-nr.width)+'px';
    n.style.top=clamp(minimized?r.y+r.h+8:r.y+r.h-nr.height-24,b.y,b.bottom-nr.height)+'px';
  }
  function positionPopup(){
    if(!popupAnchor||popup.hidden)return;
    const b=nativeHost?{x:0,y:0,right:innerWidth,bottom:innerHeight,w:innerWidth,h:innerHeight}:bounds(),r=popupAnchor.getBoundingClientRect();const w=popupMode==='npc'?Math.min(Math.max(160,r.width),b.w):Math.min(340,actual?.w||340,b.w);popup.style.width=w+'px';
    const above=Math.max(0,r.top-b.y-5),below=Math.max(0,b.bottom-r.bottom-5);
    const goUp=below<120&&above>below;
    const capacity=Math.max(46,goUp?above:below);
    popup.style.maxHeight=Math.min(b.h,capacity)+'px';
    const ph=popup.getBoundingClientRect().height;
    popup.style.left=clamp(r.right-w,b.x,b.right-w)+'px';popup.style.top=clamp(goUp?r.top-ph-5:r.bottom+5,b.y,b.bottom-ph)+'px';
  }
  let lastNativeSize='';
  function measure(){if(nativeHost)root.style.zoom='1';const b=bounds();actual=fitWindow(layout,b);bubbleActual=fitBubble(bubbleLayout,b);canvas.style.transform='';paint(canvas,actual);paint(bubble,bubbleActual);
    if(nativeHost){const frame=minimized?bubbleActual:actual,brand=grip.getBoundingClientRect(),right=minimized?Math.ceil(frame.w):Math.ceil(brand.right),bottom=minimized?Math.ceil(frame.h):Math.ceil(brand.bottom),signature=[frame.w,frame.h,right,bottom].join(',');if(signature!==lastNativeSize){lastNativeSize=signature;try{window.Nova.resize(Math.round(frame.w),Math.round(frame.h),right,bottom);}catch{lastNativeSize='';}}}
    positionPopup();positionToast();
    const hud=$('hud');hud.style.left=clamp(bubbleActual.x,b.x,b.right-hud.offsetWidth)+'px';hud.style.top=clamp(bubbleActual.y+bubbleActual.h+4,b.y,b.bottom-hud.offsetHeight)+'px';}
  function storeLayout(which){if(which==='bubble'){bubbleLayout={...bubbleActual};storage.set(bubbleKey,bubbleLayout);}else{layout={...actual};storage.set(geomKey,layout);}}
  let brandMotionSerial=0,brandMotionAnimations=[],foldDesired=canvas.dataset.folded==='true',windowMotion=null;
  function cancelBrandAnimation(){brandMotionSerial++;brandMotionAnimations.forEach(a=>a.cancel());brandMotionAnimations=[];delete canvas.dataset.brandMotion;}
  async function animateBrand(enter,delay=0){
    const letters=[...grip.querySelectorAll('.brand-letter')],logo=grip.querySelector('.mod-mark');
    const interrupted=brandMotionAnimations.some(a=>a.playState==='running'||a.playState==='pending');
    const poses=letters.map(e=>{const s=getComputedStyle(e);return{transform:s.transform,opacity:Number(s.opacity)};});
    const logoPose=logo?getComputedStyle(logo).transform:'none';
    cancelBrandAnimation();const serial=brandMotionSerial;
    if(reducedScroll.matches||!letters.length||!logo){await Promise.resolve();return serial===brandMotionSerial;}
    canvas.dataset.brandMotion=enter?'opening':'closing';
    const logoBox=logo.getBoundingClientRect(),unit=parseFloat(getComputedStyle(letters[0]).fontSize)||18;
    const transform=(x,y,r,sx=1,sy=sx)=>'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) rotate('+r.toFixed(2)+'deg) scale('+sx.toFixed(3)+','+sy.toFixed(3)+')';
    const animations=letters.map((letter,i)=>{
      const rect=letter.getBoundingClientRect(),dx=logoBox.left+logoBox.width*.5-rect.left-rect.width*.5;
      const start=interrupted?poses[i]:{opacity:enter?0:1,transform:enter?transform(dx,0,-18,.08,.35):transform(0,0,0)};
      const alpha=enter?1:start.opacity;
      const frames=enter?[
        {...start,offset:0,easing:'cubic-bezier(.18,.7,.3,1)'},
        {opacity:1,transform:transform(dx*.78,2,-9,1.35,.6),offset:.14,easing:'cubic-bezier(.12,.7,.3,1)'},
        {opacity:1,transform:transform(9+i*2,-unit*.7-i*1.5,7-i,.88,1.18),offset:.46,easing:'cubic-bezier(.45,0,.8,.5)'},
        {opacity:1,transform:transform(-3,3,-3,1.14,.8),offset:.68,easing:'cubic-bezier(.16,.9,.32,1)'},
        {opacity:1,transform:transform(1,-1,1,.98,1.04),offset:.84,easing:'ease-out'},
        {opacity:1,transform:transform(0,0,0),offset:1}
      ]:[
        {...start,offset:0,easing:'cubic-bezier(.3,0,.7,.4)'},
        {opacity:alpha,transform:transform(3,1,5,.86,1.15),offset:.2,easing:'cubic-bezier(.18,.7,.35,1)'},
        {opacity:alpha,transform:transform(dx*.32,-unit*.6-i*1.5,-10,1.2,.75),offset:.5,easing:'cubic-bezier(.5,0,.85,.5)'},
        {opacity:alpha*.8,transform:transform(dx*.9,-1,-18,.45,1.2),offset:.84,easing:'ease-in'},
        {opacity:0,transform:transform(dx,0,-25,.04,.12),offset:1}
      ];
      return letter.animate(frames,{duration:enter?620:300,delay:delay+i*(enter?70:45),easing:'linear',fill:'both'});
    });
    const base=getComputedStyle(logo).transform==='none'?'translate(0,0)':getComputedStyle(logo).transform;
    const logoFrames=enter?[
      {transform:interrupted?logoPose:base,offset:0},
      {transform:base+' scale(1.17,.8)',offset:.12},
      {transform:base+' scale(.87,1.18)',offset:.25},
      {transform:base+' scale(1.08,.92)',offset:.42},
      {transform:base,offset:.65},{transform:base,offset:1}
    ]:[
      {transform:interrupted?logoPose:base,offset:0},
      {transform:base+' scale(.94,1.08)',offset:.2},
      {transform:base+' scale(1.16,.86)',offset:.5},
      {transform:base+' scale(.91,1.12)',offset:.7},
      {transform:base+' scale(1.06,.96)',offset:.85},
      {transform:base,offset:1}
    ];
    animations.push(logo.animate(logoFrames,{duration:(enter?620:300)+(letters.length-1)*(enter?70:45)+delay,easing:'cubic-bezier(.25,.65,.3,1)',fill:'both'}));
    brandMotionAnimations=animations;await Promise.allSettled(animations.map(a=>a.finished));
    if(serial!==brandMotionSerial)return false;
    animations.forEach(a=>a.cancel());brandMotionAnimations=[];delete canvas.dataset.brandMotion;return true;
  }
  reducedScroll.addEventListener('change',()=>{if(reducedScroll.matches)brandMotionAnimations.forEach(a=>{try{a.finish();}catch{}});});
  window.addEventListener('pagehide',cancelBrandAnimation);
  async function toggleSidebar(){
    windowMotion=null;const next=!foldDesired;foldDesired=next;
    if(next&&!minimized){if(!await animateBrand(false))return;}else cancelBrandAnimation();
    canvas.dataset.folded=String(next);storage.set('nova-sidebar-folded',next);syncSidebar();closePopup();measure();
    if(!next&&!minimized)animateBrand(true,80);
  }
  function restoreLayout(){windowMotion=null;cancelBrandAnimation();foldDesired=false;layout=null;bubbleLayout=null;storage.set(geomKey,null);storage.set(bubbleKey,null);delete canvas.dataset.folded;storage.set('nova-sidebar-folded',false);syncSidebar();measure();toast('Window reset');}
  function applyMinimize(on){const changed=minimized!==on;for(const node of smoothScrollers.keys())cancelSmoothScroll(node);closePopup(false);minimized=on;syncCharacterPreview();canvas.hidden=on;bubble.hidden=!on;$('hud').hidden=on||!showHud;measure();
    const revealed=on?bubble:canvas;if(changed){revealed.classList.remove('reveal');void revealed.offsetWidth;revealed.classList.add('reveal');}syncLogoMotion();(on?bubble:grip).focus({preventScroll:true});}
  function minimize(on){
    if(windowMotion?.target===on)return;
    const request={target:on};windowMotion=request;foldDesired=canvas.dataset.folded==='true';
    if(on&&!minimized&&!foldDesired){animateBrand(false).then(done=>{if(windowMotion!==request)return;windowMotion=null;if(done)applyMinimize(true);});return;}
    applyMinimize(on);windowMotion=null;
    if(!on&&!foldDesired)animateBrand(true,30);else cancelBrandAnimation();
  }
  function snap(box,b){const edges=[['left',box.x-b.x],['right',b.right-box.x-box.w],['top',box.y-b.y],['bottom',b.bottom-box.y-box.h]];return edges.filter(([,d])=>d<=16).sort((a,c)=>a[1]-c[1]);}
  function showHint(edges,box,b){const hint=$('snapHint');hint.hidden=!edges.length;if(!edges.length)return;
    const edge=edges[0][0],vertical=edge==='left'||edge==='right';paint(hint,{x:vertical?(edge==='left'?b.x-3:b.right+1):box.x,y:vertical?box.y:(edge==='top'?b.y-3:b.bottom+1),w:vertical?2:box.w,h:vertical?box.h:2});}
  function move(which,base,dx,dy,commit=false,visualOnly=false){
    const b=bounds(),isBubble=which==='bubble',resizing=which==='resize';
    let requested=resizing?{...base,w:Math.min(base.w+dx,b.right-base.x),h:Math.min(base.h+dy,b.bottom-base.y)}:{...base,x:base.x+dx,y:base.y+dy};
    const out=isBubble?fitBubble(requested,b):fitWindow(requested,b),edges=resizing?[]:snap(out,b);
    if(commit)for(const [edge] of edges){if(edge==='left')out.x=b.x;if(edge==='right')out.x=b.right-out.w;if(edge==='top')out.y=b.y;if(edge==='bottom')out.y=b.bottom-out.h;}
    const node=isBubble?bubble:canvas;
    if(visualOnly&&!nativeHost&&!resizing){
      node.style.transform='translate3d('+(out.x-base.x)+'px,'+(out.y-base.y)+'px,0)';showHint(edges,out,b);return;
    }
    node.style.transform='';
    if(isBubble)bubbleLayout=out;else layout=out;measure();showHint(commit?[]:edges,out,b);
    if(commit){storeLayout(which);$('announce').textContent=resizing?'Window size updated.':edges.length?'Window snapped to the edge.':'Position updated.';}
  }
  function corner(){const b=bounds(),r=actual;const left=Math.abs(r.x-b.x)<2,top=Math.abs(r.y-b.y)<2,right=Math.abs(r.x+r.w-b.right)<2;
    const next=left&&top?[b.right-r.w,b.y]:right&&top?[b.right-r.w,b.bottom-r.h]:right?[b.x,b.bottom-r.h]:[b.x,b.y];move('window',r,next[0]-r.x,next[1]-r.y,true);}
  let dragPaintFrame=0;
  function cancelDragPaint(){if(dragPaintFrame)cancelAnimationFrame(dragPaintFrame);dragPaintFrame=0;}
  function paintDrag(){dragPaintFrame=0;if(drag?.moved)move(drag.which,drag.base,drag.dx,drag.dy,false,true);}
  function finishInterruptedDrag(){
    if(!drag)return;cancelDragPaint();const current=drag;
    if(current.moved)move(current.which,current.base,current.dx,current.dy,true);
    current.handle.classList.remove('dragging');delete canvas.dataset.dragging;drag=null;$('snapHint').hidden=true;
  }
  for(const [handle,which] of [[grip,'window'],[resize,'resize'],[bubble,'bubble']]){
    handle.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;cancelDragPaint();suppressClick=null;
      drag={which,handle,target:e.target.closest('button'),id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,base:{...(which==='bubble'?bubbleActual:actual)},moved:false};
      if(which!=='window')handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||drag.handle!==handle)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      if(!drag.moved){handle.setPointerCapture(e.pointerId);closePopup(false);(which==='bubble'?bubble:canvas).classList.remove('reveal');}
      drag.moved=true;drag.dx=dx;drag.dy=dy;handle.classList.add('dragging');if(which!=='bubble')canvas.dataset.dragging='true';
      if(!dragPaintFrame)dragPaintFrame=requestAnimationFrame(paintDrag);
    });
    handle.addEventListener('pointerup',e=>{
      if(!drag||e.pointerId!==drag.id||drag.handle!==handle)return;
      cancelDragPaint();const activation=drag.target,moved=drag.moved;
      if(moved)move(which,drag.base,e.clientX-drag.x,e.clientY-drag.y,true);
      drag=null;handle.classList.remove('dragging');delete canvas.dataset.dragging;
      const touchTap=!moved&&e.pointerType==='touch'&&(which==='bubble'||(which==='window'&&activation&&activation.contains(document.elementFromPoint(e.clientX,e.clientY))));
      if(touchTap){if(which==='bubble')minimize(false);else activation.click();}
      if(moved||touchTap){suppressClick=handle;setTimeout(()=>{if(suppressClick===handle)suppressClick=null;},350);}
    });
    for(const type of ['lostpointercapture','pointercancel'])handle.addEventListener(type,e=>{if(e.target===handle&&drag?.handle===handle)finishInterruptedDrag();});
    handle.addEventListener('keydown',e=>{
      if(which==='window'&&e.target!==handle)return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;
      e.preventDefault();if(drag)finishInterruptedDrag();const n=e.shiftKey?32:12;
      move(which,which==='bubble'?bubbleActual:actual,d[0]*n,d[1]*n);$('snapHint').hidden=true;storeLayout(which);$('announce').textContent=which==='resize'?'Size adjusted.':'Position adjusted.';
    });
  }
  function installSmoothWheel(node){
    const motion={frame:0,last:0,target:0};smoothScrollers.set(node,motion);
    function tick(now){
      const limit=Math.max(0,node.scrollHeight-node.clientHeight);
      motion.target=clamp(motion.target,0,limit);
      const dt=motion.last?Math.min(32,Math.max(1,now-motion.last)):16;
      motion.last=now;const distance=motion.target-node.scrollTop;
      if(Math.abs(distance)<=1){node.scrollTo({top:motion.target,behavior:'instant'});motion.frame=0;motion.last=0;return;}
      const step=Math.sign(distance)*Math.min(Math.abs(distance),Math.max(1,Math.abs(distance)*(1-Math.exp(-dt/45))));
      node.scrollTo({top:node.scrollTop+step,behavior:'instant'});
      motion.frame=requestAnimationFrame(tick);
    }
    node.addEventListener('wheel',event=>{
      if(!Number.isFinite(event.deltaY)||!Number.isFinite(event.deltaX)||reducedScroll.matches||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||!event.deltaY)return;
      if(event.target.closest('input,textarea,select,[contenteditable=true]'))return;
      const limit=node.scrollHeight-node.clientHeight;if(limit<=0)return;
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?node.clientHeight:1);
      const target=clamp((motion.frame?motion.target:node.scrollTop)+delta,0,limit);
      if(!motion.frame&&Math.abs(target-node.scrollTop)<.6)return;
      event.preventDefault();motion.target=target;
      if(!motion.frame){motion.last=0;motion.frame=requestAnimationFrame(tick);}
    },{passive:false});
    for(const type of ['pointerdown','touchstart'])node.addEventListener(type,()=>cancelSmoothScroll(node),{passive:true});
    node.addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','Tab'].includes(event.key))cancelSmoothScroll(node);});
  }
  [content,nav,popup].forEach(installSmoothWheel);
  reducedScroll.addEventListener('change',()=>{if(reducedScroll.matches)for(const node of smoothScrollers.keys())cancelSmoothScroll(node);});
  window.addEventListener('pagehide',()=>{cancelDragPaint();if(drag){(drag.which==='bubble'?bubble:canvas).style.transform='';drag.handle.classList.remove('dragging');delete canvas.dataset.dragging;drag=null;}for(const node of smoothScrollers.keys())cancelSmoothScroll(node);});
  const frame=()=>{if(!nativeHost&&drag?.moved&&drag.which!=='resize')finishInterruptedDrag();measure();if(document.activeElement?.matches('input,select')&&content.contains(document.activeElement))document.activeElement.scrollIntoView({block:'nearest'});};
  window.addEventListener('resize',frame);window.visualViewport?.addEventListener('resize',frame);window.visualViewport?.addEventListener('scroll',frame);
  window.addEventListener('orientationchange',()=>requestAnimationFrame(frame));
  function closePopup(focus=true){cancelSmoothScroll(popup);if(!popupAnchor)return;const b=popupAnchor;b.setAttribute('aria-expanded','false');popup.hidden=true;popupAnchor=null;popupMode='';delete popup.dataset.mode;if(focus)b.focus({preventScroll:true});}
  function openPopup(mode,anchor){
    if(popupAnchor===anchor){closePopup();return;}closePopup(false);
    popupMode=mode;popupAnchor=anchor;popup.replaceChildren();popup.hidden=false;cancelSmoothScroll(popup);popup.scrollTo({top:0,behavior:'instant'});popup.classList.remove('popup-enter');void popup.offsetWidth;popup.classList.add('popup-enter');anchor.setAttribute('aria-expanded','true');
    popup.dataset.mode=mode;popup.setAttribute('role',mode==='npc'?'listbox':'region');popup.setAttribute('aria-label',mode==='npc'?'NPCs':'Tools');
    if(mode==='search'){
      const input=el('input');input.id='searchInput';input.type='search';input.placeholder='Search by name or description';input.setAttribute('aria-label','Search by name or description');
      const results=el('div');results.id='searchResults';const count=el('p','search-meta',catalogue.length+' results');count.id='searchCount';count.setAttribute('role','status');count.setAttribute('aria-live','polite');
      const candidates=catalogue.map(m=>{const go=btn('gear','Open '+m.label,'result',m.section);go.dataset.key=m.key;go.removeAttribute('title');
        go.append(append(el('span','inspect-copy'),el('strong','label',m.label),el('span','scope',PAGE_NAME[m.section])),icon('next'));results.append(go);return{go,hay:normalize(m.label+' '+m.label.replace(/[^a-z0-9]/gi,'')+' '+m.scope+' '+m.key+' '+PAGE_NAME[m.section])};});
      const none=empty('No results','Try a word from the name or description.',btn('clear-search','Clear search','text-btn',null,'Clear search'));none.hidden=true;
      input.addEventListener('input',()=>{let n=0;const q=normalize(input.value);candidates.forEach(({go,hay})=>{go.hidden=!hay.includes(q);if(!go.hidden)n++;});none.hidden=!!n;count.textContent=n+' '+(n===1?'result':'results');cancelSmoothScroll(popup);popup.scrollTo({top:0,behavior:'instant'});positionPopup();});
      const close=btn('close','Close search','icon-btn','close');
      popup.append(append(el('div','pop-head'),input,close),count,results,none);positionPopup();input.focus({preventScroll:true});
    }else if(mode==='npc'){
      const select=$(anchor.dataset.selectId);
      if(!select){closePopup();return;}
      [...select.options].forEach(option=>{
        const choice=btn('npc-choice',option.textContent,'npc-option',null,option.textContent);choice.removeAttribute('title');choice.dataset.value=option.value;choice.dataset.label=option.textContent;choice.disabled=option.disabled;
        choice.setAttribute('role','option');choice.setAttribute('aria-selected',String(option.value===select.value));choice.tabIndex=option.value===select.value?0:-1;popup.append(choice);
      });
      positionPopup();const selected=popup.querySelector('[aria-selected=true]')||popup.querySelector('button');selected?.focus({preventScroll:true});selected?.scrollIntoView({block:'nearest',behavior:'instant'});
    }else{
      const options=[['density','Display density','settings',root.dataset.density==='compact'?'Compact':'Comfortable'],['nav-fav','Favorites','star',favorites.size],['nav-active','Active modules','active',active().length],['showcase','Show HUD','eye',showHud?'On':'Off'],['fold','Collapse navigation','collapse',''],['reset','Reset window','reset','']];
      options.forEach(([act,label,glyph,val])=>{const b=btn(act,label,'pop-option',glyph,label);b.append(el('small','',val));popup.append(b);});
      positionPopup();popup.querySelector('button').focus({preventScroll:true});
    }
  }
  document.addEventListener('pointerdown',e=>{if(popupAnchor&&!popup.contains(e.target)&&!popupAnchor.contains(e.target))closePopup(false);});
  document.addEventListener('focusin',e=>{
    if(popupAnchor&&!popup.contains(e.target)&&e.target!==popupAnchor)closePopup(false);
    if(content.contains(e.target)&&e.target!==content)history.set(route,{scroll:content.scrollTop,focus:e.target});
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'&&popupAnchor){e.preventDefault();closePopup();return;}
    const picker=e.target.closest('[data-act=npc-picker]');
    if(picker&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openPopup('npc',picker);return;}
    if(popupMode==='npc'&&popup.contains(e.target)&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();const choices=[...popup.querySelectorAll('[role=option]:not(:disabled)')],index=choices.indexOf(e.target.closest('[role=option]'));
      const next=e.key==='Home'?0:e.key==='End'?choices.length-1:clamp(index+(e.key==='ArrowDown'?1:-1),0,choices.length-1);
      choices[next]?.focus({preventScroll:true});choices[next]?.scrollIntoView({block:'nearest',behavior:'instant'});return;
    }
    const navTarget=e.target.closest('#nav .nav-btn');
    if(navTarget&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();const items=[...nav.querySelectorAll('.nav-btn')],index=items.indexOf(navTarget);
      const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
      items[next].focus();items[next].scrollIntoView({block:'nearest'});return;
    }
    if(popupMode==='search'&&e.target.closest('#searchResults')&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();const items=[...$('searchResults').querySelectorAll('button:not([hidden])')],index=items.indexOf(e.target.closest('button'));
      if(e.key==='ArrowUp'&&index===0){$('searchInput').focus({preventScroll:true});cancelSmoothScroll(popup);popup.scrollTo({top:0,behavior:'instant'});return;}
      const next=e.key==='Home'?0:e.key==='End'?items.length-1:clamp(index+(e.key==='ArrowDown'?1:-1),0,items.length-1);
      items[next]?.focus();items[next]?.scrollIntoView({block:'nearest'});return;
    }
    if(popupMode==='search'&&e.target.id==='searchInput'&&['Enter','ArrowDown'].includes(e.key)){const first=$('searchResults').querySelector('button:not([hidden])');if(first){e.preventDefault();if(e.key==='Enter')first.click();else first.focus();}}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!minimized){e.preventDefault();openPopup('search',searchBtn.getClientRects().length?searchBtn:$('minimizeButton'));}
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='cfg-name'){conflictId=null;$('cfgForm').querySelector('[data-act=cfg-update]').hidden=true;cfgNotice();}
    if(e.target.dataset.act==='speed'){speed=clamp(Number(e.target.value)||0,0,10);$('speedValue').textContent=speed;}
  });
  function syncControls(act,value,except){document.querySelectorAll('[data-act="'+act+'"]').forEach(node=>{if(node!==except&&node.value!==String(value))node.value=value;});}
  document.addEventListener('change',e=>{const t=e.target;if(t.dataset.act==='boost'){profile=Number(t.value);syncControls('boost',profile,t);}
    if(t.dataset.act==='pick'){spawn.selected=Number(t.value);syncControls('pick',spawn.selected,t);refresh();}
    if(t.dataset.act==='level'){spawn.level=t.value?clamp(Math.round(Number(t.value))||1,1,9999):0;t.value=spawn.level||'';syncControls('level',t.value,t);}
    if(t.dataset.act==='quantity'){spawn.quantity=clamp(Math.round(Number(t.value))||1,1,100);t.value=spawn.quantity;syncControls('quantity',spawn.quantity,t);}
  });
  document.addEventListener('click',e=>{
    if(suppressClick && suppressClick.contains(e.target) && e.detail){e.preventDefault();e.stopPropagation();suppressClick=null;}
  },true);
  document.addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t)return;
    if(t===suppressClick){suppressClick=null;return;}
    if(t===grip){corner();return;}if(t===bubble){minimize(false);return;}if(t===resize)return;
    const act=t.dataset.act,m=modules.get(t.dataset.key);
    switch(act){
      case 'nav':case 'open':navigate(t.dataset.page,t);break;
      case 'gear':if(m)navigate('module:'+m.key,t);break;
      case 'done':navigate(returnTo.get(route)||modules.get(route.slice(7))?.section||'home',t,true);break;
      case 'theme':theme(root.dataset.novaTheme==='dark'?'light':'dark',true);break;
      case 'npc-picker':openPopup('npc',t);break;
      case 'npc-choice':{
        const select=$(popupAnchor?.dataset.selectId),option=select&&[...select.options].find(o=>o.value===t.dataset.value&&o.textContent===t.dataset.label&&!o.disabled);
        if(option){select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));closePopup();}
        else{closePopup();toast('NPC list changed. Choose again.');}
        break;
      }
      case 'search':case 'more':openPopup(act,t);break;
      case 'close':closePopup();break;
      case 'clear-search':{const n=$('searchInput');n.value='';n.dispatchEvent(new Event('input'));n.focus();break;}
      case 'nav-fav':navigate('favorites',null,true);break;
      case 'nav-active':navigate('active',null,true);break;
      case 'min':minimize(true);break;
      case 'reset':closePopup();restoreLayout();break;
      case 'fold':toggleSidebar();break;
      case 'showcase':showHud=!showHud;$('hud').hidden=minimized||!showHud;closePopup();refresh();measure();break;
      case 'hook-visible':hookPrefs.enabled=!hookPrefs.enabled;syncHookUi();refresh();break;
      case 'hook-size':hookPrefs.size=(hookPrefs.size+1)%3;syncHookUi();refresh();break;
      case 'hook-reset':syncHookUi(true);toast('Hook position reset');break;
      case 'density':root.dataset.density=root.dataset.density==='compact'?'comfortable':'compact';storage.set('nova-density',root.dataset.density);closePopup();refresh();measure();break;
      case 'toggle':if(!m)return;if(!m.available&&!m.on){toast(unavailable(m));return;}m.on=!m.on;refresh();break;
      case 'favorite':if(!m)return;if(favorites.has(m.key))favorites.delete(m.key);else favorites.add(m.key);storage.set('nova-favorites',[...favorites]);refresh();break;
      case 'preset':{const p=PRESETS[Number(t.dataset.index)];if(p){applySet(p.keys);toast('Applied preset: '+p.name);}break;}
      case 'spawn':toast(spawn.selected<0?'Choose an NPC.':'Local simulation: '+spawn.types[spawn.selected]?.name+' · level '+(spawn.level||'Auto')+' · quantity '+spawn.quantity);break;
      case 'skin':toast('SkinChanger opens in the game.');break;
      default:if(act?.startsWith('cfg-')&&act!=='cfg-save')configAction(act,t.dataset.id);
    }
  });
  function adopt(detail){
    if(!detail||typeof detail!=='object')return;
    for(const next of list(detail.modules)){
      const m=modules.get(next?.key);if(!m)continue;
      const flag=v=>v===true||v===false||v===1||v===0;
      if(flag(next.available))m.available=!!next.available;
      if(flag(next.value)||flag(next.requested))m.on=next.requested===true||next.requested===1||next.value===true||next.value===1;
      if(typeof next.error==='string')m.reason=next.error;
    }
    if(finite(detail.game_fps_avg))state.game_fps_avg=detail.game_fps_avg;
    if(finite(detail.noclip_speed)&&document.activeElement!==$('noclipSpeed')){speed=clamp(Math.round(detail.noclip_speed),0,10);if($('noclipSpeed')){$('noclipSpeed').value=speed;$('speedValue').textContent=speed;}}
    if(Number.isInteger(detail.boost_profile)&&detail.boost_profile>=1&&detail.boost_profile<=BOOST.length){profile=detail.boost_profile-1;syncControls('boost',profile,document.activeElement);}
    if(detail.spawn_loop&&typeof detail.spawn_loop==='object'){
      const next=detail.spawn_loop;
      if(Array.isArray(next.types)){
        const types=next.types.filter(t=>t&&typeof t.name==='string');
        if(JSON.stringify(types)!==JSON.stringify(spawn.types)){
          spawn.types=types;
          document.querySelectorAll('[data-act=pick]').forEach(sel=>{sel.replaceChildren(new Option('Select NPC','-1'));types.forEach((type,i)=>sel.add(new Option(type.name,i)));});
        }
      }
      if(Number.isInteger(next.selected)&&next.selected>=-1&&next.selected<spawn.types.length)spawn.selected=next.selected;
      if(spawn.selected>=spawn.types.length)spawn.selected=-1;
      if(finite(next.level))spawn.level=clamp(next.level,0,9999);
      if(finite(next.quantity))spawn.quantity=clamp(Math.round(next.quantity),1,100);
      syncControls('pick',spawn.selected,document.activeElement);syncControls('level',spawn.level||'',document.activeElement);syncControls('quantity',spawn.quantity,document.activeElement);
    }
    refresh();
  }
  window.addEventListener('nova-state',e=>adopt(e.detail));window.addEventListener('nova-tools',e=>adopt(e.detail));window.addEventListener('nova-scale',()=>{lastNativeSize='';measure();});
  $('menu').addEventListener('transitionend',e=>{if(e.target===$('menu')&&e.propertyName==='grid-template-columns')measure();});
  document.fonts.ready.then(measure);
  navigate('aim');measure();
})();
