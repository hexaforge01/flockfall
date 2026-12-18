import { decorate } from './scenery.js';
import * as T from './three.module.js';
import { FIELD, BITE_RANGE, SHOT_RANGE, withinShot, OUT_OF_RANGE } from './rules.js';
import { PlayerMotion, FlockClock, Track } from './motion.js';

const pi = Math.PI;
const ball = new T.SphereGeometry(1,10,7);
const pebble = new T.DodecahedronGeometry(1,0);
const cube = new T.BoxGeometry(1,1,1);
const tube = new T.CylinderGeometry(1,1,1,12);
const cone = new T.ConeGeometry(1,1,10);
const fur = ['#fff8e5','#ffddb3','#baa3a5','#fafaff'];
const dark = '#473446', eye = '#241e31';
const fresh = () => new T.Group();
function group(parent,x=0,y=0,z=0) {
  const node = fresh();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// Shapes are authored in local coordinates. One instance buffer per geometry
// keeps a whole flock of individually animated wool puffs inexpensive.
class Shapes {
  constructor(scene, capacity, dynamic=false) {
    this.root = fresh();
    this.batches = new Map();
    this.material = new T.MeshLambertMaterial();
    for (const geom of [ball,pebble,cube,tube,cone]) {
      const mesh = new T.InstancedMesh(geom,this.material,capacity);
      mesh.frustumCulled=false;
      mesh.count=0;
      if(dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.batches.set(geom,mesh);
      scene.add(mesh);
    }
  }
  draw() {
    this.root.updateMatrixWorld();
    for (const mesh of this.batches.values()) mesh.count=0;
    this.root.traverseVisible(o=>{
      if(!o.geom) return;
      const batch=this.batches.get(o.geom);
      batch.setMatrixAt(batch.count, o.matrixWorld);
      if(!this.colorsReady) batch.setColorAt(batch.count, o.tint);
      batch.count++;
    });
    for (const mesh of this.batches.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
      if(!this.colorsReady) {
        mesh.instanceColor.addUpdateRange(0,mesh.count*3);
        mesh.instanceColor.needsUpdate=true;
      }
    }
    this.colorsReady=true;
  }
}
function shape(parent,geom,color,x,y,z,w,h=w,d=w,rz=0,rx=0) {
  const obj=group(parent,x,y,z);
  obj.geom=geom;
  obj.tint=new T.Color(color);
  obj.scale.set(w,h,d);
  obj.rotation.set(rx,0,rz);
  obj.updateMatrix();
  obj.matrixAutoUpdate=false;
  return obj;
}
const orb=(p,...args)=>shape(p,ball,...args);
const rock=(p,...args)=>shape(p,pebble,...args);
const box=(p,...args)=>shape(p,cube,...args);
const cyl=(p,...args)=>shape(p,tube,...args);

function eyes(parent,x,y,z,r) {
  for(const s of [-1,1]) {
    orb(parent,'#fff8ec',s*x,y,z,r,r*1.25,r*.66);
    orb(parent,eye,s*x,y+.01,z+r*.42,r*.74,r*.99,r*.54);
    orb(parent,'white',s*x-r*.19,y+r*.45,z+r*.9,r*.23);
  }
}
function sheep(root,coat) {
  const wool=fur[coat];
  const face=coat===2?'#392c3b':dark;
  const body=group(root);
  const legs=[];
  for (const s of [-1,1]) for (const f of [-1,1]) {
    const leg=group(body,s*.245,.44,f*.31);
    cyl(leg,face,0,-.17,0,.088,.39,.088);
    orb(leg,eye,0,-.335,.01,.102,.098,.113);
    legs.push(leg);
  }
  orb(body,wool,0,.69,0,.56,.52,.666);
  for (let i=0;i<10;i++) {
    const t=i*pi/5;
    orb(body,wool,Math.sin(t)*.394,.69+Math.sin(3*t)*.028,Math.cos(t)*.478,.226,.264,.233);
  }
  for (let i=0;i<7;i++) {
    const t=i*2*pi/7;
    orb(body,wool,Math.sin(t)*.292,.953,Math.cos(t)*.34,.236,.209,.25);
  }
  orb(body,wool,0,1.048,0,.31,.223,.337);
  orb(body,wool,0,.76,-.706,.17);
  const head=group(body,0,.803,.517);
  head.rotation.x=-.32;
  orb(head,face,0,0,.078,.38,.392,.32);
  for(const s of [-1,1]) {
    orb(head,face,s*.412,.057,.019,.208,.104,.097,-s*.45);
    orb(head,'#c68489',s*.439,.059,.072,.147,.058,.065,-s*.45);
  }
  eyes(head,.154,.031,.351,.099);
  orb(head,'#86616a',0,-.135,.35,.103,.062,.052);
  orb(head,eye,0,-.108,.395,.064,.04,.034);
  for (let i=-1;i<=1;i++) orb(head,wool,i*.194,.294-Math.abs(i)*.048,.13,.186,.155,.216);
  return {body,legs,head};
}
function shepherd(root) {
  const body=group(root),legs=[];
  const skin='#ffb676', hair='#813924';
  for (const s of [-1,1]) {
    const leg=group(body,s*.16,.55,0);
    cyl(leg,'#264d74',0,-.15,0,.124,.39,.124);
    cyl(leg,'#673332',0,-.36,0,.145,.26,.145);
    orb(leg,'#562b2a',0,-.45,.067,.151,.12,.21);
    legs.push(leg);
    orb(body,'#337cab',s*.319,.82,.075,.147,.255,.159,s*.27,-.49);
    orb(body,skin,s*.361,.68,.236,.114);
  }
  cyl(body,'#2e779e',0,.797,0,.335,.602,.31);
  cyl(body,'#58312c',0,.586,0,.348,.132,.336);
  box(body,'#f8b547',0,.577,.33,.144,.119,.042);
  cyl(body,'#d6402d',0,1.1,0,.372,.162,.358);
  box(body,'#ed4936',-.215,.944,-.341,.22,.36,.055,.38);
  const head=group(body,0,1.46,0);
  head.rotation.x=-.26;
  orb(head,hair,0,.03,-.078,.443,.436,.461);
  orb(head,skin,0,0,.104,.386,.38,.377);
  for (const s of [-1,1]) {
    orb(head,skin,s*.397,-.023,.045,.094,.124,.102);
    orb(head,hair,s*.12,-.208,.389,.174,.092,.105,-s*.24);
  }
  eyes(head,.145,.019,.449,.082);
  orb(head,'#ee895c',0,-.102,.487,.099,.077,.083);
  cyl(head,'#e7942c',0,.267,-.039,.702,.09,.672);
  cyl(head,'#ffcd56',0,.304,-.039,.693,.045,.665);
  cyl(head,'#f5ad3c',0,.455,-.05,.444,.329,.42);
  orb(head,'#ffca53',0,.607,-.05,.44,.079,.418);
  cyl(head,'#aa4933',0,.409,-.05,.452,.128,.434);
  const gun=group(body,.1,.805,.412);
  gun.rotation.set(-.24,.63,-.25);
  box(gun,'#71432a',0,0,-.29,.167,.201,.68);
  cyl(gun,'#384255',0,.063,.329,.077,.966,.077,0,pi/2);
  cyl(gun,'#151827',0,.063,.792,.093,.141,.093,0,pi/2);
  box(gun,'#f5af44',0,.07,.005,.18,.153,.099);
  return {body,legs,head};
}
function dog(root) {
  const body=group(root),legs=[];
  for(const s of [-1,1]) for(const f of [-1,1]) {
    const leg=group(body,s*.19,.47,f*.338);
    cyl(leg,'#f3a053',0,-.18,0,.087,.43,.087);
    orb(leg,'#fff4d3',0,-.38,.036,.106,.105,.14);
    legs.push(leg);
  }
  orb(body,'#d57729',0,.584,0,.35,.345,.616);
  orb(body,'#fff8db',0,.623,.35,.321,.35,.313);
  cyl(body,'#e43b29',0,.787,.39,.362,.15,.333);
  orb(body,'#ed8b30',0,.829,-.594,.128,.394,.144,0,-.81);
  orb(body,'#fff8db',0,1.06,-.85,.122,.16,.132,0,-.81);
  const head=group(body,0,1,.42);
  head.rotation.x=-.23;
  orb(head,'#f4a13f',0,.11,0,.411,.36,.361);
  for(const s of [-1,1]) {
    shape(head,cone,'#a65428',s*.244,.444,-.038,.166,.445,.166,-s*.25);
    shape(head,cone,'#ffad87',s*.254,.432,.039,.108,.34,.115,-s*.25);
  }
  orb(head,'#fff7db',0,-.063,.317,.25,.174,.213);
  eyes(head,.155,.145,.322,.087);
  orb(head,eye,0,.025,.505,.119,.085,.059);
  orb(head,'#ff8089',0,-.202,.456,.079,.133,.052);
  return {body,legs,head};
}

// A radial texture gives contact shadows a soft edge at any resolution.
function shadeMaterial() {
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const ctx=c.getContext('2d'), gradient=ctx.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'#fffffffb');
  gradient.addColorStop(.52,'#ffffffaf');
  gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,64,64);
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,
    color:0x263119,opacity:.48});
}
const plane=new T.PlaneGeometry(1,1);
function shadow(scene,mat,x,z,w,h) {
  const obj=new T.Mesh(plane,mat);
  obj.rotation.x=-pi/2;
  obj.scale.set(w,h,1);
  obj.position.set(x,.012,z);
  scene.add(obj);
  return obj;
}

