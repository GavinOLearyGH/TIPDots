import {TYPES,RECIPES,newHole,act,playComputerTurn,scoreHand,visibleCards,revealCount,signed,topDiscard} from './engine.mjs?v=0.1.0';
const root=document.querySelector('#game');
let hole=1, starter=0, game=newHole({starter}), rejectMode=false, timer=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cardName=type=>TYPES[type].name;
const chip=t=>'<span class="type-chip '+TYPES[t].category.toLowerCase()+'">'+esc(cardName(t))+'</span>';
function face(card,{hidden=false,deck=false,matched=false,button=false,index=0,enabled=false}={}){
  let def=hidden?null:TYPES[card.type], cls='playing-card '+(hidden?'back':def.category.toLowerCase())+(matched?' matched':'');
  let content=hidden?(deck?'<span class="deck-brand">TIP<small>Dots</small></span>':'<span class="card-symbol" aria-hidden="true">◆</span><span class="card-name">Hidden</span>'):
    (def.penalty?'<span class="card-penalty">'+signed(def.penalty)+'</span>':'')+
    '<span class="card-symbol" aria-hidden="true">'+def.symbol+'</span><span class="card-name">'+esc(def.name)+'</span><span class="card-category">'+def.category+'</span>';
  let label=hidden?'Hidden card':def.name+(def.penalty?', unresolved penalty '+signed(def.penalty):'')+(matched?', in a scoring combination':'');
  if(button) return '<button type="button" class="'+cls+'" data-slot="'+index+'" aria-label="Card '+(index+1)+': '+label+'" '+(enabled?'':'disabled')+'>'+content+'</button>';
  return '<div class="'+cls+'" aria-label="'+label+'">'+content+'</div>';
}
function seat(i){
  const p=game.players[i], own=i===0, shown=visibleCards(p),
    result=game.phase==='ended'?game.results[i]:scoreHand(shown), matched=new Set(result.recipes.flatMap(r=>r.cardIds)),
    active=game.phase!=='ended'&&game.active===0&&game.phase==='resolve';
  return '<section aria-label="'+(own?'Your':'Computer')+' hand"><div class="seat-head"><div class="seat-name">'+(own?'You':'Computer')+' <small>'+revealCount(p)+'/6 revealed</small></div><span class="visible-score">'+(game.phase==='ended'?'Final Dots':'Visible Dots')+' <strong>'+signed(result.total)+'</strong></span></div><div class="'+(own?'player-grid':'opponent-grid')+'">'+p.slots.map((s,index)=>face(s.card,{hidden:!s.revealed,matched:s.revealed&&matched.has(s.card.id),button:own,index,enabled:own&&active&&(!rejectMode||!s.revealed)})).join('')+'</div></section>';
}
function lastMove(){
  const m=game.lastMove;if(!m)return '';
  const who=m.player===0?'You':'Computer';
  if(m.type==='swap')return who+' took '+cardName(m.incoming)+' from '+(m.source==='stock'?'the deck':'the discard pile')+' and discarded '+cardName(m.outgoing)+'.';
  return who+' rejected '+cardName(m.outgoing)+' and revealed '+cardName(m.revealed)+'.';
}
function middle(){
  const active=game.phase==='draw'&&game.active===0, pending=game.phase==='resolve'&&game.active===0;
  if(pending){
    const from=game.source==='stock'?'From the deck':'From the discard pile';
    return '<div class="middle"><div class="pending-layout">'+face(game.pending)+'<div class="pending-actions"><small>'+from+'</small><strong>'+esc(cardName(game.pending.type))+'</strong><p>'+ (rejectMode?'Tap a hidden card to reveal it.': 'Tap any of your six cards to swap.')+'</p>'+
      (game.source==='stock'?'<button id="reject" type="button" aria-pressed="'+rejectMode+'">'+(rejectMode?'Cancel reveal':'Discard & reveal instead')+'</button>':'<small>Discard-pile cards must be swapped.</small>')+'</div></div></div>';
  }
  const discard=topDiscard(game);
  return '<div class="middle"><div class="piles"><button type="button" class="pile" data-draw="stock" aria-label="Draw from deck, '+game.stock.length+' cards remaining" '+(active&&game.stock.length?'':'disabled')+'>'+face(null,{hidden:true,deck:true})+'<span class="pile-label">Draw deck</span><span class="pile-count">'+game.stock.length+' cards</span></button><button type="button" class="pile" data-draw="discard" aria-label="'+(discard?'Take '+cardName(discard.type)+' from discard pile':'Discard pile empty')+'" '+(active&&discard?'':'disabled')+'>'+(discard?face(discard):'<div class="playing-card back">Empty</div>')+'<span class="pile-label">Take discard</span><span class="pile-count">'+(discard?'Face up':'Empty')+'</span></button></div></div>';
}
function message(){
  if(game.phase==='ended')return ['Hole complete','All six cards have been scored for both players.'];
  if(game.active===1)return ['Computer’s turn','The opponent is choosing a legal move.'];
  if(game.finisher===1&&game.phase==='draw')return ['Your final turn','Computer revealed all six cards. Make your last move.'];
  if(game.phase==='resolve'&&rejectMode)return ['Reveal a hidden card','The drawn card will go to the discard pile.'];
  if(game.phase==='resolve')return ['Choose a card to swap','The card you replace will be discarded.'];
  return ['Your turn','Draw a mystery card or take the known discard.'];
}
function scoreLines(s){
  let items=s.recipes.map(r=>'<div class="score-line"><span>'+esc(r.name)+'</span><strong>+'+r.dots+'</strong></div>');
  items.push(...s.penalties.map(c=>'<div class="score-line"><span>Unresolved '+esc(cardName(c.type))+'</span><strong>'+signed(c.dots)+'</strong></div>'));
  return items.join('')||'<p class="muted">No scoring combinations</p>';
}
function resultPanel(){
  if(game.phase!=='ended')return '';
  const title=game.winner===null?'Hole halved':game.winner===0?'You win the hole':'Computer wins the hole';
  const reason=game.reason==='turn-limit'?'Turn limit reached. All cards counted.':'Final turn complete. All cards counted.';
  return '<section class="result" aria-labelledby="result-title"><h2 id="result-title" tabindex="-1">'+title+'</h2><p class="reason">'+reason+'</p><div class="result-grid">'+game.results.map((s,i)=>'<div class="result-score"><h3>'+(i===0?'You':'Computer')+'</h3><div class="total">'+signed(s.total)+'</div>'+scoreLines(s)+'</div>').join('')+'</div><button class="primary" id="next-hole">Play another hole</button></section>';
}
function render({focus=false}={}){
  const [title,copy]=message(), active=game.phase==='ended'?'Complete':game.active===0?'Your turn':'Computer’s turn';
  root.innerHTML='<div class="table"><div class="table-top"><span>Hole '+hole+' · Turn '+Math.min(game.players[game.active].turns+(game.phase==='ended'?0:1),game.maxTurns)+'/'+game.maxTurns+'</span><span class="turn-indicator"><span class="turn-dot" aria-hidden="true"></span>'+active+'</span></div>'+seat(1)+middle()+seat(0)+'<div class="notice" aria-live="polite" role="status"><strong>'+title+'</strong><p>'+copy+'</p>'+(lastMove()?'<p class="last-action">'+esc(lastMove())+'</p>':'')+'</div></div>'+resultPanel();
  document.querySelector('#restart').hidden=game.phase==='ended';
  if(focus){
    if(game.phase==='ended')document.querySelector('#result-title')?.focus({preventScroll:true});
    else if(game.active===0&&game.phase==='resolve')root.querySelector('button[data-slot]:not(:disabled)')?.focus({preventScroll:true});
    else if(game.active===0)root.querySelector('button[data-draw]:not(:disabled)')?.focus({preventScroll:true});
  }
}
function schedule(){
  clearTimeout(timer);timer=null;
  if(game.phase!=='ended'&&game.active===1) timer=setTimeout(()=>{
    timer=null;playComputerTurn(game);rejectMode=false;render({focus:true});schedule();
  },650);
}
function start(next=false){
  clearTimeout(timer);timer=null;
  if(next){hole++;starter=1-starter;}
  game=newHole({starter});rejectMode=false;render({focus:true});schedule();
}
root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='next-hole'){start(true);window.scrollTo({top:0,behavior:'instant'});return;}
  if(game.active!==0||game.phase==='ended')return;
  if(b.dataset.draw && game.phase==='draw'){act(game,{type:'draw',source:b.dataset.draw});rejectMode=false;render({focus:true});return;}
  if(b.id==='reject'&&game.phase==='resolve'&&game.source==='stock'){rejectMode=!rejectMode;render({focus:true});return;}
  if(b.dataset.slot!==undefined&&game.phase==='resolve'){act(game,{type:rejectMode?'reject':'swap',index:Number(b.dataset.slot)});rejectMode=false;render({focus:true});schedule();}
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
document.querySelector('#restart').addEventListener('click',()=>{if(confirm('Restart this hole with a fresh deck?'))start();});
render();schedule();
