import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * 静态网格合批：在不做动画的层级范围内，按材质与渲染属性分桶合并网格。
 * 遇到动态边界（拆解总成、指针、拨杆、旋钮旋转体等）则在其内部独立合批，不跨边界合并。
 */
export function optimizeStaticMeshes(root, dynamicObjects = []) {
  const dynamicSet = new Set(dynamicObjects);
  const bucketMeta = new Map();

  function processGroup(group) {
    const buckets = new Map();

    function collect(current) {
      const children = current.children.slice();
      for (const child of children) {
        if (dynamicSet.has(child) || child.userData.noMerge) {
          if (!child.isMesh) processGroup(child);
          continue;
        }
        if (child.isMesh) {
          const m = child.material;
          if (!m || Array.isArray(m) || m.transparent) continue;
          if (!child.geometry || !child.geometry.attributes.position) continue;
          child.updateWorldMatrix(true, false);
          const rel = new THREE.Matrix4().copy(invGroupMatrix).multiply(child.matrixWorld);
          const key = [
            m.uuid, child.castShadow ? 1 : 0, child.receiveShadow ? 1 : 0, child.renderOrder,
            child.userData.role || '', child.userData.partId || '',
          ].join('|');
          if (!buckets.has(key)) {
            buckets.set(key, { items: [], material: m, castShadow: child.castShadow, receiveShadow: child.receiveShadow, renderOrder: child.renderOrder, role: child.userData.role, partId: child.userData.partId });
          }
          buckets.get(key).items.push({ mesh: child, rel });
        } else {
          collect(child);
        }
      }
    }

    group.updateWorldMatrix(true, false);
    var invGroupMatrix = new THREE.Matrix4().copy(group.matrixWorld).invert();
    collect(group);

    for (const b of buckets.values()) {
      if (b.items.length < 2) continue;
      const geos = [];
      for (const { mesh, rel } of b.items) {
        let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        g.applyMatrix4(rel);
        // 统一属性集合为 position/normal/uv，避免 mergeGeometries 属性不一致
        for (const k of Object.keys(g.attributes)) {
          if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) {
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        }
        g.clearGroups();
        geos.push(g);
      }
      const mergedGeo = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!mergedGeo) continue;

      const merged = new THREE.Mesh(mergedGeo, b.material);
      merged.castShadow = b.castShadow;
      merged.receiveShadow = b.receiveShadow;
      merged.renderOrder = b.renderOrder;
      if (b.role) merged.userData.role = b.role;
      if (b.partId) merged.userData.partId = b.partId;

      for (const { mesh } of b.items) {
        // 小零件原网格释放引用（不 dispose 共享 geometry）
        mesh.parent?.remove(mesh);
      }
      group.add(merged);
    }

    // 清理空 THREE.Group 容器（保留 THREE.Object3D 定位锚点，绝不误删！）
    const prune = (obj) => {
      for (const c of obj.children.slice()) {
        if (dynamicSet.has(c) || c.userData.noMerge || c.isMesh) continue;
        prune(c);
        if (c.isGroup && c.children.length === 0) {
          obj.remove(c);
        }
      }
    };
    prune(group);
  }

  processGroup(root);
}

// 将细小零件的阴影投射关闭（减少阴影 pass 绘制与走样，视觉无损）
export function cullTinyShadowCasters(root, minRadius = 0.075) {
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox);
    box.getSize(size);
    // 细长条（如铜管、拉杆）仍保留投影；小方块小圆柱关闭
    const sorted = [size.x, size.y, size.z].sort((a, b) => a - b);
    if (sorted[1] < minRadius) o.castShadow = false;
  });
}