function landscape(scene,shade,playfield,map) {
  const [from,to]={
    meadow:['#64b74a','#abd852'],winter:['#82bde0','#d7f4ff'],
    farm:['#c78131','#ffce51'],moon:['#625c91','#a39cc7']
  }[map];
  const low=new T.Color(from),high=new T.Color(to);
  let seed=457;
  function rnd() {seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;}
  const choice=a=>a[Math.floor(rnd()*a.length)];
  const w=80,h=56;
  const ground=new T.PlaneGeometry(w,h,164,130);
  ground.rotateX(-pi/2);
  const pos=ground.attributes.position, colors=[];
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i);
    const mix=.48+.18*Math.sin(x*1.07+Math.cos(z*1.1))+.14*Math.sin(z*1.43+x*.57)+.17*Math.cos(z*.41-x*.32)+rnd()*.06;
    const stripe=map==='farm' ? .084*Math.sin(3.14*x+Math.sin(z*.57)*.3):0;
    const color=low.clone().lerp(high,mix+stripe);
    colors.push(color.r,color.g,color.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true})));
  const props=new Shapes(scene,2200), p=props.root;
  if(map!=='meadow') {
    decorate(map,p,{group,orb,rock,cyl,box,rnd,pick:choice,
      spike:(parent,...args)=>shape(parent,cone,...args),
      shadow:(...args)=>shadow(scene,shade,...args)});
    props.draw();
    return {};
  }
  const wood='#b1683b', rail='#e4a561';
  function fence(length,across,side) {
    const g=group(p);
    g.rotation.y=across?0:pi/2;
    g.position[across?'z':'x']=side;
    const count=Math.round(length/2.1);
    for(let i=0;i<=count;i++) {
      const x=length*(i/count-.5);
      const post=box(g,wood,x,.47,0,.223,.96,.229);
      post.rotation.y=rnd()*.2;
      post.updateMatrix();
      box(g,'#f4c47c',x,.948,0,.233,.06,.24);
      if (i===count) continue;
      const size=length/count;
      for(const y of [.31,.71]) {
        box(g,rail,x+size/2,y,.042,size,.164,.115);
        box(g,'#f9c884',x+size/2,y+.075,.042,size,.039,.121);
      }
    }
  }
  for(const s of [-1,1]) {
    fence(23.7,true,s*6.92);
    fence(13.84,false,s*11.85);
    shadow(scene,shade,0,s*6.92,30,.62);
    shadow(scene,shade,s*11.85,0,.86,18);
  }
  function tree(x,z,size) {
    const g=group(p,x,0,z);
    g.scale.setScalar(size);
    cyl(g,'#8f5936',0,1.1,0,.246,2.2,.25);
    for(const s of [-1,1]) cyl(g,'#985b35',s*.3,1.35,0,.143,1.11,.143,-s*.66);
    const greens=choice([['#4a9a3f','#73bc36','#a3d742'],['#20864a','#40a848','#72c63f'],['#659929','#9abe2d','#cede3a']]);
    for (let i=0;i<8;i++) {
      const t=i*pi/4;
      const r=.75+rnd()*.29;
      orb(g,greens[i%2],Math.sin(t)*.858,2.01+rnd()*.4,Math.cos(t)*.86,r,r*.99,r);
    }
    orb(g,greens[1],0,2.88,0,1.32,1.17,1.26);
    orb(g,greens[2],-.362,3.32,-.236,.938,.9,.946);
    orb(g,greens[2],.644,3.23,.141,.643,.716,.713);
    shadow(scene,shade,x+.4,z+.24,5.2*size,4*size);
  }
  for(const [x,z,s] of [[-11,-8.6,1.1],[-7.65,-10,.9],[2.7,-9.7,.92],[10,-9,1.23],
    [-13.8,-4,.98],[13.9,-2,1.14],[-14.6,3,1.4],[14.4,5.3,1.14],[-11,11.4,1.21],
    [10.8,11.2,1.13],[-5,13,.85],[4,13.5,1.28],[-17,7,1.16],[17,2,1.2],[-17,-8,1.24],[16,-8,1.02]]) tree(x,z,s);
  for(let i=0;i<130;i++){
    let x=rnd()*36-18, z=rnd()*24-12;
    if(Math.abs(x)<12.25 && Math.abs(z)<7.36) continue;
    const size=.225+rnd()*.46;
    if (rnd()>.72) rock(p,choice(['#998788','#b2a296','#897d78']),x,.13,z,size,size*.714,size*.953);
    else {
      for(let j=0;j<4;j++) orb(p,choice(['#709d2d','#69b134','#92c43c']),x+rnd()*.76,.28,z+rnd()*.42,size*.78,size,size);
    }
    shadow(scene,shade,x,z,size*3,size*2);
  }
  // Little clusters of wildflowers, clover, and stones.
  for(let i=0;i<96;i++){
    const x=rnd()*30-15,z=rnd()*19-9.5;
    const color=choice(['#fff7de','#fff6d2','#ffc436','#ff9373']);
    for (let j=0;j<3;j++){
      const a=x+rnd()*.52, b=z+rnd()*.55, size=.047+rnd()*.052;
      orb(p,'#578f31',a,.06,b,.045,.14,.045,.46);
      orb(p,color,a,.163,b,size,.055,size);
      orb(p,'#ffb721',a,.208,b,.034);
    }
  }
  for(let i=0;i<490;i++){
    const x=rnd()*29-14.5,z=rnd()*19-9.5;
    orb(p,choice(['#80b634','#b1d53b','#c9de54']),x,.009,z,rnd()*.16+.056,.01,.078);
  }
  props.draw();
  // Individual blades pivot in waves. Their roots remain planted.
  const verts=[],tints=[], phases=[];
  for(let i=0;i<3200;i++) {
    const x=rnd()*23-11.5,z=rnd()*13-6.5;
    for(let j=0;j<4;j++) {
      const a=x+rnd()*.28,b=z+rnd()*.25, height=.08+rnd()*.16;
      const tilt=(rnd()-.5)*.225;
      verts.push(a-.025,.012,b,a+.025,.012,b,a+tilt,height,b+.04);
      const color=new T.Color(choice(['#77ad36','#85b837','#8fc53a','#bedc51','#d5e95f']));
      for(const mul of [.82,.82,1.35]) tints.push(color.r*mul,color.g*mul,color.b*mul);
      phases.push(0,0,1);
    }
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  grass.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  grass.setAttribute('tip',new T.Float32BufferAttribute(phases,1));
  const clock={value:0};
  const grassMat=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,uniforms:{clock},
    vertexShader:`attribute float tip;uniform float clock;varying vec3 shade;
      void main(){vec3 v=position;
        v.x+=tip*(.07*sin(clock*2.4+v.x*1.8+v.z*.91)+.05*sin(clock*3.2+v.z*2.1));
        shade=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.0);}`,
    fragmentShader:`varying vec3 shade;
      void main(){gl_FragColor=vec4(shade,1.);
      #include <colorspace_fragment>
      }`
  });
  const blades=new T.Mesh(grass,grassMat);
  playfield.add(blades);
  return {clock,blades};
}

