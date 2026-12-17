import { MAPS } from './rules.js';

// Model the whole arena once, including the landmarks just beyond the fence.
// All coordinates and obstacle footprints are shared by both renderers.
export function decorate(map, root, {group,orb,rock,cyl,box,spike,shadow,rnd,pick}) {
  const snow=map==='winter', moon=map==='moon', farm=map==='farm';
  const tau=2*Math.PI;
  const shade=(x,z,r)=>shadow(x+.1,z+.09,r*3.7,r*2.9);
  const ice='#e6faff', bark='#77504a', gold='#f0a93e', cream='#fff2c5';
  const dark='#443d66', aqua='#75f4ff';
  const rail=moon?'#6993c4':snow?'#84626a':'#b25632';
  const plank=moon?aqua:snow?'#ae8279':'#fff1c6';
  function strip(x,z,length,rot) {
    const base=group(root,x,0,z);
    base.rotation.y=rot;
    const n=Math.round(length/2.3), width=length/n;
    for(let i=0;i<=n;i++) {
      const at=width*i-length/2;
      box(base,rail,at,.37,0,.275,.82,.275);
      box(base,moon?dark:plank,at,.791,0,.345,.13,.345);
      if(snow) orb(base,ice,at,.866,0,.261,.116,.23);
      if(moon) cyl(base,aqua,at,.895,0,.132,.126,.132);
      if(!i) continue;
      const mid=at-width/2;
      for(const y of [.22,.585]) box(base,plank,mid,y,0,width,moon?.053:.14,moon?.072:.128);
      if(snow) box(base,ice,mid,.68,0,width,.065,.183);
    }
  }
  for(const side of [-1,1]) {
    strip(0,side*6.92,23.7,0);
    strip(side*11.85,0,13.84,Math.PI/2);
    shadow(0,side*6.92,31,.88);
    shadow(side*11.85,0,.99,17);
  }

  function pine(x,z,k) {
    const g=group(root,x,0,z);
    g.scale.setScalar(k);
    shade(x,z,1.6*k);
    cyl(g,bark,0,.55,0,.235,1.1,.235);
    for(let i=0;i<3;i++) {
      const r=1.16-i*.211,y=1.48+i*.74;
      spike(g,['#1b6770','#258189','#3c9598'][i],0,y,0,r,1.86,r);
      spike(g,ice,0,y+.258,0,r*.968,1.61,r*.968);
      for(let j=0;j<6;j++) {
        const u=j*tau/6;
        orb(g,'#e3f6ff',Math.sin(u)*r*.738,y-.49,Math.cos(u)*r*.738,r*.294,.167,r*.27);
      }
    }
  }
  function snowman(x,z) {
    const g=group(root,x,0,z);
    g.rotation.y=x>0?-.54:.55;
    shade(x,z,.86);
    orb(g,'white',0,.53,0,.57,.61,.57);
    orb(g,'#fff8ef',0,1.29,0,.446);
    cyl(g,'#d84341',0,1,0,.48,.17,.48);
    box(g,'#fa5045',.233,.829,.44,.19,.49,.09,.36);
    cyl(g,'#35344d',0,1.645,0,.534,.095,.534);
    cyl(g,'#453d66',0,1.867,0,.343,.44,.343);
    cyl(g,'#f4933b',0,1.735,0,.351,.106,.351);
    for(const s of [-1,1]) {
      orb(g,dark,s*.15,1.4,.412,.06);
      cyl(g,bark,s*.678,.84,0,.039,.68,.039,-s*.86);
    }
    spike(g,'#f47024',0,1.263,.57,.105,.53,.105,0,Math.PI/2);
  }
  function stones(x,z,r) {
    const g=group(root,x,0,z);
    shade(x,z,r);
    g.scale.setScalar(r);
    g.rotation.y=rnd()*tau;
    rock(g,snow?'#6b9db6':'#635c93',-.13,.44,0,.895,.72,.896);
    rock(g,snow?'#84b5ca':'#8783b1',.56,.3,.287,.487,.49,.562);
    if(snow) {
      rock(g,ice,-.129,.816,-.014,.88,.409,.856);
      rock(g,ice,.581,.609,.29,.464,.241,.512);
      for(let j=0;j<5;j++) orb(g,'#e2f6fa',rnd()-.63,.15,rnd()-.97,.3,.16,.28);
    } else {
      for(const [dx,dz,len,tilt] of [[.03,-.24,1.43,.08],[-.43,-.1,1.13,.38],[.26,.28,.94,-.28]]) {
        const crystal=group(g,dx,.43,dz);
        crystal.rotation.z=tilt;
        cyl(crystal,'#589dd9',0,len*.4,0,.194,len*.8,.194);
        spike(crystal,'#99ffff',0,len*.92,0,.198,len*.28,.198);
        box(crystal,aqua,0,len*.54,.189,.055,len*.48,.028);
      }
    }
  }
  function bale(x,z,r) {
    const g=group(root,x,0,z);
    g.rotation.y=rnd()*.92-.46;
    g.scale.setScalar(r);
    shade(x,z,r);
    for(let i=0;i<3;i++) {
      const b=group(g,i===2?0:i-.5,i===2?1.13:.438,0);
      cyl(b,i===1?'#d48527':gold,0,0,0,.495,1.43,.495,0,Math.PI/2);
      for(const s of [-1,1]) {
        cyl(b,'#945031',0,0,s*.391,.507,.085,.507,0,Math.PI/2);
        for(let j=0;j<4;j++) cyl(b,j%2?'#df892b':'#ffcb52',0,0,s*(.724+j*.012),.46-.112*j,.034,.46-.112*j,0,Math.PI/2);
      }
    }
  }
  function barn(x,z) {
    const g=group(root,x,0,z);
    g.rotation.y=.08;
    shade(x,z,2.49);
    box(g,'#c93728',0,.92,0,4.34,1.88,2.18);
    for(let i=-8;i<=8;i++) box(g,'#ec5937',i*.25,.9,1.097,.14,1.8,.048);
    box(g,'#912d2a',0,.78,1.156,1.78,1.6,.1);
    for(const s of [-1,1]) {
      box(g,cream,s*2.09,.9,1.15,.17,1.86,.1);
      box(g,cream,s*.86,.8,1.24,.116,1.6,.071);
      box(g,cream,0,.8,1.248,.103,2.16,.09,s*.82);
      box(g,'#59444a',s*1.06,2.16,0,2.68,.196,2.83,-s*.37);
      box(g,'#fff0ba',s*1.06,2.144,1.429,2.68,.158,.112,-s*.37);
    }
    box(g,cream,0,1.61,1.224,1.86,.143,.13);
    cyl(g,'#a6a1a1',2.95,1.22,.17,.693,2.41,.693);
    orb(g,'#b93a31',2.95,2.406,.17,.817,.548,.817);
  }
  function pumpkin(x,z,k) {
    const g=group(root,x,0,z);
    shade(x,z,.53*k);
    for(let i=0;i<7;i++) orb(g,i%2?'#ff9c2c':'#ef6c21',Math.sin(i*.9)*.23*k,.32*k,Math.cos(i*.9)*.23*k,.232*k,.334*k,.232*k);
    cyl(g,'#4a8136',0,.683*k,0,.064*k,.272*k,.064*k,.39);
  }
  function rocket(x,z) {
    const g=group(root,x,0,z);
    shade(x,z,1.55);
    g.rotation.y=-.51;
    cyl(g,dark,0,.449,0,.51,.71,.51);
    cyl(g,'#f0ebf9',0,1.466,0,.723,1.89,.723);
    cyl(g,'#ea5a45',0,.766,0,.73,.19,.73);
    spike(g,'#f75747',0,2.994,0,.736,1.24,.736);
    for(const s of [-1,1]) box(g,'#e74745',s*.8,.73,0,.302,1.45,.683,s*.41);
    orb(g,'#53608d',0,1.85,.717,.422,.41,.122);
    orb(g,aqua,0,1.85,.809,.303,.306,.091);
    orb(g,'white',-.084,1.935,.893,.093);
  }
  function panels(x,z) {
    const g=group(root,x,0,z);
    g.rotation.y=.273;
    for(let i=-1;i<2;i++) {
      const u=group(g,0,.569,i*1.58);
      shade(x,z+i*1.58,.64);
      cyl(u,dark,0,-.2,0,.135,.79,.135);
      const top=group(u);
      top.rotation.x=.354;
      box(top,'#cad0e9',0,0,0,1.95,.138,1.31);
      for(let a=0;a<4;a++) for(let b=0;b<3;b++) box(top,'#394dae',a*.45-.675,.093,b*.391-.391,.41,.065,.352);
    }
  }
  function crater(x,z,k) {
    orb(root,'#a69dcb',x,.004,z,k,.086,k*.79);
    orb(root,'#6e6b9c',x,.041,z-.074*k,k*.839,.065,k*.638);
    orb(root,'#817cb0',x,.07,z+.044*k,k*.757,.056,k*.536);
  }
  if(snow) {
    for(const [x,z,r] of [[-11,-8,.87],[-8,-8.3,.92],[-3.7,-8.4,1.37],[.3,-8.7,.771],[6.4,-8.5,1.33],[8.7,-8,.81],[12,-7,1],[-13,-3.9,1],[-13.2,3,1.34],[13.3,-3,1.22],[13.7,3.6,1.03],[-10,10,1.15],[7.8,10,1.24],[11.1,9.5,.97],[-6.8,9,.77]]) pine(x,z,r);
    snowman(-12.95,-.71);snowman(12.79,6.6);snowman(3.6,-7.87);
    for(let i=0;i<27;i++) {
      const x=rnd()*21-10.5,z=rnd()*11-5.5,r=.25+rnd()*.84;
      orb(root,'#9bcced',x,.002,z,r,.023,r*.524);
      orb(root,'#ace2fa',x,.008,z+.041,r*.93,.025,r*.49);
      box(root,'#e5faff',x,.037,z,r*.6,.019,.052,0,0);
    }
  } else if(farm) {
    barn(-1.9,-8.31);
    for(const x of [-13.68,-12.88,12.89,13.69]) for(let i=0;i<21;i++) {
      const z=i*.7-7;
      if(Math.abs(z-2.1)<1.5 || Math.abs(z+4)<.85) continue;
      cyl(root,'#8e9d31',x,.51,z,.063,1.03,.063);
      for(const s of [-1,1]) orb(root,'#6f9e38',x+s*.13,.5,z,.109,.425,.136,-s*.561);
      orb(root,'#ffcc3d',x,.97,z,.18,.359,.178);
    }
    for(let j=0;j<6;j++) for(let i=0;i<13;i++) {
      const x=i*.949-5.644,z=j*.438+7.77;
      orb(root,'#97552f',x,.052,z,.61,.1,.311);
      for(const s of [-1,1]) orb(root,'#94bf37',x+s*.119,.211,z,.132,.247,.138,-s*.51);
    }
    for(const side of [-1,1]) {
      bale(8.1*side,-8.33,.98);
      bale(10.53*side,8.32,.77);
      for(let i=0;i<20;i++) {
        const x=(6+rnd()*6.9)*side, z=(rnd()>.5?1:-1)*(7.8+rnd()*2.1);
        pumpkin(x,z,.44+rnd()*.69);
      }
      for(let i=0;i<6;i++) pumpkin((12.58+rnd()*1.39)*side,1.36+rnd()*1.87,.64+rnd()*.65);
    }
  } else {
    for(let i=0;i<35;i++) crater(rnd()*27-13.5,rnd()*19-9.5,.37+rnd()*.825);
    rocket(12.99,-3.29);panels(-13.03,-2.94);panels(13.2,3.9);
    for(const side of [-1,1]) {
      for(let i=0;i<10;i++) stones(rnd()*23-11.5,side*(8.1+rnd()*2.6),.38+rnd()*.7);
      stones(-13.2,side*5.83,.84);
    }
    const flag=group(root,-12.9,2.1,2.7);
    cyl(flag,'#c4c7e6',0,-.81,0,.051,2.58,.051);
    box(flag,'#fa584a',.56,0,0,1.146,.676,.076);
    orb(flag,'white',.46,0,.056,.188,.186,.036);
  }
  // Scatter small ground details in clusters to preserve the flock silhouettes.
  for(let i=0;i<260;i++) {
    const x=rnd()*29-14.5, z=rnd()*20-10;
    const color=pick(snow?['#edffff','#a6d6f2','#bcdcfb']:farm?['#eead48','#ffdf69','#d89b41']:['#716b99','#aaa4cd','#bbb6de']);
    for(let j=0;j<3;j++) rock(root,color,x+rnd()*.536,.019,z+rnd()*.37,.054+rnd()*.09,.032,.054);
  }
  for(const [x,z,r] of MAPS[map].rocks) (farm?bale:stones)(x,z,r);
}
