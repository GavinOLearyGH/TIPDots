import {TYPES,RULESETS,STANDARD_RULESET,recipesFor,newHole,act,computerMove,scoreHand,visibleCards,revealCount,signed,seededRng} from './engine.mjs?v=0.1f';
import {equalArnieRoute} from './score-explanation.mjs?v=0.1f';
import {pileInteraction} from './pile-interaction.mjs?v=0.1f';
import {createMatch,currentHole,advanceMatch,matchStatus,serializeMatch,restoreMatch,scorecardRows,standingText,SAVE_KEY,COURSE_ID,COURSE_PAR} from './match.mjs?v=0.1h';
import {canHold,holdsUsed,variantAct,chooseCourseMove} from './course-rules.mjs?v=0.1h';
import {TURN_TIMING,motionEnabled,rememberCards,animateDraw,animateMove,animateDeal,animateOpeningReveal} from './table-motion.mjs?v=0.1j';
import {publishActivity,clearActivity} from './vendor/tipcore-activity-1.1.0/status-v1.mjs';
import {createDotsTouch} from './daily-touch.mjs?v=0.1j.1';
import {CLUBHOUSE} from './vendor/tipcore-clubhouse-0.2.0/menu.mjs';
const root=document.querySelector('#game');
const isLab=document.body.dataset.mode==='lab';
const touch=isLab?null:createDotsTouch();
let touchMatch=null,touchHole=null;
const pendingTouch=new Set();
const clubhouseAvailable=!isLab&&location.protocol==='https:'&&location.hostname===new URL(CLUBHOUSE.href).hostname;
let leavingGame=false;
const lab=isLab?await import('./lab-intelligence.mjs?v=0.1i.1'):null;
const trial=lab;
const review=lab;
const comparisons=new Map();let recordedGame=null,hintsUsed=false;
let settings={seed:101,profile:'basic',starter:0,ruleset:'arnie',par:4,holdOnce:true},hints=false;
const makeHole=starter=>isLab?trial.newTrialHole({...settings,starter}):newHole({starter,ruleset:STANDARD_RULESET});
let hole=1, starter=0, game=isLab?makeHole(0):null, wantsSwap=false, timer=null, settling=false, dealing='';
let mode=isLab?'lab':'menu',savedMatch=null,storageFailed=false;
// TIPDots alone validates and owns the saved match. Activity is optional metadata.
function syncActivity(raw){
 try{
  if(savedMatch&&!matchStatus(savedMatch).complete&&raw)publishActivity(localStorage,'tipdots',SAVE_KEY,raw,'Play '+savedMatch.length,{resumeId:'match'});
  else clearActivity(localStorage,'tipdots');
 }catch{}
}
if(!isLab){
 let raw=null;
 try{raw=localStorage.getItem(SAVE_KEY);if(raw)savedMatch=restoreMatch(raw);}catch(e){storageFailed=true;raw=null;}
 syncActivity(raw);
}
function persist(){
 if(mode!=='match')return;
 try{const raw=serializeMatch(savedMatch);localStorage.setItem(SAVE_KEY,raw);if(touchMatch)touch?.saved(touchMatch,raw);storageFailed=false;syncActivity(raw);}catch(e){touch?.saveFailed(touchMatch);storageFailed=true;syncActivity(null);}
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
 if(savedMatch){const st=matchStatus(savedMatch);button.querySelector('strong').textContent=st.complete?'View last match':'Resume Play '+savedMatch.length;document.querySelector('#resume-detail').textContent=(st.complete?'Play '+savedMatch.length+' · '+st.result:'Hole '+st.hole+' of '+savedMatch.length+' · '+st.standing)+(savedMatch.course===COURSE_ID?' · Par 36':savedMatch.ruleset==='classic'?' · Original rules':savedMatch.length===9?' · Original table':'');}
 updateStorageNotice();
}
function showMenu(focus=false){
 clearTimeout(timer);timer=null;settling=false;dealing='';mode='menu';game=null;wantsSwap=false;
 document.body.classList.remove('playing','table-focus');root.hidden=true;root.innerHTML='';
 document.querySelector('#game-menu').hidden=true;
 document.querySelector('.heading').append(document.querySelector('#guide'));
 document.body.style.removeProperty('--fit-card');document.body.style.removeProperty('--fit-pile');
 document.querySelector('#mode-picker').hidden=false;document.querySelector('#game-controls').hidden=true;
 document.querySelector('#page-heading').textContent='Trouble is opportunity.';renderGuide();updateMenu();
 if(focus)document.querySelector('[data-mode="quick"]').focus({preventScroll:true});
 window.scrollTo({top:0,behavior:'instant'});
}
function openGame(nextMode,resume=false,length=9){
 clearTimeout(timer);timer=null;settling=false;dealing='';mode=nextMode;wantsSwap=false;
 if(mode==='match'){
  if(!resume)savedMatch=createMatch({length,...(length===9?{course:COURSE_ID}:{})});
  game=currentHole(savedMatch);hole=savedMatch.holes.length;starter=game.starter;touchMatch=resume&&matchStatus(savedMatch).complete?null:touch?.match(savedMatch,{freshMatch:!resume});persist();touchHole=touch?.hole(touchMatch,savedMatch);
 }else{hole=1;starter=0;game=makeHole(starter);touchHole=touch?.quick();}
 document.body.classList.add('playing','table-focus');document.querySelector('#mode-picker').hidden=true;
 root.hidden=false;document.querySelector('#game-controls').hidden=false;
 document.querySelector('#game-menu').hidden=false;
 document.querySelector('#game-controls').prepend(document.querySelector('#guide'));
 document.querySelector('#page-heading').textContent=mode==='match'?'Play '+savedMatch.length:'Play 1';renderGuide();
 if(resume){render({focus:true});schedule();}else beginDeal();window.scrollTo({top:0,behavior:'instant'});
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cardName=type=>TYPES[type].name;
const chip=t=>'<span class="type-chip '+TYPES[t].category.toLowerCase()+'">'+esc(cardName(t))+'</span>';
function face(card,{hidden=false,deck=false,group=null,button=false,index=0,enabled=false,action='',effect='',delay=0}={}){
  const def=hidden?null:TYPES[card.type], cls='playing-card '+(hidden?'back':def.category.toLowerCase())+(group?' matched':'')+(effect?' '+effect:'');
  const content=hidden?(deck?'<span class="deck-brand">TIP<small>Dots</small></span>':'<span class="card-symbol" aria-hidden="true">◆</span><span class="card-name">'+(action==='reject'?'Reveal':'Hidden')+'</span>'):
    (def.penalty?'<span class="card-penalty'+(group?' saved':'')+'">'+(group?'Saved':signed(def.penalty))+'</span>':'')+
    '<span class="card-symbol" aria-hidden="true">'+def.symbol+'</span><span class="card-name">'+esc(def.name)+'</span><span class="card-category">'+def.category+'</span>'+
    (group?'<span class="group-tag" aria-hidden="true">'+group.letter+'</span>':'');
  const label=hidden?'Hidden card':def.name+(def.penalty?(group?', trouble resolved':', unresolved penalty '+signed(def.penalty)):'')+(group?', '+group.name+' combination '+group.letter:'');
  const delta=effect==='deal-in'?' style="--delay:'+delay+'ms"':'';
  if(button) return '<button type="button" class="'+cls+'" data-slot="'+index+'"'+(action?' data-action="'+action+'"':'')+' aria-label="Card '+(index+1)+': '+label+(action?(action==='reject'?' · Reveal':' · Swap'):'')+'" '+(enabled?'':'disabled')+delta+'>'+content+'</button>';
  return '<div class="'+cls+'" role="img" aria-label="'+label+'"'+delta+'>'+content+'</div>';
}
function scoreChips(score){
  const earned=score.recipes.map((r,j)=>'<span class="earned"><span class="recipe-letter">'+String.fromCharCode(65+j)+'</span>'+esc(r.name)+' <strong>+'+r.dots+'</strong></span>');
  const penalties=score.penalties.map(c=>'<span class="penalty-chip">'+esc(cardName(c.type))+' '+signed(c.dots)+'</span>');
  return '<div class="score-chips" aria-label="Scoring breakdown">'+[...earned,...penalties].join('')+(earned.length+penalties.length?'':'<span class="no-dots">No Dots yet</span>')+'</div>';
}
function hintContent(shown){
  const counts={};for(const c of shown)counts[c.type]=(counts[c.type]||0)+1;
  const options=recipesFor(game.ruleset).flatMap(r=>{const missing=r.cards.filter(t=>!counts[t]);return missing.length===1?[r.name+' · needs '+cardName(missing[0])]:[];});
  return '<strong>One card missing</strong><p>'+esc(options.length?options.join(' · '):'No one-card combinations from revealed cards.')+'</p><small>Revealed cards only; recipes may overlap.</small>';
}
function hintPanel(shown){return isLab&&hints&&game.phase!=='ended'?'<aside class="hint-panel">'+hintContent(shown)+'</aside>':'';}
function equalRoute(shown,score){
  if(game.phase!=='ended'||game.ruleset!=='arnie')return '';
  const alt=equalArnieRoute(shown,score,game.ruleset);if(!alt)return '';
  const parts=[...alt.recipes.map(r=>r.name+' '+signed(r.dots)),...alt.penalties.map(p=>cardName(p.type)+' '+signed(p.dots))];
  return '<details class="equal-route"><summary>Equal scoring route · '+signed(alt.total)+'</summary><p>'+esc(parts.join(' · '))+'</p><small>Alternative only, not extra Dots.</small></details>';
}
function seat(i,effect,interaction){
  const p=game.players[i], own=i===0, shown=visibleCards(p),
    result=game.phase==='ended'?game.results[i]:scoreHand(shown,game.ruleset), groups=new Map(),
    allowed=new Map(interaction.slots.map(a=>[a.index,a.type]));
  result.recipes.forEach((r,j)=>r.cardIds.forEach(id=>groups.set(id,{letter:String.fromCharCode(65+j),name:r.name})));
  return '<section class="seat" aria-label="'+(own?'Your':'TIP')+' hand"><div class="seat-head"><div class="seat-name">'+(own?'You':'TIP')+' <small>'+revealCount(p)+'/6 revealed'+(game.phase!=='ended'&&game.finisher===i?' · locked':'')+'</small></div><span class="visible-score">'+(game.phase==='ended'?'Final Dots':'Visible Dots')+' <strong>'+signed(result.total)+'</strong></span></div><div class="'+(own?'player-grid':'opponent-grid')+'">'+p.slots.map((s,index)=>face(s.card,{hidden:dealing==='cards'||!s.revealed,group:dealing!=='cards'&&s.revealed?groups.get(s.card.id):null,button:own,index,enabled:own&&allowed.has(index),action:own?(allowed.get(index)||''):'',effect:effect==='deal'?'deal-in':'',delay:index*24})).join('')+'</div>'+scoreChips(result)+equalRoute(shown,result)+(own?hintPanel(shown):'')+'</section>';
}
function moveText(m){
  if(!m)return '';
  const who=m.player===0?'You':'TIP';
  if(m.type==='hold')return who+': held · discarded '+cardName(m.outgoing)+'.';
  if(m.type==='swap')return who+': played '+cardName(m.incoming)+' · discarded '+cardName(m.outgoing)+'.';
  return who+': discarded '+cardName(m.outgoing)+' · revealed '+cardName(m.revealed)+'.';
}
function middle(effect,view){
  if(game.phase==='ended')return resultPanel();
  const tipPending=game.active===1&&game.phase==='resolve';
  const active=dealing==='cards'?null:tipPending?game.pending:view.activeCard,activeEnabled=Boolean(view.take||view.toggle);
  const activeLabel=dealing==='cards'?'Active Pile being dealt':active?(tipPending?'TIP drew '+cardName(active.type):view.pending?(view.selected?(view.toggle?'Deselect':'Selected'):'Select')+' Active Pile: '+cardName(active.type):'Take '+cardName(active.type)+' from Active Pile'):'Active Pile empty';
  const activeAttrs=view.pending?' aria-pressed="'+view.selected+'"':'';
  const stack=(card,count)=>'<span class="pile-stack'+(count>1?' stacked':'')+'">'+(card??'<span class="playing-card back">Empty</span>')+'</span>';
  const activeCard=dealing==='cards'?face(null,{hidden:true}):active?face(active):null;
  const holdControl=view.human&&canHold(game)&&!view.selected?'<div class="hold-row"><button type="button" class="hold-button" id="hold" aria-label="Hold once — discard without revealing">Hold</button></div>':'';
  return '<section class="middle move-area pile-table" aria-label="Play area"><div class="piles">'+
    '<div class="stock-count" aria-hidden="true"><strong>'+game.stock.length+'</strong><span>cards left</span></div>'+
    '<button type="button" class="pile draw-pile" data-draw="stock" aria-describedby="pile-instruction" aria-label="Draw from Draw Pile, '+game.stock.length+' cards remaining" '+(view.draw?'':'disabled')+'>'+stack(face(null,{hidden:true,deck:true}),game.stock.length)+'<span class="pile-label">Draw Pile</span></button>'+
    '<button type="button" class="pile active-pile'+(view.selected?' selected':'')+'" data-active-pile data-draw="discard" aria-describedby="pile-instruction" aria-label="'+esc(activeLabel)+'"'+activeAttrs+' '+(activeEnabled?'':'disabled')+'>'+stack(activeCard,view.activeCount+(tipPending?1:0))+'<span class="pile-label pile-count'+(view.selected?' active-selected':view.pending?' active-unselected':'')+'">'+(view.selected?'✓ Selected':view.pending?'Tap to select':tipPending?'TIP drew':'Active Pile')+'</span></button>'+
    holdControl+'</div><p class="sr-only" id="pile-instruction" aria-live="polite">'+esc((dealing?'Dealing cards.':tipPending?'TIP is considering '+cardName(active.type)+'.':!view.human?(settling?'TIP’s move complete.':'TIP is thinking.'):view.instruction)+(view.human&&canHold(game)&&!view.selected?' Or tap Hold to leave your hand unchanged.':''))+'</p></section>';
}
function matchBar(turnText,active){
 const st=matchStatus(savedMatch);
 const cells=Array.from({length:savedMatch.length},(_,i)=>{
  const r=st.rows[i],cls=r?(r.point>0?'won':r.point<0?'lost':'halved'):i===hole-1&&!st.complete?'current':'';
  const label=r?(r.point>0?'won':r.point<0?'lost':'halved'):i===hole-1&&!st.complete?'current':'not played';
  return '<span class="match-cell '+cls+'" aria-label="Hole '+(i+1)+': '+label+'">'+(r?(r.point>0?'W':r.point<0?'L':'H'):i+1)+'</span>';
 }).join('');
 return '<div class="match-bar"><div class="match-bar-top"><div><span class="hole-label">Hole '+hole+' of '+savedMatch.length+(savedMatch.course===COURSE_ID?' · Par '+game.trial.par:savedMatch.ruleset==='classic'?' · Original rules':'')+'</span><strong class="match-standing">'+esc(st.complete?st.result.replace(/^Computer\b/,'TIP'):st.standing)+'</strong><span class="match-turn" role="status">'+esc(turnText)+' · '+esc(active)+'</span></div><button type="button" class="scorecard-button" id="scorecard">Scorecard</button></div><div class="match-progress" style="--match-length:'+savedMatch.length+'" aria-label="Match progress">'+cells+'</div></div>';
}
function updateScorecard(){
 if(mode!=='match')return;
 const st=matchStatus(savedMatch),rows=scorecardRows(savedMatch),course=savedMatch.course===COURSE_ID;
 document.querySelector('#scorecard-title').textContent='Play '+savedMatch.length+' scorecard'+(course?' · Par '+COURSE_PAR:'');
 document.querySelector('#scorecard-body').innerHTML='<div class="scorecard-summary"><strong>'+esc(st.complete?st.result.replace(/^Computer\b/,'TIP'):st.standing)+'</strong><p>'+st.rows.length+(st.rows.length===1?' hole':' holes')+' completed · '+(st.complete&&st.remaining?st.remaining+' unplayed · Match decided':st.remaining+' remaining')+'</p><div class="scorecard-record"><span><b>'+st.won+'</b> Won</span><span><b>'+st.halved+'</b> Halved</span><span><b>'+st.lost+'</b> Lost</span></div></div><table class="match-scorecard"><thead><tr><th scope="col">Hole</th>'+(course?'<th scope="col">Par</th>':'')+'<th scope="col">You</th><th scope="col">TIP</th><th scope="col">Match</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+r.hole+'</th>'+(course?'<td>'+r.par+'</td>':'')+'<td class="'+(r.point===1?'winner-score':'')+'">'+(r.dots?signed(r.dots[0]):'—')+'</td><td class="'+(r.point===-1?'winner-score':'')+'">'+(r.dots?signed(r.dots[1]):'—')+'</td><td>'+standingText(r.lead)+'</td></tr>').join('')+'<tr class="scorecard-total"><th scope="row">Dots</th>'+(course?'<td>'+COURSE_PAR+'</td>':'')+'<td>'+signed(st.totals[0])+'</td><td>'+signed(st.totals[1])+'</td><td>—</td></tr></tbody></table><p class="muted">Holes won decide the match. Total Dots are for reference only.</p>';
}
function openScorecard(){updateScorecard();document.querySelector('#scorecard-dialog').showModal();}
function resultPanel(){
  const title=game.winner===null?'Hole halved':game.winner===0?'You win the hole':'TIP wins the hole';
  const reason=game.reason==='turn-limit'?'Turn limit reached · All cards counted':'Final turn complete · All cards counted';
  const labStats=isLab?'<p class="lab-result">Seed '+settings.seed+' · '+esc(lab.PROFILES[settings.profile])+' · '+esc(RULESETS[settings.ruleset].name)+'<br>Par '+settings.par+' · Hold '+(settings.holdOnce?'once':'off')+' · Used: '+trial.holdsUsed(game,0)+' / '+trial.holdsUsed(game,1)+'<br>Turns: you '+game.players[0].turns+', TIP '+game.players[1].turns+' · First finish: '+(game.finisher===null?'Neither':game.finisher===0?'You':'TIP')+'<br>Recipes: you '+game.results[0].recipes.length+', TIP '+game.results[1].recipes.length+'</p>':'';
  const st=mode==='match'?matchStatus(savedMatch):null;
  const matchResult=st?'<div class="hole-match-result"><strong>'+esc(st.complete?st.result.replace(/^Computer\b/,'TIP'):st.standing)+'</strong><small>'+(st.complete?'Match complete':st.remaining+(st.remaining===1?' hole remaining':' holes remaining'))+'</small></div>':'';
  const paired=isLab?'<button class="primary" id="compare-deal">Try same deal · '+(settings.ruleset==='classic'?'Arnie':'Classic')+'</button>':'';
  const action=st?.complete?'<button class="primary" id="play-again">Play again</button>': '<button class="'+(isLab?'secondary':'primary')+'" id="next-hole"'+(st?' aria-label="Next hole · '+(hole+1)+' of '+savedMatch.length+'"':'')+'>'+(isLab?'Replay same deal':st?'Next hole · '+(hole+1)+'/'+savedMatch.length:'Play again')+'</button>';
  const actions=clubhouseAvailable&&(!st||st.complete)?'<div class="result-actions">'+action+'<button class="secondary" id="result-clubhouse">Clubhouse</button></div>':action;
  return '<section class="result result-center" aria-labelledby="result-title"><h2 id="result-title" tabindex="-1">'+title+'</h2><p class="reason">'+reason+'</p><div class="compact-totals"><span>You <strong>'+signed(game.results[0].total)+'</strong></span><span>TIP <strong>'+signed(game.results[1].total)+'</strong></span></div>'+matchResult+labStats+paired+actions+'</section>';
}
function renderComparison(){
 if(!isLab)return;
 const panel=document.querySelector('#lab-comparison');
 if(game.phase!=='ended'){panel.hidden=true;panel.innerHTML='';return;}
 if(recordedGame!==game){review.saveComparison(comparisons,settings,game,hintsUsed);recordedGame=game;}
 const pair=comparisons.get(review.comparisonKey(settings)),completed=Boolean(pair.classic&&pair.arnie);
 const outcome=r=>r.winner===0?'Won':r.winner===1?'Lost':'Halved';
 const cols=['classic','arnie'].map(r=>{
  const row=pair[r],name=r==='classic'?'Classic':'Arnie';
  return '<div class="comparison-result"><h3>'+name+'</h3>'+(row?'<strong>'+signed(row.scores[0])+' <small> / '+signed(row.scores[1])+'</small></strong><span>'+outcome(row)+' · '+row.turns.join('/')+' turns</span><small>'+esc(row.recipes[0].join(', ')||'No combinations')+'</small><small>Hints '+(row.hintsUsed?'used':'not used')+'</small>':'<p>Not played yet</p>')+'</div>';
 }).join('');
 const feedback=completed?'<fieldset class="trial-vote"><legend>Which was more enjoyable?</legend><div class="trial-vote-options">'+[['classic','Classic'],['arnie','Arnie'],['tie','No preference']].map(([v,label])=>'<button type="button" class="secondary" data-preference="'+v+'" aria-pressed="'+(pair.preference===v)+'">'+label+'</button>').join('')+'</div></fieldset><label class="trial-notes-label">Notes (optional)<textarea id="trial-notes" rows="2" maxlength="1000" placeholder="What influenced your decisions?">'+esc(pair.notes||'')+'</textarea></label>':'';
 const trials=review.trialRows(comparisons,settings).map(({par,holdOnce,row})=>'<tr><th scope="row">Par '+par+'</th><td>'+(holdOnce?'Once':'Off')+'</td><td>'+signed(row.scores[0])+' / '+signed(row.scores[1])+'</td><td>'+row.turns.join(' / ')+'</td><td>'+row.holds.join(' / ')+'</td></tr>').join('');
 panel.hidden=false;
 panel.innerHTML='<h2>Same-deal scoring comparison</h2><p class="lab-note">Par '+settings.par+' · Hold '+(settings.holdOnce?'once':'off')+' · Seed '+settings.seed+' · '+esc(lab.PROFILES[settings.profile])+' · '+(settings.starter===0?'You start':'TIP starts')+'</p><div class="comparison-grid">'+cols+'</div><p class="lab-note">Your Dots / TIP Dots · same starting cards, different play.</p>'+feedback+'<button type="button" class="secondary" id="copy-review">Copy playtest feedback</button><p id="copy-status" role="status" class="lab-note"></p><textarea id="review-fallback" rows="5" aria-label="Playtest feedback to copy" readonly hidden></textarea><small class="lab-note">Results stay in this tab until reload or close. Nothing is posted.</small><h2>Hole trials · '+esc(RULESETS[settings.ruleset].name)+'</h2><p class="lab-note">Same seed, opponent and starter. You / TIP.</p><table class="match-scorecard trial-table"><thead><tr><th scope="col">Hole</th><th scope="col">Hold</th><th scope="col">Dots</th><th scope="col">Turns</th><th scope="col">Holds used</th></tr></thead><tbody>'+trials+'</tbody></table>';
}
// Fit the actual rendered table to the dynamic browser viewport. Keep a natural
// scroll fallback for unusually short or magnified windows rather than clip.
function fitTable(){
 if(isLab||mode==='menu'||!game)return;
 const body=document.body,vv=window.visualViewport;
 body.style.removeProperty('--fit-card');body.style.removeProperty('--fit-pile');
 if(vv&&vv.scale>1.02)return;
 const height=Math.min(window.innerHeight,vv?.height??window.innerHeight);
 const card=root.querySelector('.player-grid .playing-card'),pile=root.querySelector('.pile-stack');
 if(!card)return;
 const overflow=()=>Math.max(0,document.querySelector('main').getBoundingClientRect().bottom+window.scrollY-height);
 let cardHeight=card.offsetHeight,pileHeight=pile?.offsetHeight??0;
 if(overflow()>1&&cardHeight>60){
  cardHeight=Math.max(60,Math.floor(cardHeight-Math.ceil(overflow()/4)));
  body.style.setProperty('--fit-card',cardHeight+'px');
 }
 if(overflow()>1&&pileHeight>60){
  body.style.setProperty('--fit-pile',Math.max(60,Math.floor(pileHeight-Math.ceil(overflow())))+'px');
 }
}
if(!isLab){
 let resizeFrame=0;const refreshFit=()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{if(dealing)finishDeal();else fitTable();});};
 window.addEventListener('resize',refreshFit);window.visualViewport?.addEventListener('resize',refreshFit);
 // A browser back/forward-cache restore after a confirmed external departure
 // must not resurrect the stopped table or an abandoned unsaved Quick hole.
 window.addEventListener('pageshow',e=>{if(e.persisted&&leavingGame)location.reload();});
}
function render({focus=false,effect=''}={}){
  if(!game)return;
  const ended=game.phase==='ended',active=ended?'Complete':dealing?'Dealing…':settling?'TIP played':game.active===0?(game.finisher!==null?'Your final turn':'Your turn'):game.phase==='resolve'?'TIP deciding…':'TIP thinking…',final=!ended&&game.finisher!==null;
  const baseView=pileInteraction(game,wantsSwap);
  const view=settling||dealing?{...baseView,human:false,draw:null,take:null,toggle:false,slots:[]}:baseView;
  const actions=ended?'':game.history.slice(-2).map(m=>'<p>'+esc(moveText(m))+'</p>').join('');
  const turnText=ended?'All cards counted':'Turn '+Math.min(game.players[game.active].turns+1,game.maxTurns)+'/'+game.maxTurns;
  root.innerHTML='<div class="table'+(!ended&&(settling||game.active===1)?' tip-turn':'')+(ended?' ended':'')+(mode==='match'?' match-table':'')+(dealing?' deal-'+dealing:'')+'">'+(mode==='match'?matchBar(turnText,active):'')+'<div class="table-top"><span>'+(mode==='match'?'':isLab?'Par '+settings.par+' · ':('Hole '+hole+' · '))+(ended?'All cards counted':'Turn '+Math.min(game.players[game.active].turns+1,game.maxTurns)+'/'+game.maxTurns)+'</span><span class="turn-indicator" role="status"><span class="turn-dot" aria-hidden="true"></span>'+active+'</span></div>'+(final?'<div class="final-banner" role="status">Final turn · '+(game.active===0?'Your last move':'TIP’s last move')+'</div>':'')+seat(1,effect,view)+middle(effect,view)+seat(0,effect,view)+(!ended?'<div class="move-history" aria-label="Recent moves">'+actions+'</div>':'')+'</div>';
  renderComparison();
  root.classList.toggle('reveal-mode',view.pending&&!view.selected);
  document.querySelector('#restart').hidden=ended||mode==='match';
  if(!isLab&&document.querySelector('#game-menu-dialog').open)updateGameMenu();
  if(mode==='match'&&document.querySelector('#scorecard-dialog').open)updateScorecard();
  if(!isLab&&document.querySelector('#hints-dialog').open)updateHints();
  if(!isLab)fitTable();
  if(focus&&!document.querySelector('dialog[open]')){
    if(ended){const title=document.querySelector('#result-title');title?.focus({preventScroll:true});if(isLab)title?.scrollIntoView({block:'nearest',behavior:'instant'});}
    else if(view.pending){const target=view.toggle?root.querySelector('[data-active-pile]'):root.querySelector('button[data-slot]:not(:disabled)');target?.focus({preventScroll:true});}
    else if(game.active===0&&!settling&&!dealing)root.querySelector('button[data-draw]:not(:disabled)')?.focus({preventScroll:true});
  }
}
// The same policy is queried at the same two legal decision points as before.
function tipAction(){return isLab?trial.chooseTrial(game,settings.profile):game.trial?.holdOnce?chooseCourseMove(game):computerMove(game);}
function drawCard(action){
 const before=rememberCards(root),tip=game.active===1;
 act(game,action);wantsSwap=false;persist();render({focus:true});
 animateDraw(root,before,action.source,tip);
}
function resolveCard(action,tip=false){
 const before=rememberCards(root),previousPhase=game.phase;
 variantAct(game,action);wantsSwap=false;settling=tip&&game.phase!=='ended';
 const completedAt=previousPhase==='resolve'&&game.phase==='ended'?new Date().toISOString():null;
 persist();
 if(completedAt){
  const work=touch?.complete(touchHole,{mode,isLab,previousPhase,game,completedAt});
  if(work){pendingTouch.add(work);void work.then(()=>pendingTouch.delete(work),()=>pendingTouch.delete(work));}
 }
 render({focus:!settling});animateMove(root,before,game.lastMove);schedule();
}
function schedule(){
 clearTimeout(timer);timer=null;
 if(!game||game.phase==='ended'||dealing)return;
 const current=game;
 const later=(ms,step)=>{timer=setTimeout(()=>{timer=null;if(game===current)step();},ms);};
 if(settling){later(TURN_TIMING.settle,()=>{settling=false;render({focus:true});schedule();});return;}
 if(game.active!==1)return;
 if(game.phase==='draw')later(TURN_TIMING.think+(game.players[1].turns%3)*Math.floor(TURN_TIMING.thinkVariation/2),()=>{drawCard(tipAction());schedule();});
 else later(TURN_TIMING.consider,()=>resolveCard(tipAction(),true));
}
// All deals are initialized and saved by the existing engine before animation.
function beginDeal(){
 clearTimeout(timer);timer=null;dealing='';
 if(!motionEnabled()){render({focus:true});schedule();return;}
 const current=game;
 dealing='cards';render();
 const later=(ms,fn)=>{timer=setTimeout(()=>{timer=null;if(game===current&&dealing)fn();},ms);};
 later(animateDeal(root,starter),()=>{
  const before=rememberCards(root);dealing='reveal';render();
  later(animateOpeningReveal(root,before),finishDeal);
 });
}
function finishDeal(){
 if(!dealing)return;
 clearTimeout(timer);timer=null;dealing='';render({focus:true});schedule();
}
function start(next=false){
  clearTimeout(timer);timer=null;settling=false;dealing='';
  if(mode==='match'){
    if(!next)return;
    advanceMatch(savedMatch);hole=savedMatch.holes.length;game=currentHole(savedMatch);starter=game.starter;persist();touchHole=touch?.hole(touchMatch,savedMatch);
  }else{
    if(next&&!isLab){hole=1;starter=1-starter;}
    if(isLab)starter=settings.starter;
    game=makeHole(starter);touchHole=touch?.quick();
  }
  if(isLab)hintsUsed=hints;renderGuide();
  wantsSwap=false;beginDeal();
}
root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled||!game)return;
  if(b.id==='scorecard'){openScorecard();return;}
  if(b.id==='result-clubhouse'&&clubhouseAvailable){void leaveGame('clubhouse');return;}
  if(b.id==='play-again'&&mode==='match'&&matchStatus(savedMatch).complete){openGame('match',false,savedMatch.length);return;}
  if(isLab&&b.id==='compare-deal'&&game.phase==='ended'){
    settings={...settings,ruleset:review.otherCatalogue(settings.ruleset)};syncLabForm();start(true);return;
  }
  if(b.id==='next-hole'){start(true);window.scrollTo({top:0,behavior:'instant'});return;}
  if(game.active!==0||game.phase==='ended'||settling||dealing)return;
  const view=pileInteraction(game,wantsSwap);
  if(b.id==='hold'&&canHold(game)&&!view.selected){resolveCard({type:'hold'});return;}
  if(b.dataset.draw==='stock'&&view.draw){drawCard(view.draw);return;}
  if(b.hasAttribute('data-active-pile')){
    if(view.take){drawCard(view.take);return;}
    if(view.toggle){wantsSwap=!view.selected;render({focus:true});return;}
  }
  if(b.dataset.slot!==undefined){
    const action=view.slots.find(a=>a.index===Number(b.dataset.slot));
    if(!action)return;
    resolveCard(action);
  }
});
const recipeAliases={
  'fairway-green':'Fairway & Green',
  'sand-save':'Sand Save',
  'great-escape':'Tree Recovery',
  'water-recovery':'Water Recovery',
  'arnie':'Rough Recovery'
};
function renderGuide(){
 const ruleset=game?(game.ruleset??'classic'):STANDARD_RULESET;
 document.querySelector('#guide-body').innerHTML='<p>Use each card once. The engine picks the combination of recipes worth the most net Dots. Traditional golf names are adapted to card combinations.</p>'+(isLab?'<p><strong>'+esc(RULESETS[ruleset].name)+'</strong></p>':ruleset==='classic'?'<p class="muted">Original seven-Dot rules retained for this saved match.</p>':'')+recipesFor(ruleset).map(r=>'<div class="recipe"><div><h3>'+esc(r.name)+'</h3>'+(recipeAliases[r.id]?'<p class="muted">'+esc(recipeAliases[r.id])+'</p>':'')+'<div class="recipe-types">'+r.cards.map(chip).join(' + ')+'</div></div><span class="recipe-dots">+'+r.dots+'</span></div>').join('')+'<h3>Unresolved trouble</h3><div class="penalties">'+Object.values(TYPES).filter(t=>t.penalty).map(t=>'<span>'+t.name+' '+signed(t.penalty)+'</span>').join('')+'</div><p class="muted">A completed recovery recipe replaces the trouble penalty. Unused position and skill cards score zero.</p><h3>The 72-card deck</h3><div class="recipe-types">'+Object.entries(TYPES).map(([t,d])=>'<span class="type-chip '+d.category.toLowerCase()+'">'+d.name+' × '+d.count+'</span>').join('')+'</div>';
}
renderGuide();
for(const key of ['guide','rules']){
  const b=document.getElementById(key), dlg=document.getElementById(key+'-dialog');
  b.addEventListener('click',()=>dlg.showModal());
  dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('click',e=>{if(e.target===dlg){const rect=dlg.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dlg.close();}});
  dlg.addEventListener('close',()=>{const trigger=key==='rules'&&mode==='menu'?document.querySelector('#welcome-rules'):b;trigger?.focus({preventScroll:true});});
}
document.querySelector('#restart').addEventListener('click',()=>{if(game&&confirm(isLab?'Replay this seeded deal?':'Restart this hole with a fresh deck?')){if(!isLab)closeGameMenu('action');start();}});
function updateHints(){
 const content=document.querySelector('#hints-body');
 if(content)content.innerHTML=game?.phase==='ended'?'<p>The hole is complete.</p>':hintContent(visibleCards(game.players[0]));
}
document.querySelector('#hints').addEventListener('click',e=>{
 if(!isLab){updateHints();document.querySelector('#hints-dialog').showModal();return;}
 if(dealing)finishDeal();hints=!hints;if(hints&&game.phase!=='ended')hintsUsed=true;e.currentTarget.setAttribute('aria-pressed',String(hints));e.currentTarget.textContent='Recipe hints: '+(hints?'on':'off');render();
});
if(!isLab){
 const dlg=document.querySelector('#hints-dialog');
 dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
 dlg.addEventListener('close',()=>document.querySelector('#hints').focus({preventScroll:true}));
}
function syncLabForm(){
 const form=document.querySelector('#lab-settings');
 for(const name of ['seed','profile','starter','ruleset','par'])form.elements[name].value=settings[name];
 form.elements.holdOnce.value=settings.holdOnce?'once':'off';
 document.querySelector('#lab-note').textContent='Active deal: seed '+settings.seed+' · '+lab.PROFILES[settings.profile]+' · '+(settings.starter===0?'You start':'TIP starts')+' · '+RULESETS[settings.ruleset].name+' · Par '+settings.par+' · Hold '+(settings.holdOnce?'once':'off');
}
if(isLab){
 const form=document.querySelector('#lab-settings'),panel=document.querySelector('#lab-comparison');
 form.addEventListener('click',e=>{
  const b=e.target.closest('[data-example-seed]');if(!b)return;
  const seed=Number(b.dataset.exampleSeed);if(!review.EXAMPLE_SEEDS.includes(seed))return;
  form.elements.seed.value=seed;form.elements.starter.value='0';
  form.elements.seed.focus({preventScroll:true});
 });
 form.addEventListener('submit',e=>{
  e.preventDefault();const d=new FormData(form),seed=Number(d.get('seed')),profile=String(d.get('profile')),first=Number(d.get('starter')),ruleset=String(d.get('ruleset')),par=Number(d.get('par')),holdSetting=String(d.get('holdOnce'));
  if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Object.hasOwn(lab.PROFILES,profile)||![0,1].includes(first)||!Object.hasOwn(RULESETS,ruleset)||!Object.hasOwn(trial.PAR_REVEALS,par)||!['once','off'].includes(holdSetting))return;
  if(game.phase!=='ended'&&(game.history.length||game.pending)&&!confirm('Replace this test hole?'))return;
  settings={seed,profile,starter:first,ruleset,par,holdOnce:holdSetting==='once'};hole=1;syncLabForm();start();
 });
 panel.addEventListener('input',e=>{
  if(e.target.id==='trial-notes'){const pair=comparisons.get(review.comparisonKey(settings));if(pair)pair.notes=e.target.value;}
 });
 panel.addEventListener('click',async e=>{
  const b=e.target.closest('button'),pair=comparisons.get(review.comparisonKey(settings));if(!b||!pair||game.phase!=='ended')return;
  if(b.dataset.preference&&pair.classic&&pair.arnie&&['classic','arnie','tie'].includes(b.dataset.preference)){
   pair.preference=b.dataset.preference;
   panel.querySelectorAll('[data-preference]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.preference===pair.preference)));
  }
  if(b.id==='copy-review'){
   const text=review.feedbackText(settings,pair,lab.PROFILES[settings.profile]).replace(/\bComputer\b/g,'TIP')+'\n\nHole trials · '+RULESETS[settings.ruleset].name+'\n'+review.trialRows(comparisons,settings).map(({par,holdOnce,row})=>'Par '+par+' · Hold '+(holdOnce?'once':'off')+' · Dots '+row.scores.map(signed).join(' / ')+' · Turns '+row.turns.join(' / ')+' · Holds '+row.holds.join(' / ')).join('\n'),status=panel.querySelector('#copy-status');
   try{await navigator.clipboard.writeText(text);status.textContent='Copied. Paste your feedback into the TIPDots chat.';}
   catch{const fallback=panel.querySelector('#review-fallback');fallback.hidden=false;fallback.value=text;fallback.focus();fallback.select();status.textContent='Select and copy this feedback.';}
  }
 });
 syncLabForm();
}
// Gameplay navigation uses the existing persistence path. It never changes
// the saved match schema or awards Daily Touch for a visit or departure.
function updateGameMenu(){
 const st=mode==='match'?matchStatus(savedMatch):null,ended=game.phase==='ended';
 document.querySelector('#game-menu-summary').textContent=st?'Play '+savedMatch.length+' · Hole '+hole+' of '+savedMatch.length:'Play 1';
 document.querySelector('#game-menu-status').textContent=storageFailed?'Save unavailable':st?.complete?'Match complete':ended?'Hole complete':'Hole in progress';
 document.querySelector('#continue-game-label').textContent=ended?'Return to table':'Continue playing';
 document.querySelector('#game-menu-home-detail').textContent=st?(storageFailed?'Check save before leaving':st.complete?'View game modes':'Save and leave the match'):ended?'View game modes':'Leave this unsaved hole';
}
function closeGameMenu(reason='continue'){
 const dialog=document.querySelector('#game-menu-dialog');
 if(dialog?.open)dialog.close(reason);
}
async function leaveGame(destination){
 if(isLab||!game||leavingGame||(destination==='clubhouse'&&!clubhouseAvailable))return;
 if(mode==='quick'&&game.phase!=='ended'&&(game.history.length||game.pending)&&!confirm('Leave this hole? It will not be saved.'))return;
 persist();
 // A declined warning keeps both table and menu available; never silently
 // discard a match merely because storage is unavailable.
 if(mode==='match'&&storageFailed){updateGameMenu();if(!confirm('This device could not save the match. Leave this table anyway?'))return;}
 if(destination==='home'){closeGameMenu('action');showMenu(true);return;}
 leavingGame=true;
 clearTimeout(timer);timer=null;
 closeGameMenu('action');root.inert=true;document.querySelector('#game-menu').disabled=true;
 // Let any legitimate hole completion already in flight commit before leaving.
 // Bound the wait so denied/blocked browser storage never traps a player.
 if(pendingTouch.size){
  let timeout;await Promise.race([Promise.allSettled([...pendingTouch]),new Promise(resolve=>{timeout=setTimeout(resolve,1000);})]);clearTimeout(timeout);
 }
 location.assign(CLUBHOUSE.href);
}