const circle = new T.RingGeometry(.88,1,48);
function ring(scene,color) {
  const mat = new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide});
  const mesh = new T.Mesh(circle,mat);
  mesh.rotation.x=-pi/2;
  scene.add(mesh);
  return mesh;
}

// Draw once in field coordinates. Both renderers use this same range guide.
const edgeX=FIELD.x+.65, edgeZ=FIELD.z+.65;
function shotGuide(scene,radius) {
  const image=document.createElement('canvas');
  image.width=image.height=512;
  const ctx=image.getContext('2d');
  const size=2*radius+.3;
  ctx.translate(256,256);
  ctx.scale(512/size,512/size);
  ctx.beginPath();
  ctx.arc(0,0,radius,0,2*pi);
  ctx.fillStyle='#fff8af1c';
  ctx.fill();
  // Eight dashes per unit of radius keep half-unit steps seamless.
  const step=pi/4;
  ctx.setLineDash([step*.58,step*.42]);
  ctx.lineCap='round';
  ctx.lineWidth=.15;
  ctx.strokeStyle='#553137a8';
  ctx.stroke();
  ctx.lineWidth=.085;
  ctx.strokeStyle='#fffbd6';
  ctx.stroke();
  const map=new T.CanvasTexture(image);
  map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    clippingPlanes:[new T.Plane(new T.Vector3(1,0,0),edgeX),new T.Plane(new T.Vector3(-1,0,0),edgeX),
      new T.Plane(new T.Vector3(0,0,1),edgeZ),new T.Plane(new T.Vector3(0,0,-1),edgeZ)]});
  const guide=shadow(scene,mat,0,0,size,size);
  guide.visible=false;
  return guide;
}

