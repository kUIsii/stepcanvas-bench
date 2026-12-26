import * as THREE from 'three';
import { group,box,mesh,tagPart } from '../geometry.js';
export function createTray(root,m,makeCup){
  const tray=tagPart(group('Sliding drip tray',root),'tray');
  box(tray,m.satinChrome,3.69,.19,1.19,0,.54,1.06,.085);
  box(tray,m.dark,3.43,.09,1.01,0,.65,1.09,.06);
  box(tray,m.steel,3.71,.11,.12,0,.59,1.665,.035);
  box(tray,m.powder,.67,.055,.035,0,.575,1.735,.02);
  box(tray,m.dark,3.47,.026,1.01,0,.696,1.10,.016);
  // A genuinely perforated sheet: all 261 openings are holes in the geometry.
  const sheet=new THREE.Shape();
  sheet.moveTo(-1.735,-.505);sheet.lineTo(1.735,-.505);sheet.lineTo(1.735,.505);sheet.lineTo(-1.735,.505);sheet.closePath();
  for(let row=0;row<9;row++)for(let col=0;col<29;col++){
    const x=-1.58+col*.113,z=.68+row*.103;
    const hole=new THREE.Path();hole.absarc(x,1.1-z,.032,0,Math.PI*2,true);sheet.holes.push(hole);
  }
  const grille=mesh(new THREE.ShapeGeometry(sheet,6),m.steel,tray,0,.719,1.1);
  grille.rotation.x=-Math.PI/2;
  for(const x of [-1.77,1.77])box(tray,m.chrome,.04,.065,1.03,x,.714,1.10,.015);
  for(const z of [.60,1.59])box(tray,m.chrome,3.51,.065,.04,0,.714,z,.015);
  const cup=makeCup(tray,m,-.48,.77,1.14,1.0,false,true);
  cup.group.rotation.y=-.25;
  return {tray,cup};
}
