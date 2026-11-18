import * as THREE from 'three';

const LOOP_SECONDS = 12;

/** A quiet, seamless animation on the existing moonlit forest artwork. */
export function createForestBackground() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    artwork: {value: null as THREE.Texture | null},
    loaded: {value: 0},
    phase: {value: 0},
  };
  let disposed = false;
  const artwork = new THREE.TextureLoader().load('/backgrounds/forest-moonlit-stream.png', texture => {
    if (disposed) return;
    texture.colorSpace = THREE.SRGBColorSpace;
    uniforms.artwork.value = texture;
    uniforms.loaded.value = 1;
  });
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D artwork;
      uniform float loaded;
      uniform float phase;
      varying vec2 vUv;

      void main() {
        if (loaded < 0.5) {
          gl_FragColor = vec4(0.055, 0.13, 0.24, 1.0);
          return;
        }
        vec2 uv = vUv;
        vec3 color = texture2D(artwork, uv).rgb;

        // The stream occupies the center-lower band. Keep banks and trees still.
        float water = smoothstep(0.10, 0.20, uv.y) * (1.0 - smoothstep(0.43, 0.52, uv.y));
        water *= smoothstep(0.04, 0.17, uv.x) * (1.0 - smoothstep(0.87, 0.99, uv.x));
        vec2 rippleUv = uv + vec2(
          0.0024 * sin(uv.y * 115.0 + phase * 2.0) + 0.0012 * sin(uv.y * 71.0 - phase),
          0.0017 * sin(uv.x * 63.0 - phase * 2.0)
        );
        color = mix(color, texture2D(artwork, rippleUv).rgb, water * 0.67);
        float glint = pow(max(0.0, sin(uv.x * 105.0 + uv.y * 49.0 - phase * 3.0)), 12.0);
        color += vec3(0.045, 0.075, 0.105) * glint * water;

        // Mist drifts slowly in the middle distance, without covering the score.
        float mistBand = exp(-pow((uv.y - 0.58) * 10.0, 2.0));
        float mistShape = 0.5 + 0.5 * sin(uv.x * 12.0 + sin(uv.x * 5.0) - phase);
        float mist = mistBand * mistShape * 0.035;
        color = mix(color, vec3(0.55, 0.72, 0.88), mist);

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(geometry, material));

  // Render fireflies as 13 small sprites instead of evaluating them on every background pixel.
  const positions = new Float32Array(13 * 3);
  const seeds = new Float32Array(13);
  for (let i = 0; i < 13; i++) {
    const x = ((Math.sin(i * 38.17 + 2.1) * 43758.5) % 1 + 1) % 1;
    const y = ((Math.sin(i * 67.41 + 7.3) * 21937.2) % 1 + 1) % 1;
    positions[i * 3] = x * 2 - 1;
    positions[i * 3 + 1] = (0.35 + 0.38 * y) * 2 - 1;
    seeds[i] = i;
  }
  const fireflyGeometry = new THREE.BufferGeometry();
  fireflyGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  fireflyGeometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const fireflyMaterial = new THREE.ShaderMaterial({
    uniforms: {phase: uniforms.phase},
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float seed;
      uniform float phase;
      varying float pulse;
      void main() {
        vec2 drift = vec2(0.012 * sin(phase + seed * 1.9), 0.018 * cos(phase + seed * 2.4));
        gl_Position = vec4(position.xy + drift, 0.0, 1.0);
        pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(phase * (1.0 + mod(seed, 3.0)) + seed * 2.3), 2.0);
        gl_PointSize = 16.0;
      }
    `,
    fragmentShader: `
      varying float pulse;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float halo = exp(-dot(d, d) * 18.0);
        gl_FragColor = vec4(0.3, 0.65, 0.35, halo * pulse * 0.5);
      }
    `,
  });
  scene.add(new THREE.Points(fireflyGeometry, fireflyMaterial));

  return {
    scene,
    camera,
    update(elapsedSeconds: number) {
      uniforms.phase.value = (elapsedSeconds % LOOP_SECONDS) / LOOP_SECONDS * Math.PI * 2;
    },
    dispose() {
      disposed = true;
      artwork.dispose();
      geometry.dispose();
      material.dispose();
      fireflyGeometry.dispose();
      fireflyMaterial.dispose();
    },
  };
}