// On a software renderer, redrawing every tuft of wool each frame can take
// hundreds of milliseconds. Cache the same lit 3D models at 24 headings.
// The fixed orthographic camera lets every instance share these images.
function cachedView(renderer,backdrop,camera,shade) {
  const directions=24, rows=6, tile=3, px=120, center=.64;
  // The camera can orbit by a quarter turn on phones. Keep the cached
  // headings in the original camera space and transform world positions.
  const sin=camera.matrixWorld.elements[9], cos=Math.sqrt(1-sin*sin);
  let sideways=false;
  const project=p=>sideways?{x:-p.z,z:p.x,y:p.y}:p;
  const heading=angle=>sideways?angle-pi/2:angle;
  const sheet=new T.Scene(), shapes=new Shapes(sheet,5200);
  for(const light of backdrop.children) if(light.isLight) sheet.add(light.clone());
  for(let row=0;row<rows;row++) for(let col=0;col<directions;col++) {
    const x=(col-(directions-1)/2)*tile, z=((row-(rows-1)/2)*tile+center)/sin;
    const root=group(shapes.root,x,0,z);
    root.rotation.y=2*pi*col/directions;
    if(row===4) shepherd(root);
    else if(row===5) dog(root);
    else sheep(root,row);
  }
  shapes.draw();
  const lens=camera.clone();
  lens.left=-(lens.right=directions*tile/2);
  lens.bottom=-(lens.top=rows*tile/2);
  lens.position.set(0,31.6,28);
  lens.lookAt(0,0,0);
  lens.updateProjectionMatrix();
  const atlas=document.createElement('canvas'), background=document.createElement('canvas');
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{alpha:false});
  renderer.setPixelRatio(1);
  renderer.setSize(atlas.width=directions*px,atlas.height=rows*px);
  renderer.render(sheet,lens);
  atlas.getContext('2d').drawImage(renderer.domElement,0,0);
  for(const batch of shapes.batches.values()) batch.dispose();
  shapes.material.dispose();

  const shadow=document.createElement('canvas');
  shadow.width=shadow.height=64;
  const paint=shadow.getContext('2d');
  paint.drawImage(shade.map.image,0,0);
  paint.globalCompositeOperation='source-in';
  paint.fillStyle='rgba(38,49,25,.48)';
  paint.fillRect(0,0,64,64);
  let scale;
  function resize() {
    const source=renderer.domElement;
    canvas.width=background.width=source.width;
    canvas.height=background.height=source.height;
    canvas.style.width='100%';
    canvas.style.height='100%';
    sideways=camera.position.x>0;
    scale=canvas.height/(camera.top-camera.bottom);
    renderer.render(backdrop,camera);
    background.getContext('2d').drawImage(source,0,0);
  }
  function ringAt(mesh) {
    if(!mesh.visible) return;
    const {x,y,z}=project(mesh.position);
    const r=mesh.scale.x;
    ctx.beginPath();
    ctx.ellipse(x,z*sin-y*cos,r*.94,r*.94*sin,0,0,2*pi);
    ctx.strokeStyle=mesh.material.color.getStyle();
    ctx.lineWidth=.12*r;
    ctx.stroke();
  }
  function draw(units,effects,pointer,mark,target,guide,t,map) {
    ctx.drawImage(background,0,0);
    ctx.save();
    ctx.translate(canvas.width/2,(camera.top+.4*cos)*scale);
    ctx.scale(scale,scale);
    // A light moving layer over the detailed grass in the cached meadow.
    ctx.fillStyle='#d6f562ab';
    ctx.beginPath();
    if(map==='meadow') for(let i=0;i<640;i++) {
      const x=i*17.54891%(sideways?13:23)-(sideways?6.5:11.5);
      const z=(i*9.23752%(sideways?23:13)-(sideways?11.5:6.5))*sin;
      ctx.moveTo(x-.023,z);
      ctx.lineTo(x+.023,z);
      ctx.lineTo(x+.1*Math.sin(t*2.4+x*1.8+z),z-.13);
    }
    ctx.fill();
    if(guide.visible) {
      const {x,z}=project(guide.position), size=guide.scale.x;
      const w=sideways?edgeZ:edgeX, h=sideways?edgeX:edgeZ;
      ctx.save();
      ctx.scale(1,sin);
      ctx.beginPath();
      ctx.rect(-w,-h,2*w,2*h);
      ctx.clip();
      ctx.globalAlpha=guide.material.opacity;
      ctx.drawImage(guide.material.map.image,x-size/2,z-size/2,size,size);
      ctx.restore();
    }
    const depth=sideways?'x':'z';
    const ordered=Array.from(units.values()).sort((a,b)=>a.root.position[depth]-b.root.position[depth]);
    for(const u of ordered) {
      const {x,z}=project(u.blob.position);
      ctx.drawImage(shadow,x-.905,(z-.835)*sin,1.81,1.67*sin);
      ringAt(u.ally);
    }
    ringAt(mark);
    ringAt(target);
    for(const u of ordered) {
      const {x,z}=project(u.root.position);
      const col=(Math.round(heading(u.root.rotation.y)*directions/(2*pi))%directions+directions)%directions;
      const y=z*sin-center-u.body.position.y*cos-.01*Math.cos(t*3+u.phase);
      ctx.drawImage(atlas,col*px,u.row*px,px,px,x-tile/2,y-tile/2,tile,tile);
    }
    if(pointer.visible) {
      const {x,y,z}=project(pointer.position), top=z*sin-y*cos;
      ctx.beginPath();
      ctx.moveTo(x,top-.21);
      ctx.lineTo(x+.235,top-.04);
      ctx.lineTo(x,top+.22);
      ctx.lineTo(x-.235,top-.04);
      ctx.closePath();
      ctx.strokeStyle='#502633';
      ctx.lineWidth=.07;
      ctx.stroke();
      ctx.fillStyle='#ffe43c';
      ctx.fill();
    }
    for(const {mesh} of effects) {
      ctx.globalAlpha=mesh.material.opacity;
      if(mesh.geometry===circle) { ringAt(mesh); continue; }
      const {x,y,z}=project(mesh.position), top=z*sin-y*cos;
      ctx.fillStyle=ctx.strokeStyle=mesh.material.color.getStyle();
      ctx.beginPath();
      if(mesh.geometry===cube) {
        const dx=Math.sin(heading(mesh.rotation.y))*mesh.scale.z/2;
        const dy=Math.cos(heading(mesh.rotation.y))*mesh.scale.z*sin/2;
        ctx.lineWidth=mesh.scale.x;
        ctx.moveTo(x-dx,top-dy);
        ctx.lineTo(x+dx,top+dy);
        ctx.stroke();
      } else {
        ctx.arc(x,top,mesh.scale.x,0,2*pi);
        ctx.fill();
      }
    }
    if(map!=='meadow') {
      ctx.globalAlpha=.78;
      ctx.fillStyle=map==='winter'?'#ffffff':map==='farm'?'#fff3a0':'#b1f6ff';
      ctx.beginPath();
      drift(map,t,(x,y,z)=>{
        if(sideways) [x,z]=[-z,x];
        const top=z*sin-y*cos;
        ctx.moveTo(x+.032,top);
        ctx.arc(x,top,.032,0,pi*2);
      });
      ctx.fill();
    }
    ctx.restore();
  }
  return {canvas,resize,draw};
}

