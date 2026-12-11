export const DEPTH_LAYER_VERT = /* glsl */ `
  uniform sampler2D uDepthMap;
  uniform float uHasDepth;
  uniform float uDepthStrength;
  uniform float uCurveAmount;

  varying vec2 vUv;
  varying float vViewDist;

  void main() {
    vUv = uv;
    vec3 pos = position;

    if (uHasDepth > 0.5) {
      float d = texture2D(uDepthMap, uv).r;
      pos.z += (d - 0.35) * uDepthStrength;
    }

    if (abs(uCurveAmount) > 0.001) {
      vec2 centered = (uv - 0.5) * 2.0;
      float r2 = dot(centered, centered);
      pos.z += r2 * uCurveAmount;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewDist = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const DEPTH_LAYER_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uFocusDist;
  uniform float uDofAmount;
  uniform vec2 uTexelSize;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uNearFadeStart;
  uniform float uNearFadeEnd;
  uniform float uGrain;
  uniform float uLightLeak;
  uniform float uTime;
  uniform float uIsBackground;

  varying vec2 vUv;
  varying float vViewDist;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float coc = 0.0;
    if (uDofAmount > 0.001) {
      float distDiff = abs(vViewDist - uFocusDist);
      coc = clamp((distDiff - 1.2) * 0.16 * uDofAmount, 0.0, 1.0);
    }

    vec4 texel;
    if (coc < 0.04) {
      texel = texture2D(uMap, vUv);
    } else {
      float radius = coc * 5.5;
      vec2 offsets[9];
      offsets[0] = vec2( 0.000,  0.000);
      offsets[1] = vec2( 0.955,  0.295);
      offsets[2] = vec2( 0.312,  0.948);
      offsets[3] = vec2(-0.587,  0.809);
      offsets[4] = vec2(-0.996,  0.087);
      offsets[5] = vec2(-0.743, -0.669);
      offsets[6] = vec2(-0.052, -0.998);
      offsets[7] = vec2( 0.682, -0.731);
      offsets[8] = vec2( 0.500,  0.500);

      vec3 colSum = vec3(0.0);
      float aSum = 0.0;
      for (int i = 0; i < 9; i++) {
        vec2 sampleUv = clamp(vUv + offsets[i] * uTexelSize * radius, vec2(0.001), vec2(0.999));
        vec4 s = texture2D(uMap, sampleUv);
        colSum += s.rgb * s.a;
        aSum += s.a;
      }
      float avgA = aSum / 9.0;
      vec3 avgCol = aSum > 0.001 ? (colSum / aSum) : vec3(0.0);
      texel = vec4(avgCol, avgA);
    }

    float nearFade = 1.0;
    if (uIsBackground < 0.5) {
      nearFade = smoothstep(uNearFadeStart, uNearFadeEnd, vViewDist);
    }

    float finalAlpha = texel.a * uOpacity * nearFade;
    if (finalAlpha < 0.004) discard;

    vec3 rgb = texel.rgb;

    if (uIsBackground < 0.5 && uFogDensity > 0.0001) {
      float fogDist = max(0.0, vViewDist - 5.5);
      float fogFactor = 1.0 - exp(-pow(fogDist * uFogDensity, 1.45));
      rgb = mix(rgb, uFogColor, clamp(fogFactor, 0.0, 0.86));
    }

    if (uLightLeak > 0.001 && uIsBackground > 0.5) {
      float pulse = 0.5 + 0.5 * sin(uTime * 0.85);
      float leakA = smoothstep(0.95, 0.05, length(vUv - vec2(0.88, 0.82)));
      float leakB = smoothstep(0.85, 0.05, length(vUv - vec2(0.12, 0.16)));
      vec3 warmLeak = vec3(1.0, 0.62, 0.28) * leakA * (0.20 + 0.12 * pulse)
                    + vec3(0.95, 0.42, 0.22) * leakB * 0.16;
      rgb += warmLeak * uLightLeak;
    }

    if (uGrain > 0.001) {
      float n = hash12(gl_FragCoord.xy + fract(uTime * 23.17) * 256.0) - 0.5;
      rgb += n * 0.045 * uGrain;
    }

    gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), finalAlpha);
  }
`;
