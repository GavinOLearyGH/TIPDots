// Presentation only. The rules engine remains the sole authority on card moves.
export const TURN_TIMING = Object.freeze({think:1500, consider:1000, settle:620, thinkVariation:350});
export const CARD_MOTION_MS = 340;
export const TIP_MOTION_MS = 520;
export const DEAL_TIMING = Object.freeze({interval:95, travel:320, reveal:430, revealGap:50, pause:70});
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const motionEnabled = () => !reduced()&&typeof Element.prototype.animate==='function';
const selector = player => player===0 ? '.player-grid .playing-card' : '.opponent-grid .playing-card';

// Snapshots contain only rendered faces (including backs), never hidden engine cards.
function capture(element) {
 if(!element)return null;
 const rect=element.getBoundingClientRect();
 const copy=document.createElement('div');
 copy.className=element.className.replace(/\b(deal-in|slot-enter|active-flip|discard-enter|motion-covered)\b/g,'');
 copy.innerHTML=element.innerHTML;
 const originals=[element,...element.querySelectorAll('*')],copies=[copy,...copy.querySelectorAll('*')];
 for(let i=0;i<originals.length;i++){
  const css=getComputedStyle(originals[i]);
  for(const key of ['background','color','border','borderRadius','padding','gap','boxShadow','display','alignItems','justifyContent','fontSize','fontWeight','lineHeight','letterSpacing','textAlign','textTransform','position','top','right','bottom','left','maxWidth','overflow','overflowWrap']){
   copies[i].style[key]=css[key];
  }
 }
 copy.classList.add('motion-face');copy.style.position='absolute';
 return {rect,copy,hidden:element.classList.contains('back')};
}
export function rememberCards(root) {
 if(reduced())return null;
 return {
  draw:capture(root.querySelector('.draw-pile .playing-card')),
  active:capture(root.querySelector('.active-pile .playing-card')),
  hands:[0,1].map(p=>[...root.querySelectorAll(selector(p))].map(capture))
 };
}
function layerFor(root){
 let layer=root.querySelector('.motion-layer');
 if(!layer){layer=document.createElement('div');layer.className='motion-layer';layer.setAttribute('aria-hidden','true');layer.inert=true;root.append(layer);}
 return layer;
}
function transfer(root,from,target,{flip=false,duration=CARD_MOTION_MS,delay=0}={}){
 if(!from||!target||reduced()||typeof target.animate!=='function')return;
 const to=capture(target),r=to.rect,s=from.rect;
 if(!r.width||!r.height||!s.width||!s.height)return;
 const card=document.createElement('div'),inner=document.createElement('div');
 card.className='motion-travel';inner.className='motion-inner';
 Object.assign(card.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 if(flip){
  from.copy.classList.add('motion-front');to.copy.classList.add('motion-reverse');
  inner.append(from.copy,to.copy);
 }else inner.append(to.copy);
 card.append(inner);layerFor(root).append(card);
 target.classList.add('motion-covered');
 const x=s.left+s.width/2-r.left-r.width/2,y=s.top+s.height/2-r.top-r.height/2;
 const travel=card.animate([
  {transform:'translate('+x+'px,'+y+'px) scale('+s.width/r.width+','+s.height/r.height+')',opacity:delay?0:1},
  {offset:.025,opacity:1},
  {transform:'translate(0,0) scale(1,1)',opacity:1}
 ],{duration,delay,easing:'cubic-bezier(.2,.75,.3,1)',fill:'both'});
 if(flip)inner.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(180deg)'}],{duration,delay,easing:'ease-in-out',fill:'both'});
 const cleanup=()=>{target.classList.remove('motion-covered');card.remove();};
 travel.onfinish=cleanup;travel.oncancel=cleanup;
}
function pulse(target,duration=320){
 if(!target||reduced()||typeof target.animate!=='function')return;
 target.animate([{boxShadow:'0 0 0 2px #d9b975b3'},{boxShadow:'0 0 0 0 #d9b97500'}],{duration,easing:'ease-out'});
}
export function animateDraw(root,before,source,tip=false){
 if(!before)return;
 const active=root.querySelector('.active-pile .playing-card');
 const duration=tip?TIP_MOTION_MS:CARD_MOTION_MS;
 if(source==='stock')transfer(root,before.draw,active,{flip:true,duration});
 else pulse(active,duration);
}
export function animateMove(root,before,move){
 if(!before||!move)return;
 const active=root.querySelector('.active-pile .playing-card');
 const hands=[0,1].map(p=>[...root.querySelectorAll(selector(p))]);
 const duration=move.player===1?TIP_MOTION_MS:CARD_MOTION_MS;
 const target=hands[move.player][move.index];
 const old=before.hands[move.player][move.index];
 if(move.type==='swap'){
  transfer(root,before.active,target,{duration});
  // The replaced card travels back to the pile. A previously hidden card
  // turns face-up on its way there; the engine has already revealed it.
  transfer(root,old,active,{flip:!!old?.hidden,duration});
 }else if(move.type==='reject'){
  pulse(active,duration);
  transfer(root,old,target,{flip:true,duration});
 }else pulse(active,duration); // Hold: the drawn card stays on the active pile.
 // At the end of a hole the remaining hidden cards are exposed in place.
 if(!active)for(let p=0;p<2;p++)for(let i=0;i<hands[p].length;i++){
  if(p===move.player&&i===move.index)continue;
  if(before.hands[p][i]?.hidden&&!hands[p][i].classList.contains('back'))
   transfer(root,before.hands[p][i],hands[p][i],{flip:true,duration});
 }
}

// The deal is a presentation of the already-created game, not another draw.
export function animateDeal(root,starter){
 const before=rememberCards(root);
 if(!before)return 0;
 const hands=[0,1].map(p=>[...root.querySelectorAll(selector(p))]);
 for(let index=0;index<6;index++)for(let offset=0;offset<2;offset++){
  const player=starter^offset;
  transfer(root,before.draw,hands[player][index],{duration:DEAL_TIMING.travel,delay:(index*2+offset)*DEAL_TIMING.interval});
 }
 return 11*DEAL_TIMING.interval+DEAL_TIMING.travel+DEAL_TIMING.pause;
}
export function animateOpeningReveal(root,before){
 if(!before)return 0;
 let reveal=0;
 // Only faces designated revealed by the original engine are turned over.
 for(let index=0;index<6;index++)for(let player=0;player<2;player++){
  const target=root.querySelectorAll(selector(player))[index];
  if(target&&!target.classList.contains('back')){
   transfer(root,before.hands[player][index],target,{flip:true,duration:DEAL_TIMING.reveal,delay:reveal++*DEAL_TIMING.revealGap});
  }
 }
 transfer(root,before.draw,root.querySelector('.active-pile .playing-card'),{flip:true,duration:DEAL_TIMING.reveal,delay:reveal*DEAL_TIMING.revealGap});
 return DEAL_TIMING.reveal+reveal*DEAL_TIMING.revealGap+DEAL_TIMING.pause;
}
