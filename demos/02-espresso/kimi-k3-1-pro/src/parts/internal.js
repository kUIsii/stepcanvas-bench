import * as THREE from 'three';
import { group,box,cyl,ring,rod,tube,label,canvasTexture,tagPart } from '../geometry.js';

function boiler(parent,m,x,y,z,r,h,labelText){
  const g=group(labelText,parent,x,y,z);
  cyl(g,m.brass,r,r,h,0,0,0,64);
  const top=new THREE.SphereGeometry(r,48,24,0,Math.PI*2,0,Math.PI/2);
  const cap=new THREE.Mesh(top,m.brass);cap.position.y=h/2;cap.castShadow=true;g.add(cap);
  const bottom=cap.clone();bottom.rotation.z=Math.PI;bottom.position.y=-h/2;g.add(bottom);
  for(const yy of [-h*.33,h*.33]){
    ring(g,m.copper,r+.008,.022,0,yy,0,true);
    box(g,m.satinChrome,.12,.13,.065,r+.035,yy,0,.012);
  }
  cyl(g,m.satinChrome,.095,.095,.12,0,h/2+r*.75,0,6);
  ring(g,m.satinChrome,r*.89,.018,0,-h/2-.09,0,true);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;rod(g,m.satinChrome,[Math.cos(a)*r*.77,-h/2-.08,Math.sin(a)*r*.77],[Math.cos(a)*r*.77,-h/2-.27,Math.sin(a)*r*.77],.025);
  }
  const plate=canvasTexture(512,256,(c,w,h)=>{
    c.fillStyle='#c4b484';c.fillRect(0,0,w,h);c.strokeStyle='#655536';c.lineWidth=5;c.strokeRect(12,12,w-24,h-24);
    c.textAlign='center';c.fillStyle='#514a34';c.font='bold 48px Georgia';c.fillText(labelText,w/2,82);
    c.font='25px monospace';c.fillText('OFFICINA · MILANO',w/2,137);c.font='22px monospace';c.fillText('230V  /  1400W  /  CE',w/2,190);
  });
  label(g,plate,r*1.35,.33,0,0,r+.005,{metalness:.55,roughness:.43});
  return g;
}
function helix(parent,m,x,y,z,r,h,turns=7){
  const points=[];for(let i=0;i<=turns*16;i++){const t=i/(turns*16),a=t*Math.PI*2*turns;points.push([x+Math.cos(a)*r,y+t*h,z+Math.sin(a)*r]);}
  return tube(parent,m,points,.034,turns*16);
}
export function createInternals(root,m){
  const boilers=tagPart(group('Dual brass boiler assembly',root),'boilers');
  boiler(boilers,m,-.60,1.91,-.37,.43,1.32,'BREW · 0.8 L');
  boiler(boilers,m,.64,1.96,-.46,.50,1.48,'STEAM · 1.7 L');
  const heating=tagPart(group('Spiral immersion heating elements',root),'heating');
  helix(heating,m,-.60,.77,-.37,.29,.72,7);
  helix(heating,m,.64,.66,-.46,.34,.89,8);
  for(const [x,z] of [[-.60,-.37],[.64,-.46]]){
    cyl(heating,m.satinChrome,.23,.23,.08,x,.69,z,48);
    for(const dx of [-.10,.10])rod(heating,m.copper,[x+dx,.68,z],[x+dx,.49,z],.026);
  }
  const pipes=tagPart(group('Copper hydraulic circuit',root),'pipes');
  tube(pipes,m.copper,[[-.73,1.19,-1.39],[-.93,1.13,-1.0],[-1.11,1.00,-.65],[-1.13,.87,-.15],[-.98,1.03,.30],[-.61,1.18,.41]],.047,64);
  tube(pipes,m.copper,[[-.60,2.71,-.37],[-.60,2.77,.03],[-.43,2.64,.26],[-.46,2.43,.61],[-.48,2.34,.91]],.047,64);
  tube(pipes,m.copper,[[.64,2.88,-.46],[.77,2.82,.03],[1.02,2.58,.26],[1.16,2.16,.56],[1.18,1.81,.87]],.045,64);
  tube(pipes,m.copper,[[.62,1.00,-.43],[.96,.95,-.16],[.96,1.17,.34],[.42,1.24,.52],[-.15,1.37,.58],[-.42,1.59,.89]],.042,64);
  // Thermal-siphon loop: two independent pipes on the E61 return circuit.
  tube(pipes,m.copper,[[-.60,2.54,-.10],[-.95,2.49,.10],[-1.08,2.20,.39],[-.91,1.94,.73],[-.64,1.91,.93]],.034,48);
  tube(pipes,m.copper,[[-.58,1.10,-.10],[-.96,1.22,.12],[-1.02,1.53,.46],[-.79,1.71,.83],[-.59,1.75,.97]],.034,48);
  for(const [x,y,z] of [[-.60,2.71,-.37],[.64,2.88,-.46],[-1.13,.87,-.15],[.96,1.17,.34]]){
    cyl(pipes,m.brass,.078,.078,.12,x,y,z,6);
  }
  const pump=tagPart(group('Rotary pump and motor',root,-.92,.75,.30),'pump');
  const motor=cyl(pump,m.powder,.24,.24,.65,0,0,0,48);motor.rotation.z=Math.PI/2;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;const fin=box(pump,m.dark,.51,.035,.085,0,Math.cos(a)*.236,Math.sin(a)*.236,.01);fin.rotation.x=a;
  }
  const head=cyl(pump,m.brass,.19,.19,.26,.45,0,0,6);head.rotation.z=Math.PI/2;
  for(const z of [-.19,.19])box(pump,m.satinChrome,.83,.06,.09,.1,-.27,z,.015);
  const board=tagPart(group('PID mainboard enclosure',root,1.25,1.10,-.79),'board');
  box(board,m.powder,.47,.83,.48,0,0,0,.045);
  box(board,m.dark,.36,.64,.025,0,0,.25,.014);
  for(let i=0;i<6;i++)box(board,m.satinChrome,.25,.023,.035,0,.22-i*.086,.274,.005);
  const led=new THREE.Mesh(new THREE.SphereGeometry(.024,16,12),m.greenLed);led.position.set(.11,-.25,.27);board.add(led);
  for(let i=0;i<4;i++)tube(board,m.rubber,[[0,-.42,0],[0,-.55,.05],[(-.15+i*.10),-.65,.20]],.016,12);
  tagPart(boilers,'boilers');tagPart(heating,'heating');tagPart(pipes,'pipes');tagPart(pump,'pump');tagPart(board,'board');
  return {boilers,heating,pipes,pump,board};
}
