import type { ShaderBit } from '@pixi/3d';

/**
 * Custom shader bits for the cosmos worlds.
 *
 * Every bit is written twice — WGSL for WebGPU and GLSL ES 3.0 for WebGL —
 * and spliced into engine materials, so lights, shadows and the tone curve
 * keep working. Conventions shared by all bits:
 *
 * - Time comes from the engine clock: `global.uTime` (WGSL) / `uTime` (GLSL),
 *   in seconds. No bit declares its own time uniform.
 * - `instance.<field>` is per-slot data declared on the BatchedMesh3D.
 * - `material.<field>` is written from TypeScript through `material.data`.
 * - Bits target the `fragment.material` slot: they see the textured `albedo`
 *   and `alpha` and run before the tone curve, in linear light.
 * - Slot code is wrapped in braces (all bits of a material share one function
 *   body) and declares no name that another bit could reuse.
 * - Material fields never start with `u`, so they can never shadow an engine
 *   global in the GLSL backend.
 */

/** `smoothstep` spelled identically for both backends. */
const smooth = (edge0: string, edge1: string, x: string): string => `smoothstep(${edge0}, ${edge1}, ${x})`;

/** Large negative sentinel: `exp(-(uTime - sentinel))` underflows to exactly 0. */
export const NEVER_IGNITED = -1e9;

/**
 * Cosmic body ignition — data stars, companion stars, halo, core and lamps.
 *
 * Instance fields (`birth`): x = day index the body ignites at (`NEVER_IGNITED`
 * when it is always lit), y = per-body seed 0..1, z = intensity 0..1,
 * w = wall-clock second at which the body last ignited (`NEVER_IGNITED` = none).
 *
 * A body not yet reached by the cursor stays visible at `ghostAlpha`, so the
 * whole galaxy is legible with its future faintly sketched in. Fresh ignitions
 * flare: a "nova" term decays over ~1.2 s after `birth.w`.
 */
