import * as THREE from 'three';
import { group,box,mesh,cyl,ring,rod,tube,sphere,canvasTexture,label,tagPart } from '../geometry.js';

export function createGauge(parent,m,x,y,r=.365,type='brew'){
  const g=group(type==='brew'?'Extraction manometer':'Steam boiler manometer',parent,x,y,.875);
  const body=cyl(g,m.satinChrome,r*1.10,r*1.10,.18,0,0,-.055,64);body.rotation.x=Math.PI/2;
  ring(g,m.chrome,r*1.03,r*.085,0,0,.055);
  ring(g,m.brass,r*.947,r*.012,0,0,.068);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  let value=0;
  function draw(v){
    value=v;const c=canvas.getContext('2d'),w=1024,cx=512,cy=512;
    c.clearRect(0,0,w,w);
    const bg=c.createRadialGradient(430,360,20,512,512,520);bg.addColorStop(0,'#fffdf2');bg.addColorStop(1,'#d8d5c5');c.fillStyle=bg;c.fillRect(0,0,w,w);
    c.strokeStyle='#424a3d';c.lineWidth=5;c.beginPath();c.arc(cx,cy,470,0,Math.PI*2);c.stroke();
    const start=Math.PI*.75,sweep=Math.PI*1.5;
    function angle(val){return start+val/16*sweep;}
    c.lineCap='butt';c.lineWidth=24;
    c.strokeStyle='#778a55';c.beginPath();c.arc(cx,cy,405,angle(7.5),angle(10));c.stroke();
    c.strokeStyle='#a9583f';c.beginPath();c.arc(cx,cy,405,angle(12),angle(16));c.stroke();
    c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<=64;i++){
      const val=i/4,a=angle(val),major=i%4===0,mid=i%2===0;
      const rr=major?337:mid?355:370;
      c.strokeStyle=val>=12?'#974d39':'#30392f';c.lineWidth=major?7:mid?4:2;
      c.beginPath();c.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);c.lineTo(cx+Math.cos(a)*389,cy+Math.sin(a)*389);c.stroke();
      if(major){c.fillStyle='#30382f';c.font='bold 51px Georgia';c.fillText(String(val),cx+Math.cos(a)*288,cy+Math.sin(a)*288);}
    }
    c.fillStyle='#636955';c.font='26px sans-serif';c.fillText(type==='brew'?'POMPA / PUMP':'CALDAIA / STEAM',512,365);
    c.font='italic 43px Georgia';c.fillText('OFFICINA',512,641);
    c.fillStyle='#343d31';c.font='bold 37px sans-serif';c.fillText('BAR',512,695);
    c.font='18px monospace';c.fillText(type==='brew'?'0 — 16  ·  CL. 1.6':'0 — 16  ·  125°C',512,738);
    const a=angle(v);
    c.save();c.translate(cx,cy);c.rotate(a);c.fillStyle='#a6412b';c.beginPath();c.moveTo(-83,10);c.lineTo(320,0);c.lineTo(-83,-10);c.closePath();c.fill();c.restore();
    c.fillStyle='#6c715d';c.beginPath();c.arc(cx,cy,32,0,Math.PI*2);c.fill();c.fillStyle='#c2bc9d';c.beginPath();c.arc(cx,cy,16,0,Math.PI*2);c.fill();
    texture.needsUpdate=true;
  }
  draw(type==='steam'?1.25:0);
  const faceMaterial=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const face=mesh(new THREE.CircleGeometry(r*.921,64),faceMaterial,g,0,0,.069);
  face.castShadow=false;
  const glass=mesh(new THREE.CircleGeometry(r*.921,64),new THREE.MeshPhysicalMaterial({color:0xf8fff6,roughness:.04,metalness:.05,transparent:true,opacity:.10,clearcoat:1,clearcoatRoughness:.035,depthWrite:false}),g,0,0,.086);glass.castShadow=false;
  return {group:g,draw,get value(){return value;}};
}

