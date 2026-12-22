"use client";

import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import type { Mountain } from "@/lib/types";
import { MODEL_SCALE, layoutCamps } from "./campLayout";

const MODEL_URL = "/models/camp.glb";
const UP = new Vector3(0, 1, 0);

/** Tents, flags and climbers from Blender. Each shape is drawn once for all its copies. */
export function CampModels({ mountain, detailed }: { mountain: Mountain; detailed: boolean }) {
  // The file is uncompressed, so skip the decoders, which would load from another site.
  const { scene } = useGLTF(MODEL_URL, false, false);
  const meshes = useMemo(() => {
    const placed = layoutCamps(mountain);
    const size = new Vector3(MODEL_SCALE, MODEL_SCALE, MODEL_SCALE);
    return scene.children.flatMap((model) => {
      const matrices = placed
        .filter((p) => p.model === model.name)
        .map((p) => new Matrix4().compose(new Vector3(...p.position), new Quaternion().setFromAxisAngle(UP, p.turn), size));
      const parts: Mesh[] = [];
      model.traverse((o) => {
        if (o instanceof Mesh) parts.push(o);
      });
      return parts.map((part) => {
        const copies = new InstancedMesh(part.geometry, part.material, matrices.length);
        matrices.forEach((m, i) => copies.setMatrixAt(i, m));
        copies.castShadow = copies.receiveShadow = detailed;
        copies.computeBoundingSphere();
        return copies;
      });
    });
  }, [scene, mountain, detailed]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return meshes.map((m) => <primitive key={m.uuid} object={m} />);
}
