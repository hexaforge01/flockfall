export const SHORTCUTS = {whistle:'E', dog:'F', eat:'E'};

export function keyboardAction(role,code) {
  if(role==='shepherd') {
    if(code==='Key'+SHORTCUTS.whistle) return 'whistle';
    if(code==='Key'+SHORTCUTS.dog) return 'dog';
  }
  if(role==='wolf' && code==='Key'+SHORTCUTS.eat) return 'eat';
}

// The portrait camera looks down the long axis of the field. Its right is
// world -Z, so dragging up always moves toward the top of the display.
export function toWorld(x,z,portrait) {
  return portrait ? {x:z,z:-x} : {x,z};
}

export function stickVector(dx,dy,radius) {
  const length=Math.hypot(dx,dy);
  const dead=radius*.14;
  if(length<=dead) return {x:0,z:0};
  const strength=Math.min(1,(length-dead)/(radius-dead));
  const component=v=>Math.round(v/length*strength*100)/100;
  return {x:component(dx),z:component(dy)};
}

// One captured pointer steers, leaving every other finger free to tap.
export function bindStick(el,enabled,onMove) {
  const knob=el.firstElementChild;
  let pointer=null,origin,radius,pending,timer,last=-Infinity;
  const state={x:0,z:0,reset};
  function flush() {
    clearTimeout(timer);
    timer=null;
    if(!pending || (state.x===pending.x && state.z===pending.z)) return;
    state.x=pending.x;
    state.z=pending.z;
    last=performance.now();
    onMove();
  }
  function update(e) {
    if(e.pointerId!==pointer) return;
    const dx=e.clientX-origin.x, dy=e.clientY-origin.y;
    const k=radius/Math.max(radius,Math.hypot(dx,dy));
    knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;
    pending=stickVector(dx,dy,radius);
    // Keep the knob at display speed and send at most 25 steering samples
    // per second during a drag. Presses and releases are immediate.
    const delay=40-(performance.now()-last);
    if(delay<=0) flush();
    else if(!timer) timer=setTimeout(flush,delay);
  }
  function reset() {
    clearTimeout(timer);
    pending=timer=null;
    const old=pointer;
    pointer=null;
    if(old!==null && el.hasPointerCapture(old)) el.releasePointerCapture(old);
    state.x=state.z=0;
    last=-Infinity;
    el.classList.remove('dragging');
    knob.style.transform='';
  }
  function release(e) {
    if(e.pointerId!==pointer) return;
    reset();
    onMove();
  }
  el.addEventListener('pointerdown',e=>{
    if(pointer!==null || e.button!==0 || !enabled()) return;
    e.preventDefault();
    const box=el.getBoundingClientRect();
    origin={x:box.left+box.width/2,y:box.top+box.height/2};
    radius=box.width*.32;
    pointer=e.pointerId;
    el.setPointerCapture(pointer);
    el.classList.add('dragging');
    update(e);
  });
  el.addEventListener('pointermove',update);
  for(const type of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(type,release);
  return state;
}
