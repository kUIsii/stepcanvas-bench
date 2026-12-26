import * as THREE from 'three';
import { group,box,cyl,ring,rod,label,tagPart } from '../geometry.js';
import { createNameplate } from '../materials.js';

function screw(parent,mats,x,y,z,axis='z',size=.035){
  const s=cyl(parent,mats.satinChrome,size,size,.015,x,y,z,20);
  if(axis==='z')s.rotation.x=Math.PI/2;
  if(axis==='x')s.rotation.z=Math.PI/2;
  const slot=box(parent,mats.dark,size*1.25,.008,.006,x,y,z+.01,.002);
  if(axis==='x'){slot.geometry.dispose();slot.geometry=new THREE.BoxGeometry(.006,.008,size*1.25);slot.position.set(x+(x>0?.01:-.01),y,z);}
  return s;
}
export function createChassis(root,m){
  const frame=group('Welded inner frame',root);
  box(frame,m.dark,3.46,.18,1.86,0,.42,-.18,.045);
  for(const x of [-1.55,1.55]){
    box(frame,m.satinChrome,.12,2.47,.12,x,1.67,-.98,.025);
    box(frame,m.satinChrome,.12,2.47,.12,x,1.67,.56,.025);
    rod(frame,m.satinChrome,[x,.62,-.9],[x,2.78,.51],.026);
  }
  for(const x of [-1.49,1.49])box(frame,m.satinChrome,.16,.11,1.7,x,2.91,-.2,.025);
  box(frame,m.satinChrome,2.85,.11,.12,0,2.91,.56,.025);
  box(frame,m.satinChrome,2.85,.11,.12,0,2.91,-.97,.025);
  const base=group('Base and vibration feet',root);
  box(base,m.powder,3.83,.29,2.19,0,.28,.16,.12);
  box(base,m.steel,3.86,.075,2.20,0,.45,.16,.035);
  for(const x of [-1.43,1.43])for(const z of [-.62,.91]){
    cyl(base,m.rubber,.18,.205,.19,x,.105,z,40);
    ring(base,m.dark,.17,.023,x,.045,z,true);
    cyl(base,m.satinChrome,.145,.16,.045,x,.216,z,40);
  }
  const left=tagPart(group('Left removable side',root),'shell');
  box(left,m.shell,.16,2.52,2.02,-1.74,1.69,-.18,.075);
  box(left,m.powder,.18,.23,1.84,-1.74,.59,-.18,.04);
  for(let i=0;i<11;i++)box(left,m.dark,.012,.022,.88,-1.827,2.22-i*.065,-.33,.008);
  for(const y of [.63,2.75])for(const z of [-.98,.61])screw(left,m,-1.831,y,z,'x');
  const right=tagPart(group('Right removable side',root),'shell');
  box(right,m.shell,.16,2.52,2.02,1.74,1.69,-.18,.075);
  box(right,m.powder,.18,.23,1.84,1.74,.59,-.18,.04);
  box(right,m.satinChrome,.018,.79,1.13,1.829,2.03,-.34,.008);
  for(let i=0;i<12;i++){
    box(right,m.dark,.022,.025,.93,1.845,2.36-i*.060,-.34,.009);
    box(right,m.steel,.026,.006,.91,1.849,2.375-i*.060,-.34,.003);
  }
  for(const y of [.63,2.75])for(const z of [-.98,.61])screw(right,m,1.831,y,z,'x');
  const back=tagPart(group('Rear service panel',root),'shell');
  box(back,m.powder,3.38,2.42,.10,0,1.69,-1.135,.045);
  for(let i=0;i<16;i++)box(back,m.dark,2.65,.023,.014,0,2.5-i*.057,-1.195,.006);
  const rearLabel=label(back,createNameplate(),1.5,.47,0,1.21,-1.197);
  rearLabel.rotation.y=Math.PI;
  const fascia=group('Front brushed control fascia',root);
  box(fascia,m.steel,3.34,2.42,.18,0,1.7,.72,.095);
  box(fascia,m.steel,3.45,.12,.25,0,2.93,.70,.04);
  box(fascia,m.satinChrome,3.24,.07,.12,0,.58,.81,.022);
  for(const x of [-1.55,1.55])for(const y of [.67,2.79])screw(fascia,m,x,y,.821);
  // Tactile push buttons and the main power rocker.
  for(let i=0;i<3;i++){
    const x=-1.25+i*.25;
    const b=cyl(fascia,m.chrome,.071,.071,.043,x,2.69,.85,32);b.rotation.x=Math.PI/2;
    const face=cyl(fascia,i===0?m.greenLed:m.dark,.047,.047,.047,x,2.69,.879,32);face.rotation.x=Math.PI/2;
  }
  box(fascia,m.dark,.20,.30,.06,1.23,2.60,.851,.04);
  box(fascia,m.rubber,.14,.20,.04,1.23,2.61,.9,.025).rotation.x=-.14;
  box(fascia,m.greenLed,.067,.014,.01,1.23,2.675,.927,.004);
  // Satin separator edges keep the shell legible in the studio light.
  for(const x of [-1.675,1.675])box(fascia,m.satinChrome,.028,2.21,.02,x,1.73,.82,.008);
  return {frame,base,left,right,back,fascia};
}

