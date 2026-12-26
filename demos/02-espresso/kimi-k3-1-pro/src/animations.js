import * as THREE from 'three';
import { V } from './geometry.js';

export class MachineAnimator {
  constructor(machine,display,cup){
    this.machine=machine;this.display=display;this.cup=cup;
    this.explode=0;this.explodeTarget=0;this.brewing=false;this.brewTime=0;this.pressure=0;this.steam=false;
    this.leverAmount=0;this.lastDisplay=0;
    this.explodable=[
      [machine.chassis.left,V(-1.75,.30,-.06)],
      [machine.chassis.right,V(1.75,.30,-.06)],
      [machine.chassis.back,V(0,.15,-1.2)],
      [machine.chassis.fascia,V(0,.10,2.45)],
      [machine.top.top,V(0,1.18,-.05)],
      [machine.tank.tank,V(.10,.72,-1.45)],
      [machine.brewGroup.group,V(-.05,.18,1.18)],
      [machine.portafilter.portafilter,V(.15,-.10,1.74)],
      [machine.tray.tray,V(0,0,.95)],
      [machine.internals.boilers,V(-.13,.32,-.18)],
      [machine.internals.heating,V(-.13,-.04,.52)],
      [machine.internals.pipes,V(-.13,.24,.10)],
      [machine.internals.pump,V(-1.25,.12,.42)],
      [machine.internals.board,V(1.05,.37,-.12)],
    ];
    for(const [obj,offset] of this.explodable){obj.userData.home=obj.position.clone();obj.userData.explodeOffset=offset;}
    this.setupEffects();
  }
  setupEffects(){
    const m=this.machine.materials;
    this.streams=new THREE.Group();this.machine.root.add(this.streams);
    const streamMat=new THREE.MeshPhysicalMaterial({color:0x4c1f08,roughness:.18,metalness:0,clearcoat:1,transparent:true,opacity:.94});
    for(const dx of [-.19,.19]){
      const stream=new THREE.Mesh(new THREE.CylinderGeometry(.016,.023,1,16),streamMat);
      stream.position.set(-.48+dx,1.15,1.415);stream.scale.y=.08;stream.visible=false;this.streams.add(stream);
    }
    const count=80,positions=new Float32Array(count*3),alphas=new Float32Array(count);
    this.particleData=[];
    for(let i=0;i<count;i++){
      this.particleData.push({phase:(i*.618033)%1,drift:Math.sin(i*12.73)*.12,x:Math.sin(i*7.73)*.1,z:Math.cos(i*6.2)*.07});
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const c=canvas.getContext('2d');
    const gr=c.createRadialGradient(32,32,0,32,32,30);gr.addColorStop(0,'rgba(255,255,255,.65)');gr.addColorStop(.3,'rgba(255,255,255,.28)');gr.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gr;c.fillRect(0,0,64,64);
    const map=new THREE.CanvasTexture(canvas);
    this.particles=new THREE.Points(geo,new THREE.PointsMaterial({color:0xfffdf4,size:.16,map,transparent:true,opacity:.31,depthWrite:false,blending:THREE.NormalBlending,sizeAttenuation:true}));
    this.particles.frustumCulled=false;this.machine.root.add(this.particles);
  }
  setExplode(value){this.explodeTarget=THREE.MathUtils.clamp(value,0,1);}
  toggleExplode(){this.setExplode(this.explodeTarget>.5?0:1);return this.explodeTarget>.5;}
  startBrew(){
    if(this.brewing){this.stopBrew();return false;}
    if(this.explodeTarget>.01){this.setExplode(0);}
    this.brewing=true;this.brewTime=0;this.pressure=0;return true;
  }
  stopBrew(){this.brewing=false;this.brewTime=0;this.pressure=0;this.cup.coffee.visible=false;this.cup.crema.visible=false;this.cup.bubbles.visible=false;this.machine.gauges.brew.draw(0);this.display.draw(93.1,0,false);}
  toggleSteam(){this.steam=!this.steam;return this.steam;}
  update(dt,time){
    const ease=1-Math.exp(-dt*5.3);
    this.explode=THREE.MathUtils.lerp(this.explode,this.explodeTarget,ease);
    if(Math.abs(this.explode-this.explodeTarget)<.0002)this.explode=this.explodeTarget;
    const e=this.explode*this.explode*(3-2*this.explode);
    for(const [obj] of this.explodable)obj.position.copy(obj.userData.home).addScaledVector(obj.userData.explodeOffset,e);
    this.machine.internals.boilers.children.forEach((boiler,i)=>{
      if(!boiler.userData.home)boiler.userData.home=boiler.position.clone();
      boiler.position.copy(boiler.userData.home).add(V((i===0?-.52:.52)*e,.57*e,0));
      boiler.rotation.z=(i===0?-1:1)*.075*e;
    });
    if(this.brewing){
      this.brewTime+=dt;
      const t=this.brewTime;
      if(t<2)this.pressure=0;
      else if(t<5.5)this.pressure=9*THREE.MathUtils.smoothstep(t,2,5.5);
      else if(t<26)this.pressure=9+Math.sin(t*4.1)*.045;
      else this.pressure=9*(1-THREE.MathUtils.smoothstep(t,26,30));
      const fill=THREE.MathUtils.smoothstep(t,3.4,25);
      this.cup.coffee.visible=t>3.4;this.cup.crema.visible=t>5;this.cup.bubbles.visible=t>7;
      this.cup.coffee.scale.y=Math.max(.03,fill);this.cup.coffee.position.y=.14+.09*fill;
      this.cup.crema.position.y=.241+.09*fill;
      this.cup.bubbles.position.y=.09*fill;
      for(let i=0;i<this.streams.children.length;i++){
        const s=this.streams.children[i];s.visible=t>3.2&&t<26;
        const end=1.012+fill*.09;const start=1.19;
        const len=Math.max(.018,start-end);s.scale.y=len;s.position.y=(start+end)/2;
        s.scale.x=s.scale.z=.86+Math.sin(t*13+i)*.09;
      }
      if(t>=30)this.stopBrew();
    }else{
      for(const s of this.streams.children)s.visible=false;
    }
    this.leverAmount=THREE.MathUtils.lerp(this.leverAmount,this.brewing?1:0,1-Math.exp(-dt*4));
    this.machine.brewGroup.lever.rotation.x=-1.12*this.leverAmount;
    if(Math.abs(this.machine.gauges.brew.value-this.pressure)>.055||(!this.brewing&&this.pressure===0&&this.machine.gauges.brew.value!==0))this.machine.gauges.brew.draw(this.pressure);
    const steamPressure=1.25+(this.steam?.05*Math.sin(time*3):0);
    if(Math.abs(this.machine.gauges.steam.value-steamPressure)>.005)this.machine.gauges.steam.draw(steamPressure);
    if(time-this.lastDisplay>.22){this.display.draw(93.1+Math.sin(time*.3)*.1,this.pressure,this.brewing);this.lastDisplay=time;}
    this.machine.controls.steamKnob.rotation.z=THREE.MathUtils.lerp(this.machine.controls.steamKnob.rotation.z,this.steam?-Math.PI*.7:0,ease);
    this.updateParticles(time);
    return {pressure:this.pressure,brewing:this.brewing,time:this.brewTime,explode:this.explode};
  }
  updateParticles(time){
    const attr=this.particles.geometry.attributes.position;
    const active=this.brewing||this.steam;this.particles.visible=active;
    if(!active)return;
    this.particleData.forEach((p,i)=>{
      const isSteam=i>=40;
      if(isSteam&&!this.steam){attr.setXYZ(i,0,-50,0);return;}
      if(!isSteam&&(!this.brewing||this.brewTime<4)){attr.setXYZ(i,0,-50,0);return;}
      const life=(time*.17+p.phase)%1;
      const x=isSteam?1.54:-.48,z=isSteam?1.52:1.14,y=isSteam?.80:1.20;
      attr.setXYZ(i,x+p.x*(.4+life)+Math.sin(life*7+p.phase*8)*.09*life,y+life*(isSteam?1.42:.91),z+p.z+Math.cos(life*5+p.phase*9)*.07*life);
    });
    attr.needsUpdate=true;
    this.particles.material.opacity=.27+Math.sin(time*.5)*.025;
  }
}
export const CAMERA_PRESETS={
  overview:{position:V(6.9,4.5,9.7),target:V(0,1.43,.30),fov:32},
  group:{position:V(2.4,2.65,5.45),target:V(-.34,1.62,1.14),fov:32},
  gauge:{position:V(1.10,2.65,3.75),target:V(.72,2.22,.88),fov:30},
  exploded:{position:V(9.1,5.9,14.2),target:V(0,2.12,.25),fov:38},
  top:{position:V(4.0,9.4,4.9),target:V(0,2.05,.1),fov:34},
};
export class CameraDirector{
  constructor(camera,controls){this.camera=camera;this.controls=controls;this.active=false;this.fromPos=new THREE.Vector3();this.fromTarget=new THREE.Vector3();this.toPos=new THREE.Vector3();this.toTarget=new THREE.Vector3();this.progress=0;this.fromFov=32;this.toFov=32;}
  go(name){const p=CAMERA_PRESETS[name];if(!p)return;this.fromPos.copy(this.camera.position);this.fromTarget.copy(this.controls.target);this.toPos.copy(p.position);this.toTarget.copy(p.target);this.fromFov=this.camera.fov;this.toFov=p.fov;this.progress=0;this.active=true;}
  update(dt){if(!this.active)return;this.progress=Math.min(1,this.progress+dt*1.25);const t=this.progress*this.progress*(3-2*this.progress);this.camera.position.lerpVectors(this.fromPos,this.toPos,t);this.controls.target.lerpVectors(this.fromTarget,this.toTarget,t);this.camera.fov=THREE.MathUtils.lerp(this.fromFov,this.toFov,t);this.camera.updateProjectionMatrix();if(this.progress===1)this.active=false;}
}
