import {TYPES,RECIPES,newHole,act,playComputerTurn,scoreHand,visibleCards,revealCount,signed,topDiscard,seededRng} from './engine.mjs?v=0.1.0';
const root=document.querySelector('#game');
const isLab=document.body.dataset.mode==='lab';
const lab=isLab?await import('./lab-strategies.mjs?v=0.1c1'):null;
let settings={seed:101,profile:'basic',starter:0},hints=false;
const makeHole=starter=>newHole({starter,...(isLab?{rng:seededRng(settings.seed)}:{})});
let hole=1, starter=0, game=makeHole(starter), rejectMode=false, timer=null;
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
function lastMove(){
  const m=game.lastMove;if(!m)return '';
  const who=m.player===0?'You':'Computer';
  if(m.type==='swap')return who+' took '+cardName(m.incoming)+' from '+(m.source==='stock'?'the deck':'the discard pile')+' and discarded '+cardName(m.outgoing)+'.';
  return who+' rejected '+cardName(m.outgoing)+' and revealed '+cardName(m.revealed)+'.';
}
function middle(effect){
  if(game.phase==='ended')return resultPanel();
  const active=game.phase==='draw'&&game.active===0, pending=game.phase==='resolve'&&game.active===0;
  if(pending){
    const from=game.source==='stock'?'From the deck':'From the discard pile';
    return '<div class="middle"><div class="pending-layout">'+face(game.pending,{effect:effect==='draw'?'draw-in':''})+'<div class="pending-actions"><small>'+from+'</small><strong>'+esc(cardName(game.pending.type))+'</strong><p>'+ (rejectMode?'Tap a hidden card to reveal it.': 'Tap any of your six cards to swap.')+'</p>'+
      (game.source==='stock'?'<button id="reject" type="button" aria-pressed="'+rejectMode+'">'+(rejectMode?'Cancel reveal':'Discard & reveal instead')+'</button>':'<small>Discard-pile cards must be swapped.</small>')+'</div></div></div>';
  }
  const discard=topDiscard(game);
  return '<div class="middle"><div class="piles"><button type="button" class="pile" data-draw="stock" aria-label="Draw from deck, '+game.stock.length+' cards remaining" '+(active&&game.stock.length?'':'disabled')+'>'+face(null,{hidden:true,deck:true})+'<span class="pile-label">Draw deck</span><span class="pile-count">'+game.stock.length+' cards</span></button><button type="button" class="pile" data-draw="discard" aria-label="'+(discard?'Take '+cardName(discard.type)+' from discard pile':'Discard pile empty')+'" '+(active&&discard?'':'disabled')+'>'+(discard?face(discard,{effect:effect==='move'?'discard-enter':''}):'<div class="playing-card back">Empty</div>')+'<span class="pile-label">Take discard</span><span class="pile-count">'+(discard?'Face up':'Empty')+'</span></button></div></div>';
}
function message(){
  if(game.phase==='ended')return ['Hole complete','All six cards have been scored for both players.'];
  if(game.active===1)return ['Computer’s turn','The opponent is choosing a legal move.'];
  if(game.finisher===1&&game.phase==='draw')return ['Your final turn','Computer revealed all six cards. Make your last move.'];
  if(game.phase==='resolve'&&rejectMode)return ['Reveal a hidden card','The drawn card will go to the discard pile.'];
  if(game.phase==='resolve')return ['Choose a card to swap','The card you replace will be discarded.'];
  return ['Your turn','Draw a mystery card or take the known discard.'];
}
function resultPanel(){
  const title=game.winner===null?'Hole halved':game.winner===0?'You win the hole':'Computer wins the hole';
  const reason=game.reason==='turn-limit'?'Turn limit reached · All cards counted':'Final turn complete · All cards counted';
  const labStats=isLab?'<p class="lab-result">Seed '+settings.seed+' · '+esc(lab.PROFILES[settings.profile])+'<br>Turns: you '+game.players[0].turns+', computer '+game.players[1].turns+' · First finish: '+(game.finisher===null?'Neither':game.finisher===0?'You':'Computer')+'<br>Recipes: you '+game.results[0].recipes.length+', computer '+game.results[1].recipes.length+'</p>':'';
  return '<section class="result result-center" aria-labelledby="result-title"><h2 id="result-title" tabindex="-1">'+title+'</h2><p class="reason">'+reason+'</p><div class="compact-totals"><span>You <strong>'+signed(game.results[0].total)+'</strong></span><span>Computer <strong>'+signed(game.results[1].total)+'</strong></span></div>'+labStats+'<button class="primary" id="next-hole">'+(isLab?'Replay same deal':'Play another hole')+'</button></section>';
}
function render({focus=false,effect=''}={}){
  const [title,copy]=message(), ended=game.phase==='ended', active=ended?'Complete':game.active===0?'Your turn':'Computer’s turn';
  const final=!ended&&game.finisher!==null;
  root.innerHTML='<div class="table'+(ended?' ended':'')+'"><div class="table-top"><span>Hole '+hole+' · '+(ended?'Complete':'Turn '+Math.min(game.players[game.active].turns+1,game.maxTurns)+'/'+game.maxTurns)+'</span><span class="turn-indicator"><span class="turn-dot" aria-hidden="true"></span>'+active+'</span></div>'+(final?'<div class="final-banner" role="status">Final turn · '+(game.active===0?'Your last move':'Computer’s last move')+'</div>':'')+seat(1,effect)+middle(effect)+seat(0,effect)+(ended?'':'<div class="notice" aria-live="polite" role="status"><strong>'+title+'</strong><p>'+copy+'</p>'+(lastMove()?'<p class="last-action">'+esc(lastMove())+'</p>':'')+'</div>')+'</div>';
  document.querySelector('#restart').hidden=ended;
  if(focus){
    if(ended){const title=document.querySelector('#result-title');title?.focus({preventScroll:true});title?.scrollIntoView({block:'nearest',behavior:'instant'});}
    else if(game.active===0&&game.phase==='resolve')root.querySelector('button[data-slot]:not(:disabled)')?.focus({preventScroll:true});
    else if(game.active===0)root.querySelector('button[data-draw]:not(:disabled)')?.focus({preventScroll:true});
  }
}
function schedule(){
  clearTimeout(timer);timer=null;
  if(game.phase!=='ended'&&game.active===1) timer=setTimeout(()=>{
    timer=null;if(isLab)lab.playLabTurn(game,settings.profile);else playComputerTurn(game);rejectMode=false;render({focus:true,effect:'move'});schedule();
  },650);
}
function start(next=false){
  clearTimeout(timer);timer=null;
  if(next&&!isLab){hole++;starter=1-starter;}
  if(isLab)starter=settings.starter;
  game=makeHole(starter);rejectMode=false;render({focus:true,effect:'deal'});schedule();
}
root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='next-hole'){start(true);window.scrollTo({top:0,behavior:'instant'});return;}
  if(game.active!==0||game.phase==='ended')return;
  if(b.dataset.draw && game.phase==='draw'){act(game,{type:'draw',source:b.dataset.draw});rejectMode=false;render({focus:true,effect:'draw'});return;}
  if(b.id==='reject'&&game.phase==='resolve'&&game.source==='stock'){rejectMode=!rejectMode;render({focus:true});return;}
  if(b.dataset.slot!==undefined&&game.phase==='resolve'){act(game,{type:rejectMode?'reject':'swap',index:Number(b.dataset.slot)});rejectMode=false;render({focus:true,effect:'move'});schedule();}
});
document.querySelector('#guide-body').innerHTML='<p>Use each card once. The engine picks the combination of recipes worth the most net Dots.</p>'+RECIPES.map(r=>'<div class="recipe"><div><h3>'+esc(r.name)+'</h3><div class="recipe-types">'+r.cards.map(chip).join(' + ')+'</div></div><span class="recipe-dots">+'+r.dots+'</span></div>').join('')+'<h3>Unresolved trouble</h3><div class="penalties">'+Object.values(TYPES).filter(t=>t.penalty).map(t=>'<span>'+t.name+' '+signed(t.penalty)+'</span>').join('')+'</div><p class="muted">A completed recovery recipe replaces the trouble penalty. Unused position and skill cards score zero.</p><h3>The 72-card deck</h3><div class="recipe-types">'+Object.entries(TYPES).map(([t,d])=>'<span class="type-chip '+d.category.toLowerCase()+'">'+d.name+' × '+d.count+'</span>').join('')+'</div>';
for(const key of ['guide','rules','products']){
  const b=document.getElementById(key), dlg=document.getElementById(key+'-dialog');
  b.addEventListener('click',()=>dlg.showModal());
  dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('click',e=>{if(e.target===dlg){const rect=dlg.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close();}});
  dlg.addEventListener('close',()=>b.focus({preventScroll:true}));
}
document.querySelector('#products-dialog').addEventListener('click',e=>{if(e.target.closest('a')&&game.phase!=='ended'&&!confirm('Leave this hole? Progress in this preview is not saved.'))e.preventDefault();});
document.querySelector('#restart').addEventListener('click',()=>{if(confirm(isLab?'Replay this seeded deal?':'Restart this hole with a fresh deck?'))start();});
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
render({effect:'deal'});schedule();
