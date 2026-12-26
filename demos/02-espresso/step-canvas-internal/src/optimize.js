import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merge static leaf meshes inside each independently animated part. Dynamic
 * subassemblies (needles, lever, liquid) are kept intact.
 */
export function mergeStaticPartMeshes(machine, explodables, dynamicRoots) {
  machine.updateMatrixWorld(true);
  const dynamic = new Set(dynamicRoots.filter(Boolean));

  for (const { object: part } of explodables) {
    part.updateWorldMatrix(true, true);
    const inverse = part.matrixWorld.clone().invert();
    const buckets = new Map();

    function collect(object) {
      if (object !== part && dynamic.has(object)) return;
      if (object !== part && object.isInstancedMesh) return;
      if (object.isMesh) {
        const material = object.material;
        const canMerge = !Array.isArray(material) && !material.transparent && object.children.length === 0 && object.geometry?.attributes.position;
        if (canMerge) {
          const key = material.uuid;
          if (!buckets.has(key)) buckets.set(key, { material, meshes: [] });
          buckets.get(key).meshes.push(object);
          return;
        }
      }
      for (const child of object.children) collect(child);
    }
    collect(part);

    for (const bucket of buckets.values()) {
      if (bucket.meshes.length < 2) continue;
      const geometries = [];
      for (const mesh of bucket.meshes) {
        mesh.updateWorldMatrix(true, false);
        const matrix = inverse.clone().multiply(mesh.matrixWorld);
        let geometry = mesh.geometry.clone();
        if (geometry.index) geometry = geometry.toNonIndexed();
        for (const name of Object.keys(geometry.attributes)) {
          if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
        }
        if (!geometry.attributes.normal) geometry.computeVertexNormals();
        if (!geometry.attributes.uv) {
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
        }
        geometry.applyMatrix4(matrix);
        geometries.push(geometry);
      }
      const mergedGeometry = mergeGeometries(geometries, false);
      if (!mergedGeometry) continue;
      mergedGeometry.computeBoundingSphere();
      const merged = new THREE.Mesh(mergedGeometry, bucket.material);
      merged.name = `${part.name} · merged ${bucket.material.type}`;
      merged.castShadow = bucket.meshes.some((mesh) => mesh.castShadow);
      merged.receiveShadow = bucket.meshes.some((mesh) => mesh.receiveShadow);
      for (const mesh of bucket.meshes) mesh.removeFromParent();
      part.add(merged);
      for (const geometry of geometries) geometry.dispose();
    }
  }
}