export function createTop(root,m,makeCup){
  const top=tagPart(group('Cup warmer and top cover',root),'top');
  box(top,m.shell,3.59,.13,2.02,0,3.005,-.18,.06);
  box(top,m.steel,3.24,.028,1.63,0,3.084,-.18,.015);
  for(let i=0;i<20;i++)box(top,m.dark,.045,.012,.87,-1.38+i*.145,3.103,-.26,.006);
  for(const x of [-1.58,1.58]){
    for(const z of [-.98,.61])cyl(top,m.chrome,.028,.028,.40,x,3.27,z,20);
    rod(top,m.chrome,[x,3.49,-.98],[x,3.49,.61],.034);
  }
  rod(top,m.chrome,[-1.58,3.49,-.98],[1.58,3.49,-.98],.034);
  rod(top,m.chrome,[-1.58,3.27,-.98],[1.58,3.27,-.98],.022);
  rod(top,m.chrome,[-1.58,3.49,.61],[-1.15,3.49,.61],.034);
  rod(top,m.chrome,[1.15,3.49,.61],[1.58,3.49,.61],.034);
  const cups=[];
  for(const [i,x] of [-.93,0,.90].entries()){
    const cup=makeCup(top,m,x,3.115,-.29,i===1?.82:.87,false,true);
    cup.group.rotation.y=i*.8-.4;cups.push(cup);
  }
  return {top,cups};
}

export function createTank(root,m,waterLabel){
  const tank=tagPart(group('Removable water reservoir',root),'tank');
  box(tank,m.tankGlass,2.55,1.86,.65,0,2.04,-1.48,.10).renderOrder=2;
  box(tank,m.water,2.37,1.39,.50,0,1.79,-1.48,.06).renderOrder=1;
  box(tank,m.powder,2.59,.12,.69,0,3.02,-1.48,.055);
  box(tank,m.dark,.65,.055,.27,0,3.095,-1.48,.02);
  box(tank,m.satinChrome,2.48,.055,.60,0,1.08,-1.48,.02);
  const marks=label(tank,waterLabel,.45,1.60,.63,2.02,-1.145,{opacity:.82,metalness:0,roughness:.4});
  marks.renderOrder=3;
  // Visible suction and return pipes inside the translucent reservoir.
  for(const x of [-.72,.60]){
    cyl(tank,m.rubber,.045,.045,1.30,x,1.75,-1.47,20);
    cyl(tank,m.satinChrome,.075,.075,.12,x,1.16,-1.47,24);
    cyl(tank,m.dark,.068,.068,.16,x,2.44,-1.47,24);
  }
  return {tank};
}
