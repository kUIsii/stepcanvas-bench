import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
export function group(name, parent, x=0,y=0,z=0) {
  const g = new THREE.Group(); g.name=name; g.position.set(x,y,z); if(parent) parent.add(g); return g;
}
export function mesh(geometry, material, parent, x=0,y=0,z=0) {
  const m = new THREE.Mesh(geometry,material); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; if(parent) parent.add(m); return m;
}
export function box(parent, material, w,h,d, x=0,y=0,z=0, radius=.04) {
  return mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(radius,w/2,h/2,d/2)),material,parent,x,y,z);
}
export function cyl(parent,material,rTop,rBottom,height,x=0,y=0,z=0,segments=48) {
  return mesh(new THREE.CylinderGeometry(rTop,rBottom,height,segments),material,parent,x,y,z);
}
export function ring(parent,material,radius,tube,x=0,y=0,z=0,horizontal=false) {
  const m=mesh(new THREE.TorusGeometry(radius,tube,12,64),material,parent,x,y,z);
  if(horizontal) m.rotation.x=Math.PI/2;
  return m;
}
export function sphere(parent,material,r,x=0,y=0,z=0) { return mesh(new THREE.SphereGeometry(r,24,16),material,parent,x,y,z); }
export function tube(parent,material,points,radius=.045,segments=48) {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>Array.isArray(p)?V(...p):p));
  return mesh(new THREE.TubeGeometry(curve,segments,radius,10,false),material,parent);
}
export function rod(parent,material,a,b,r=.04) {
  const start=Array.isArray(a)?V(...a):a, end=Array.isArray(b)?V(...b):b;
  const m=cyl(parent,material,r,r,start.distanceTo(end));
  m.position.copy(start).add(end).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(V(0,1,0),end.sub(start).normalize());
  return m;
}
export function canvasTexture(width,height,draw) {
  const canvas=document.createElement('canvas'); canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d'); draw(ctx,width,height);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8; return texture;
}
export function label(parent,texture,w,h,x,y,z,materialOptions={}) {
  const mat=new THREE.MeshStandardMaterial({map:texture,transparent:true,alphaTest:.005,roughness:.55,metalness:.1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,...materialOptions});
  return mesh(new THREE.PlaneGeometry(w,h),mat,parent,x,y,z);
}
export function tagPart(group, key) { group.userData.part=key; group.traverse(o=>{if(o.isMesh)o.userData.part=key;}); return group; }
export function seeded(seed=17) { return () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }; }
