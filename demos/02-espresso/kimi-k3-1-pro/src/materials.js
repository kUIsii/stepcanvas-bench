import * as THREE from 'three';
import { canvasTexture, seeded } from './geometry.js';

function textureFrom(canvas, color=true) {
  const t=new THREE.CanvasTexture(canvas);
  if(color)t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=8;
  return t;
}
function noiseMaps(kind) {
  const random=seeded(kind==='wood'?71:kind==='steel'?31:13);
  const color=document.createElement('canvas'), bump=document.createElement('canvas'), rough=document.createElement('canvas');
  for(const c of [color,bump,rough]){c.width=512;c.height=512;}
  const c=color.getContext('2d'),b=bump.getContext('2d'),r=rough.getContext('2d');
  if(kind==='steel') {
    c.fillStyle='#bfc1bd';c.fillRect(0,0,512,512);
    b.fillStyle='#808080';b.fillRect(0,0,512,512);
    r.fillStyle='#999';r.fillRect(0,0,512,512);
    for(let i=0;i<2400;i++){
      const y=random()*512,len=30+random()*350,x=random()*512;
      const a=.025+random()*.14;
      c.strokeStyle=random()>.5?`rgba(255,255,255,${a})`:`rgba(49,54,50,${a})`;
      c.lineWidth=.2+random()*.9;c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y+random()*.3);c.stroke();
      b.strokeStyle=random()>.5?'#a0a0a0':'#686868';b.lineWidth=.35;b.beginPath();b.moveTo(x,y);b.lineTo(x+len,y);b.stroke();
    }
  } else if(kind==='wood') {
    c.fillStyle='#765034';c.fillRect(0,0,512,512);
    b.fillStyle='#808080';b.fillRect(0,0,512,512);
    r.fillStyle='#b4b4b4';r.fillRect(0,0,512,512);
    for(let i=0;i<340;i++){
      const y=i*1.6+random()*3;
      const phase=random()*6.28,amp=1+random()*5;
      c.beginPath();b.beginPath();
      for(let x=0;x<=512;x+=8){
        const yy=y+Math.sin(x*.018+phase)*amp+Math.sin(x*.043+phase)*1.3;
        if(x===0){c.moveTo(x,yy);b.moveTo(x,yy);}else{c.lineTo(x,yy);b.lineTo(x,yy);}
      }
      c.strokeStyle=`rgba(${random()>.5?'39,20,9':'202,151,95'},${.09+random()*.27})`;
      c.lineWidth=.3+random()*2;c.stroke();
      b.strokeStyle=random()>.5?'#969696':'#747474';b.lineWidth=.5+random();b.stroke();
    }
    for(let i=0;i<18;i++){
      const x=random()*512,y=random()*512;
      c.strokeStyle='rgba(42,21,9,.22)';c.lineWidth=1;
      for(let j=1;j<6;j++){c.beginPath();c.ellipse(x,y,6+j*7,1.5+j*1.6,0,0,Math.PI*2);c.stroke();}
    }
  } else {
    const image=c.createImageData(512,512),bi=b.createImageData(512,512),ri=r.createImageData(512,512);
    for(let i=0;i<image.data.length;i+=4){
      const n=Math.floor(random()*28), v=222+n;
      image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v;image.data[i+3]=255;
      const bv=95+Math.floor(random()*60);bi.data[i]=bi.data[i+1]=bi.data[i+2]=bv;bi.data[i+3]=255;
      const rv=140+Math.floor(random()*45);ri.data[i]=ri.data[i+1]=ri.data[i+2]=rv;ri.data[i+3]=255;
    }
    c.putImageData(image,0,0);b.putImageData(bi,0,0);r.putImageData(ri,0,0);
  }
  return {map:textureFrom(color),bumpMap:textureFrom(bump,false),roughnessMap:textureFrom(rough,false)};
}

