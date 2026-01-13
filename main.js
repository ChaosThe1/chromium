// Main entry point - ties everything together

let simulator;
let renderer;
let lastTime = 0;
let isRunning = true;

function init() {
    const canvas = document.getElementById('canvas');
    const seedInput = document.getElementById('seedInput');

    // Initialize simulator
    const seed = seedInput.value ? parseInt(seedInput.value) : null;
    simulator = new VertexTetherSimulator({ seed: seed });

    // Initialize renderer
    renderer = new Renderer(canvas, simulator.camera);

    // Setup UI controls
    setupControls();

    // Start animation loop
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);

    console.log('Vertex Tether Simulator initialized!');
    console.log('Seed:', simulator.seed || 'random');
}

function gameLoop(currentTime) {
    const dt = Math.min((currentTime - lastTime) / 1000, 0.1); // Cap at 100ms
    lastTime = currentTime;

    // Update
    simulator.update(dt);

    // Render
    simulator.render(renderer);

    // Update stats UI
    updateStatsUI();

    // Continue loop
    if (isRunning) {
        requestAnimationFrame(gameLoop);
    }
}

function setupControls() {
    // Restart button
    document.getElementById('restartBtn').addEventListener('click', () => {
        const seedInput = document.getElementById('seedInput');
        const seed = seedInput.value ? parseInt(seedInput.value) : null;
        simulator.restart(seed);
        console.log('Restarted with seed:', seed || 'random');
    });

    // Pause button
    const pauseBtn = document.getElementById('pauseBtn');
    pauseBtn.addEventListener('click', () => {
        simulator.togglePause();
        pauseBtn.textContent = simulator.isPaused ? 'Resume' : 'Pause';
    });

    // Spring stiffness slider
    const springKSlider = document.getElementById('springK');
    const springKValue = document.getElementById('springVal');
    springKSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        springKValue.textContent = value;
        simulator.updatePhysicsParams({ springK: value });
    });

    // Entity mass slider
    const massSlider = document.getElementById('entityMass');
    const massValue = document.getElementById('massVal');
    massSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        massValue.textContent = value.toFixed(1);
        simulator.updatePhysicsParams({ mass: value });
    });

    // Release factor slider
    const releaseSlider = document.getElementById('releaseFactor');
    const releaseValue = document.getElementById('releaseVal');
    releaseSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        releaseValue.textContent = value.toFixed(2);
        simulator.updatePhysicsParams({ releaseFactor: value });
    });

    // Time scale slider
    const timeScaleSlider = document.getElementById('timeScale');
    const timeScaleValue = document.getElementById('timeScaleVal');
    timeScaleSlider.addEventListener('input', (e) => {
        const value = parseFloat(e.target.value);
        timeScaleValue.textContent = value.toFixed(1);
        simulator.vfxManager.targetTimeScale = value;
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        switch(e.key) {
            case ' ':
                simulator.togglePause();
                pauseBtn.textContent = simulator.isPaused ? 'Resume' : 'Pause';
                e.preventDefault();
                break;
            case 'r':
            case 'R':
                const seedInput = document.getElementById('seedInput');
                const seed = seedInput.value ? parseInt(seedInput.value) : null;
                simulator.restart(seed);
                break;
        }
    });
}

function updateStatsUI() {
    const stats = simulator.getStats();

    document.getElementById('fps').textContent = stats.fps;
    document.getElementById('particles').textContent = stats.particles;
    document.getElementById('lod').textContent = stats.lod.replace('TIER_', '');
    document.getElementById('simTime').textContent = stats.time;
}

// Initialize when page loads
window.addEventListener('load', init);

// Handle window resize
window.addEventListener('resize', () => {
    const container = document.getElementById('container');
    const windowRatio = window.innerHeight / window.innerWidth;

    if (windowRatio > 1.77) { // Taller than 9:16
        const scale = (window.innerWidth * 0.9) / 1080;
        container.style.transform = `scale(${scale})`;
    } else {
        const scale = (window.innerHeight * 0.9) / 1920;
        container.style.transform = `scale(${scale})`;
    }
});