export const cosmicStarBit: ShaderBit = {
  name: 'cosmicStar',
  bindings: {
    instance: { birth: 'vec4<f32>' },
    material: {
      cursor: 'f32',
      twinkle: 'f32',
      ghostAlpha: 'f32',
      gain: 'f32',
      colorDim: 'vec4<f32>',
      colorHot: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let starSeed = instance.birth.y;
        let starIntensity = clamp(instance.birth.z, 0.0, 1.0);
        let starLit = ${smooth('instance.birth.x - 0.75', 'instance.birth.x + 0.75', 'material.cursor')};
        let starAge = global.uTime - instance.birth.w;
        let starNova = exp(-max(starAge, 0.0) * 1.7) * step(0.0, starAge) * step(instance.birth.x, material.cursor);
        let starTwinkle = mix(1.0, 0.72 + 0.28 * sin(global.uTime * (1.2 + starSeed * 2.4) + starSeed * 43.0), material.twinkle);
        let starBrightness = (0.22 + 0.88 * starLit) * (0.5 + 0.5 * starIntensity + starNova * 2.4) * material.gain;
        albedo = mix(material.colorDim.rgb, material.colorHot.rgb, clamp(starLit * (0.24 + starIntensity) + starNova * 0.8, 0.0, 1.0));
        alpha = alpha * mix(material.ghostAlpha, 1.0, starLit) * starTwinkle * starBrightness;
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float starSeed = instance.birth.y;
        float starIntensity = clamp(instance.birth.z, 0.0, 1.0);
        float starLit = ${smooth('instance.birth.x - 0.75', 'instance.birth.x + 0.75', 'material.cursor')};
        float starAge = uTime - instance.birth.w;
        float starNova = exp(-max(starAge, 0.0) * 1.7) * step(0.0, starAge) * step(instance.birth.x, material.cursor);
        float starTwinkle = mix(1.0, 0.72 + 0.28 * sin(uTime * (1.2 + starSeed * 2.4) + starSeed * 43.0), material.twinkle);
        float starBrightness = (0.22 + 0.88 * starLit) * (0.5 + 0.5 * starIntensity + starNova * 2.4) * material.gain;
        albedo = mix(material.colorDim.rgb, material.colorHot.rgb, clamp(starLit * (0.24 + starIntensity) + starNova * 0.8, 0.0, 1.0));
        alpha = alpha * mix(material.ghostAlpha, 1.0, starLit) * starTwinkle * starBrightness;
      }`,
    },
  },
};

/**
 * City windows — one quad per window, additive. A window snaps on as the
 * cursor passes its building, with a per-window stagger (`birth.y` in day
 * fractions), then breathes softly.
 * Instance fields (`birth`): x = birth day, y = stagger, z = warmth 0..1, w = seed.
 */
export const cityWindowBit: ShaderBit = {
  name: 'cityWindow',
  bindings: {
    instance: { birth: 'vec4<f32>' },
    material: {
      cursor: 'f32',
      idleAlpha: 'f32',
      gain: 'f32',
      warmDim: 'vec4<f32>',
      warmHot: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let windowSeed = instance.birth.w;
        let windowOnset = instance.birth.x + instance.birth.y;
        let windowLit = ${smooth('windowOnset', 'windowOnset + 0.6', 'material.cursor')};
        let windowBreath = 0.86 + 0.14 * sin(global.uTime * (1.6 + windowSeed * 3.4) + windowSeed * 51.0);
        albedo = mix(material.warmDim.rgb, material.warmHot.rgb, clamp(instance.birth.z, 0.0, 1.0));
        alpha = mix(material.idleAlpha, 1.0, windowLit) * windowBreath * material.gain * step(0.001, instance.birth.z);
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float windowSeed = instance.birth.w;
        float windowOnset = instance.birth.x + instance.birth.y;
        float windowLit = ${smooth('windowOnset', 'windowOnset + 0.6', 'material.cursor')};
        float windowBreath = 0.86 + 0.14 * sin(uTime * (1.6 + windowSeed * 3.4) + windowSeed * 51.0);
        albedo = mix(material.warmDim.rgb, material.warmHot.rgb, clamp(instance.birth.z, 0.0, 1.0));
        alpha = mix(material.idleAlpha, 1.0, windowLit) * windowBreath * material.gain * step(0.001, instance.birth.z);
      }`,
    },
  },
};

/**
 * Ghost slabs — future buildings as translucent volumes with glowing edges and
 * a slow scanline. The CPU hides a ghost once its building is built; the
 * `built` term here is a second guard for the frame in between.
 * Instance fields (`birth`): x = birth day, y = seed, z/w spare.
 */
