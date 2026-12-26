import * as THREE from 'three';
export function createStage(scene){
  scene.background=new THREE.Color(0xe7e2d9);
  scene.fog=new THREE.Fog(0xe7e2d9,19,40);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xbfb8ab,roughness:.92,metalness:.03}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.012;floor.receiveShadow=true;scene.add(floor);
  // A faint broad contact pool supplements the physically cast soft shadow.
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d');
  const g=c.createRadialGradient(128,128,15,128,128,125);g.addColorStop(0,'rgba(52,43,30,.25)');g.addColorStop(.45,'rgba(52,43,30,.15)');g.addColorStop(1,'rgba(52,43,30,0)');c.fillStyle=g;c.fillRect(0,0,256,256);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(6.2,5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.75}));
  contact.rotation.x=-Math.PI/2;contact.position.set(0,-.006,.35);scene.add(contact);
  const hemi=new THREE.HemisphereLight(0xfff8e9,0x928a7d,.75);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xfff4de,2.6);key.position.set(-3.5,7.5,6);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;key.shadow.camera.near=.5;key.shadow.camera.far=25;key.shadow.normalBias=.025;key.shadow.bias=-.00015;key.shadow.radius=4;scene.add(key);
  const fill=new THREE.DirectionalLight(0xe7edf0,1.0);fill.position.set(6,4,2);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffe3ba,2.1);rim.position.set(-2,6,-5);scene.add(rim);
  return {floor,key};
}