export function createBrewGroup(root,m){
  const g=tagPart(group('E61 thermosiphon brew group',root,-.48,0,0),'group');
  const neck=cyl(g,m.chrome,.33,.35,.62,0,1.99,1.075,64);neck.rotation.x=Math.PI/2;
  ring(g,m.chrome,.35,.055,0,1.99,1.375);
  ring(g,m.brass,.31,.022,0,1.99,1.417);
  // E61's unmistakable stacked, rounded lower group and hex compression fittings.
  cyl(g,m.chrome,.285,.34,.22,0,1.77,1.34,64);
  cyl(g,m.satinChrome,.34,.32,.09,0,1.65,1.34,64);
  cyl(g,m.chrome,.30,.33,.13,0,1.56,1.34,6);
  ring(g,m.dark,.283,.026,0,1.505,1.34,true);
  cyl(g,m.brass,.085,.085,.14,-.36,1.76,1.20,6);
  const side=cyl(g,m.chrome,.13,.14,.48,-.25,2.08,1.19,40);side.rotation.z=-.32;
  tube(g,m.copper,[[-.21,2.30,.93],[-.39,2.40,1.02],[-.42,2.24,1.21],[-.29,2.04,1.25]],.039,32);
  const medallion=canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#b9bca9';c.beginPath();c.arc(128,128,124,0,Math.PI*2);c.fill();c.strokeStyle='#4f5947';c.lineWidth=5;c.stroke();
    c.fillStyle='#424c3d';c.textAlign='center';c.font='bold 92px Georgia';c.fillText('E61',128,141);c.font='14px sans-serif';c.fillText('MILANO · 1961',128,178);
  });
  label(g,medallion,.30,.30,0,1.99,1.449,{metalness:.5,roughness:.32});
  for(const x of [-.21,.21])for(const y of [1.86,2.11]){
    const s=cyl(g,m.satinChrome,.025,.025,.024,x,y,1.435,16);s.rotation.x=Math.PI/2;
  }
  const pivot=group('E61 cam lever',g,.38,1.98,1.22);
  const cam=cyl(pivot,m.brass,.12,.12,.18,0,0,0,40);cam.rotation.x=Math.PI/2;
  const lever=group('Lever moving joint',pivot,0,0,.105);
  rod(lever,m.chrome,[0,0,0],[.15,-.64,.07],.043);
  sphere(lever,m.chrome,.065,.15,-.64,.07);
  const grip=cyl(lever,m.wood,.084,.070,.39,.213,-.792,.085,40);grip.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(.15,-.64,.07).normalize());
  cyl(lever,m.brass,.084,.084,.025,.197,-.721,.081,40).rotation.z=-.23;
  return {group:g,lever};
}

export function createPortafilter(root,m){
  const p=tagPart(group('Removable portafilter',root,-.48,1.48,1.34),'portafilter');
  cyl(p,m.chrome,.30,.29,.13,0,0,0,64);
  ring(p,m.satinChrome,.29,.025,0,.066,0,true);
  // Bayonet ears lock the basket into the E61 group.
  for(const x of [-.34,.34])box(p,m.chrome,.17,.07,.19,x,.035,0,.027);
  cyl(p,m.satinChrome,.285,.21,.17,0,-.12,0,64);
  cyl(p,m.grounds,.251,.251,.018,0,.075,0,64);
  for(let i=0;i<38;i++){
    const a=i*2.399,r=.226*Math.sqrt((i+.5)/38);
    cyl(p,m.dark,.008,.008,.003,Math.cos(a)*r,.086,Math.sin(a)*r,6);
  }
  const splitter=sphere(p,m.chrome,.11,0,-.225,0);splitter.scale.y=.64;
  tube(p,m.chrome,[[-.045,-.23,0],[-.16,-.26,.025],[-.20,-.29,.075]],.048,20);
  tube(p,m.chrome,[[.045,-.23,0],[.16,-.26,.025],[.20,-.29,.075]],.048,20);
  const start=new THREE.Vector3(.19,-.055,.11),end=new THREE.Vector3(.72,-.09,.91);
  rod(p,m.chrome,start,end,.068);
  const dir=end.clone().sub(start).normalize();
  const woodStart=start.clone().addScaledVector(dir,.33),woodEnd=end.clone().addScaledVector(dir,.17);
  const handle=rod(p,m.wood,woodStart,woodEnd,.106);handle.geometry.dispose();
  const length=woodStart.distanceTo(woodEnd);
  handle.geometry=new THREE.CylinderGeometry(.118,.095,length,48);
  const cap=sphere(p,m.brass,.105,woodEnd.x,woodEnd.y,woodEnd.z);cap.scale.set(1,.5,1);cap.quaternion.copy(handle.quaternion);
  return {portafilter:p};
}