export function createMaterials() {
  const steelMaps=noiseMaps('steel'), woodMaps=noiseMaps('wood'), powderMaps=noiseMaps('powder');
  const mats={
    steel:new THREE.MeshStandardMaterial({color:0xd2d5d0,metalness:.9,roughness:.34,...steelMaps,bumpScale:.012,envMapIntensity:1.2}),
    shell:new THREE.MeshStandardMaterial({color:0xc6cbc6,metalness:.74,roughness:.36,...steelMaps,bumpScale:.009,envMapIntensity:1.15}),
    powder:new THREE.MeshStandardMaterial({color:0x363c37,metalness:.4,roughness:.49,...powderMaps,bumpScale:.018,envMapIntensity:.85}),
    chrome:new THREE.MeshPhysicalMaterial({color:0xe3e8e4,metalness:1,roughness:.17,clearcoat:.35,clearcoatRoughness:.13,envMapIntensity:1.5}),
    satinChrome:new THREE.MeshStandardMaterial({color:0x9ca7a1,metalness:.96,roughness:.29,envMapIntensity:1.15}),
    brass:new THREE.MeshStandardMaterial({color:0xc6a369,metalness:.87,roughness:.29,...steelMaps,bumpScale:.007,envMapIntensity:1.2}),
    copper:new THREE.MeshStandardMaterial({color:0xbb7650,metalness:.92,roughness:.25,envMapIntensity:1.3}),
    wood:new THREE.MeshPhysicalMaterial({color:0xac8056,...woodMaps,bumpScale:.025,roughness:.38,clearcoat:.27,clearcoatRoughness:.32,envMapIntensity:.8}),
    rubber:new THREE.MeshStandardMaterial({color:0x292c28,roughness:.87,bumpMap:powderMaps.bumpMap,bumpScale:.014}),
    porcelain:new THREE.MeshPhysicalMaterial({color:0xf2eee2,roughness:.17,metalness:0,clearcoat:1,clearcoatRoughness:.1}),
    dark:new THREE.MeshStandardMaterial({color:0x181d19,roughness:.55,metalness:.2}),
    coffee:new THREE.MeshPhysicalMaterial({color:0x291007,roughness:.17,clearcoat:1,clearcoatRoughness:.13}),
    crema:new THREE.MeshPhysicalMaterial({color:0xc8914c,roughness:.38,clearcoat:.4}),
    grounds:new THREE.MeshStandardMaterial({color:0x49301d,roughness:1,bumpMap:powderMaps.bumpMap,bumpScale:.055}),
    glass:new THREE.MeshPhysicalMaterial({color:0xe5eee8,metalness:.05,roughness:.035,transparent:true,opacity:.18,ior:1.46,envMapIntensity:1.1,clearcoat:1,clearcoatRoughness:.035,depthWrite:false,side:THREE.DoubleSide}),
    tankGlass:new THREE.MeshPhysicalMaterial({color:0xc3d8d0,metalness:.08,roughness:.075,transparent:true,opacity:.22,ior:1.45,envMapIntensity:.9,clearcoat:1,clearcoatRoughness:.04,side:THREE.DoubleSide,depthWrite:false}),
    water:new THREE.MeshPhysicalMaterial({color:0x81aaa1,metalness:.06,roughness:.13,transparent:true,opacity:.29,ior:1.333,envMapIntensity:.65,clearcoat:1,depthWrite:false}),
    greenLed:new THREE.MeshStandardMaterial({color:0x8cb77d,emissive:0x70955d,emissiveIntensity:.8,roughness:.3}),
    redLed:new THREE.MeshStandardMaterial({color:0xba6345,emissive:0x6e2e14,emissiveIntensity:.25,roughness:.3}),
  };
  return mats;
}
export function setSkin(mats,skin) {
  mats.shell.map=skin==='silver'?mats.steel.map:mats.powder.map;
  mats.shell.bumpMap=skin==='silver'?mats.steel.bumpMap:mats.powder.bumpMap;
  mats.shell.roughnessMap=skin==='silver'?mats.steel.roughnessMap:mats.powder.roughnessMap;
  if(skin==='silver'){
    mats.shell.color.set(0xc6cbc6);mats.shell.metalness=.74;mats.shell.roughness=.36;
    mats.wood.color.set(0xac8056);mats.brass.color.set(0xc6a369);
  }else if(skin==='black'){
    mats.shell.color.set(0x353b36);mats.shell.metalness=.43;mats.shell.roughness=.46;
    mats.wood.color.set(0x5f422a);mats.brass.color.set(0xd2ae66);
  }else{
    mats.shell.color.set(0xe7dfca);mats.shell.metalness=.25;mats.shell.roughness=.39;
    mats.wood.color.set(0x634733);mats.brass.color.set(0xa98758);
  }
  for(const m of [mats.shell,mats.wood,mats.brass])m.needsUpdate=true;
}

