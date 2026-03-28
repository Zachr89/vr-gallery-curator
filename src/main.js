import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';

// State management
let scene, camera, renderer, raycaster, controller1, controller2;
let artworks = [];
let uploadedImages = [];
const MOVE_SPEED = 0.1;
const keys = { w: false, a: false, s: false, d: false, ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false };

// DOM elements
const setupUI = document.getElementById('setup-ui');
const vrContainer = document.getElementById('vr-container');
const vrInfo = document.getElementById('vr-info');
const loadingScreen = document.getElementById('loading-screen');
const loadingText = document.getElementById('loading-text');
const errorMessage = document.getElementById('error-message');
const githubUsername = document.getElementById('github-username');
const fetchFromGithub = document.getElementById('fetch-from-github');
const imageUpload = document.getElementById('image-upload');
const uploadLabel = document.getElementById('upload-label');
const fileList = document.getElementById('file-list');
const createFromUploads = document.getElementById('create-from-uploads');

// File upload handling
imageUpload.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    uploadedImages = files;
    updateFileList();
    createFromUploads.disabled = files.length === 0;
    if (files.length > 0) {
        uploadLabel.classList.add('has-files');
    }
});

function updateFileList() {
    fileList.innerHTML = '';
    uploadedImages.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'file-item';
        item.innerHTML = `
            <span>${file.name}</span>
            <button class="remove-file" data-index="${index}">Remove</button>
        `;
        fileList.appendChild(item);
    });

    document.querySelectorAll('.remove-file').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            uploadedImages.splice(index, 1);
            updateFileList();
            createFromUploads.disabled = uploadedImages.length === 0;
            if (uploadedImages.length === 0) {
                uploadLabel.classList.remove('has-files');
            }
        });
    });
}

// GitHub fetching
fetchFromGithub.addEventListener('click', async () => {
    const username = githubUsername.value.trim();
    if (!username) {
        showError('Please enter a GitHub username');
        return;
    }

    showLoading('Fetching repositories...');
    try {
        const repos = await fetchGitHubRepos(username);
        if (repos.length === 0) {
            showError('No public repositories found for this user');
            hideLoading();
            return;
        }
        
        loadingText.textContent = 'Generating gallery...';
        await initVRGallery(repos, 'github');
    } catch (error) {
        showError(`Failed to fetch repositories: ${error.message}`);
        hideLoading();
    }
});

createFromUploads.addEventListener('click', async () => {
    if (uploadedImages.length === 0) return;
    
    showLoading('Processing images...');
    const artworkData = await processUploadedImages(uploadedImages);
    await initVRGallery(artworkData, 'upload');
});

async function fetchGitHubRepos(username) {
    const response = await fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=20`);
    if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status}`);
    }
    const repos = await response.json();
    
    // Filter and transform repos
    return repos
        .filter(repo => !repo.fork)
        .slice(0, 12) // Limit to 12 projects for gallery layout
        .map(repo => ({
            name: repo.name,
            description: repo.description || 'No description available',
            language: repo.language || 'Unknown',
            stars: repo.stargazers_count,
            url: repo.html_url,
            imageUrl: repo.owner.avatar_url // Use owner avatar as placeholder
        }));
}

async function processUploadedImages(files) {
    return Promise.all(files.map(async (file, index) => {
        const dataUrl = await fileToDataURL(file);
        return {
            name: file.name.replace(/\.[^/.]+$/, ''),
            description: `Image ${index + 1}`,
            language: 'Image',
            stars: 0,
            url: '#',
            imageUrl: dataUrl
        };
    }));
}

function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function initVRGallery(artworkData, source) {
    // Initialize Three.js scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    scene.fog = new THREE.Fog(0x1a1a2e, 10, 50);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 1.6, 5); // Eye level for VR

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    vrContainer.appendChild(renderer.domElement);

    // Add VR button
    const vrButton = VRButton.createButton(renderer);
    vrButton.style.bottom = '80px';
    document.body.appendChild(vrButton);

    raycaster = new THREE.Raycaster();

    // Setup controllers for VR
    controller1 = renderer.xr.getController(0);
    controller2 = renderer.xr.getController(1);
    scene.add(controller1);
    scene.add(controller2);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const spotLight1 = new THREE.SpotLight(0xffffff, 0.8);
    spotLight1.position.set(10, 10, 10);
    spotLight1.castShadow = true;
    scene.add(spotLight1);

    const spotLight2 = new THREE.SpotLight(0xffffff, 0.6);
    spotLight2.position.set(-10, 10, -10);
    scene.add(spotLight2);

    // Create gallery space
    createGalleryWalls();
    createFloor();
    
    // Create artworks
    await createArtworks(artworkData);

    // Show VR view
    setupUI.classList.add('hidden');
    vrContainer.classList.add('active');
    vrInfo.classList.add('active');
    hideLoading();

    // Start render loop
    renderer.setAnimationLoop(animate);

    // Event listeners
    window.addEventListener('resize', onWindowResize);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousemove', onMouseMove);
}

function createGalleryWalls() {
    const wallMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x2d2d44,
        roughness: 0.8,
        metalness: 0.2
    });

    // Back wall
    const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(30, 8, 0.5),
        wallMaterial
    );
    backWall.position.set(0, 4, -10);
    scene.add(backWall);

    // Side walls
    const leftWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 8, 20),
        wallMaterial
    );
    leftWall.position.set(-15, 4, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 8, 20),
        wallMaterial
    );
    rightWall.position.set(15, 4, 0);
    scene.add(rightWall);

    // Ceiling
    const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(30, 0.5, 20),
        wallMaterial
    );
    ceiling.position.set(0, 8, 0);
    scene.add(ceiling);
}

