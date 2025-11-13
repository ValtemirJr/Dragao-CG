import * as THREE from 'three';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

let settings = {
  ambientLightIntensity: 1.0,
  shadowingLightIntensity: 10,
  showSkeleton: false,
  currentLight: 'PointLight',
};

let scene, camera, renderer, controls;
let ambient;
let directionalLight = new THREE.DirectionalLight(0xffffff, settings.shadowingLightIntensity);
directionalLight.position.set(0, 5, 0);
directionalLight.castShadow = true;
let pointLight = new THREE.PointLight(0xffffff, settings.shadowingLightIntensity, 100);
pointLight.position.set(0, 5, 0);
pointLight.castShadow = true;
let spotLight = new THREE.SpotLight(0xffffff, settings.shadowingLightIntensity);
spotLight.position.set(3, 5, 2);
spotLight.angle = Math.PI / 6;
spotLight.penumbra = 0.3;
spotLight.decay = 2;
spotLight.distance = 20;
spotLight.castShadow = true;
let pointLightHelper = new THREE.PointLightHelper(pointLight);
let directionalLightHelper = new THREE.DirectionalLightHelper(directionalLight);
let spotLightHelper = new THREE.SpotLightHelper(spotLight);
let Dragon;
let mixer, animationActions = [], activeAnimation, loadFinished = false;
const clock = new THREE.Clock();

export function init() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(4, 4, 6);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  document.body.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);

  loadFbxTexture();

  ambient = new THREE.AmbientLight(0x404040, settings.ambientLightIntensity);
  scene.add(ambient);

  addShadowingLight(settings.currentLight);

  let textLoader = new THREE.TextureLoader();
  let textGround = textLoader.load('assets/fbx/grasslight-big.jpg');
  textGround.wrapS = textGround.wrapT = THREE.RepeatWrapping;
  textGround.repeat.set(100, 100);
  textGround.anisotropy = 16;
  textGround.encoding = THREE.sRGBEncoding;

  let materialGround = new THREE.MeshStandardMaterial({
    map: textGround,
    roughness: 1,
    metalness: 0,
  });

  let ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), materialGround);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;

  scene.add(ground);

  window.addEventListener('resize', onWindowResize);

  createGui();
  animate();
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  if (loadFinished) mixer.update(delta);
  renderer.render(scene, camera);
}

function addShadowingLight(lightType) {
  scene.remove(directionalLight, directionalLightHelper);
  scene.remove(pointLight, pointLightHelper);
  scene.remove(spotLight, spotLightHelper);

  if (lightType === 'DirectionalLight') {
    scene.add(directionalLight);
    scene.add(directionalLightHelper);
  } else if (lightType === 'PointLight') {
    scene.add(pointLight);
    scene.add(pointLightHelper);
  } else if (lightType === 'SpotLight') {
    scene.add(spotLight);
    scene.add(spotLightHelper);
    const target = new THREE.Object3D();
    target.position.set(0, 0, 0);
    scene.add(target);
    spotLight.target = target;
  }

  scene.add(new THREE.AxesHelper(2));
}

function updateLightIntensity(value) {
  settings.shadowingLightIntensity += value;
  directionalLight.intensity = settings.shadowingLightIntensity;
  pointLight.intensity = settings.shadowingLightIntensity;
  spotLight.intensity = settings.shadowingLightIntensity;
}

function createGui() {
  const gui = new GUI();
  let iluminacao = gui.addFolder('Iluminação');

  let iluminacaoOpts = ['PointLight', 'DirectionalLight', 'SpotLight'];
  iluminacao.add(settings, 'currentLight')
    .options(iluminacaoOpts)
    .name('Tipo de Luz')
    .onChange(addShadowingLight);

  iluminacao.add(settings, 'shadowingLightIntensity')
    .listen()
    .min(0)
    .max(70)
    .name('Intensidade da Luz')
    .onChange((value) => {
      updateLightIntensity(settings.shadowingLightIntensity - value);
    });

  iluminacao.add(settings, 'ambientLightIntensity')
    .min(0)
    .max(30)
    .name('Luz Ambiente')
    .onChange((value) => {
      ambient.intensity = value;
    });
}

function loadFbxTexture() {
  const fbxLoader = new FBXLoader();
  const textLoader = new THREE.TextureLoader();

  fbxLoader.load(
    "assets/fbx/Dragon3.fbx",
    function (dragon) {
      dragon.traverse(function (child) {
        if (child instanceof THREE.Mesh) {
          const texture = textLoader.load("assets/fbx/Dragon_ground_color.jpg");
          child.material = new THREE.MeshStandardMaterial({ map: texture });
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      dragon.scale.setScalar(0.0005);
      Dragon = dragon;
      scene.add(dragon);

      mixer = new THREE.AnimationMixer(dragon);
      for (let i = 0; i < dragon.animations.length; i++) {
        animationActions.push(mixer.clipAction(dragon.animations[i]));
      }

      activeAnimation = animationActions[0];
      activeAnimation.play();
      loadFinished = true;

      if (settings.showSkeleton) {
        const skeleton = new THREE.SkeletonHelper(dragon);
        skeleton.material.linewidth = 2;
        skeleton.material.color = new THREE.Color(0x00ff00);
        scene.add(skeleton);
      }
    },
    (progress) => {
      console.log(`Carregando: ${(progress.loaded / progress.total) * 100}%`);
    },
    (error) => {
      console.error("Erro ao carregar FBX:", error);
    }
  );
}