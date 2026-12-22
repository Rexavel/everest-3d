import { MeshStandardMaterial, type Texture, Vector3 } from "three";
import type { Heightfield } from "@/lib/types";
import { ATMOSPHERE, NOISE, atmosphere } from "./look";

export interface GroundTextures {
  surface: Texture;
  rock: Texture;
  snow: Texture;
  skyView: Texture;
}

const EDGE_FADE = 14;

/**
 * Satellite colour with close-up rock, snow and ice added from tiling textures. Which one shows
 * depends on how dark, blue and steep the ground is. Distant ground fades into the sky.
 */
export function createGroundMaterial(textures: GroundTextures, bounds: Heightfield["bounds"]) {
  const material = new MeshStandardMaterial({ map: textures.surface, fog: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosphere, {
      rockDetail: { value: textures.rock },
      snowDetail: { value: textures.snow },
      skyViewMap: { value: textures.skyView },
      areaMin: { value: new Vector3(bounds.minX, 0, bounds.minZ) },
      areaMax: { value: new Vector3(bounds.maxX, 0, bounds.maxZ) },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundNormal;")
      .replace(
        "#include <begin_vertex>",
        // Tiles are moved but never rotated, so the normal is already in world space.
        "#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;\nvGroundNormal = normal;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vGround;
        varying vec3 vGroundNormal;
        uniform sampler2D rockDetail;
        uniform sampler2D snowDetail;
        uniform sampler2D skyViewMap;
        uniform vec3 areaMin;
        uniform vec3 areaMax;
        ${ATMOSPHERE}
        ${NOISE}
        vec3 detailNormal;
        float rockiness;
        float iciness;

        // Projects a tiling texture from three sides, so cliffs aren't stretched.
        // Returns a normal offset, with brightness variation in w.
        vec4 triplanar(sampler2D tex, vec3 p, vec3 weight) {
          vec3 x = texture2D(tex, p.zy).xyz - 0.5;
          vec3 y = texture2D(tex, p.xz).xyz - 0.5;
          vec3 z = texture2D(tex, p.xy).xyz - 0.5;
          vec3 offset = vec3(0.0, x.y, x.x) * weight.x + vec3(y.x, 0.0, -y.y) * weight.y + vec3(z.x, z.y, 0.0) * weight.z;
          return vec4(offset * 2.0, dot(vec3(x.z, y.z, z.z), weight));
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 groundNormal = normalize(vGroundNormal);
        float range = distance(vGround, cameraPosition);
        float brightness = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float steep = 1.0 - groundNormal.y;
        float patchy = noise3(vGround * 1.7) * 0.6 + noise3(vGround * 5.3) * 0.4 - 0.5;

        vec3 weight = pow(abs(groundNormal), vec3(4.0));
        weight /= weight.x + weight.y + weight.z;
        float close = 1.0 - smoothstep(14.0, 50.0, range);
        float middle = 1.0 - smoothstep(90.0, 260.0, range);
        vec4 rock = triplanar(rockDetail, vGround * 0.31, weight) * middle;
        vec4 snow = triplanar(snowDetail, vGround * 0.23 + 0.37, weight) * middle;
        if (close > 0.0) {
          rock += triplanar(rockDetail, vGround * 1.43 + 0.19, weight) * close;
          snow += triplanar(snowDetail, vGround * 1.9, weight) * close * 0.8;
        }
        // Snow gathers in the hollows of the rock, which breaks up the blurry satellite edge.
        float bare = 0.40 - brightness + steep * 0.20 + patchy * 0.16 + rock.w * 0.42;
        rockiness = smoothstep(-0.05, 0.07, bare);
        iciness = (1.0 - rockiness) * smoothstep(0.03, 0.12, diffuseColor.b - diffuseColor.r) * smoothstep(0.5, 0.2, steep);

        detailNormal = normalize(groundNormal + mix(snow.xyz * 0.8, rock.xyz * 1.7, rockiness));
        // Keep the satellite's light and dark, but give snow and rock their own natural colour.
        float shade = clamp(brightness, 0.0, 1.0);
        vec3 snowColour = vec3(0.86, 0.90, 0.96) * mix(0.62, 1.0, smoothstep(0.15, 0.75, shade)) * (1.0 + snow.w * 0.16);
        vec3 stone = mix(vec3(shade), diffuseColor.rgb, 0.55);
        vec3 rockColour = stone * vec3(0.62, 0.60, 0.61) * clamp(1.0 + rock.w * 1.1, 0.35, 1.7);
        vec3 iceColour = vec3(0.45, 0.69, 0.84) * (1.0 + snow.w * 0.2);
        diffuseColor.rgb = mix(mix(snowColour, iceColour, iciness * 0.55), rockColour, rockiness);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(mix(0.8, 0.95, rockiness), 0.34, iciness);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "normal = normalize((viewMatrix * vec4(detailNormal, 0.0)).xyz);",
      )
      .replace(
        "#include <aomap_fragment>",
        `float openSky = texture2D(skyViewMap, vMapUv).r;
        reflectedLight.indirectDiffuse *= mix(0.22, 1.12, smoothstep(0.35, 1.0, openSky));`,
      )
      // After tone mapping, so distant ground reaches exactly the sky's colour.
      .replace(
        "#include <colorspace_fragment>",
        `vec2 inset = min(vGround.xz - areaMin.xz, areaMax.xz - vGround.xz);
        float edge = 1.0 - smoothstep(0.0, ${EDGE_FADE.toFixed(1)}, min(inset.x, inset.y));
        vec3 view = normalize(vGround - cameraPosition);
        float low = exp(-max(vGround.y - 48.0, 0.0) * 0.045);
        float distant = 1.0 - exp(-max(range - 25.0 / hazeDensity, 0.0) * mix(0.0009, 0.0030, low) * hazeDensity);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, skyColour(normalize(vec3(view.x, max(view.y, 0.0), view.z))), max(edge, distant));
        #include <colorspace_fragment>`,
      );
  };
  return material;
}
