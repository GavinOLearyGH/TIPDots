import {TYPES,RECIPES,newHole,act,playComputerTurn,scoreHand,visibleCards,revealCount,signed,topDiscard,seededRng} from './engine.mjs?v=0.1.0';
import {createMatch,currentHole,advanceMatch,matchStatus,serializeMatch,restoreMatch,scorecardRows,standingText,SAVE_KEY} from './match.mjs?v=0.1d1';
const root=document.querySelector('#game');
const isLab=document.body.dataset.mode==='lab';
const lab=isLab?await import('./lab-strategies.mjs?v=0.1c1'):null;
let settings={seed:101,profile:'basic',starter:0},hints=false;
const makeHole=starter=>newHole({starter,...(isLab?{rng:seededRng(settings.seed)}:{})});
let hole=1, starter=0, game=isLab?makeHole(0):null, rejectMode=false, timer=null;
let mode=isLab?'lab':'menu',savedMatch=null,storageFailed=false;
if(!isLab)try{const raw=localStorage.getItem(SAVE_KEY);if(raw)savedMatch=restoreMatch(raw);}catch(e){storageFailed=true;}
function persist(){
 if(mode!=='match')return;
 try{localStorage.setItem(SAVE_KEY,serializeMatch(savedMatch));storageFailed=false;}catch(e){storageFailed=true;}
 updateStorageNotice();
}
function updateStorageNotice(){
 const el=document.querySelector('#save-status');if(!el)return;
 el.hidden=!storageFailed;
 el.textContent=storageFailed?'This device could not restore or save the match. Keep this page open to continue.':'';
}
function updateMenu(){
 const button=document.querySelector('#resume-match');if(!button)return;
 button.hidden=!savedMatch;
 if(savedMatch){const st=matchStatus(savedMatch);button.querySelector('strong').textContent=st.complete?'View last match':'Resume Play 9';document.querySelector('#resume-detail').textContent=st.complete?st.result:'Hole '+st.hole+' of 9 · '+st.standing;}
 updateStorageNotice();
}
function showMenu(focus=false){
 clearTimeout(timer);timer=null;mode='menu';game=null;rejectMode=false;
 document.body.classList.remove('playing');root.hidden=true;root.innerHTML='';
 document.querySelector('#mode-picker').hidden=false;document.querySelector('#game-controls').hidden=true;
 document.querySelector('#page-heading').textContent='Trouble is opportunity.';updateMenu();
 if(focus)document.querySelector('[data-mode="quick"]').focus({preventScroll:true});
 window.scrollTo({top:0,behavior:'instant'});
}
function openGame(nextMode,resume=false){
 clearTimeout(timer);timer=null;mode=nextMode;rejectMode=false;
 if(mode==='match'){
  if(!resume)savedMatch=createMatch();
  game=currentHole(savedMatch);hole=savedMatch.holes.length;starter=game.starter;persist();
 }else{hole=1;starter=0;game=makeHole(starter);}
 document.body.classList.add('playing');document.querySelector('#mode-picker').hidden=true;
 root.hidden=false;document.querySelector('#game-controls').hidden=false;
 document.querySelector('#page-heading').textContent=mode==='match'?'Play 9':'Quick Hole';
 render({focus:true,effect:resume?'':'deal'});schedule();window.scrollTo({top:0,behavior:'instant'});
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cardName=type=>TYPES[type].name;
const chip=t=>'<span class="type-chip '+TYPES[t].category.toLowerCase()+'">'+esc(cardName(t))+'</span>';
function face(card,{hidden=false,deck=false,group=null,button=false,index=0,enabled=false,effect='',delay=0}={}){
  const def=hidden?null:TYPES[card.type], cls='playing-card '+(hidden?'back':def.category.toLowerCase())+(group?' matched':'')+(effect?' '+effect:'');
  const content=hidden?(deck?'<span class="deck-brand">TIP<small>Dots</small></span>':'<span class="card-symbol" aria-hidden="true">◆</span><span class="card-name">Hidden</span>'):
    (def.penalty?'<span class="card-penalty'+(group?' saved':'')+'">'+(group?'Saved':signed(def.penalty))+'</span>':'')+
    '<span class="card-symbol" aria-hidden="true">'+def.symbol+'</span><span class="card-name">'+esc(def.name)+'</span><span class="card-category">'+def.category+'</span>'+
    (group?'<span class="group-tag" aria-hidden="true">'+group.letter+'</span>':'');
  const label=hidden?'Hidden card':def.name+(def.penalty?(group?', trouble resolved':', unresolved penalty '+signed(def.penalty)):'')+(group?', '+group.name+' combination '+group.letter:'');
  const delta=effect==='deal-in'?' style="--delay:'+delay+'ms"':'';
  if(button) return '<button type="button" class="'+cls+'" data-slot="'+index+'" aria-label="Card '+(index+1)+': '+label+'" '+(enabled?'':'disabled')+delta+'>'+content+'</button>';
  return '<div class="'+cls+'" role="img" aria-label="'+label+'"'+delta+'>'+content+'</div>';
}
function scoreChips(score){
  const earned=score.recipes.map((r,j)=>'<span class="earned"><span class="recipe-letter">'+String.fromCharCode(65+j)+'</span>'+esc(r.name)+' <strong>+'+r.dots+'</strong></span>');
  const penalties=score.penalties.map(c=>'<span class="penalty-chip">'+esc(cardName(c.type))+' '+signed(c.dots)+'</span>');
  return '<div class="score-chips" aria-label="Scoring breakdown">'+[...earned,...penalties].join('')+(earned.length+penalties.length?'':'<span class="no-dots">No Dots yet</span>')+'</div>';
}
function hintPanel(shown){
  if(!hints||game.phase==='ended')return '';
  const counts={};for(const c of shown)counts[c.type]=(counts[c.type]||0)+1;
  const options=RECIPES.flatMap(r=>{const missing=r.cards.filter(t=>!counts[t]);return missing.length===1?[r.name+' · needs '+cardName(missing[0])]:[];});
  return '<aside class="hint-panel"><strong>One card missing</strong><p>'+esc(options.length?options.join(' · '):'No one-card combinations from revealed cards.')+'</p><small>Revealed cards only; recipes may overlap.</small></aside>';
}
function seat(i,effect){
  const p=game.players[i], own=i===0, shown=visibleCards(p),
    result=game.phase==='ended'?game.results[i]:scoreHand(shown), groups=new Map(),
    active=game.phase!=='ended'&&game.active===0&&game.phase==='resolve';
  result.recipes.forEach((r,j)=>r.cardIds.forEach(id=>groups.set(id,{letter:String.fromCharCode(65+j),name:r.name})));
  return '<section aria-label="'+(own?'Your':'Computer')+' hand"><div class="seat-head"><div class="seat-name">'+(own?'You':'Computer')+' <small>'+revealCount(p)+'/6 revealed'+(game.phase!=='ended'&&game.finisher===i?' · locked':'')+'</small></div><span class="visible-score">'+(game.phase==='ended'?'Final Dots':'Visible Dots')+' <strong>'+signed(result.total)+'</strong></span></div><div class="'+(own?'player-grid':'opponent-grid')+'">'+p.slots.map((s,index)=>face(s.card,{hidden:!s.revealed,group:s.revealed?groups.get(s.card.id):null,button:own,index,enabled:own&&active&&(!rejectMode||!s.revealed),effect:effect==='deal'?'deal-in':effect==='move'&&game.lastMove?.player===i&&game.lastMove?.index===index?'slot-enter':'',delay:index*24})).join('')+'</div>'+scoreChips(result)+(own?hintPanel(shown):'')+'</section>';
}
function moveText(m){
  if(!m)return '';
  const who=m.player===0?'You':'Computer';
  if(m.type==='swap')return who+': played '+cardName(m.incoming)+' · discarded '+cardName(m.outgoing)+'.';
  return who+': discarded '+cardName(m.outgoing)+' · revealed '+cardName(m.revealed)+'.';
}
function middle(effect){
  if(game.phase==='ended')return resultPanel();
  const player=game.active===0,active=game.phase==='draw'&&player,pending=game.phase==='resolve'&&player;
  const title=!player?'Computer’s turn':pending?'Choose how to play':'Choose a pile';
  let body='',instruction='';
  if(pending){
    const name=cardName(game.pending.type), from=game.source==='stock'?'From deck':'From discard';
    body='<div class="pending-layout"><div class="drawn-card"><small>'+from+'</small>'+face(game.pending,{effect:effect==='draw'?'draw-in':''})+'</div><div class="pending-actions" aria-label="Drawn card choices">'+
      '<button type="button" class="choice'+(!rejectMode?' chosen':'')+'" data-choice="play" aria-pressed="'+!rejectMode+'"><strong>Play &amp; swap</strong><small>Keep '+esc(name)+'</small></button>'+
      (game.source==='stock'?'<button type="button" class="choice'+(rejectMode?' chosen':'')+'" id="reject" data-choice="reveal" aria-pressed="'+rejectMode+'"><strong>Discard &amp; reveal</strong><small>Turn over a hidden card</small></button>':'<small class="choice-note">A card taken from the discard must be played.</small>')+'</div></div>';
    instruction=rejectMode?'Tap a hidden card below. '+name+' goes to the discard pile.':'Tap a card in your hand. '+name+' replaces it; the old card goes to discard.';
  }else{
    const discard=topDiscard(game);
    body='<div class="piles"><button type="button" class="pile" data-draw="stock" aria-label="Draw from deck, '+game.stock.length+' cards remaining" '+(active&&game.stock.length?'':'disabled')+'>'+face(null,{hidden:true,deck:true})+'<span class="pile-label">Draw deck</span><span class="pile-count">Mystery card</span></button><button type="button" class="pile" data-draw="discard" aria-label="'+(discard?'Take '+cardName(discard.type)+' from discard pile':'Discard pile empty')+'" '+(active&&discard?'':'disabled')+'>'+(discard?face(discard,{effect:effect==='move'?'discard-enter':''}):'<div class="playing-card back">Empty</div>')+'<span class="pile-label">Take discard</span><span class="pile-count">'+(discard?'Known card':'Empty')+'</span></button></div>';
    instruction=player?'Tap either pile to start your turn.':'The computer is playing a card.';
  }
  return '<section class="middle move-area" aria-label="Play area"><div class="move-head" role="status"><strong>'+title+'</strong><span>'+(pending?'Card drawn':active?game.stock.length+' cards in deck':'Please wait')+'</span></div>'+body+'<p class="move-instruction" aria-live="polite">'+esc(instruction)+'</p></section>';
}
function matchBar(){
 const st=matchStatus(savedMatch);
 const cells=Array.from({length:9},(_,i)=>{
  const r=st.rows[i],cls=r?(r.point>0?'won':r.point<0?'lost':'halved'):i===hole-1&&!st.complete?'current':'';
  const label=r?(r.point>0?'won':r.point<0?'lost':'halved'):i===hole-1&&!st.complete?'current':'not played';
  return '<span class="match-cell '+cls+'" aria-label="Hole '+(i+1)+': '+label+'">'+(r?(r.point>0?'W':r.point<0?'L':'H'):i+1)+'</span>';
 }).join('');
 return '<div class="match-bar"><div class="match-bar-top"><div><span class="hole-label">Hole '+hole+' of 9</span><strong class="match-standing">'+esc(st.complete?st.result:st.standing)+'</strong></div><button type="button" class="scorecard-button" id="scorecard">Scorecard</button></div><div class="match-progress" aria-label="Match progress">'+cells+'</div></div>';
}
function updateScorecard(){
 if(mode!=='match')return;
 const st=matchStatus(savedMatch),rows=scorecardRows(savedMatch);
 document.querySelector('#scorecard-body').innerHTML='<div class="scorecard-summary"><strong>'+esc(st.complete?st.result:st.standing)+'</strong><p>'+st.rows.length+(st.rows.length===1?' hole':' holes')+' completed · '+(st.complete&&st.remaining?st.remaining+' unplayed · Match decided':st.remaining+' remaining')+'</p><div class="scorecard-record"><span><b>'+st.won+'</b> Won</span><span><b>'+st.halved+'</b> Halved</span><span><b>'+st.lost+'</b> Lost</span></div></div><table class="match-scorecard"><thead><tr><th scope="col">Hole</th><th scope="col">You</th><th scope="col">Computer</th><th scope="col">Match</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+r.hole+'</th><td class="'+(r.point===1?'winner-score':'')+'">'+(r.dots?signed(r.dots[0]):'—')+'</td><td class="'+(r.point===-1?'winner-score':'')+'">'+(r.dots?signed(r.dots[1]):'—')+'</td><td>'+standingText(r.lead)+'</td></tr>').join('')+'<tr class="scorecard-total"><th scope="row">Dots</th><td>'+signed(st.totals[0])+'</td><td>'+signed(st.totals[1])+'</td><td>—</td></tr></tbody></table><p class="muted">Holes won decide the match. Total Dots are for reference only.</p>';
}
function openScorecard(){updateScorecard();document.querySelector('#scorecard-dialog').showModal();}
function resultPanel(){
  const title=game.winner===null?'Hole halved':game.winner===0?'You win the hole':'Computer wins the hole';
  const reason=game.reason==='turn-limit'?'Turn limit reached · All cards counted':'Final turn complete · All cards counted';
  const labStats=isLab?'<p class="lab-result">Seed '+settings.seed+' · '+esc(lab.PROFILES[settings.profile])+'<br>Turns: you '+game.players[0].turns+', computer '+game.players[1].turns+' · First finish: '+(game.finisher===null?'Neither':game.finisher===0?'You':'Computer')+'<br>Recipes: you '+game.results[0].recipes.length+', computer '+game.results[1].recipes.length+'</p>':'';
  const st=mode==='match'?matchStatus(savedMatch):null;
  const matchResult=st?'<div class="hole-match-result"><strong>'+esc(st.complete?st.result:st.standing)+'</strong><small>'+(st.complete?'Match complete':st.remaining+(st.remaining===1?' hole remaining':' holes remaining'))+'</small></div>':'';
  const action=st?.complete?'<button class="primary" id="finish-scorecard">View match scorecard</button>': '<button class="primary" id="next-hole">'+(isLab?'Replay same deal':st?'Next hole · '+(hole+1)+' of 9':'Play another hole')+'</button>';
  return '<section class="result result-center" aria-labelledby="result-title"><h2 id="result-title" tabindex="-1">'+title+'</h2><p class="reason">'+reason+'</p><div class="compact-totals"><span>You <strong>'+signed(game.results[0].total)+'</strong></span><span>Computer <strong>'+signed(game.results[1].total)+'</strong></span></div>'+matchResult+labStats+action+'</section>';
}
function render({focus=false,effect=''}={}){
  if(!game)return;
  const ended=game.phase==='ended',active=ended?'Complete':game.active===0?'Your turn':'Computer’s turn',final=!ended&&game.finisher!==null;
  const actions=ended?'':game.history.slice(-2).map(m=>'<p>'+esc(moveText(m))+'</p>').join('');
  root.innerHTML='<div class="table'+(ended?' ended':'')+(mode==='match'?' match-table':'')+'">'+(mode==='match'?matchBar():'')+'<div class="table-top"><span>'+(mode==='match'?'':('Hole '+hole+' · '))+(ended?'All cards counted':'Turn '+Math.min(game.players[game.active].turns+1,game.maxTurns)+'/'+game.maxTurns)+'</span><span class="turn-indicator"><span class="turn-dot" aria-hidden="true"></span>'+active+'</span></div>'+(final?'<div class="final-banner" role="status">Final turn · '+(game.active===0?'Your last move':'Computer’s last move')+'</div>':'')+seat(1,effect)+middle(effect)+seat(0,effect)+(actions?'<div class="move-history" aria-label="Recent moves">'+actions+'</div>':'')+'</div>';
  root.classList.toggle('reveal-mode',rejectMode);
  document.querySelector('#restart').hidden=ended||mode==='match';
  if(mode==='match'&&document.querySelector('#scorecard-dialog').open)updateScorecard();
  if(focus&&!document.querySelector('dialog[open]')){
    if(ended){const title=document.querySelector('#result-title');title?.focus({preventScroll:true});title?.scrollIntoView({block:'nearest',behavior:'instant'});}
    else if(game.active===0&&game.phase==='resolve')root.querySelector('button[data-slot]:not(:disabled)')?.focus({preventScroll:true});
    else if(game.active===0)root.querySelector('button[data-draw]:not(:disabled)')?.focus({preventScroll:true});
  }
}
function schedule(){
  clearTimeout(timer);timer=null;
  if(game&&game.phase!=='ended'&&game.active===1) timer=setTimeout(()=>{
    timer=null;if(isLab)lab.playLabTurn(game,settings.profile);else playComputerTurn(game);persist();rejectMode=false;render({focus:true,effect:'move'});schedule();
  },650);
}
function start(next=false){
  clearTimeout(timer);timer=null;
  if(mode==='match'){
    if(!next)return;
    advanceMatch(savedMatch);hole=savedMatch.holes.length;game=currentHole(savedMatch);starter=game.starter;persist();
  }else{
    if(next&&!isLab){hole++;starter=1-starter;}
    if(isLab)starter=settings.starter;
    game=makeHole(starter);
  }
  rejectMode=false;render({focus:true,effect:'deal'});schedule();
}
root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled||!game)return;
  if(b.id==='scorecard'||b.id==='finish-scorecard'){openScorecard();return;}
  if(b.id==='next-hole'){start(true);window.scrollTo({top:0,behavior:'instant'});return;}
  if(game.active!==0||game.phase==='ended')return;
  if(b.dataset.draw&&game.phase==='draw'){act(game,{type:'draw',source:b.dataset.draw});rejectMode=false;persist();render({focus:true,effect:'draw'});return;}
  if(b.dataset.choice&&game.phase==='resolve'){
    if(b.dataset.choice==='reveal'&&game.source!=='stock')return;
    rejectMode=b.dataset.choice==='reveal';render({focus:true});return;
  }
  if(b.dataset.slot!==undefined&&game.phase==='resolve'){act(game,{type:rejectMode?'reject':'swap',index:Number(b.dataset.slot)});rejectMode=false;persist();render({focus:true,effect:'move'});schedule();}
});
document.querySelector('#guide-body').innerHTML='<p>Use each card once. The engine picks the combination of recipes worth the most net Dots.</p>'+RECIPES.map(r=>'<div class="recipe"><div><h3>'+esc(r.name)+'</h3><div class="recipe-types">'+r.cards.map(chip).join(' + ')+'</div></div><span class="recipe-dots">+'+r.dots+'</span></div>').join('')+'<h3>Unresolved trouble</h3><div class="penalties">'+Object.values(TYPES).filter(t=>t.penalty).map(t=>'<span>'+t.name+' '+signed(t.penalty)+'</span>').join('')+'</div><p class="muted">A completed recovery recipe replaces the trouble penalty. Unused position and skill cards score zero.</p><h3>The 72-card deck</h3><div class="recipe-types">'+Object.entries(TYPES).map(([t,d])=>'<span class="type-chip '+d.category.toLowerCase()+'">'+d.name+' × '+d.count+'</span>').join('')+'</div>';
for(const key of ['guide','rules','products']){
  const b=document.getElementById(key), dlg=document.getElementById(key+'-dialog');
  b.addEventListener('click',()=>dlg.showModal());
  dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('click',e=>{if(e.target===dlg){const rect=dlg.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close();}});
  dlg.addEventListener('close',()=>{const trigger=key==='rules'&&mode==='menu'?document.querySelector('#welcome-rules'):b;trigger?.focus({preventScroll:true});});
}
document.querySelector('#products-dialog').addEventListener('click',e=>{if(e.target.closest('a')&&game&&mode!=='match'&&game.phase!=='ended'&&!confirm('Leave this hole? Progress in this preview is not saved.'))e.preventDefault();});
document.querySelector('#restart').addEventListener('click',()=>{if(game&&confirm(isLab?'Replay this seeded deal?':'Restart this hole with a fresh deck?'))start();});
document.querySelector('#hints').addEventListener('click',e=>{hints=!hints;e.currentTarget.setAttribute('aria-pressed',String(hints));e.currentTarget.textContent='Recipe hints: '+(hints?'on':'off');render();});
if(isLab){
 const form=document.querySelector('#lab-settings'),note=document.querySelector('#lab-note');
 form.addEventListener('submit',e=>{
  e.preventDefault();const d=new FormData(form),seed=Number(d.get('seed')),profile=String(d.get('profile')),first=Number(d.get('starter'));
  if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Object.hasOwn(lab.PROFILES,profile)||![0,1].includes(first))return;
  if(game.phase!=='ended'&&(game.history.length||game.pending)&&!confirm('Replace this test hole?'))return;
  settings={seed,profile,starter:first};hole=1;note.textContent='Active deal: seed '+seed+' · '+lab.PROFILES[profile]+' · '+(first===0?'You start':'Computer starts');start();
 });
 note.textContent='Active deal: seed 101 · Standard opponent · You start';
}
if(isLab){document.body.classList.add('playing');render({effect:'deal'});schedule();}
else {
 document.querySelector('#welcome-rules').addEventListener('click',()=>document.querySelector('#rules-dialog').showModal());
 document.querySelector('#mode-picker').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='resume-match'&&savedMatch){openGame('match',true);return;}
  if(b.dataset.mode==='quick'){openGame('quick');return;}
  if(b.dataset.mode==='match'){
   if(savedMatch&&!matchStatus(savedMatch).complete&&!confirm('Start a new match? The saved match will be replaced.'))return;
   openGame('match');
  }
 });
 document.querySelector('#menu').addEventListener('click',()=>{
  if(mode==='quick'&&game.phase!=='ended'&&(game.history.length||game.pending)&&!confirm('Leave this quick hole? It will not be saved.'))return;
  persist();showMenu(true);
 });
 const dlg=document.querySelector('#scorecard-dialog');
 dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
 dlg.addEventListener('close',()=>document.querySelector('#scorecard')?.focus({preventScroll:true}));
 updateMenu();showMenu();
}

