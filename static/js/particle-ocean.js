const canvas = document.getElementById("particle-ocean");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const profileCard = document.querySelector(".profile_inner");
if (profileCard && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reducedMotion.matches) {
  profileCard.addEventListener("pointermove", (event) => {
    const bounds = profileCard.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    profileCard.style.setProperty("--profile-tilt-x", `${-y * 3}deg`);
    profileCard.style.setProperty("--profile-tilt-y", `${x * 3}deg`);
  });
  profileCard.addEventListener("pointerleave", () => {
    profileCard.style.setProperty("--profile-tilt-x", "0deg");
    profileCard.style.setProperty("--profile-tilt-y", "0deg");
  });
}

if (canvas) {
  import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js")
    .then(({ BufferGeometry, Float32BufferAttribute, PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderer, AdditiveBlending }) => {
      let renderer;
      try {
        renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
      } catch (error) {
        console.error("Could not initialize the Three.js particle background.", error);
        return;
      }

      const scene = new Scene();
      const camera = new PerspectiveCamera(52, 1, 0.1, 140);
      camera.position.set(0, 14, 23);
      camera.lookAt(0, 0, -13);

      const columns = 164;
      const rows = 104;
      const positions = [];
      const depths = [];
      for (let row = 0; row < rows; row += 1) {
        const depth = row / (rows - 1);
        const z = 18 - depth * 76;
        for (let column = 0; column < columns; column += 1) {
          positions.push((column / (columns - 1) - 0.5) * 112, 0, z);
          depths.push(depth);
        }
      }

      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      geometry.setAttribute("aDepth", new Float32BufferAttribute(depths, 1));

      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          uniform float uTime;
          attribute float aDepth;
          varying float vDepth;
          varying float vWave;
          void main() {
            vec3 point = position;
            float wave = sin(position.x * 0.105 + uTime * 0.48 + position.z * 0.12) * 1.05
              + sin(position.z * 0.19 - uTime * 0.34) * 0.78
              + cos(position.x * 0.052 + position.z * 0.11 + uTime * 0.2) * 0.5;
            point.y += wave;
            vec4 viewPosition = modelViewMatrix * vec4(point, 1.0);
            gl_Position = projectionMatrix * viewPosition;
            gl_PointSize = clamp((1.1 + aDepth * 2.2) * (245.0 / -viewPosition.z), 1.0, 6.0);
            vDepth = aDepth;
            vWave = wave;
          }
        `,
        fragmentShader: `
          varying float vDepth;
          varying float vWave;
          void main() {
            vec2 centered = gl_PointCoord - 0.5;
            float distanceFromCenter = length(centered);
            float glow = 1.0 - smoothstep(0.08, 0.5, distanceFromCenter);
            float core = 1.0 - smoothstep(0.0, 0.18, distanceFromCenter);
            vec3 farColor = vec3(0.055, 0.34, 0.88);
            vec3 nearColor = vec3(0.16, 0.88, 1.0);
            vec3 color = mix(farColor, nearColor, pow(vDepth, 1.35));
            color *= 0.72 + clamp(vWave * 0.13, 0.0, 0.24);
            gl_FragColor = vec4(color, glow * (0.32 + core * 0.68));
          }
        `,
      });

      scene.add(new Points(geometry, material));
      const resize = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      };

      let animationFrame = 0;
      const render = (time) => {
        material.uniforms.uTime.value = time * 0.00025;
        renderer.render(scene, camera);
        if (!reducedMotion.matches && !document.hidden) {
          animationFrame = window.requestAnimationFrame(render);
        }
      };

      resize();
      if (!reducedMotion.matches) {
        animationFrame = window.requestAnimationFrame(render);
      }
      window.addEventListener("resize", resize, { passive: true });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          window.cancelAnimationFrame(animationFrame);
        } else if (!reducedMotion.matches) {
          animationFrame = window.requestAnimationFrame(render);
        }
      });
      reducedMotion.addEventListener("change", () => {
        window.cancelAnimationFrame(animationFrame);
        if (reducedMotion.matches) {
          renderer.render(scene, camera);
        } else if (!document.hidden) {
          animationFrame = window.requestAnimationFrame(render);
        }
      });
    })
    .catch((error) => {
      console.error("Could not load the Three.js particle background.", error);
    });
}