export const ghostSlabBit: ShaderBit = {
  name: 'ghostSlab',
  bindings: {
    instance: { birth: 'vec4<f32>' },
    material: {
      cursor: 'f32',
      ghostAlpha: 'f32',
      ghostColor: 'vec4<f32>',
      edgeColor: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let ghostBuilt = step(instance.birth.x, material.cursor);
        let ghostEdgeDistance = min(min(input.vUV.x, 1.0 - input.vUV.x), min(input.vUV.y, 1.0 - input.vUV.y));
        let ghostEdge = 1.0 - ${smooth('0.0', '0.16', 'ghostEdgeDistance')};
        let ghostPulse = 0.55 + 0.45 * sin(global.uTime * 1.4 + instance.birth.y * 9.0);
        let ghostScan = 0.5 + 0.5 * sin(input.vUV.y * 34.0 - global.uTime * 2.0 + instance.birth.y * 6.28);
        albedo = mix(material.ghostColor.rgb, material.edgeColor.rgb, ghostEdge * ghostPulse * 0.85);
        alpha = (1.0 - ghostBuilt) * (material.ghostAlpha + ghostEdge * 0.23 + ghostScan * 0.03);
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float ghostBuilt = step(instance.birth.x, material.cursor);
        float ghostEdgeDistance = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
        float ghostEdge = 1.0 - ${smooth('0.0', '0.16', 'ghostEdgeDistance')};
        float ghostPulse = 0.55 + 0.45 * sin(uTime * 1.4 + instance.birth.y * 9.0);
        float ghostScan = 0.5 + 0.5 * sin(vUV.y * 34.0 - uTime * 2.0 + instance.birth.y * 6.28);
        albedo = mix(material.ghostColor.rgb, material.edgeColor.rgb, ghostEdge * ghostPulse * 0.85);
        alpha = (1.0 - ghostBuilt) * (material.ghostAlpha + ghostEdge * 0.23 + ghostScan * 0.03);
      }`,
    },
  },
};

/**
 * Street asphalt — lane edges, a centre line whose dashes flow in the travel
 * direction and faint cross-walk bands at the year avenues.
 */
export const streetBit: ShaderBit = {
  name: 'cityStreet',
  bindings: {
    material: {
      dashColor: 'vec4<f32>',
      laneColor: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let streetAcross = abs(input.vUV.y - 0.5) * 2.0;
        let streetCenter = 1.0 - ${smooth('0.03', '0.055', 'streetAcross')};
        let streetDash = step(0.5, fract(input.vUV.x * 520.0));
        let streetEdge = ${smooth('0.84', '0.9', 'streetAcross')} * (1.0 - ${smooth('0.94', '1.0', 'streetAcross')});
        albedo = mix(albedo, material.laneColor.rgb, streetEdge * 0.5);
        albedo = mix(albedo, material.dashColor.rgb, streetCenter * streetDash * 0.1);
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float streetAcross = abs(vUV.y - 0.5) * 2.0;
        float streetCenter = 1.0 - ${smooth('0.03', '0.055', 'streetAcross')};
        float streetDash = step(0.5, fract(vUV.x * 520.0));
        float streetEdge = ${smooth('0.84', '0.9', 'streetAcross')} * (1.0 - ${smooth('0.94', '1.0', 'streetAcross')});
        albedo = mix(albedo, material.laneColor.rgb, streetEdge * 0.5);
        albedo = mix(albedo, material.dashColor.rgb, streetCenter * streetDash * 0.1);
      }`,
    },
  },
};

/**
 * Ground grid — faint square block outlines on the big ground plane, purely a
 * depth cue. `spacingU` / `spacingV` are chosen so the cells stay square even
 * though the plane is far wider than deep.
 */
export const cityGroundBit: ShaderBit = {
  name: 'cityGround',
  bindings: {
    material: {
      lineColor: 'vec4<f32>',
      spacingU: 'f32',
      spacingV: 'f32',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let groundX = abs(fract(input.vUV.x * material.spacingU) * 2.0 - 1.0);
        let groundY = abs(fract(input.vUV.y * material.spacingV) * 2.0 - 1.0);
        let groundGrid = max(1.0 - ${smooth('0.0', '0.05', 'groundX')}, 1.0 - ${smooth('0.0', '0.05', 'groundY')});
        albedo = mix(albedo, material.lineColor.rgb, groundGrid * 0.2);
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float groundX = abs(fract(vUV.x * material.spacingU) * 2.0 - 1.0);
        float groundY = abs(fract(vUV.y * material.spacingV) * 2.0 - 1.0);
        float groundGrid = max(1.0 - ${smooth('0.0', '0.05', 'groundX')}, 1.0 - ${smooth('0.0', '0.05', 'groundY')});
        albedo = mix(albedo, material.lineColor.rgb, groundGrid * 0.2);
      }`,
    },
  },
};

/**
 * Galaxy disk glow — a huge flat quad under the spiral with a radial falloff
 * and a two-armed logarithmic modulation, so the disk itself shows the spiral
 * structure without a volumetric pass.
 *
 * The modulation follows θ = armSlope · ln(r / r₀) with `armSlope = 1 / pitch`,
 * the exact curve the data stars ride, so glow and stars agree. The quad lies
 * flat after a −90° X rotation, which flips local +Y onto world −Z; hence the
 * negated angle.
 */
export const atmosphereBit: ShaderBit = {
  name: 'galaxyAtmosphere',
  bindings: {
    material: {
      gain: 'f32',
      innerColor: 'vec4<f32>',
      outerColor: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let diskPoint = input.vUV - vec2<f32>(0.5, 0.5);
        let diskRadius = clamp(length(diskPoint) * 2.0, 0.0, 1.0);
        let diskFalloff = pow(1.0 - diskRadius, 1.9);
        albedo = mix(material.innerColor.rgb, material.outerColor.rgb, diskRadius);
        alpha = diskFalloff * material.gain;
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        vec2 diskPoint = vUV - vec2(0.5, 0.5);
        float diskRadius = clamp(length(diskPoint) * 2.0, 0.0, 1.0);
        float diskFalloff = pow(1.0 - diskRadius, 1.9);
        albedo = mix(material.innerColor.rgb, material.outerColor.rgb, diskRadius);
        alpha = diskFalloff * material.gain;
      }`,
    },
  },
};