// Wind-blown snow, floating chaff or lunar dust, with the same paths on both renderers.
function drift(map,t,plot) {
  const snow=map==='winter';
  for(let i=0;i<(snow?160:54);i++) {
    const x=(i*11.234+t*(snow ? .42 : .25))%30-15;
    const z=(i*7.364)%22-11;
    const y=(i*1.791+t*(snow?1.28:.57))%5;
    plot(x+.21*Math.sin(t+i),snow?5-y:y,z,i);
  }
}

export function createView(container, shoot, hint) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  const gl=renderer.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info');
  const software=info && /swiftshader|llvmpipe|softpipe|software raster/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  let canvas=renderer.domElement, cache, slowFrames=0;
  const scene=new T.Scene(), backdrop=new T.Scene();
  const targetBuffer=new T.WebGLRenderTarget(1,1,{samples:2});
  scene.background=new T.Color('#a3d858');
  const camera=new T.OrthographicCamera(-13,13,7.5,-7.5,.1,110);
  camera.position.set(0,32,28);
  camera.lookAt(0,.4,0);
  camera.updateMatrixWorld();
  let map, blades, clock;
  const particles=new T.BufferGeometry();
  const dots=new T.BufferAttribute(new Float32Array(160*3),3);
  particles.setAttribute('position',dots);
  const dust=new T.Points(particles,new T.PointsMaterial({size:3,transparent:true,opacity:.76,depthWrite:false}));
  dust.frustumCulled=false;
  scene.add(dust);
  function resize() {
    if(!map || container.hidden) return;
    const aspect=innerWidth/innerHeight;
    const touch=document.documentElement.classList.contains('touch');
    const portrait=document.documentElement.classList.contains('upright');
    let height, lift=0;
    if(touch) {
      // Frame the entire fence between the two thumbs. Account for notches
      // and browser bars using the actual on-screen control bounds.
      const pad=container.querySelector('#joystick').getBoundingClientRect();
      const skills=container.querySelector('.controls').getBoundingClientRect();
      const status=container.querySelector('.stats').getBoundingClientRect();
      if(portrait) {
        const bottom=Math.min(pad.top,skills.top)-8, top=status.bottom+8;
        const scale=Math.min(innerWidth/15.35,Math.max(1,bottom-top)/20.6);
        height=innerHeight/scale;
        lift=(innerHeight-bottom-top)/2/scale;
      } else {
        const margin=Math.max(pad.right,innerWidth-skills.left)+4;
        const scale=Math.min(Math.max(innerWidth*.52,innerWidth-2*margin)/24.5,
          Math.max(1,innerHeight-status.bottom-8)/12.65);
        height=innerHeight/scale;
        lift=-Math.max(0,status.bottom-30)/2/scale;
      }
    } else {
      height=map==='meadow'?Math.max(14.6,(2*FIELD.x+3.6)/aspect):Math.max(16.1,28.8/aspect);
    }
    const width=height*aspect;
    camera.position.set(portrait?28:0,32,portrait?0:28);
    camera.lookAt(0,.4,0);
    camera.updateMatrixWorld();
    camera.left=-width/2;camera.right=width/2;
    camera.bottom=-height/2-lift;camera.top=height/2-lift;
    camera.updateProjectionMatrix();
    const budget=cache?1600000:2300000;
    renderer.setPixelRatio(Math.min(touch?2:1.5,devicePixelRatio,Math.sqrt(budget/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight);
    if(cache) return cache.resize();
    // Cache the stationary 3D scenery. Only animals, effects and grass change each frame.
    targetBuffer.setSize(canvas.width,canvas.height);
    renderer.setRenderTarget(targetBuffer);
    renderer.render(backdrop,camera);
    renderer.setRenderTarget(null);
    scene.background=targetBuffer.texture;
  }
  window.addEventListener('resize',resize);
  scene.add(new T.HemisphereLight(0xfffaff,0xffe6e1,1.56));
  const sun=new T.DirectionalLight(0xfff3d6,2.14);
  sun.position.set(-5,9,3);
  scene.add(sun);
  const rim=new T.DirectionalLight(0xfff7e4,1.36);
  rim.position.set(3,2,-5);
  scene.add(rim);
  const shade=shadeMaterial();
  for (const light of scene.children) if (light.isLight) backdrop.add(light.clone());
  function changeMap(next) {
    if(map===next) return resize();
    if(blades) {
      blades.removeFromParent();
      blades.geometry.dispose();
      blades.material.dispose();
    }
    // Dispose only the per-map buffers. Unit geometry, light and shadow
    // materials are shared for all rounds.
    const materials=new Set();
    for(const item of [...backdrop.children]) {
      if(item.isLight) continue;
      backdrop.remove(item);
      if(item.isInstancedMesh) item.dispose();
      else if(item.geometry!==plane) item.geometry.dispose();
      if(item.material!==shade) materials.add(item.material);
    }
    for(const mat of materials) mat.dispose();
    map=next;
    ({clock,blades}=landscape(backdrop,shade,cache?backdrop:scene,map));
    dust.visible=map!=='meadow';
    dust.material.color.set(map==='winter'?'#ffffff':map==='farm'?'#fff3a0':'#b1f6ff');
    particles.setDrawRange(0,map==='winter'?160:54);
    resize();
  }
  function useCache() {
    targetBuffer.dispose();
    if(blades) backdrop.add(blades);
    cache=cachedView(renderer,backdrop,camera,shade);
    canvas=cache.canvas;
    canvas.setAttribute('aria-label','3D flock');
    renderer.domElement.replaceWith(canvas);
    resize();
  }
  canvas.setAttribute('aria-label','3D flock');
  container.prepend(canvas);
  if(software) useCache();
  else resize();
  const cast=new Shapes(scene,1800,true);
  const units=new Map(),effects=[];
  const pointer = new T.Mesh(new T.ConeGeometry(.2,.35,4),new T.MeshBasicMaterial({color:'#ffe43c'}));
  pointer.rotation.z=pi;
  const outline=new T.Mesh(pointer.geometry,new T.MeshBasicMaterial({color:'#502633',side:T.BackSide}));
  outline.scale.set(1.38,1.4,1.38);
  pointer.add(outline);
  scene.add(pointer);
  const mark=ring(scene,'#ffe13e'), target=ring(scene,'#ff5042');
  let guide, shotRange;
  const cursor=new T.Vector2(-5,-5), projection=new T.Vector3();
  const player=new PlayerMotion(), playback=new FlockClock();
  let current, loop, last, ready=false;

  function aim(touch=false) {
    // Allow a small finger-sized margin while still choosing the nearest
    // visible sheep in a crowded group.
    let best, nearest=touch?Math.max(.78,18*camera.right*2/innerWidth):.735;
    for(const u of units.values()) {
      if(u.type!=='sheep') continue;
      projection.copy(u.root.position);
      projection.y=.75;
      projection.project(camera);
      const d=Math.hypot((cursor.x-projection.x)*camera.right,(cursor.y-projection.y)*(camera.top-camera.bottom)/2);
      if(d<nearest) {nearest=d;best=u;}
    }
    return best;
  }
  function track(event) {
    cursor.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
  }
  container.addEventListener('pointermove',e=>{
    if(e.target===canvas && e.pointerType!=='touch') track(e);
  });
  container.addEventListener('pointerleave',()=>cursor.set(-5,-5));
  container.addEventListener('pointerdown', event=>{
    if(event.target!==canvas || event.button || !current || current.team) return;
    const touch=event.pointerType==='touch';
    track(event);
    const u=aim(touch);
    if(touch) cursor.set(-5,-5);
    if(!u || !player.pose || current.remaining.shoot || current.time<0) return;
    if(withinShot(player.pose,u.root.position,shotRange)) shoot(u.id);
    else hint(OUT_OF_RANGE,1.4);
  });
  function spawn(id,type,x,z,angle,coat) {
    const root=group(cast.root,x,0,z);
    cast.colorsReady=false;
    root.rotation.y=angle;
    const model=({sheep,shepherd,dog})[type](root,coat);
    const blob=shadow(scene,shade,x,z,1.81,1.67);
    const ally=ring(scene,'#7cf5ff');
    ally.visible=false;
    const row=type==='shepherd'?4:type==='dog'?5:coat;
    const u={id,type,row,root,blob,ally,...model,track:new Track(),phase:Math.random()*7,stride:0,tilt:model.head.rotation.x};
    units.set(id,u);
    return u;
  }
  function remove(u) {
    cast.colorsReady=false;
    cast.root.remove(u.root);
    scene.remove(u.blob,u.ally);
    u.ally.material.dispose();
    units.delete(u.id);
  }
  function update(m) {
    current=m;
    const now=performance.now();
    playback.receive(m.time,now);
    let self;
    for(const data of m.units) {
      const [id,,x,z,angle]=data;
      const u=units.get(id) || spawn(...data);
      u.frame=m;
      if(id===m.you) self=data;
      else u.track.push(m.time,x,z,angle);
    }
    player.receive(m,self,now);
    for(const u of units.values()) if(u.frame!==m) remove(u);
  }
  function addEffect(mesh,duration,step) {
    scene.add(mesh);
    effects.push({mesh,duration,step,time:0});
  }
  function destroy(i) {
    const {mesh}=effects.splice(i,1)[0];
    scene.remove(mesh);
    mesh.material.dispose();
  }
  function effect(m) {
    if(m.action==='dog' || m.action==='whistle') {
      for(let i=0;i<3;i++) {
        const ripple=ring(scene,m.action==='dog'?'#ff9540':'#fffad0');
        ripple.position.set(m.x,.26,m.z);
        addEffect(ripple,1.43+i*.23,t=>{
          const k=Math.max(.001,t*1.43-i*.19);
          ripple.scale.setScalar(k*5);
          ripple.material.opacity=Math.max(0,(1-k)*.72);
        });
      }
      return;
    }
    if(m.from) {
      const beam=new T.Mesh(cube,new T.MeshBasicMaterial({color:'#fff786',transparent:true}));
      const [x,z]=m.from;
      beam.position.set((x+m.x)/2,.88,(z+m.z)/2);
      beam.scale.set(.054,.054,Math.hypot(x-m.x,z-m.z));
      beam.rotation.y=Math.atan2(x-m.x,z-m.z);
      addEffect(beam,.18,t=>beam.material.opacity=1-t);
    }
    for(let i=0;i<13;i++) {
      const puff=new T.Mesh(ball,new T.MeshBasicMaterial({color:m.wolf?'#595477':'#fff8dd',transparent:true}));
      const a=i*2.4,speed=.38+Math.random()*.86;
      addEffect(puff,.5+Math.random()*.3,t=>{
        puff.position.set(m.x+Math.sin(a)*speed*t,.77+1.55*t-t*t,m.z+Math.cos(a)*speed*t);
        puff.scale.setScalar(.25*(1-t*t));
        puff.material.opacity=1-t;
      });
    }
  }
  function animate(time) {
    if(!ready) return;
    loop=requestAnimationFrame(animate);
    const elapsed=Math.max(0,(time-last)/1000);
    const dt=Math.min(.18,elapsed);
    last=time;
    if(!current || playback.latest===null) return;
    if(!cache && !document.hidden) {
      // Ignore brief stalls, such as the first shader compilation or tab switch.
      slowFrames=Math.max(0,slowFrames+(elapsed>.04?1:-2));
      if(slowFrames>=16) useCache();
    }
    const t=time*.001;
    if(clock) clock.value=t;
    if(!cache && dust.visible) {
      drift(map,t,(x,y,z,i)=>dots.setXYZ(i,x,y,z));
      dots.needsUpdate=true;
    }
    const self=units.get(current?.you);
    const playTime=playback.step(dt);
    player.advance(performance.now());
    pointer.visible=mark.visible=!!self;
    guide.visible=self?.type==='shepherd';
    if(guide.visible) {
      guide.position.set(player.pose.x,.055,player.pose.z);
      guide.material.opacity=current.remaining.shoot ? .45 : 1;
    }
    let prey, nearest=BITE_RANGE;
    for (const u of units.values()) {
      const {root,body,head,legs,blob,ally}=u;
      const {x,z}=root.position;
      if(u!==self) u.track.sample(playTime,u);
      const pose=u===self?player.pose:u;
      if(!pose) continue;
      const d=Math.hypot(pose.x-x,pose.z-z);
      root.position.set(pose.x,0,pose.z);
      const diff=pose.angle-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-(u===self?32:19)*dt));
      blob.position.set(root.position.x+.095,.015,root.position.z+.072);
      const speed=Math.min(1,d/Math.max(.001,dt*3.4));
      u.stride+=speed*dt*15;
      for(let i=0;i<legs.length;i++) legs[i].rotation.x=Math.sin(u.stride+u.phase)*speed*.55*(i===0||i===3?1:-1);
      body.position.y=Math.abs(Math.cos(u.stride+u.phase))*speed*.09;
      body.rotation.z=Math.sin(u.stride+u.phase)*.059*speed;
      body.scale.y=1+.017*Math.cos(t*3+u.phase);
      head.rotation.x=u.tilt+.08*Math.sin(3*t+u.phase)+(u.type==='sheep'?(1-speed)*.4*Math.max(0,Math.cos(t*1.44+u.phase)):0);
      ally.visible=u!==self && !!current.team?.includes(u.id);
      if(ally.visible) ally.position.set(root.position.x,.07,root.position.z);
      if(current.team && player.pose && !ally.visible && u!==self && u.type==='sheep') {
        const dist=Math.hypot(player.pose.x-u.x,player.pose.z-u.z);
        if(dist<=nearest){prey=u;nearest=dist;}
      }
    }
    if(self){
      const {x,z}=self.root.position;
      pointer.position.set(x,(self.type==='sheep'?1.96:2.98)+.09*Math.sin(t*4.5),z);
      mark.position.set(x,.093,z);
      mark.scale.setScalar(.836+.027*Math.sin(4*t));
    }
    const selected=current?.team ? prey : aim();
    const out=!!selected && !current.team && !withinShot(player.pose,selected.root.position,shotRange);
    target.visible=!!selected && !out;
    if(target.visible) {
      target.position.set(selected.root.position.x,.107,selected.root.position.z);
      target.scale.setScalar(.791);
      target.material.color.set(current.team?'#fffade':'#fb5042');
    }
    canvas.classList.toggle('target',target.visible && !current.team);
    canvas.classList.toggle('out-of-range',out);
    for(let i=effects.length-1;i>=0;i--) {
      const fx=effects[i];
      fx.time+=dt;
      if(fx.time>=fx.duration) destroy(i);
      else fx.step(fx.time/fx.duration);
    }
    if(cache) cache.draw(units,effects,pointer,mark,target,guide,t,map);
    else {
      cast.draw();
      renderer.render(scene,camera);
    }
  }
  function stop() {
    ready=false;
    cancelAnimationFrame(loop);
    for(const u of units.values()) remove(u);
    while(effects.length) destroy(0);
    player.reset();
    playback.reset();
    current=null;
  }
  return { update, effect, stop,
    input(x,z,seq) { player.input(x,z,seq,performance.now()); },
    pause() { player.reset(); playback.reset(); },
    start(next='meadow',radius=SHOT_RANGE) {
      stop();
      if(radius!==shotRange) {
        if(guide) {
          guide.removeFromParent();
          guide.material.map.dispose();
          guide.material.dispose();
        }
        shotRange=radius;
        guide=shotGuide(scene,radius);
      }
      changeMap(next);
      last=performance.now();
      slowFrames=0;
      ready=true;
      loop=requestAnimationFrame(animate);
    }
  };
}
