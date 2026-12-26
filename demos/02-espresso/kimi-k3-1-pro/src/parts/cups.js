import * as THREE from 'three';
import { group,mesh,cyl,ring } from '../geometry.js';

export function makeCup(parent,m,x,y,z,scale=1,glass=false,saucer=true){
  const g=group(glass?'Glass espresso cup':'Porcelain espresso cup',parent,x,y,z);g.scale.setScalar(scale);
  const points=[[0,0],[.12,0],[.19,.018],[.205,.05],[.235,.13],[.27,.36],[.275,.415],[.263,.432],[.25,.414],[.245,.365],[.211,.135],[.18,.061],[.12,.046],[0,.046]].map(p=>new THREE.Vector2(...p));
  const cup=mesh(new THREE.LatheGeometry(points,64),glass?m.glass:m.porcelain,g);
  if(glass){cup.material=cup.material.clone();cup.material.opacity=.28;cup.material.side=THREE.DoubleSide;}
  const handle=ring(g,glass?m.glass:m.porcelain,.133,.035,.272,.245,0);
  handle.scale.set(.87,1.10,1);handle.rotation.y=.03;
  if(saucer){
    const profile=[[0,0],[.24,0],[.37,.018],[.44,.06],[.45,.075],[.42,.089],[.31,.055],[.22,.043],[0,.043]].map(p=>new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(profile,64),m.porcelain,g,0,-.045,0);
    ring(g,m.porcelain,.226,.013,0,.011,0,true);
  }
  const coffee=cyl(g,m.coffee,.245,.18,.18,0,.235,0,64);coffee.visible=false;coffee.castShadow=false;
  const crema=cyl(g,m.crema,.243,.243,.012,0,.331,0,64);crema.visible=false;crema.castShadow=false;
  // Tiny crema bubbles are individual geometry rather than a flat painted disk.
  const bubbles=group('Crema microfoam',g);
  for(let i=0;i<24;i++){
    const a=i*2.399,r=.19*Math.sqrt((i+.5)/24);
    const b=mesh(new THREE.SphereGeometry(.008+(i%4)*.003,8,6),i%3?m.crema:m.coffee,bubbles,Math.cos(a)*r,.340,Math.sin(a)*r);
    b.scale.y=.24;b.castShadow=false;
  }
  bubbles.visible=false;
  return {group:g,coffee,crema,bubbles};
}