/**
 * Timeline ribbon — a flat strip whose UV.x is global progress (0→1). The
 * portion behind the cursor glows as a travelled route, the portion ahead
 * remains as a faint planning line, and a bright head marks "now". Used by
 * both the galaxy spiral and the city boulevard so progress is readable even
 * before looking at individual stars or buildings.
 */
export const timelineRibbonBit: ShaderBit = {
  name: 'timelineRibbon',
  bindings: {
    material: {
      progress: 'f32',
      futureAlpha: 'f32',
      gain: 'f32',
      futureColor: 'vec4<f32>',
      elapsedColor: 'vec4<f32>',
      headColor: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let ribbonAcross = abs(input.vUV.y - 0.5) * 2.0;
        let ribbonFeather = 1.0 - ${smooth('0.62', '1.0', 'ribbonAcross')};
        let ribbonElapsed = 1.0 - ${smooth('material.progress', 'material.progress + 0.004', 'input.vUV.x')};
        let ribbonHead = 1.0 - ${smooth('0.0', '0.012', 'abs(input.vUV.x - material.progress)')};
        let ribbonPulse = 0.72 + 0.28 * sin(global.uTime * 4.2);
        albedo = mix(material.futureColor.rgb, material.elapsedColor.rgb, ribbonElapsed);
        albedo = mix(albedo, material.headColor.rgb, ribbonHead * ribbonPulse * 0.72);
        alpha = (mix(material.futureAlpha, 0.88, ribbonElapsed) + ribbonHead * ribbonPulse * 0.36) * ribbonFeather * material.gain;
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float ribbonAcross = abs(vUV.y - 0.5) * 2.0;
        float ribbonFeather = 1.0 - ${smooth('0.62', '1.0', 'ribbonAcross')};
        float ribbonElapsed = 1.0 - ${smooth('material.progress', 'material.progress + 0.004', 'vUV.x')};
        float ribbonHead = 1.0 - ${smooth('0.0', '0.012', 'abs(vUV.x - material.progress)')};
        float ribbonPulse = 0.72 + 0.28 * sin(uTime * 4.2);
        albedo = mix(material.futureColor.rgb, material.elapsedColor.rgb, ribbonElapsed);
        albedo = mix(albedo, material.headColor.rgb, ribbonHead * ribbonPulse * 0.72);
        alpha = (mix(material.futureAlpha, 0.88, ribbonElapsed) + ribbonHead * ribbonPulse * 0.36) * ribbonFeather * material.gain;
      }`,
    },
  },
};

/**
 * Month-neighbourhood ground plates. Vertex colours carry the per-district
 * tint; this bit dims future districts, wakes elapsed ones, and adds a soft
 * pulse to the barrio currently underneath the cursor.
 */
export const cityDistrictBit: ShaderBit = {
  name: 'cityDistrict',
  bindings: {
    material: {
      progress: 'f32',
      monthWidth: 'f32',
      currentColor: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let districtDistance = abs(input.vUV.x - material.progress);
        let districtCurrent = 1.0 - ${smooth('material.monthWidth * 0.18', 'material.monthWidth * 0.86', 'districtDistance')};
        let districtElapsed = 1.0 - ${smooth('material.progress', 'material.progress + 0.004', 'input.vUV.x')};
        let districtWake = mix(0.48, 0.95, districtElapsed);
        let districtPulse = 0.74 + 0.26 * sin(global.uTime * 2.5);
        albedo = mix(albedo, material.currentColor.rgb, districtCurrent * districtPulse * 0.34);
        alpha = alpha * districtWake * (1.0 + districtCurrent * districtPulse * 0.72);
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float districtDistance = abs(vUV.x - material.progress);
        float districtCurrent = 1.0 - ${smooth('material.monthWidth * 0.18', 'material.monthWidth * 0.86', 'districtDistance')};
        float districtElapsed = 1.0 - ${smooth('material.progress', 'material.progress + 0.004', 'vUV.x')};
        float districtWake = mix(0.48, 0.95, districtElapsed);
        float districtPulse = 0.74 + 0.26 * sin(uTime * 2.5);
        albedo = mix(albedo, material.currentColor.rgb, districtCurrent * districtPulse * 0.34);
        alpha = alpha * districtWake * (1.0 + districtCurrent * districtPulse * 0.72);
      }`,
    },
  },
};

