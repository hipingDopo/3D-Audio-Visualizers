// 3D Fractal Audio Visualizer
// Uses Three.js for 3D rendering and Web Audio API for audio analysis

class FractalAudioVisualizer {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.fractalMesh = null;
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.source = null;
        this.isPlaying = false;
        this.mediaElement = null;
        this.isVideo = false;

        // Settings
        this.settings = {
            fractalType: 'mandelbulb',
            intensity: 1.0,
            speed: 1.0,
            colorScheme: 'rainbow'
        };

        // Animation state
        this.time = 0;
        this.audioLevel = 0;
        this.bassLevel = 0;
        this.midLevel = 0;
        this.highLevel = 0;

        this.init();
        this.setupEventListeners();
        this.animate();
    }

    init() {
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000);

        // Camera setup
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.z = 3;

        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);

        // Lighting
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);

        const pointLight1 = new THREE.PointLight(0xff6b6b, 1, 100);
        pointLight1.position.set(5, 5, 5);
        this.scene.add(pointLight1);

        const pointLight2 = new THREE.PointLight(0x4ecdc4, 1, 100);
        pointLight2.position.set(-5, -5, 5);
        this.scene.add(pointLight2);

        // Create initial fractal
        this.createFractal();

        // Handle window resize
        window.addEventListener('resize', () => this.onResize());
    }

    createFractal() {
        // Remove existing fractal
        if (this.fractalMesh) {
            this.scene.remove(this.fractalMesh);
            this.fractalMesh.geometry.dispose();
            this.fractalMesh.material.dispose();
        }

        let geometry;

        switch (this.settings.fractalType) {
            case 'mandelbulb':
                geometry = this.createMandelbulbGeometry();
                break;
            case 'sierpinski':
                geometry = this.createSierpinskiGeometry();
                break;
            case 'menger':
                geometry = this.createMengerGeometry();
                break;
            case 'julia':
                geometry = this.createJuliaGeometry();
                break;
            default:
                geometry = this.createMandelbulbGeometry();
        }

        const material = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 },
                audioLevel: { value: 0 },
                bassLevel: { value: 0 },
                midLevel: { value: 0 },
                highLevel: { value: 0 },
                colorScheme: { value: 0 },
                intensity: { value: this.settings.intensity }
            },
            vertexShader: this.getVertexShader(),
            fragmentShader: this.getFragmentShader(),
            wireframe: false,
            side: THREE.DoubleSide
        });

        this.fractalMesh = new THREE.Mesh(geometry, material);
        this.scene.add(this.fractalMesh);
    }

    createMandelbulbGeometry() {
        // Approximation of Mandelbulb using icosahedron with displacement
        const geometry = new THREE.IcosahedronGeometry(1, 5);
        const positions = geometry.attributes.position.array;

        for (let i = 0; i < positions.length; i += 3) {
            const x = positions[i];
            const y = positions[i + 1];
            const z = positions[i + 2];

            // Apply Mandelbulb-like displacement
            const r = Math.sqrt(x * x + y * y + z * z);
            const theta = Math.atan2(Math.sqrt(x * x + y * y), z);
            const phi = Math.atan2(y, x);

            const power = 8;
            const displacement = Math.sin(power * theta) * Math.cos(power * phi) * 0.2;

            const scale = 1 + displacement;
            positions[i] *= scale;
            positions[i + 1] *= scale;
            positions[i + 2] *= scale;
        }

        geometry.computeVertexNormals();
        return geometry;
    }

    createSierpinskiGeometry() {
        // Sierpinski pyramid approximation
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const normals = [];

        const createPyramid = (v1, v2, v3, v4, depth) => {
            if (depth === 0) {
                // Add tetrahedron faces
                addTriangle(v1, v2, v3);
                addTriangle(v1, v2, v4);
                addTriangle(v2, v3, v4);
                addTriangle(v1, v3, v4);
                return;
            }

            const mid12 = midpoint(v1, v2);
            const mid13 = midpoint(v1, v3);
            const mid14 = midpoint(v1, v4);
            const mid23 = midpoint(v2, v3);
            const mid24 = midpoint(v2, v4);
            const mid34 = midpoint(v3, v4);

            createPyramid(v1, mid12, mid13, mid14, depth - 1);
            createPyramid(mid12, v2, mid23, mid24, depth - 1);
            createPyramid(mid13, mid23, v3, mid34, depth - 1);
            createPyramid(mid14, mid24, mid34, v4, depth - 1);
        };

        const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

        const addTriangle = (a, b, c) => {
            vertices.push(...a, ...b, ...c);

            // Calculate normal
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0]
            ];
            const len = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
            n[0] /= len; n[1] /= len; n[2] /= len;
            normals.push(...n, ...n, ...n);
        };

        // Initial tetrahedron vertices
        const a = [0, 1, 0];
        const b = [-0.943, -0.333, -0.471];
        const c = [0.943, -0.333, -0.471];
        const d = [0, -0.333, 0.943];

        createPyramid(a, b, c, d, 4);

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

        return geometry;
    }

    createMengerGeometry() {
        // Menger sponge approximation
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const normals = [];

        const createCube = (x, y, z, size, depth) => {
            if (depth === 0) {
                addCube(x, y, z, size);
                return;
            }

            const newSize = size / 3;
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    for (let k = 0; k < 3; k++) {
                        // Skip center and center of each face
                        const centerCount = (i === 1 ? 1 : 0) + (j === 1 ? 1 : 0) + (k === 1 ? 1 : 0);
                        if (centerCount >= 2) continue;

                        createCube(
                            x + (i - 1) * newSize,
                            y + (j - 1) * newSize,
                            z + (k - 1) * newSize,
                            newSize,
                            depth - 1
                        );
                    }
                }
            }
        };

        const addCube = (cx, cy, cz, size) => {
            const hs = size / 2;
            const faces = [
                // Front
                [[cx - hs, cy - hs, cz + hs], [cx + hs, cy - hs, cz + hs], [cx + hs, cy + hs, cz + hs], [cx - hs, cy + hs, cz + hs], [0, 0, 1]],
                // Back
                [[cx + hs, cy - hs, cz - hs], [cx - hs, cy - hs, cz - hs], [cx - hs, cy + hs, cz - hs], [cx + hs, cy + hs, cz - hs], [0, 0, -1]],
                // Top
                [[cx - hs, cy + hs, cz + hs], [cx + hs, cy + hs, cz + hs], [cx + hs, cy + hs, cz - hs], [cx - hs, cy + hs, cz - hs], [0, 1, 0]],
                // Bottom
                [[cx - hs, cy - hs, cz - hs], [cx + hs, cy - hs, cz - hs], [cx + hs, cy - hs, cz + hs], [cx - hs, cy - hs, cz + hs], [0, -1, 0]],
                // Right
                [[cx + hs, cy - hs, cz + hs], [cx + hs, cy - hs, cz - hs], [cx + hs, cy + hs, cz - hs], [cx + hs, cy + hs, cz + hs], [1, 0, 0]],
                // Left
                [[cx - hs, cy - hs, cz - hs], [cx - hs, cy - hs, cz + hs], [cx - hs, cy + hs, cz + hs], [cx - hs, cy + hs, cz - hs], [-1, 0, 0]]
            ];

            faces.forEach(([v1, v2, v3, v4, n]) => {
                vertices.push(...v1, ...v2, ...v3);
                vertices.push(...v1, ...v3, ...v4);
                for (let i = 0; i < 6; i++) normals.push(...n);
            });
        };

        createCube(0, 0, 0, 1.5, 2);

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

        return geometry;
    }

    createJuliaGeometry() {
        // 3D Julia set approximation using sphere deformation
        const geometry = new THREE.SphereGeometry(1, 64, 64);
        const positions = geometry.attributes.position.array;

        const cx = -0.7;
        const cy = 0.27015;

        for (let i = 0; i < positions.length; i += 3) {
            let x = positions[i];
            let y = positions[i + 1];
            let z = positions[i + 2];

            // Map to Julia set
            let zx = x;
            let zy = y;
            let displacement = 0;

            for (let iter = 0; iter < 10; iter++) {
                const xtemp = zx * zx - zy * zy + cx;
                zy = 2 * zx * zy + cy;
                zx = xtemp;

                if (zx * zx + zy * zy > 4) {
                    displacement = iter / 10;
                    break;
                }
            }

            const scale = 1 + displacement * 0.3;
            positions[i] *= scale;
            positions[i + 1] *= scale;
            positions[i + 2] *= scale;
        }

        geometry.computeVertexNormals();
        return geometry;
    }

    getVertexShader() {
        return `
            uniform float time;
            uniform float audioLevel;
            uniform float bassLevel;
            uniform float midLevel;
            uniform float highLevel;
            uniform float intensity;

            varying vec3 vNormal;
            varying vec3 vPosition;
            varying float vDisplacement;

            void main() {
                vNormal = normalize(normalMatrix * normal);
                vPosition = position;

                // Audio-reactive displacement
                float displacement = 0.0;

                // Bass affects overall scale
                displacement += bassLevel * 0.3 * intensity;

                // Mids create wave patterns
                displacement += sin(position.x * 5.0 + time * 2.0) * midLevel * 0.1 * intensity;
                displacement += sin(position.y * 5.0 + time * 2.0) * midLevel * 0.1 * intensity;

                // Highs create fine detail
                displacement += sin(position.z * 10.0 + time * 4.0) * highLevel * 0.05 * intensity;

                vec3 newPosition = position + normal * displacement;
                vDisplacement = displacement;

                gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
            }
        `;
    }

    getFragmentShader() {
        return `
            uniform float time;
            uniform float audioLevel;
            uniform float bassLevel;
            uniform float midLevel;
            uniform float highLevel;
            uniform int colorScheme;
            uniform float intensity;

            varying vec3 vNormal;
            varying vec3 vPosition;
            varying float vDisplacement;

            vec3 rainbow(float t) {
                return vec3(
                    sin(t * 6.28318) * 0.5 + 0.5,
                    sin(t * 6.28318 + 2.094) * 0.5 + 0.5,
                    sin(t * 6.28318 + 4.189) * 0.5 + 0.5
                );
            }

            vec3 fire(float t) {
                return vec3(
                    min(1.0, t * 2.0),
                    max(0.0, t * 2.0 - 0.5),
                    max(0.0, t * 3.0 - 2.0)
                );
            }

            vec3 ocean(float t) {
                return vec3(
                    0.0,
                    t * 0.5 + 0.2,
                    t * 0.8 + 0.2
                );
            }

            vec3 neon(float t) {
                float phase = t * 3.0 + time * 0.5;
                return vec3(
                    abs(sin(phase)) * 0.8 + 0.2,
                    abs(sin(phase + 1.0)) * 0.8,
                    abs(sin(phase + 2.0)) * 0.8 + 0.2
                );
            }

            void main() {
                // Calculate color based on position, normal, and audio
                float t = length(vPosition) * 0.5 + vDisplacement + time * 0.1;
                t += audioLevel * 0.5;
                t = fract(t);

                vec3 color;
                if (colorScheme == 0) {
                    color = rainbow(t);
                } else if (colorScheme == 1) {
                    color = fire(t);
                } else if (colorScheme == 2) {
                    color = ocean(t);
                } else {
                    color = neon(t);
                }

                // Add lighting
                vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
                float diff = max(dot(vNormal, lightDir), 0.0);
                color *= 0.5 + diff * 0.5;

                // Add audio-reactive glow
                color += vec3(bassLevel * 0.2, midLevel * 0.2, highLevel * 0.2) * intensity;

                // Add rim lighting based on audio
                float rim = 1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);
                rim = pow(rim, 3.0);
                color += rim * audioLevel * 0.5 * intensity;

                gl_FragColor = vec4(color, 1.0);
            }
        `;
    }

    setupAudio(file) {
        // Clean up previous audio context
        if (this.audioContext) {
            this.audioContext.close();
        }

        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

        const isVideo = file.type.startsWith('video/');
        this.isVideo = isVideo;

        if (isVideo) {
            const video = document.getElementById('video-element');
            video.src = URL.createObjectURL(file);
            video.load();

            this.mediaElement = video;
            this.source = this.audioContext.createMediaElementSource(video);

            document.getElementById('video-container').style.display = 'block';
        } else {
            const audio = new Audio();
            audio.src = URL.createObjectURL(file);
            audio.crossOrigin = 'anonymous';

            this.mediaElement = audio;
            this.source = this.audioContext.createMediaElementSource(audio);

            document.getElementById('video-container').style.display = 'none';
        }

        this.source.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);

        document.getElementById('play-pause').disabled = false;
        document.getElementById('file-name').textContent = file.name;

        // Auto-play
        this.togglePlayPause();
    }

    togglePlayPause() {
        if (!this.mediaElement) return;

        if (this.isPlaying) {
            this.mediaElement.pause();
            this.isPlaying = false;
        } else {
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            this.mediaElement.play();
            this.isPlaying = true;
        }
    }

    analyzeAudio() {
        if (!this.analyser || !this.dataArray) return;

        this.analyser.getByteFrequencyData(this.dataArray);

        const bufferLength = this.analyser.frequencyBinCount;

        // Calculate frequency bands
        const bassEnd = Math.floor(bufferLength * 0.1);
        const midEnd = Math.floor(bufferLength * 0.5);

        let bassSum = 0;
        let midSum = 0;
        let highSum = 0;
        let totalSum = 0;

        for (let i = 0; i < bufferLength; i++) {
            const value = this.dataArray[i] / 255;
            totalSum += value;

            if (i < bassEnd) {
                bassSum += value;
            } else if (i < midEnd) {
                midSum += value;
            } else {
                highSum += value;
            }
        }

        this.audioLevel = totalSum / bufferLength;
        this.bassLevel = bassSum / bassEnd;
        this.midLevel = midSum / (midEnd - bassEnd);
        this.highLevel = highSum / (bufferLength - midEnd);
    }

    setupEventListeners() {
        // File input
        document.getElementById('file-input').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.setupAudio(file);
            }
        });

        // Play/Pause button
        document.getElementById('play-pause').addEventListener('click', () => {
            this.togglePlayPause();
        });

        // Fractal type
        document.getElementById('fractal-type').addEventListener('change', (e) => {
            this.settings.fractalType = e.target.value;
            this.createFractal();
        });

        // Intensity slider
        document.getElementById('intensity').addEventListener('input', (e) => {
            this.settings.intensity = parseFloat(e.target.value);
            document.getElementById('intensity-value').textContent = this.settings.intensity.toFixed(1);
        });

        // Speed slider
        document.getElementById('speed').addEventListener('input', (e) => {
            this.settings.speed = parseFloat(e.target.value);
            document.getElementById('speed-value').textContent = this.settings.speed.toFixed(1);
        });

        // Color scheme
        document.getElementById('color-scheme').addEventListener('change', (e) => {
            const schemes = ['rainbow', 'fire', 'ocean', 'neon'];
            this.settings.colorScheme = e.target.value;
            if (this.fractalMesh) {
                this.fractalMesh.material.uniforms.colorScheme.value = schemes.indexOf(e.target.value);
            }
        });

        // UI toggle button
        document.getElementById('toggle-ui').addEventListener('click', () => {
            this.toggleUI();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'h' || e.key === 'H') {
                this.toggleUI();
            } else if (e.key === ' ') {
                e.preventDefault();
                this.togglePlayPause();
            }
        });
    }

    toggleUI() {
        const ui = document.getElementById('ui-container');
        const videoContainer = document.getElementById('video-container');
        const toggleBtn = document.getElementById('toggle-ui');

        ui.classList.toggle('hidden');

        if (this.isVideo) {
            videoContainer.classList.toggle('hidden');
        }

        if (ui.classList.contains('hidden')) {
            toggleBtn.textContent = 'Show UI (H)';
        } else {
            toggleBtn.textContent = 'Hide UI (H)';
        }
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        this.time += 0.016 * this.settings.speed;

        // Analyze audio
        this.analyzeAudio();

        // Update fractal
        if (this.fractalMesh) {
            // Rotation with audio influence
            this.fractalMesh.rotation.x += 0.003 * this.settings.speed * (1 + this.bassLevel * 0.5);
            this.fractalMesh.rotation.y += 0.005 * this.settings.speed * (1 + this.midLevel * 0.3);

            // Update shader uniforms
            const uniforms = this.fractalMesh.material.uniforms;
            uniforms.time.value = this.time;
            uniforms.audioLevel.value = this.audioLevel;
            uniforms.bassLevel.value = this.bassLevel;
            uniforms.midLevel.value = this.midLevel;
            uniforms.highLevel.value = this.highLevel;
            uniforms.intensity.value = this.settings.intensity;

            // Pulsing scale based on bass
            const scale = 1 + this.bassLevel * 0.2 * this.settings.intensity;
            this.fractalMesh.scale.set(scale, scale, scale);
        }

        // Camera movement based on audio
        this.camera.position.z = 3 - this.audioLevel * 0.5 * this.settings.intensity;

        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize visualizer when page loads
window.addEventListener('DOMContentLoaded', () => {
    new FractalAudioVisualizer();
});
