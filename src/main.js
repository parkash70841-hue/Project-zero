import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080d18);
scene.fog = new THREE.Fog(0x080d18, 18, 48);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5.2, 13);
camera.lookAt(0, 2.2, -7);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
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
  <div class="stats">
    <span id="score">SCORE: 0</span>
    <span id="timer">TIME: 60</span>
    <span id="combo">COMBO: x0</span>
  </div>
  <p>ALPHA 0.4 · ROUND UPDATE</p>
`;
app.appendChild(hud);

const status = document.createElement('div');
status.className = 'status';
status.textContent = 'ARENA ONLINE · ROUND READY';
app.appendChild(status);

const help = document.createElement('div');
help.className = 'help';
help.textContent = 'Move with WASD / arrows · Tap blue targets';
app.appendChild(help);

const overlay = document.createElement('div');
overlay.className = 'round-overlay';
overlay.innerHTML = `
  <div class="round-card">
    <p class="eyebrow">PROJECT ZERO</p>
    <h2 id="overlay-title">READY?</h2>
    <p id="overlay-copy">Hit as many floating energy targets as you can in 60 seconds.</p>
    <div id="round-result" class="round-result"></div>
    <button id="round-button" type="button">START ROUND</button>
  </div>
`;
app.appendChild(overlay);
const overlayTitle = overlay.querySelector('#overlay-title');
const overlayCopy = overlay.querySelector('#overlay-copy');
const resultElement = overlay.querySelector('#round-result');
const roundButton = overlay.querySelector('#round-button');

// Lighting and arena
scene.add(new THREE.HemisphereLight(0x9ccaff, 0x18202b, 1.8));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(-5, 12, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(36, 48),
  new THREE.MeshStandardMaterial({ color: 0x202d3b, roughness: 0.82, metalness: 0.18 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -8;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(36, 36, 0x167da0, 0x2a4053);
grid.position.set(0, 0.025, -8);
scene.add(grid);

const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x34475a, metalness: 0.48, roughness: 0.58 });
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
  for (const z of [-4, -13, -22]) addBox(1.5, 5.5, 1.5, x, 2.75, z);
}
const stripMaterial = new THREE.MeshBasicMaterial({ color: 0x1bbde8 });
for (const x of [-17.45, 17.45]) {
  for (const z of [-4, -12, -20]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.8, 0.08), stripMaterial);
    strip.position.set(x, 3, z);
    scene.add(strip);
  }
}

// Player drone
const player = new THREE.Group();
player.position.set(0, 0, 8);
const playerCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.42, 24, 18),
  new THREE.MeshStandardMaterial({
    color: 0x8affc1, emissive: 0x087b50, emissiveIntensity: 1.5,
    metalness: 0.35, roughness: 0.25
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

// Keyboard and mobile movement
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

// Targets
const targets = [];
const targetGeometry = new THREE.IcosahedronGeometry(0.62, 1);
const targetPositions = [
  [-6, 2.2, -7], [0, 3.1, -10], [6, 2.3, -7],
  [-5, 4.2, -17], [5, 4.1, -17], [0, 2.1, -22]
];
function spawnTarget(x, y, z) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x42d7ff, emissive: 0x087dbb, emissiveIntensity: 1.9,
    metalness: 0.35, roughness: 0.22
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
function clearTargets() {
  while (targets.length) {
    const target = targets.pop();
    scene.remove(target);
    target.material.dispose();
    target.children[0]?.geometry.dispose();
    target.children[0]?.material.dispose();
  }
}
function fillTargets() {
  clearTargets();
  targetPositions.forEach(([x, y, z]) => spawnTarget(x, y, z));
}
fillTargets();

// Round state
const ROUND_LENGTH = 60;
let score = 0;
let hits = 0;
let combo = 0;
let timeLeft = ROUND_LENGTH;
let roundActive = false;
let comboWindow = 0;
let bestScore = 0;
try { bestScore = Number(localStorage.getItem('projectZeroBest') || 0); } catch {}
const scoreElement = hud.querySelector('#score');
const timerElement = hud.querySelector('#timer');
const comboElement = hud.querySelector('#combo');
function updateHud() {
  scoreElement.textContent = `SCORE: ${score}`;
  timerElement.textContent = `TIME: ${Math.ceil(timeLeft)}`;
  comboElement.textContent = `COMBO: x${combo}`;
}
function startRound() {
  score = 0;
  hits = 0;
  combo = 0;
  comboWindow = 0;
  timeLeft = ROUND_LENGTH;
  roundActive = true;
  fillTargets();
  updateHud();
  status.textContent = 'ROUND ACTIVE · GO!';
  overlay.classList.add('hidden');
}
function endRound() {
  roundActive = false;
  keys.clear();
  Object.keys(directions).forEach((key) => directions[key] = false);
  bestScore = Math.max(bestScore, score);
  try { localStorage.setItem('projectZeroBest', String(bestScore)); } catch {}
  overlayTitle.textContent = 'ROUND COMPLETE';
  overlayCopy.textContent = `You hit ${hits} energy targets.`;
  resultElement.innerHTML = `<span>FINAL SCORE <strong>${score}</strong></span><span>BEST SCORE <strong>${bestScore}</strong></span>`;
  roundButton.textContent = 'PLAY AGAIN';
  status.textContent = 'ROUND COMPLETE · NICE RUN';
  overlay.classList.remove('hidden');
}
roundButton.addEventListener('click', startRound);
updateHud();

// Target selection and scoring
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!roundActive) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const intersections = raycaster.intersectObjects(targets, false);
  if (!intersections.length) return;
  const target = intersections[0].object;
  const index = targets.indexOf(target);
  if (index !== -1) targets.splice(index, 1);
  scene.remove(target);
  target.material.dispose();
  target.children[0]?.geometry.dispose();
  target.children[0]?.material.dispose();

  hits += 1;
  combo = comboWindow > 0 ? combo + 1 : 1;
  comboWindow = 2.4;
  const multiplier = Math.min(combo, 5);
  score += 10 * multiplier;
  updateHud();

  const x = (Math.random() - 0.5) * 13;
  const y = 1.8 + Math.random() * 2.8;
  const z = -5 - Math.random() * 18;
  spawnTarget(x, y, z);
});

// Animation
const clock = new THREE.Clock();
const moveSpeed = 7;
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (roundActive) {
    timeLeft = Math.max(0, timeLeft - delta);
    comboWindow = Math.max(0, comboWindow - delta);
    if (comboWindow === 0 && combo !== 0) {
      combo = 0;
      updateHud();
    }
    timerElement.textContent = `TIME: ${Math.ceil(timeLeft)}`;
    if (timeLeft <= 0) endRound();
  }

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

  const desiredCamera = new THREE.Vector3(player.position.x, 5.2, player.position.z + 5);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-4 * delta));
  camera.lookAt(player.position.x * 0.35, 2.2, player.position.z - 9);

  for (const target of targets) {
    target.position.y = target.userData.baseY + Math.sin(elapsed * 1.5 + target.userData.phase) * 0.22;
    target.rotation.y += 0.006;
  }
  renderer.render(scene, camera);
}
animate();

function resizeGame() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
}
window.addEventListener('resize', resizeGame);
window.addEventListener('orientationchange', () => setTimeout(resizeGame, 150));