/** Selection halo — a pulsing floor ring under the picked building. */
export const selectionRingBit: ShaderBit = {
  name: 'selectionRing',
  bindings: {
    material: {
      color: 'vec4<f32>',
    },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        let ringDistance = length(input.vUV - vec2<f32>(0.5, 0.5)) * 2.0;
        let ringBand = ${smooth('0.66', '0.8', 'ringDistance')} * (1.0 - ${smooth('0.9', '1.0', 'ringDistance')});
        let ringPulse = 0.7 + 0.3 * sin(global.uTime * 3.1);
        albedo = material.color.rgb;
        alpha = ringBand * ringPulse;
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        float ringDistance = length(vUV - vec2(0.5, 0.5)) * 2.0;
        float ringBand = ${smooth('0.66', '0.8', 'ringDistance')} * (1.0 - ${smooth('0.9', '1.0', 'ringDistance')});
        float ringPulse = 0.7 + 0.3 * sin(uTime * 3.1);
        albedo = material.color.rgb;
        alpha = ringBand * ringPulse;
      }`,
    },
  },
};

/**
 * Per-building tint — lets one instanced draw carry a whole palette of
 * facades: quiet days darker, busy days paler, landmarks warmed toward the
 * accent. Instance fields (`tint`): rgb multiplier in linear light, a unused.
 */
export const buildingTintBit: ShaderBit = {
  name: 'buildingTint',
  bindings: {
    instance: { tint: 'vec4<f32>' },
  },
  gpu: {
    fragment: {
      material: /* wgsl */ `{
        albedo = albedo * clamp(instance.tint.rgb, vec3<f32>(0.0), vec3<f32>(2.0));
      }`,
    },
  },
  gl: {
    fragment: {
      material: /* glsl */ `{
        albedo = albedo * clamp(instance.tint.rgb, vec3(0.0), vec3(2.0));
      }`,
    },
  },
};

/** Collects the bit family so worlds share one construction site. */
export const COSMOS_BITS = {
  star: cosmicStarBit,
  window: cityWindowBit,
  ghost: ghostSlabBit,
  street: streetBit,
  timeline: timelineRibbonBit,
  district: cityDistrictBit,
  atmosphere: atmosphereBit,
  ground: cityGroundBit,
  selection: selectionRingBit,
  tint: buildingTintBit,
} as const;