export function createNameplate() {
  return canvasTexture(1024,320,(c,w,h)=>{
    c.fillStyle='#c9c9b9';c.fillRect(0,0,w,h);
    c.strokeStyle='#62685c';c.lineWidth=3;c.strokeRect(14,14,w-28,h-28);
    c.textAlign='center';c.fillStyle='#383e35';
    c.font='22px Georgia';c.fillText('O F F I C I N A   M E C C A N I C A',w/2,68);
    c.font='bold 102px Georgia';c.fillText('E 6 1',w/2,179);
    c.font='18px sans-serif';c.fillText('DOPPIA CALDAIA  ·  FATTO A MANO A MILANO',w/2,229);
    c.font='14px monospace';c.fillText('SERIAL N° 0061     /     220—240V ~ 50Hz     /     2026',w/2,274);
    for(const x of [33,w-33])for(const y of [34,h-34]){c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fillStyle='#73776b';c.fill();c.strokeStyle='#d8d9cb';c.lineWidth=2;c.beginPath();c.moveTo(x-4,y);c.lineTo(x+4,y);c.stroke();}
  });
}
export function createDisplay() {
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=320;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  function draw(temp=93.1,pressure=0,brewing=false) {
    const c=canvas.getContext('2d');c.fillStyle='#15231e';c.fillRect(0,0,768,320);
    c.strokeStyle='#3e4c3d';c.lineWidth=2;c.strokeRect(8,8,752,304);
    c.fillStyle='#84967a';c.font='21px monospace';c.fillText('DUAL BOILER  /  PID CONTROL',35,48);
    c.fillStyle='#d4e7b4';c.font='102px monospace';c.fillText(temp.toFixed(1),32,171);
    c.font='28px monospace';c.fillText('°C',260,165);
    c.fillStyle='#93a881';c.font='23px monospace';c.fillText('BREW',360,87);c.fillText('STEAM',360,205);
    c.fillStyle='#d4e7b4';c.font='49px monospace';c.fillText('93°',470,99);c.fillText('125°',470,216);
    c.fillStyle=brewing?'#d5b77c':'#84967a';c.font='22px monospace';c.fillText(brewing?`EXTRACTION  ${pressure.toFixed(1)} BAR`:'SYSTEM READY  ·  E61',35,279);
    texture.needsUpdate=true;
  }
  draw();return {texture,draw};
}
export function createWaterLabel() {
  return canvasTexture(256,768,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.fillStyle='#e4ede3';c.font='19px monospace';c.textAlign='left';
    for(let i=0;i<7;i++){const y=85+i*94;c.fillRect(118,y,32,2);c.fillText((2.5-i*.3).toFixed(1)+' L',38,y+7);}
    c.save();c.translate(188,700);c.rotate(-Math.PI/2);c.font='16px sans-serif';c.fillText('ACQUA / WATER RESERVOIR',0,0);c.restore();
  });
}
