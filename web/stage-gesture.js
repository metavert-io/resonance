// A finger often shifts a few points as the controls wake. Measure the full
// distance from contact until the drag is intentional, then track increments.
export function stageGesture(onDrag,onEnd){
 let contact;
 function end(e){
  if(!contact||e.pointerId!==contact.id)return;
  const {moved,touch}=contact;
  contact=null;
  if(moved)onEnd(touch);
 }
 return {
  down(e){
   if(e.isPrimary===false||contact||e.button>0)return;
   contact={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch',moved:false};
   if(e.isTrusted)e.currentTarget?.setPointerCapture?.(e.pointerId);
  },
  move(e){
   if(!contact||contact.id!==e.pointerId)return;
   const dx=e.clientX-contact.x,dy=e.clientY-contact.y;
   if(!contact.moved&&Math.hypot(dx,dy)<(contact.touch?18:5))return;
   contact.moved=true;contact.x=e.clientX;contact.y=e.clientY;
   onDrag(dx,dy,contact.touch);
  },
  end,
  clear(){contact=null}
 };
}