if(isLab){document.body.classList.add('playing');beginDeal();}
else {
 document.querySelector('#welcome-rules').addEventListener('click',()=>document.querySelector('#rules-dialog').showModal());
 document.querySelector('#mode-picker').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='resume-match'&&savedMatch){openGame('match',true);return;}
  if(b.dataset.mode==='quick'){openGame('quick');return;}
  if(b.dataset.mode==='match'){
   const length=Number(b.dataset.length);
   if(savedMatch&&!matchStatus(savedMatch).complete&&!confirm('Start Play '+length+'? Your saved Play '+savedMatch.length+' match will be replaced.'))return;
   openGame('match',false,length);
  }
 });
 const gameMenu=document.querySelector('#game-menu-dialog'),trigger=document.querySelector('#game-menu');
 document.querySelector('#game-clubhouse').hidden=!clubhouseAvailable;
 trigger.addEventListener('click',()=>{if(!game||leavingGame)return;updateGameMenu();gameMenu.returnValue='';gameMenu.showModal();trigger.setAttribute('aria-expanded','true');document.querySelector('#continue-game').focus({preventScroll:true});});
 document.querySelector('#game-menu-close').addEventListener('click',()=>closeGameMenu());
 document.querySelector('#continue-game').addEventListener('click',()=>closeGameMenu());
 gameMenu.addEventListener('cancel',e=>{e.preventDefault();closeGameMenu();});
 gameMenu.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');if(gameMenu.returnValue==='continue'&&game&&!leavingGame)trigger.focus({preventScroll:true});});
 document.querySelector('#menu').addEventListener('click',()=>void leaveGame('home'));
 document.querySelector('#game-clubhouse').addEventListener('click',()=>void leaveGame('clubhouse'));
 const dlg=document.querySelector('#scorecard-dialog');
 dlg.querySelector('[data-close]').addEventListener('click',()=>dlg.close());
 dlg.addEventListener('close',()=>document.querySelector('#scorecard')?.focus({preventScroll:true}));
 updateMenu();showMenu();
 const url=new URL(location.href);
 if(url.searchParams.get('resume')==='1'){
  url.searchParams.delete('resume');history.replaceState(history.state,'',url);
  if(savedMatch&&!matchStatus(savedMatch).complete)openGame('match',true);
 }
}

