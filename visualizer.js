// Matrix 3D Audio Visualizer
// Uses Three.js for 3D rendering and Web Audio API for audio analysis

class MatrixVisualizer {
    constructor() {
        // Three.js components
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.columns = [];
        this.particles = [];

        // Audio components
        this.audioContext = null;
        this.analyser = null;
        this.source = null;
        this.audioElement = null;
        this.gainNode = null;
        this.dataArray = null;
        this.frequencyData = null;

        // State
        this.isPlaying = false;
        this.hasAudio = false;
        this.animationId = null;

        // Matrix grid configuration
        this.gridSize = 32;
        this.columnHeight = 15;
        this.spacing = 0.8;

        // Matrix characters
        this.matrixChars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

        this.init();
    }

    init() {
        this.initThreeJS();
        this.initAudio();
        this.initUI();
        this.createMatrixGrid();
        this.createBackgroundParticles();
        this.animate();
    }

    initThreeJS() {
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000);
        this.scene.fog = new THREE.FogExp2(0x000000, 0.02);

        // Camera setup
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 20, 30);
        this.camera.lookAt(0, 0, 0);

        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        document.getElementById('canvas-container').appendChild(this.renderer.domElement);

        // Handle window resize
        window.addEventListener('resize', () => this.onWindowResize());

        // Mouse interaction for camera rotation
        this.mouse = { x: 0, y: 0 };
        this.targetRotation = { x: 0, y: 0 };
        document.addEventListener('mousemove', (e) => {
            this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
        });
    }

    initAudio() {
        // Create audio context (will be resumed on user interaction)
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // Create analyser node
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.8;

        // Create gain node for volume control
        this.gainNode = this.audioContext.createGain();
        this.gainNode.connect(this.audioContext.destination);
        this.analyser.connect(this.gainNode);

        // Create data arrays
        const bufferLength = this.analyser.frequencyBinCount;
        this.dataArray = new Uint8Array(bufferLength);
        this.frequencyData = new Uint8Array(bufferLength);
    }

    initUI() {
        const dropZone = document.getElementById('drop-zone');
        const fileInput = document.getElementById('file-input');
        const playBtn = document.getElementById('play-btn');
        const stopBtn = document.getElementById('stop-btn');
        const volumeSlider = document.getElementById('volume');
        const toggleUI = document.getElementById('toggle-ui');
        const uiContainer = document.getElementById('ui-container');

        // Drop zone events
        dropZone.addEventListener('click', () => fileInput.click());

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('active');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('active');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('active');
            const file = e.dataTransfer.files[0];
            if (file) this.loadAudioFile(file);
        });

        // File input
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.loadAudioFile(file);
        });

        // Play/Pause button
        playBtn.addEventListener('click', () => this.togglePlayPause());

        // Stop button
        stopBtn.addEventListener('click', () => this.stop());

        // Volume control
        volumeSlider.addEventListener('input', (e) => {
            if (this.gainNode) {
                this.gainNode.gain.value = e.target.value;
            }
        });

        // Toggle UI visibility
        toggleUI.addEventListener('click', () => this.toggleUIVisibility());

        // Keyboard shortcut for hiding UI
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'h') {
                this.toggleUIVisibility();
            }
            if (e.key === ' ' && this.hasAudio) {
                e.preventDefault();
                this.togglePlayPause();
            }
        });
    }

    toggleUIVisibility() {
        const uiContainer = document.getElementById('ui-container');
        const toggleBtn = document.getElementById('toggle-ui');

        uiContainer.classList.toggle('hidden');

        if (uiContainer.classList.contains('hidden')) {
            toggleBtn.textContent = 'Show UI [H]';
        } else {
            toggleBtn.textContent = 'Hide UI [H]';
        }
    }

    createMatrixGrid() {
        const geometry = new THREE.BoxGeometry(0.3, 1, 0.3);

        // Create columns in a grid pattern
        const halfGrid = this.gridSize / 2;

        for (let x = -halfGrid; x < halfGrid; x++) {
            for (let z = -halfGrid; z < halfGrid; z++) {
                const column = this.createColumn(x * this.spacing, z * this.spacing);
                this.columns.push(column);
            }
        }
    }

    createColumn(x, z) {
        const segments = [];
        const numSegments = 20;

        for (let i = 0; i < numSegments; i++) {
            const geometry = new THREE.BoxGeometry(0.25, 0.4, 0.25);

            // Create material with varying green shades
            const intensity = Math.random();
            const material = new THREE.MeshBasicMaterial({
                color: new THREE.Color(0, 0.3 + intensity * 0.7, 0),
                transparent: true,
                opacity: 0.8
            });

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(x, i * 0.5, z);
            mesh.userData = {
                baseY: i * 0.5,
                randomOffset: Math.random() * Math.PI * 2,
                speed: 0.5 + Math.random() * 1.5
            };

            this.scene.add(mesh);
            segments.push(mesh);
        }

        return {
            x: x,
            z: z,
            segments: segments,
            randomOffset: Math.random() * Math.PI * 2,
            frequencyBand: Math.floor(Math.random() * 64)
        };
    }

    createBackgroundParticles() {
        const particleCount = 2000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            positions[i3] = (Math.random() - 0.5) * 100;
            positions[i3 + 1] = Math.random() * 50;
            positions[i3 + 2] = (Math.random() - 0.5) * 100;

            // Green color with random intensity
            const intensity = 0.3 + Math.random() * 0.7;
            colors[i3] = 0;
            colors[i3 + 1] = intensity;
            colors[i3 + 2] = 0;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending
        });

        this.particleSystem = new THREE.Points(geometry, material);
        this.scene.add(this.particleSystem);
    }

    loadAudioFile(file) {
        // Resume audio context if suspended
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        // Clean up previous audio
        if (this.audioElement) {
            this.audioElement.pause();
            this.audioElement.src = '';
        }
        if (this.source) {
            this.source.disconnect();
        }

        // Create new audio element
        this.audioElement = new Audio();
        this.audioElement.src = URL.createObjectURL(file);

        // Create source and connect to analyser
        this.source = this.audioContext.createMediaElementSource(this.audioElement);
        this.source.connect(this.analyser);

        // Set initial volume
        const volumeSlider = document.getElementById('volume');
        this.gainNode.gain.value = volumeSlider.value;

        // Update UI
        this.hasAudio = true;
        document.getElementById('drop-zone').classList.add('has-audio');
        document.getElementById('controls').style.display = 'flex';
        document.getElementById('info').style.display = 'block';
        document.getElementById('track-name').textContent = file.name;

        // Update time display
        this.audioElement.addEventListener('timeupdate', () => this.updateTimeDisplay());
        this.audioElement.addEventListener('ended', () => {
            this.isPlaying = false;
            document.getElementById('play-btn').textContent = 'Play';
        });

        // Auto-play
        this.play();
    }

    updateTimeDisplay() {
        if (!this.audioElement) return;

        const current = this.formatTime(this.audioElement.currentTime);
        const duration = this.formatTime(this.audioElement.duration || 0);
        document.getElementById('time-display').textContent = `${current} / ${duration}`;
    }

    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    togglePlayPause() {
        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    }

    play() {
        if (!this.audioElement) return;

        // Resume audio context if needed
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        this.audioElement.play();
        this.isPlaying = true;
        document.getElementById('play-btn').textContent = 'Pause';
    }

    pause() {
        if (!this.audioElement) return;

        this.audioElement.pause();
        this.isPlaying = false;
        document.getElementById('play-btn').textContent = 'Play';
    }

    stop() {
        if (!this.audioElement) return;

        this.audioElement.pause();
        this.audioElement.currentTime = 0;
        this.isPlaying = false;
        document.getElementById('play-btn').textContent = 'Play';
    }

    getAudioData() {
        if (!this.analyser) return null;

        this.analyser.getByteFrequencyData(this.frequencyData);

        // Calculate average levels for different frequency bands
        const bass = this.getAverageFrequency(0, 10);
        const mid = this.getAverageFrequency(10, 40);
        const treble = this.getAverageFrequency(40, 80);
        const overall = this.getAverageFrequency(0, 80);

        return { bass, mid, treble, overall, raw: this.frequencyData };
    }

    getAverageFrequency(start, end) {
        let sum = 0;
        for (let i = start; i < end && i < this.frequencyData.length; i++) {
            sum += this.frequencyData[i];
        }
        return sum / (end - start);
    }

    updateVisualization(audioData) {
        const time = Date.now() * 0.001;

        // Update each column based on audio data
        this.columns.forEach((column, index) => {
            const frequencyValue = audioData ? audioData.raw[column.frequencyBand] / 255 : 0;

            column.segments.forEach((segment, segIndex) => {
                // Calculate target height based on audio
                const baseHeight = segIndex * 0.5;
                const audioInfluence = frequencyValue * 8;
                const waveOffset = Math.sin(time * segment.userData.speed + column.randomOffset + segIndex * 0.2) * 0.5;

                // Only show segments that are within the audio-driven height
                const maxHeight = audioInfluence + 2 + waveOffset;
                const visible = baseHeight < maxHeight;

                segment.visible = visible;

                if (visible) {
                    // Update opacity based on position
                    const opacity = 1 - (baseHeight / maxHeight) * 0.7;
                    segment.material.opacity = opacity * (0.5 + frequencyValue * 0.5);

                    // Color variation based on frequency
                    const hue = frequencyValue * 0.3;
                    segment.material.color.setHSL(0.33 - hue * 0.1, 1, 0.3 + frequencyValue * 0.4);

                    // Slight scale pulse
                    const scale = 1 + frequencyValue * 0.3;
                    segment.scale.set(scale, 1 + frequencyValue * 0.5, scale);
                }
            });
        });

        // Update particles
        if (this.particleSystem && audioData) {
            const positions = this.particleSystem.geometry.attributes.position.array;
            const colors = this.particleSystem.geometry.attributes.color.array;

            for (let i = 0; i < positions.length; i += 3) {
                // Move particles down (falling effect)
                positions[i + 1] -= 0.05 + audioData.overall / 255 * 0.2;

                // Reset particles that fall below
                if (positions[i + 1] < -5) {
                    positions[i + 1] = 50;
                    positions[i] = (Math.random() - 0.5) * 100;
                    positions[i + 2] = (Math.random() - 0.5) * 100;
                }

                // Update color intensity based on audio
                const intensity = 0.3 + (audioData.overall / 255) * 0.7;
                colors[i + 1] = intensity;
            }

            this.particleSystem.geometry.attributes.position.needsUpdate = true;
            this.particleSystem.geometry.attributes.color.needsUpdate = true;

            // Rotate particle system slightly
            this.particleSystem.rotation.y += 0.001;
        }
    }

    updateCamera() {
        // Smooth camera movement based on mouse
        this.targetRotation.x = this.mouse.y * 0.3;
        this.targetRotation.y = this.mouse.x * 0.5;

        const time = Date.now() * 0.0005;

        // Orbital camera movement
        const radius = 35;
        const baseX = Math.sin(time * 0.3) * radius * 0.3;
        const baseZ = Math.cos(time * 0.3) * radius;

        this.camera.position.x += (baseX + this.targetRotation.y * 10 - this.camera.position.x) * 0.02;
        this.camera.position.z += (baseZ - this.camera.position.z) * 0.02;
        this.camera.position.y += (20 + this.targetRotation.x * 10 - this.camera.position.y) * 0.02;

        this.camera.lookAt(0, 5, 0);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());

        // Get audio data
        const audioData = this.getAudioData();

        // Update visualization
        this.updateVisualization(audioData);

        // Update camera
        this.updateCamera();

        // Render
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize the visualizer when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new MatrixVisualizer();
});
