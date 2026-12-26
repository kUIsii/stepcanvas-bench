import * as THREE from 'three';
import { group,box,cyl,ring,rod,tube,sphere,label } from '../geometry.js';

export function createControls(root,m,displayTexture,nameplateTexture){
  const g=group('PID display and switches',root);
  box(g,m.satinChrome,1.00,.38,.035,.07,2.62,.839,.04);
  box(g,m.dark,.91,.30,.03,.07,2.62,.861,.025);
  label(g,displayTexture,.84,.265,.07,2.62,.881,{emissive:0x70815c,emissiveIntensity:.23,roughness:.32,metalness:.05});
  // An etched metal maker's plate, not floating screen text.
  box(g,m.satinChrome,.80,.24,.022,-.04,.92,.837,.02);
  label(g,nameplateTexture,.76,.238,-.04,.92,.852,{metalness:.45,roughness:.43});
  return g;
}

export function createSteam(root,m){
  const assembly=group('Steam and hot water valves',root);
  const wand=group('Articulated steam wand',assembly);
  // Top valve is mounted through the front panel, with a turned walnut grip.
  const vx=1.18,vy=1.78;
  const base=cyl(wand,m.chrome,.15,.15,.18,vx,vy,.92,48);base.rotation.x=Math.PI/2;
  ring(wand,m.brass,.137,.021,vx,vy,1.018);
  const knob=group('Walnut steam knob',wand,vx,vy,1.08);
  const kg=cyl(knob,m.wood,.19,.19,.18,0,0,.04,48);kg.rotation.x=Math.PI/2;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const rib=box(knob,m.wood,.033,.058,.17,Math.cos(a)*.181,Math.sin(a)*.181,.04,.012);rib.rotation.z=a;
  }
  const cap=cyl(knob,m.brass,.107,.107,.018,0,0,.142,40);cap.rotation.x=Math.PI/2;
  const joint=sphere(wand,m.chrome,.135,1.29,1.70,1.02);
  tube(wand,m.chrome,[[1.29,1.70,1.02],[1.42,1.64,1.15],[1.57,1.34,1.28],[1.63,.94,1.39],[1.56,.83,1.48]],.044,48);
  tube(wand,m.rubber,[[1.49,1.49,1.22],[1.56,1.34,1.29],[1.61,1.15,1.35]],.068,24);
  const tip=rod(wand,m.satinChrome,[1.56,.88,1.45],[1.53,.76,1.52],.067);
  for(const dx of [-.031,.031])sphere(wand,m.dark,.010,1.53+dx,.77,1.574);
  // Independent hot-water outlet on the opposite side of the brew group.
  const hot=group('Hot water outlet',assembly);
  const hb=cyl(hot,m.chrome,.12,.12,.18,-1.28,1.79,.93,40);hb.rotation.x=Math.PI/2;
  const hk=cyl(hot,m.wood,.14,.14,.18,-1.28,1.79,1.075,40);hk.rotation.x=Math.PI/2;
  tube(hot,m.chrome,[[-1.25,1.70,1.02],[-1.31,1.57,1.14],[-1.28,1.37,1.23],[-1.18,1.29,1.27]],.048,32);
  const nozzle=cyl(hot,m.satinChrome,.07,.07,.12,-1.18,1.26,1.27,32);nozzle.rotation.x=.22;
  return {assembly,wand,knob};
}
