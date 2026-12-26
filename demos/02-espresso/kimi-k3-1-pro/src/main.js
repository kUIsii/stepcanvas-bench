import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMaterials,setSkin,createNameplate,createDisplay,createWaterLabel } from './materials.js';
import { createStage } from './stage.js';
import { createChassis,createTop,createTank } from './parts/chassis.js';
import { makeCup } from './parts/cups.js';
import { createTray } from './parts/tray.js';
import { createGauge,createBrewGroup,createPortafilter } from './parts/brewGroup.js';
import { createControls,createSteam } from './parts/controls.js';
import { createInternals } from './parts/internal.js';
import { MachineAnimator,CameraDirector } from './animations.js';
import { setupUI } from './ui.js';
import { optimizeStaticMeshes } from './optimize.js';

const viewport=document.getElementById('viewport');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(viewport.clientWidth,viewport.clientHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.88;
renderer.outputColorSpace=THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);
const scene=new THREE.Scene();
const pmrem=new THREE.PMREMGenerator(renderer);
const room=new RoomEnvironment();
const environment=pmrem.fromScene(room,.04);
scene.environment=environment.texture;
scene.environmentIntensity=.9;
room.dispose();pmrem.dispose();
createStage(scene);
const camera=new THREE.PerspectiveCamera(32,viewport.clientWidth/viewport.clientHeight,.1,100);
camera.position.set(6.6,4.6,9.3);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.60,.30);controls.enableDamping=true;controls.dampingFactor=.065;
controls.minDistance=3.0;controls.maxDistance=24;controls.maxPolarAngle=Math.PI*.49;controls.minPolarAngle=.12;
controls.enablePan=true;controls.panSpeed=.6;controls.rotateSpeed=.55;
controls.update();

const materials=createMaterials();
const machineRoot=new THREE.Group();machineRoot.name='OFFICINA E61 / complete assembly';scene.add(machineRoot);
const chassis=createChassis(machineRoot,materials);
const top=createTop(machineRoot,materials,makeCup);
const tank=createTank(machineRoot,materials,createWaterLabel());
const tray=createTray(machineRoot,materials,makeCup);
const brewGroup=createBrewGroup(machineRoot,materials);
const portafilter=createPortafilter(machineRoot,materials);
const display=createDisplay();
const controlsPart=createControls(machineRoot,materials,display.texture,createNameplate());
const steam=createSteam(machineRoot,materials);
const internals=createInternals(machineRoot,materials);
const gauges={
  brew:createGauge(machineRoot,materials,.62,2.20,.362,'brew'),
  steam:createGauge(machineRoot,materials,1.23,2.20,.213,'steam'),
};
// Controls, gauges and valves follow the removable fascia as one service module.
chassis.fascia.add(controlsPart,steam.assembly,gauges.brew.group,gauges.steam.group);
const machine={root:machineRoot,materials,chassis,top,tank,tray,brewGroup,portafilter,controls:{panel:controlsPart,steamKnob:steam.knob},steam,internals,gauges};
const animator=new MachineAnimator(machine,display,tray.cup);
for(const o of [...animator.streams.children,tray.cup.coffee,tray.cup.crema])o.userData.dynamic=true;
tray.cup.bubbles.traverse(o=>{o.userData.dynamic=true;});
optimizeStaticMeshes(machineRoot);
const director=new CameraDirector(camera,controls);
controls.addEventListener('start',()=>{director.active=false;ui?.setActiveView('');});
const ui=setupUI(animator,director,skin=>setSkin(materials,skin),key=>ui.showPart(key));
director.go('overview');

const raycaster=new THREE.Raycaster();const pointer=new THREE.Vector2();let down={x:0,y:0};
renderer.domElement.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
renderer.domElement.addEventListener('pointerup',e=>{
  if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;
  const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(machineRoot.children,true).find(h=>h.object.userData.part);
  if(hit)ui.showPart(hit.object.userData.part);
});
let hovering=false;
renderer.domElement.addEventListener('pointermove',e=>{
  if(e.buttons)return;
  const now=performance.now();if(now-hovering<80)return;hovering=now;
  pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(machineRoot.children,true).find(h=>h.object.userData.part);
  renderer.domElement.style.cursor=hit?'pointer':'grab';
});

function resize(){
  const w=viewport.clientWidth,h=viewport.clientHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
}
window.addEventListener('resize',resize);
const clock=new THREE.Clock();
let frames=0;
function render(){
  requestAnimationFrame(render);
  const dt=clock.getDelta(),time=clock.elapsedTime;
  director.update(dt);controls.update();
  const state=animator.update(dt,time);ui.update(state);
  controls.update();
  renderer.render(scene,camera);
  if(frames===0)renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=Math.abs(animator.explode-animator.explodeTarget)>.0005;
  if(++frames===3){document.getElementById('loading').classList.add('done');window.__sceneReady=true;}
}
render();
// Read-only diagnostics for the local screenshot harness.
window.__espresso={
  get state(){return {explode:animator.explode,brewing:animator.brewing,pressure:animator.pressure,brewTime:animator.brewTime,steam:animator.steam,skin:document.querySelector('[data-skin].active')?.dataset.skin,camera:director.active?'transition':'settled',meshes:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
  get renderer(){return renderer;},
};
