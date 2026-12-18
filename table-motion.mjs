// Presentation only. The rules engine remains the sole authority on card moves.
export const TURN_TIMING = Object.freeze({think:900, consider:650, settle:400});
export const CARD_MOTION_MS = 340;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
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
function transfer(root,from,target,{flip=false,duration=CARD_MOTION_MS}={}){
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
  {transform:'translate('+x+'px,'+y+'px) scale('+s.width/r.width+','+s.height/r.height+')'},
  {transform:'translate(0,0) scale(1,1)'}
 ],{duration,easing:'cubic-bezier(.2,.75,.3,1)',fill:'both'});
 if(flip)inner.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(180deg)'}],{duration,easing:'ease-in-out',fill:'both'});
 const cleanup=()=>{target.classList.remove('motion-covered');card.remove();};
 travel.onfinish=cleanup;travel.oncancel=cleanup;
}
function pulse(target){
 if(!target||reduced()||typeof target.animate!=='function')return;
 target.animate([{boxShadow:'0 0 0 2px #d9b975b3'},{boxShadow:'0 0 0 0 #d9b97500'}],{duration:320,easing:'ease-out'});
}
export function animateDraw(root,before,source){
 if(!before)return;
 const active=root.querySelector('.active-pile .playing-card');
 if(source==='stock')transfer(root,before.draw,active,{flip:true});
 else pulse(active);
}
export function animateMove(root,before,move){
 if(!before||!move)return;
 const active=root.querySelector('.active-pile .playing-card');
 const hands=[0,1].map(p=>[...root.querySelectorAll(selector(p))]);
 const target=hands[move.player][move.index];
 const old=before.hands[move.player][move.index];
 if(move.type==='swap'){
  transfer(root,before.active,target);
  // The replaced card travels back to the pile. A previously hidden card
  // turns face-up on its way there; the engine has already revealed it.
  transfer(root,old,active,{flip:!!old?.hidden});
 }else if(move.type==='reject'){
  pulse(active);
  transfer(root,old,target,{flip:true});
 }else pulse(active); // Hold: the drawn card stays on the active pile.
 // At the end of a hole the remaining hidden cards are exposed in place.
 if(!active)for(let p=0;p<2;p++)for(let i=0;i<hands[p].length;i++){
  if(p===move.player&&i===move.index)continue;
  if(before.hands[p][i]?.hidden&&!hands[p][i].classList.contains('back'))
   transfer(root,before.hands[p][i],hands[p][i],{flip:true});
 }
}
