import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080d18);
scene.fog = new THREE.Fog(0x080d18, 18, 48);

const camera = new THREE.PerspectiveCamera(
  62, window.innerWidth / window.innerHeight, 0.1, 100
);
camera.position.set(0, 5.2, 13);
camera.lookAt(0, 2.2, -7);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const hud = document.createElement('section');
hud.className = 'hud';
hud.innerHTML = `
  <h1>PROJECT ZERO</h1>
  <div id="score">SCORE: 0</div>
  <p>ALPHA 0.2 · MOVEMENT UPDATE</p>
`;
app.appendChild(hud);

const status = document.createElement('div');
status.className = 'status';
status.textContent = 'ARENA ONLINE · LOCAL DEMO';
app.appendChild(status);

const help = document.createElement('div');
help.className = 'help';
help.textContent = 'Move with WASD / arrow keys · Tap or click blue targets';
app.appendChild(help);

// Lighting
scene.add(new THREE.HemisphereLight(0x9ccaff, 0x18202b, 1.8));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(-5, 12, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

// Arena floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 48),
  new THREE.MeshStandardMaterial({
    color: 0x202d3b,
    roughness: 0.82,
    metalness: 0.18
  })
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -8;
floor.receiveShadow = true;
scene.add(floor);

// Grid lines
const grid = new THREE.GridHelper(36, 36, 0x167da0, 0x2a4053);
grid.position.set(0, 0.025, -8);
scene.add(grid);

// Arena boundary walls and columns
const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0x34475a, metalness: 0.48, roughness: 0.58
});

function addBox(w, h, d, x, y, z, material = wallMaterial) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

addBox(1, 6, 38, -18, 3, -8);
addBox(1, 6, 38, 18, 3, -8);
addBox(36, 6, 1, 0, 3, -27);

for (const x of [-12, 12]) {
  for (const z of [-4, -13, -22]) {
    addBox(1.5, 5.5, 1.5, x, 2.75, z);
  }
}

// Decorative light strips
const stripMaterial = new THREE.MeshBasicMaterial({ color: 0x1bbde8 });
for (const x of [-17.45, 17.45]) {
  for (const z of [-4, -12, -20]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 3.8, 0.08), stripMaterial
    );
    strip.position.set(x, 3, z);
    scene.add(strip);
  }
}

// Player drone marker
const player = new THREE.Group();
player.position.set(0, 0, 8);

const playerCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.42, 24, 18),
  new THREE.MeshStandardMaterial({
    color: 0x8affc1,
    emissive: 0x087b50,
    emissiveIntensity: 1.5,
    metalness: 0.35,
    roughness: 0.25
  })
);
playerCore.position.y = 0.55;
player.add(playerCore);

const playerRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.72, 0.045, 8, 40),
  new THREE.MeshBasicMaterial({ color: 0x6affb5 })
);
playerRing.rotation.x = Math.PI / 2;
playerRing.position.y = 0.12;
player.add(playerRing);
scene.add(player);

// Keyboard and mobile movement input
const keys = new Set();
const directions = { up: false, down: false, left: false, right: false };

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});

window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  Object.keys(directions).forEach((key) => directions[key] = false);
});

const controls = document.createElement('div');
controls.className = 'move-controls';
controls.innerHTML = `
  <button class="move-btn up" data-dir="up" aria-label="Move forward">▲</button>
  <button class="move-btn left" data-dir="left" aria-label="Move left">◀</button>
  <button class="move-btn down" data-dir="down" aria-label="Move backward">▼</button>
  <button class="move-btn right" data-dir="right" aria-label="Move right">▶</button>
`;
app.appendChild(controls);

controls.querySelectorAll('.move-btn').forEach((button) => {
  const dir = button.dataset.dir;
  const press = (event) => {
    event.preventDefault();
    directions[dir] = true;
    button.classList.add('pressed');
    button.setPointerCapture?.(event.pointerId);
  };
  const release = (event) => {
    event.preventDefault();
    directions[dir] = false;
    button.classList.remove('pressed');
  };
  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

// Interactive floating targets (abstract game objects)
const targets = [];
const targetGeometry = new THREE.IcosahedronGeometry(0.62, 1);

function spawnTarget(x, y, z) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x42d7ff,
    emissive: 0x087dbb,
    emissiveIntensity: 1.9,
    metalness: 0.35,
    roughness: 0.22
  });

  const target = new THREE.Mesh(targetGeometry, material);
  target.position.set(x, y, z);
  target.castShadow = true;
  target.userData.baseY = y;
  target.userData.phase = Math.random() * Math.PI * 2;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.035, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x39d5ff })
  );
  ring.rotation.x = Math.PI / 2.5;
  target.add(ring);

  scene.add(target);
  targets.push(target);
}

[
  [-6, 2.2, -7], [0, 3.1, -10], [6, 2.3, -7],
  [-5, 4.2, -17], [5, 4.1, -17], [0, 2.1, -22]
].forEach(([x, y, z]) => spawnTarget(x, y, z));

let score = 0;
const scoreElement = hud.querySelector('#score');
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(targets, false);

  if (!hits.length) return;

  const target = hits[0].object;
  scene.remove(target);
  target.geometry.dispose();
  target.material.dispose();

  const index = targets.indexOf(target);
  if (index !== -1) targets.splice(index, 1);

  score += 10;
  scoreElement.textContent = `SCORE: ${score}`;

  spawnTarget(
    (Math.random() - 0.5) * 12,
    1.8 + Math.random() * 2.8,
    -5 - Math.random() * 18
  );
});

// Animation loop
const clock = new THREE.Clock();
const moveSpeed = 7;

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  let moveX = 0;
  let moveZ = 0;

  if (keys.has('a') || keys.has('arrowleft') || directions.left) moveX -= 1;
  if (keys.has('d') || keys.has('arrowright') || directions.right) moveX += 1;
  if (keys.has('w') || keys.has('arrowup') || directions.up) moveZ -= 1;
  if (keys.has('s') || keys.has('arrowdown') || directions.down) moveZ += 1;

  const length = Math.hypot(moveX, moveZ);
  if (length > 0) {
    moveX /= length;
    moveZ /= length;
    player.position.x += moveX * moveSpeed * delta;
    player.position.z += moveZ * moveSpeed * delta;
  }

  player.position.x = THREE.MathUtils.clamp(player.position.x, -15.5, 15.5);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -24, 11);

  playerCore.position.y = 0.55 + Math.sin(elapsed * 3) * 0.08;
  playerRing.rotation.z += delta * 0.8;

  // Camera follows the player while keeping the arena targets in view.
  const desiredCamera = new THREE.Vector3(
    player.position.x,
    5.2,
    player.position.z + 5
  );
  camera.position.lerp(desiredCamera, 1 - Math.exp(-4 * delta));
  camera.lookAt(
    player.position.x * 0.35,
    2.2,
    player.position.z - 9
  );

  for (const target of targets) {
    target.position.y =
      target.userData.baseY +
      Math.sin(elapsed * 1.5 + target.userData.phase) * 0.22;
    target.rotation.y += 0.006;
  }

  renderer.render(scene, camera);
}
animate();

// Responsive resizing
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
});
