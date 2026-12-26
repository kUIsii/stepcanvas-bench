import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge only siblings with the exact same rigid transform and material. Dynamic
// assemblies (lever, steam valve, coffee and exploded part roots) stay separate.
export function optimizeStaticMeshes(root){
  const groups=[];
  root.traverse(o=>{if(o.isGroup)groups.push(o);});
  for(const g of groups){
    const buckets=new Map();
    for(const o of g.children){
      if(!o.isMesh||Array.isArray(o.material)||o.userData.dynamic||o.material.transparent||o.material.transmission>0)continue;
      const key=`${o.material.uuid}/${o.castShadow}/${o.receiveShadow}/${o.renderOrder}`;
      if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);
    }
    for(const list of buckets.values()){
      if(list.length<2)continue;
      const geometries=list.map(o=>{
        o.updateMatrix();
        const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
        geo.applyMatrix4(o.matrix);return geo;
      });
      const merged=mergeGeometries(geometries,false);
      for(const geo of geometries)geo.dispose();
      if(!merged)continue;
      const m=new THREE.Mesh(merged,list[0].material);
      m.castShadow=list[0].castShadow;m.receiveShadow=list[0].receiveShadow;m.renderOrder=list[0].renderOrder;m.userData.part=list[0].userData.part;
      for(const o of list){g.remove(o);o.geometry.dispose();}
      g.add(m);
    }
  }
}