function createFloor() {
    const floorGeometry = new THREE.PlaneGeometry(30, 20);
    const floorMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x16213e,
        roughness: 0.9,
        metalness: 0.1
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    // Add grid pattern
    const gridHelper = new THREE.GridHelper(30, 30, 0x4a5568, 0x2d3748);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);
}

async function createArtworks(artworkData) {
    const cols = 3;
    const rows = Math.ceil(artworkData.length / cols);
    const spacing = 5;
    const startX = -(cols - 1) * spacing / 2;
    const startY = 2.5;
    const zPosition = -9;

    for (let i = 0; i < artworkData.length; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = startX + col * spacing;
        const y = startY - row * 3;

        await createArtworkFrame(artworkData[i], x, y, zPosition);
    }
}

async function createArtworkFrame(data, x, y, z) {
    // Frame
    const frameGeometry = new THREE.BoxGeometry(3.5, 2.5, 0.1);
    const frameMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x3a3a52,
        roughness: 0.3,
        metalness: 0.7
    });
    const frame = new THREE.Mesh(frameGeometry, frameMaterial);
    frame.position.set(x, y, z);
    scene.add(frame);

    // Load artwork image
    const textureLoader = new THREE.TextureLoader();
    try {
        const texture = await textureLoader.loadAsync(data.imageUrl);
        const artworkGeometry = new THREE.PlaneGeometry(3.3, 2.3);
        const artworkMaterial = new THREE.MeshStandardMaterial({ 
            map: texture,
            roughness: 0.5
        });
        const artwork = new THREE.Mesh(artworkGeometry, artworkMaterial);
        artwork.position.set(x, y, z + 0.06);
        scene.add(artwork);
        
        artworks.push({ mesh: artwork, data: data });
    } catch (error) {
        console.error('Failed to load texture:', error);
        // Fallback: colored plane
        const fallbackGeometry = new THREE.PlaneGeometry(3.3, 2.3);
        const fallbackMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x667eea
        });
        const fallback = new THREE.Mesh(fallbackGeometry, fallbackMaterial);
        fallback.position.set(x, y, z + 0.06);
        scene.add(fallback);
    }

    // Plaque with text
    createTextPlaque(data, x, y - 1.5, z + 0.1);
}

function createTextPlaque(data, x, y, z) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 256;

    // Background
    context.fillStyle = '#1a1a2e';
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Title
    context.fillStyle = '#ffffff';
    context.font = 'bold 36px Arial';
    context.textAlign = 'center';
    const title = data.name.length > 20 ? data.name.substring(0, 20) + '...' : data.name;
    context.fillText(title, 256, 60);

    // Description
    context.fillStyle = '#cccccc';
    context.font = '24px Arial';
    const desc = data.description.length > 40 ? data.description.substring(0, 40) + '...' : data.description;
    context.fillText(desc, 256, 110);

    // Metadata
    context.fillStyle = '#999999';
    context.font = '20px Arial';
    context.fillText(`${data.language} • ⭐ ${data.stars}`, 256, 160);

    const texture = new THREE.CanvasTexture(canvas);
    const plaqueMaterial = new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.7
    });
    const plaqueGeometry = new THREE.PlaneGeometry(2, 1);
    const plaque = new THREE.Mesh(plaqueGeometry, plaqueMaterial);
    plaque.position.set(x, y, z);
    scene.add(plaque);

    // Plaque frame
    const plaqueFrameGeometry = new THREE.BoxGeometry(2.1, 1.1, 0.05);
    const plaqueFrameMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x3a3a52,
        roughness: 0.3,
        metalness: 0.7
    });
    const plaqueFrame = new THREE.Mesh(plaqueFrameGeometry, plaqueFrameMaterial);
    plaqueFrame.position.set(x, y, z - 0.03);
    scene.add(plaqueFrame);
}

function animate() {
    handleMovement();
    renderer.render(scene, camera);
}

function handleMovement() {
    const moveVector = new THREE.Vector3();
    
    if (keys.w || keys.ArrowUp) moveVector.z -= MOVE_SPEED;
    if (keys.s || keys.ArrowDown) moveVector.z += MOVE_SPEED;
    if (keys.a || keys.ArrowLeft) moveVector.x -= MOVE_SPEED;
    if (keys.d || keys.ArrowRight) moveVector.x += MOVE_SPEED;

    // Apply movement relative to camera direction
    moveVector.applyQuaternion(camera.quaternion);
    moveVector.y = 0; // Keep on ground plane
    
    camera.position.add(moveVector);

    // Boundary constraints
    camera.position.x = Math.max(-14, Math.min(14, camera.position.x));
    camera.position.z = Math.max(-9, Math.min(9, camera.position.z));
}

function onKeyDown(event) {
    if (event.key in keys) keys[event.key] = true;
}

function onKeyUp(event) {
    if (event.key in keys) keys[event.key] = false;
}

let mouseX = 0, mouseY = 0;
function onMouseMove(event) {
    if (document.pointerLockElement === renderer.domElement) {
        mouseX += event.movementX * 0.002;
        mouseY += event.movementY * 0.002;
        mouseY = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, mouseY));
        
        camera.rotation.order = 'YXZ';
        camera.rotation.y = -mouseX;
        camera.rotation.x = -mouseY;
    }
}

// Click to lock pointer for mouse look
document.addEventListener('click', () => {
    if (vrContainer.classList.contains('active') && !document.pointerLockElement) {
        renderer.domElement.requestPointerLock();
    }
});

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function showLoading(text) {
    loadingText.textContent = text;
    loadingScreen.classList.remove('hidden');
}

function hideLoading() {
    loadingScreen.classList.add('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('active');
    setTimeout(() => {
        errorMessage.classList.remove('active');
    }, 5000);
}
