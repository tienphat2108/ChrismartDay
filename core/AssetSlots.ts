import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { createCabinDustMotes, createSpaceIonSparks } from '../shaders/ambientDust';
import { createCosmicNebulaDome, createEarthAtmosphereMaterial } from '../shaders/atmosphere';
import { createClothFoldMaterial } from '../shaders/clothFold';
import { createFireplaceEmbers, createFireplaceFireMaterial } from '../shaders/fireplace';
import { createLightShaftMaterial } from '../shaders/lightShaft';
import { createCoffeeSteamParticles } from '../shaders/steam';
import {
  createMusicNoteSprites,
  createTelemetryScreenMaterial,
} from '../shaders/telemetryScreen';
import { createThrusterPlumeMaterial } from '../shaders/thruster';
import { createPlanetGraticule } from '../shaders/wireframe';
import {
  createCandyCaneTexture,
  createDigitalClockTexture,
  createEarthTexture,
  createGreetingCardTexture,
  createHearthStoneTexture,
  createModularWalnutWallTextures,
  createMoonTexture,
  createObsidianTileTextures,
  createPolaroidTexture,
  createSheetMusicTexture,
  createVinylTexture,
  createWovenRugTexture,
} from './ProceduralTextures';
import type { SceneManager } from './SceneManager';
import type { AssetSlotKey } from './types';

export interface BuiltSceneHandles {
  slots: Map<AssetSlotKey, THREE.Group>;
  blanketMaterial: THREE.ShaderMaterial;
  thrusterMaterials: THREE.ShaderMaterial[];
  steamMaterial: THREE.ShaderMaterial;
  telemetryMaterial: THREE.ShaderMaterial;
  musicNoteMaterial: THREE.ShaderMaterial;
  pianoNoteMaterial: THREE.ShaderMaterial;
  fireplaceFireMaterial: THREE.ShaderMaterial;
  fireplaceEmberMaterial: THREE.ShaderMaterial;
  cabinDustMaterial: THREE.ShaderMaterial;
  ionSparkMaterial: THREE.ShaderMaterial;
  lightShaftMaterials: THREE.ShaderMaterial[];
  earthSpinGroup: THREE.Group;
  earthCloudsMesh: THREE.Mesh;
  moonSpinGroup: THREE.Group;
  vinylPlatter: THREE.Group;
  vinylTonearm: THREE.Group;
  christmasBellPivot: THREE.Group;
  stockingPivots: THREE.Group[];
  pianoWhiteKeys: THREE.Mesh[];
  treeLightBulbs: THREE.Mesh[];
  starfieldPoints: THREE.Points;
  giftRevealMeshGroup: THREE.Group;
  planetGraticules: THREE.LineSegments[];
}

function createRoundedBoxGeometry(
  w: number,
  h: number,
  d: number,
  radius: number,
  bevel = 0.018,
): THREE.ExtrudeGeometry {
  const hw = w / 2 - bevel;
  const hd = d / 2 - bevel;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(h - bevel * 2, 0.01),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

export class AssetSlots {
  readonly slots = new Map<AssetSlotKey, THREE.Group>();
  private readonly loader = new GLTFLoader();
  private handles!: BuiltSceneHandles;
  private onSlotUpdated?: (key: AssetSlotKey, root: THREE.Group) => void;

  constructor(onSlotUpdated?: (key: AssetSlotKey, root: THREE.Group) => void) {
    this.onSlotUpdated = onSlotUpdated;
  }

  getHandles(): BuiltSceneHandles {
    return this.handles;
  }

  getSlot(key: AssetSlotKey): THREE.Group | undefined {
    return this.slots.get(key);
  }

  buildProceduralWorld(sceneManager: SceneManager): BuiltSceneHandles {
    const { interiorGroup, exteriorGroup, celestialGroup } = sceneManager;

    const floorTex = createObsidianTileTextures();
    const wallTex = createModularWalnutWallTextures();

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#cfa05a',
      metalness: 0.88,
      roughness: 0.24,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#634323',
      metalness: 0.84,
      roughness: 0.34,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: wallTex.map,
      roughnessMap: wallTex.roughnessMap,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.56,
      metalness: 0.14,
    });
    const coveLedMat = new THREE.MeshStandardMaterial({
      color: '#f5dfb8',
      emissive: '#f5c678',
      emissiveIntensity: 1.15,
      roughness: 0.24,
    });

    const registerSlot = (key: AssetSlotKey, parent: THREE.Object3D): THREE.Group => {
      const group = new THREE.Group();
      group.name = `Slot_${key}`;
      parent.add(group);
      this.slots.set(key, group);
      return group;
    };

    // =========================================================================
    // 1. CELESTIAL BACKDROP (Sepia Nebula, Starfield, FBM Earth & Moon)
    // =========================================================================
    celestialGroup.add(createCosmicNebulaDome());

    const starfieldPoints = this.buildStarfield();
    celestialGroup.add(starfieldPoints);

    const earthSlot = registerSlot('earthPlanet', celestialGroup);
    earthSlot.position.set(0, 1.35, -15.5);
    const {
      spinGroup: earthSpinGroup,
      cloudsMesh: earthCloudsMesh,
      graticule: earthGraticule,
    } = this.buildEarth();
    earthSlot.add(earthSpinGroup);

    const moonSlot = registerSlot('moonPlanet', celestialGroup);
    moonSlot.position.set(9.2, 5.2, -21.5);
    const { spinGroup: moonSpinGroup, graticule: moonGraticule } = this.buildMoon();
    moonSlot.add(moonSpinGroup);

    // =========================================================================
    // 2. CABIN SHELL (Curved Arches, Beveled Viewport Tunnel, Reflector Floor, Dust, God-Rays)
    // =========================================================================
    const cabinSlot = registerSlot('cabinShell', interiorGroup);
    const { lightShaftMaterials } = this.buildCabinShell(
      cabinSlot,
      sceneManager,
      floorTex,
      walnutMat,
      brassMat,
      darkBronzeMat,
      coveLedMat,
    );

    const cabinDust = createCabinDustMotes(230);
    cabinDust.points.userData.ignoreRaycast = true;
    cabinDust.points.raycast = () => {};
    interiorGroup.add(cabinDust.points);

    // =========================================================================
    // 3. ULTRA-REALISTIC LUSH CHRISTMAS TREE 3.0 & GOLDEN BELL
    // =========================================================================
    const treeSlot = registerSlot('christmasTree', interiorGroup);
    treeSlot.position.set(-2.14, 0, -1.72);
    const treeLightBulbs = this.buildChristmasTree(treeSlot, brassMat);

    const bellSlot = registerSlot('christmasBell', interiorGroup);
    bellSlot.position.set(-1.74, 2.26, -2.92);
    const christmasBellPivot = this.buildChristmasBell(bellSlot, brassMat);

    // =========================================================================
    // 4. HERO GIFT BOX (M1) + ABUNDANT PILE OF 8 EXTRA VARIED GIFTS
    // =========================================================================
    const giftSlot = registerSlot('giftBox', interiorGroup);
    giftSlot.position.set(-1.24, 0, -0.96);
    giftSlot.userData.floatable = true;
    giftSlot.userData.floatSeed = 1;
    giftSlot.userData.unboxable = true;
    this.buildGiftBox(giftSlot, brassMat);

    const extraGiftsSlot = registerSlot('extraGifts', interiorGroup);
    this.buildExtraTreeGifts(extraGiftsSlot, brassMat);

    const giftRevealSlot = registerSlot('giftRevealItem', interiorGroup);
    giftRevealSlot.position.set(-1.24, 0, -0.96);
    giftRevealSlot.userData.floatable = true;
    giftRevealSlot.userData.floatSeed = 1;
    const giftRevealMeshGroup = this.buildGoldenArtemisKeepsake(brassMat);
    giftRevealSlot.add(giftRevealMeshGroup);
    giftRevealSlot.visible = false;

    // =========================================================================
    // 5. TUFTED BERTH BED, PUFFED PILLOWS, FOLD BLANKET & VIETNAMESE CARD (M3)
    // =========================================================================
    const bedSlot = registerSlot('bedFrame', interiorGroup);
    bedSlot.position.set(2.08, 0, -0.78);
    this.buildBedFrame(bedSlot, walnutMat, brassMat, darkBronzeMat);

    const blanketSlot = registerSlot('bedBlanket', interiorGroup);
    blanketSlot.position.set(2.08, 0.635, -0.92);
    const blanketMaterial = createClothFoldMaterial();
    const blanketGeo = new THREE.PlaneGeometry(1.52, 1.68, 48, 48);
    blanketGeo.rotateX(-Math.PI / 2);
    const blanketMesh = new THREE.Mesh(blanketGeo, blanketMaterial);
    blanketMesh.name = 'FoldableBlanketMesh';
    blanketMesh.castShadow = true;
    blanketMesh.receiveShadow = true;
    blanketSlot.add(blanketMesh);

    const cardSlot = registerSlot('hiddenCard', interiorGroup);
    cardSlot.position.set(1.62, 0.6, -0.36);
    cardSlot.rotation.y = -0.34;
    this.buildHiddenCard(cardSlot);

    // =========================================================================
    // 6. STONE & BRASS FIREPLACE, TALL CHIMNEY FLUE & 4 HANGING STOCKINGS
    // =========================================================================
    const fireplaceSlot = registerSlot('fireplace', interiorGroup);
    fireplaceSlot.position.set(2.86, 0, 1.82);
    fireplaceSlot.rotation.y = -Math.PI / 2;

    const stockingsSlot = registerSlot('stockings', fireplaceSlot);
    const {
      fireMaterial: fireplaceFireMaterial,
      emberMaterial: fireplaceEmberMaterial,
      stockingPivots,
    } = this.buildFireplaceAndStockings(
      fireplaceSlot,
      stockingsSlot,
      walnutMat,
      brassMat,
      darkBronzeMat,
    );

    // =========================================================================
    // 7. GRAND COZY UPRIGHT CHRISTMAS PIANO (FRONT WALL FACING EARTH WINDOW)
    // =========================================================================
    const pianoSlot = registerSlot('piano', interiorGroup);
    pianoSlot.position.set(0.18, 0, 2.86);
    pianoSlot.rotation.y = Math.PI;
    const { whiteKeys: pianoWhiteKeys, pianoNoteMaterial } = this.buildUprightPiano(
      pianoSlot,
      walnutMat,
      brassMat,
    );

    // =========================================================================
    // 8. CAPTAIN'S DESK (FIXED FLUSH HOLLOW DRAWER), VINYL, COCOA, PLUSH, TELEMETRY (M6)
    // =========================================================================
    const deskSlot = registerSlot('deskGroup', interiorGroup);
    deskSlot.position.set(-2.24, 0, 1.2);
    deskSlot.rotation.y = Math.PI / 2;
    this.buildDesk(deskSlot, walnutMat, brassMat);

    // Drawer aligned strictly flush with desk apron (local z = 0.04, front face at z = 0.34)
    const drawerSlot = registerSlot('deskDrawer', deskSlot);
    drawerSlot.position.set(0, 0.66, 0.04);
    const secretGiftSlot = registerSlot('secretGift', drawerSlot);
    secretGiftSlot.position.set(0.14, -0.04, 0.1);
    secretGiftSlot.userData.unboxable = true;
    this.buildDeskDrawer(drawerSlot, secretGiftSlot, walnutMat, brassMat);

    const vinylSlot = registerSlot('vinylPlayer', interiorGroup);
    vinylSlot.position.set(-2.24, 0.805, 1.54);
    vinylSlot.rotation.y = Math.PI / 2;
    const {
      platter: vinylPlatter,
      tonearm: vinylTonearm,
      musicNoteMaterial,
    } = this.buildVinylPlayer(vinylSlot, walnutMat, brassMat);

    const coffeeSlot = registerSlot('coffeeCup', interiorGroup);
    coffeeSlot.position.set(-2.08, 0.805, 0.88);
    coffeeSlot.userData.floatable = true;
    const steamMaterial = this.buildCoffeeCup(coffeeSlot, brassMat);

    const plushSlot = registerSlot('astronautPlush', interiorGroup);
    plushSlot.position.set(-2.16, 0.805, 0.46);
    plushSlot.rotation.y = 0.68;
    plushSlot.userData.floatable = true;
    this.buildAstronautPlush(plushSlot, brassMat);

    const telemetrySlot = registerSlot('telemetryScreen', interiorGroup);
    telemetrySlot.position.set(2.44, 1.62, -3.22);
    const telemetryMaterial = this.buildTelemetryConsole(telemetrySlot, darkBronzeMat, brassMat);

    const bookshelf = this.buildWallBookshelf(walnutMat, brassMat);
    bookshelf.position.set(-3.16, 1.82, 1.2);
    interiorGroup.add(bookshelf);

    // Compact bedside table tucked neatly between bed headboard & fireplace
    const sideTable = this.buildSideTable(walnutMat, brassMat);
    sideTable.position.set(2.58, 0, 0.66);
    interiorGroup.add(sideTable);

    const globeLamp = this.buildBedsideGlobeLamp(brassMat);
    globeLamp.position.set(2.62, 0.72, 0.6);
    interiorGroup.add(globeLamp);

    const armillary = this.buildMiniArmillary(brassMat, darkBronzeMat);
    armillary.position.set(2.44, 0.72, 0.74);
    armillary.userData.floatable = true;
    interiorGroup.add(armillary);

    // =========================================================================
    // 9. HIGH-DETAIL MODULAR BRONZE SPACESHIP EXTERIOR + ION SPARKS (M4)
    // =========================================================================
    const shipSlot = registerSlot('spaceshipExterior', exteriorGroup);
    shipSlot.position.set(0, 0.95, -1.6);
    const thrusterSlot = registerSlot('thrusterPlume', shipSlot);
    const { thrusterMaterials, ionSparkMaterial } = this.buildSpaceshipExterior(
      shipSlot,
      thrusterSlot,
      brassMat,
    );

    this.handles = {
      slots: this.slots,
      blanketMaterial,
      thrusterMaterials,
      steamMaterial,
      telemetryMaterial,
      musicNoteMaterial,
      pianoNoteMaterial,
      fireplaceFireMaterial,
      fireplaceEmberMaterial,
      cabinDustMaterial: cabinDust.material,
      ionSparkMaterial,
      lightShaftMaterials,
      earthSpinGroup,
      earthCloudsMesh,
      moonSpinGroup,
      vinylPlatter,
      vinylTonearm,
      christmasBellPivot,
      stockingPivots,
      pianoWhiteKeys,
      treeLightBulbs,
      starfieldPoints,
      giftRevealMeshGroup,
      planetGraticules: [earthGraticule, moonGraticule],
    };

    return this.handles;
  }

  async loadSlotModel(key: AssetSlotKey, url: string): Promise<void> {
    const slot = this.slots.get(key);
    if (!slot) return;

    const gltf = await this.loader.loadAsync(url);
    while (slot.children.length > 0) {
      const child = slot.children[0];
      slot.remove(child);
      child.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
        }
      });
    }

    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    slot.add(gltf.scene);
    this.onSlotUpdated?.(key, slot);
  }

  private buildStarfield(): THREE.Points {
    const count = 2800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffe5be'),
      new THREE.Color('#9ed0ff'),
      new THREE.Color('#ffd096'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 48 + Math.random() * 82;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      const bright = 0.65 + Math.random() * 0.55;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      sizeAttenuation: true,
      depthWrite: false,
    });

    const pts = new THREE.Points(geo, mat);
    pts.name = 'DeepSpaceStarfield';
    pts.userData.ignoreCad = true;
    return pts;
  }

  private buildEarth(): {
    spinGroup: THREE.Group;
    cloudsMesh: THREE.Mesh;
    graticule: THREE.LineSegments;
  } {
    const spinGroup = new THREE.Group();
    spinGroup.rotation.z = THREE.MathUtils.degToRad(23.4);
    const radius = 4.65;

    const { map, bumpMap, roughnessMap, cloudsMap } = createEarthTexture();
    const earthGeo = new THREE.SphereGeometry(radius, 64, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.085,
      roughnessMap,
      roughness: 0.85,
      metalness: 0.06,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.name = 'EarthSurfaceMesh';
    earthMesh.userData.engineeringStyle = 'graticule';
    spinGroup.add(earthMesh);

    const cloudsGeo = new THREE.SphereGeometry(radius * 1.013, 56, 42);
    const cloudsMat = new THREE.MeshStandardMaterial({
      map: cloudsMap,
      transparent: true,
      opacity: 0.88,
      roughness: 0.92,
      depthWrite: false,
    });
    const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
    cloudsMesh.name = 'EarthCloudsMesh';
    cloudsMesh.userData.ignoreCad = true;
    spinGroup.add(cloudsMesh);

    const atmosGeo = new THREE.SphereGeometry(radius * 1.042, 56, 42);
    const atmosMesh = new THREE.Mesh(atmosGeo, createEarthAtmosphereMaterial());
    atmosMesh.name = 'EarthFresnelAtmosphere';
    atmosMesh.userData.ignoreCad = true;
    spinGroup.add(atmosMesh);

    const graticule = createPlanetGraticule(radius, 11, 24);
    spinGroup.add(graticule);

    return { spinGroup, cloudsMesh, graticule };
  }

  private buildMoon(): { spinGroup: THREE.Group; graticule: THREE.LineSegments } {
    const spinGroup = new THREE.Group();
    const radius = 1.25;
    const { map, bumpMap } = createMoonTexture();
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 42, 32),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.048,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    moonMesh.name = 'MoonSurfaceMesh';
    moonMesh.userData.engineeringStyle = 'graticule';
    spinGroup.add(moonMesh);

    const graticule = createPlanetGraticule(radius, 7, 16, 48);
    spinGroup.add(graticule);

    return { spinGroup, graticule };
  }

  private buildCabinShell(
    parent: THREE.Group,
    sceneManager: SceneManager,
    floorTex: {
      map: THREE.CanvasTexture;
      roughnessMap: THREE.CanvasTexture;
      bumpMap: THREE.CanvasTexture;
    },
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    darkBronzeMat: THREE.MeshStandardMaterial,
    coveLedMat: THREE.MeshStandardMaterial,
  ): { lightShaftMaterials: THREE.ShaderMaterial[] } {
    const W = 6.6;
    const D = 6.8;
    const H = 3.2;
    const lightShaftMaterials: THREE.ShaderMaterial[] = [];

    const mirror = new Reflector(new THREE.PlaneGeometry(W, D), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x241e19,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.004;
    mirror.name = 'CabinFloorReflector';
    mirror.userData.ignoreCad = true;
    mirror.userData.ignoreRaycast = true;
    mirror.raycast = () => {};
    parent.add(mirror);
    sceneManager.registerDisposable({
      dispose: () => {
        mirror.getRenderTarget().dispose();
      },
    });

    const floorMat = new THREE.MeshPhysicalMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.014,
      color: '#0D0E10',
      roughness: 0.22,
      metalness: 0.34,
      clearcoat: 0.58,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0.82,
      envMapIntensity: 0.78,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'ObsidianTiledFloor';
    parent.add(floor);

    const rugTex = createWovenRugTexture();
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.46, 1.49, 0.018, 56),
      new THREE.MeshStandardMaterial({
        map: rugTex.map,
        bumpMap: rugTex.bumpMap,
        bumpScale: 0.016,
        roughness: 0.94,
        metalness: 0.02,
      }),
    );
    rug.position.set(0.05, 0.009, -0.15);
    rug.receiveShadow = true;
    parent.add(rug);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({
        color: '#1b120d',
        roughness: 0.74,
        metalness: 0.18,
      }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    parent.add(ceiling);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), walnutMat);
    leftWall.position.set(-W / 2, H / 2, 0);
    leftWall.receiveShadow = true;
    parent.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), walnutMat);
    rightWall.position.set(W / 2, H / 2, 0);
    rightWall.receiveShadow = true;
    parent.add(rightWall);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.16), walnutMat);
    frontWall.position.set(0, H / 2, D / 2);
    frontWall.receiveShadow = true;
    parent.add(frontWall);

    for (const side of [-1, 1]) {
      const wx = side * (W / 2 - 0.1);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, D - 0.3), brassMat);
      rail.position.set(wx, 0.92, 0);
      parent.add(rail);

      const baseboard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, D - 0.2), darkBronzeMat);
      baseboard.position.set(wx, 0.07, 0);
      parent.add(baseboard);

      const floorLed = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.024, D - 0.8), coveLedMat);
      floorLed.position.set(wx - side * 0.035, 0.155, 0);
      parent.add(floorLed);

      const ceilLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, D - 0.8), coveLedMat);
      ceilLed.position.set(side * (W / 2 - 0.16), H - 0.15, 0);
      parent.add(ceilLed);
    }

    const backZ = -D / 2;
    const bottomPanel = new THREE.Mesh(new THREE.BoxGeometry(W, 0.62, 0.26), walnutMat);
    bottomPanel.position.set(0, 0.31, backZ);
    parent.add(bottomPanel);

    const topPanel = new THREE.Mesh(new THREE.BoxGeometry(W, 0.72, 0.26), walnutMat);
    topPanel.position.set(0, 2.84, backZ);
    parent.add(topPanel);

    const sidePierW = (W - 3.7) / 2;
    const leftPier = new THREE.Mesh(new THREE.BoxGeometry(sidePierW, 1.86, 0.26), walnutMat);
    leftPier.position.set(-W / 2 + sidePierW / 2, 1.55, backZ);
    parent.add(leftPier);

    const rightPier = new THREE.Mesh(new THREE.BoxGeometry(sidePierW, 1.86, 0.26), walnutMat);
    rightPier.position.set(W / 2 - sidePierW / 2, 1.55, backZ);
    parent.add(rightPier);

    const tunnelDepth = 0.42;
    const frameThick = 0.095;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.86, frameThick, tunnelDepth), darkBronzeMat);
    topBar.position.set(0, 2.48, backZ - 0.02);
    parent.add(topBar);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(3.94, 0.045, 0.12), brassMat);
    topTrim.position.set(0, 2.52, backZ + 0.16);
    parent.add(topTrim);

    const botSill = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.13, tunnelDepth + 0.16), brassMat);
    botSill.position.set(0, 0.61, backZ + 0.06);
    botSill.receiveShadow = true;
    parent.add(botSill);

    for (const sx of [-1.85, 1.85]) {
      const sideBar = new THREE.Mesh(
        new THREE.BoxGeometry(frameThick, 1.92, tunnelDepth),
        darkBronzeMat,
      );
      sideBar.position.set(sx, 1.55, backZ - 0.02);
      parent.add(sideBar);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.98, 0.12), brassMat);
      trim.position.set(sx + (sx > 0 ? 0.04 : -0.04), 1.55, backZ + 0.16);
      parent.add(trim);
    }

    const cornerGussetGeo = new THREE.CylinderGeometry(0.17, 0.17, tunnelDepth + 0.04, 18);
    cornerGussetGeo.rotateX(Math.PI / 2);
    for (const [gx, gy] of [
      [-1.77, 2.4],
      [1.77, 2.4],
      [-1.77, 0.7],
      [1.77, 0.7],
    ]) {
      const gusset = new THREE.Mesh(cornerGussetGeo, darkBronzeMat);
      gusset.position.set(gx, gy, backZ - 0.01);
      parent.add(gusset);
    }

    for (const vx of [-2.08, 2.08]) {
      const vertSlit = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.82, 0.03), coveLedMat);
      vertSlit.position.set(vx, 1.55, backZ + 0.14);
      parent.add(vertSlit);
    }

    for (const rz of [-2.45, -0.82, 0.85, 2.48]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-W / 2 + 0.12, 0, rz),
        new THREE.Vector3(-W / 2 + 0.14, 2.15, rz),
        new THREE.Vector3(-W / 2 + 0.68, H - 0.14, rz),
        new THREE.Vector3(0, H - 0.07, rz),
        new THREE.Vector3(W / 2 - 0.68, H - 0.14, rz),
        new THREE.Vector3(W / 2 - 0.14, 2.15, rz),
        new THREE.Vector3(W / 2 - 0.12, 0, rz),
      ]);
      const ribGeo = new THREE.TubeGeometry(curve, 32, 0.068, 8, false);
      parent.add(new THREE.Mesh(ribGeo, darkBronzeMat));

      const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.17), brassMat);
      keystone.position.set(0, H - 0.08, rz);
      parent.add(keystone);
    }

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), brassMat);
    rod.position.set(0.15, H - 0.21, 0.05);
    parent.add(rod);

    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.05, 20), brassMat);
    canopy.position.set(0.15, H - 0.025, 0.05);
    parent.add(canopy);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.17, 28, 1, true), brassMat);
    shade.position.set(0.15, H - 0.45, 0.05);
    parent.add(shade);

    const shadeRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 10, 32), brassMat);
    shadeRim.rotation.x = Math.PI / 2;
    shadeRim.position.set(0.15, H - 0.535, 0.05);
    parent.add(shadeRim);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 18, 14),
      new THREE.MeshStandardMaterial({
        color: '#fff1d4',
        emissive: '#ffb658',
        emissiveIntensity: 1.85,
        roughness: 0.18,
      }),
    );
    bulb.position.set(0.15, H - 0.5, 0.05);
    parent.add(bulb);

    const warmShaftMat = createLightShaftMaterial('#ffd492', 0.036);
    lightShaftMaterials.push(warmShaftMat);
    const warmCone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.55, 28, 1, true), warmShaftMat);
    warmCone.position.set(0.15, 1.38, 0.05);
    warmCone.userData.ignoreCad = true;
    warmCone.userData.ignoreRaycast = true;
    warmCone.raycast = () => {};
    parent.add(warmCone);

    const earthShaftMat = createLightShaftMaterial('#62b2ff', 0.028);
    lightShaftMaterials.push(earthShaftMat);
    const earthCone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.2, 24, 1, true), earthShaftMat);
    earthCone.position.set(0, 1.2, -1.95);
    earthCone.rotation.x = -Math.PI * 0.36;
    earthCone.userData.ignoreCad = true;
    earthCone.userData.ignoreRaycast = true;
    earthCone.raycast = () => {};
    parent.add(earthCone);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.7, 1.86),
      new THREE.MeshPhysicalMaterial({
        color: '#4DA6FF',
        transparent: true,
        opacity: 0.05,
        roughness: 0.06,
        metalness: 0.1,
        depthWrite: false,
      }),
    );
    glass.position.set(0, 1.55, backZ + 0.02);
    glass.userData.ignoreCad = true;
    glass.userData.ignoreRaycast = true;
    glass.raycast = () => {};
    parent.add(glass);

    return { lightShaftMaterials };
  }

  /**
   * Ultra-Realistic Lush Christmas Tree 3.0:
   * - Knitted crimson/gold tree skirt + hammered brass planter
   * - 13 dense staggered tiers of multi-tuft evergreen pine boughs with subtle frosted snow tips
   * - 8 handcrafted striped Candy Canes, velvet ribbon bows, double champagne/pearl garlands
   * - 60 warm micro-LED lights, 34 glossy clearcoat ornaments, and 3D Bethlehem Star Topper
   */
  private buildChristmasTree(
    parent: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.Mesh[] {
    const bulbs: THREE.Mesh[] = [];

    // Plush knitted festive tree skirt on floor
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.92, 0.028, 36),
      new THREE.MeshPhysicalMaterial({
        color: '#7a1c24',
        roughness: 0.9,
        sheen: 0.65,
        sheenColor: new THREE.Color('#c85a62'),
      }),
    );
    skirt.position.y = 0.014;
    skirt.receiveShadow = true;
    parent.add(skirt);

    const skirtTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.91, 0.018, 10, 40),
      new THREE.MeshStandardMaterial({ color: '#e8c474', roughness: 0.5 }),
    );
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.y = 0.015;
    parent.add(skirtTrim);

    // Hammered brass planter pot
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.36, 28), brassMat);
    pot.position.y = 0.19;
    pot.castShadow = true;
    pot.receiveShadow = true;
    parent.add(pot);

    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 12, 32), brassMat);
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 0.37;
    parent.add(potRim);

    // Natural wood trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.11, 2.08, 12),
      new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.92 }),
    );
    trunk.position.y = 1.28;
    parent.add(trunk);

    // Deep dark evergreen needle boughs — 13 lush staggered tiers with 3-tuft fanned pine fronds
    const needleTones = [
      new THREE.MeshStandardMaterial({ color: '#0f3622', roughness: 0.86, metalness: 0.03 }),
      new THREE.MeshStandardMaterial({ color: '#16452c', roughness: 0.82, metalness: 0.04 }),
      new THREE.MeshStandardMaterial({ color: '#1d5436', roughness: 0.8, metalness: 0.04 }),
      new THREE.MeshStandardMaterial({ color: '#123a25', roughness: 0.85, metalness: 0.03 }),
    ];
    const frostTipMat = new THREE.MeshStandardMaterial({
      color: '#dce8e2',
      roughness: 0.72,
      metalness: 0.05,
    });

    const mainTuftGeo = new THREE.ConeGeometry(0.115, 0.42, 6);
    mainTuftGeo.rotateX(Math.PI * 0.58);
    const subTuftGeo = new THREE.ConeGeometry(0.085, 0.28, 5);
    subTuftGeo.rotateX(Math.PI * 0.56);
    const frostCapGeo = new THREE.ConeGeometry(0.055, 0.11, 5);
    frostCapGeo.rotateX(Math.PI * 0.58);

    const tiers = 13;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / (tiers - 1);
      const y = 0.46 + t * 1.84;
      const radius = THREE.MathUtils.lerp(0.76, 0.07, Math.pow(t, 0.92));
      const branches = Math.max(5, Math.round(THREE.MathUtils.lerp(15, 5, t)));
      const boughScale = THREE.MathUtils.lerp(1.22, 0.36, t);

      for (let b = 0; b < branches; b++) {
        const ang = (b / branches) * Math.PI * 2 + tier * 0.67 + ((b % 3) - 1) * 0.08;
        const droop = THREE.MathUtils.lerp(0.14, -0.18, t);

        const boughGroup = new THREE.Group();
        boughGroup.position.set(
          Math.cos(ang) * radius * 0.46,
          y + ((b % 2) - 0.5) * 0.03,
          Math.sin(ang) * radius * 0.46,
        );
        boughGroup.rotation.set(0, -ang + Math.PI / 2, 0);
        boughGroup.scale.setScalar(boughScale);

        const mainFrond = new THREE.Mesh(
          mainTuftGeo,
          needleTones[(tier + b) % needleTones.length],
        );
        mainFrond.rotation.x = droop;
        mainFrond.position.z = 0.14;
        mainFrond.castShadow = true;
        boughGroup.add(mainFrond);

        // Two fanned lateral needle shoots per bough for dense, realistic fir texture!
        for (const side of [-1, 1]) {
          const sub = new THREE.Mesh(
            subTuftGeo,
            needleTones[(tier + b + (side > 0 ? 1 : 2)) % needleTones.length],
          );
          sub.position.set(side * 0.08, -0.015, 0.16);
          sub.rotation.set(droop + 0.06, side * 0.46, 0);
          boughGroup.add(sub);
        }

        // Delicate frosted snow dusting on outer tips of every 3rd branch
        if ((tier + b) % 3 === 0 && t > 0.15) {
          const frost = new THREE.Mesh(frostCapGeo, frostTipMat);
          frost.position.set(0, -0.01, 0.33);
          frost.rotation.x = droop;
          boughGroup.add(frost);
        }

        parent.add(boughGroup);
      }
    }

    // Double Draped Champagne-Gold & Pearl Garlands (catenary swags)
    const garlandPts: THREE.Vector3[] = [];
    const turns = 5.2;
    const steps = 84;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = t * Math.PI * 2 * turns;
      const swag = Math.abs(Math.sin(t * Math.PI * 16)) * 0.045;
      const r = THREE.MathUtils.lerp(0.84, 0.1, t);
      const y = 0.48 + t * 1.78 - swag;
      garlandPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    const garland = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPts), 110, 0.012, 8, false),
      new THREE.MeshStandardMaterial({
        color: '#f4d280',
        metalness: 0.92,
        roughness: 0.16,
        emissive: '#593c0e',
        emissiveIntensity: 0.32,
      }),
    );
    parent.add(garland);

    // 8 Handcrafted Striped Red & White Candy Canes hanging on the boughs!
    const candyMat = new THREE.MeshPhysicalMaterial({
      map: createCandyCaneTexture(),
      roughness: 0.2,
      clearcoat: 0.9,
    });
    const caneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.09, 0),
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.022, 0.055, 0),
      new THREE.Vector3(0.05, 0.042, 0),
      new THREE.Vector3(0.056, 0.015, 0),
    ]);
    const caneGeo = new THREE.TubeGeometry(caneCurve, 18, 0.0095, 8, false);
    for (let c = 0; c < 8; c++) {
      const t = 0.16 + (c / 8) * 0.62;
      const ang = c * 1.65 + 0.4;
      const r = THREE.MathUtils.lerp(0.78, 0.24, t);
      const cane = new THREE.Mesh(caneGeo, candyMat);
      cane.position.set(Math.cos(ang) * r, 0.56 + t * 1.66, Math.sin(ang) * r);
      cane.rotation.set(0.12, -ang, 0.16 * (c % 2 === 0 ? 1 : -1));
      parent.add(cane);
    }

    // 60 Warm Micro-LED Fairy Lights + 34 Clearcoat Glossy Ornaments + Velvet Bows
    const ornamentPalette = ['#bf2230', '#ecc268', '#f6e7c6', '#257a59', '#b8683a', '#7c2b48'];
    const bulbGeo = new THREE.SphereGeometry(0.019, 8, 6);
    const orbGeo = new THREE.SphereGeometry(0.046, 16, 14);
    const bowMat = new THREE.MeshPhysicalMaterial({
      color: '#a81e2c',
      roughness: 0.48,
      sheen: 0.85,
    });

    for (let i = 0; i < 60; i++) {
      const t = i / 59;
      const y = 0.5 + t * 1.76;
      const r = THREE.MathUtils.lerp(0.84, 0.12, t);
      const ang = i * 1.12;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;

      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#fff3d4',
        emissive: i % 3 === 0 ? '#ffa02e' : i % 3 === 1 ? '#ffd06e' : '#ffc682',
        emissiveIntensity: 1.95,
        roughness: 0.18,
      });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(x, y, z);
      bulb.userData.phase = i * 0.58;
      parent.add(bulb);
      bulbs.push(bulb);

      if (i % 2 === 1 && i < 56) {
        const orbMat = new THREE.MeshPhysicalMaterial({
          color: ornamentPalette[i % ornamentPalette.length],
          metalness: 0.86,
          roughness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        const oAng = ang + 0.48;
        orb.position.set(Math.cos(oAng) * r * 0.94, y - 0.025, Math.sin(oAng) * r * 0.94);
        parent.add(orb);
      }

      // Velvet ribbon bows tied on key branches
      if (i % 9 === 3 && t < 0.8) {
        const bAng = ang - 0.35;
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.01, 8, 16), bowMat);
        bow.position.set(Math.cos(bAng) * r * 0.98, y, Math.sin(bAng) * r * 0.98);
        bow.rotation.y = -bAng;
        parent.add(bow);
      }
    }

    // Radiant Multi-Layered 3D Bethlehem Star Topper
    const starMount = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.12, 10), brassMat);
    starMount.position.y = 2.34;
    parent.add(starMount);

    const starMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffb846',
      emissiveIntensity: 2.65,
      metalness: 0.65,
      roughness: 0.16,
    });
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), starMat);
      spike.position.y = 2.46;
      spike.rotation.z = (i * Math.PI) / 4;
      spike.scale.set(0.32, 1.42, 0.32);
      spike.userData.isStarTopper = true;
      parent.add(spike);
      if (i === 0) bulbs.push(spike);
    }

    return bulbs;
  }

  /**
   * Abundant Pile of 8 Extra Varied Christmas Gifts around the tree skirt
   * (rectangles, tall boxes, cylindrical hatboxes, stacked twins — all floatable in Zero-G!)
   */
  private buildExtraTreeGifts(
    parent: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): void {
    // 1. Tall Emerald Satin Gift
    const g1 = this.buildAccentGift('#195842', '#ecc472', 0.28, 0.32, 0.26);
    g1.position.set(-1.8, 0, -0.82);
    g1.rotation.y = 0.42;
    g1.userData.floatable = true;
    parent.add(g1);

    // 2. Stacked Twin Gifts (Burgundy bottom + Champagne top)
    const g2 = new THREE.Group();
    const g2b = this.buildAccentGift('#8f202c', '#f0ca72', 0.3, 0.2, 0.3);
    const g2t = this.buildAccentGift('#d7ad5c', '#7a1c24', 0.21, 0.17, 0.21);
    g2t.position.y = 0.2;
    g2t.rotation.y = 0.38;
    g2.add(g2b, g2t);
    g2.position.set(-2.54, 0, -0.94);
    g2.rotation.y = -0.32;
    g2.userData.floatable = true;
    parent.add(g2);

    // 3. Cylindrical Champagne-Gold Hatbox Gift with Crimson Velvet Bow
    const g3 = new THREE.Group();
    const hatCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.22, 24),
      new THREE.MeshPhysicalMaterial({ color: '#e5c176', roughness: 0.3, metalness: 0.45 }),
    );
    hatCyl.position.y = 0.11;
    hatCyl.castShadow = true;
    const hatLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 0.045, 24),
      new THREE.MeshPhysicalMaterial({ color: '#a82230', roughness: 0.45, sheen: 0.8 }),
    );
    hatLid.position.y = 0.22;
    const hatBow = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.014, 10, 20),
      new THREE.MeshStandardMaterial({ color: '#f4d284', metalness: 0.78, roughness: 0.22 }),
    );
    hatBow.position.y = 0.26;
    g3.add(hatCyl, hatLid, hatBow);
    g3.position.set(-1.35, 0, -1.52);
    g3.userData.floatable = true;
    parent.add(g3);

    // 4. Wide Royal-Navy Starlight Gift Box with Bronze Ribbon
    const g4 = this.buildAccentGift('#1c3357', '#d8a85c', 0.36, 0.18, 0.26);
    g4.position.set(-1.58, 0, -2.35);
    g4.rotation.y = 0.55;
    g4.userData.floatable = true;
    parent.add(g4);

    // 5. Warm Copper-Foil Gift Box with Cream Satin Ribbon
    const g5 = this.buildAccentGift('#a85936', '#f4ebd8', 0.24, 0.24, 0.24);
    g5.position.set(-2.78, 0, -1.48);
    g5.rotation.y = 0.28;
    g5.userData.floatable = true;
    parent.add(g5);

    // 6. Pearl-Ivory Gift with Forest Green Ribbon
    const g6 = this.buildAccentGift('#efe5d2', '#1c5c43', 0.26, 0.19, 0.22);
    g6.position.set(-0.98, 0, -1.36);
    g6.rotation.y = -0.45;
    g6.userData.floatable = true;
    parent.add(g6);

    // 7. Mini Cylindrical Wine-Velvet Parcel with Brass Knot
    const g7 = new THREE.Group();
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.24, 20),
      new THREE.MeshPhysicalMaterial({ color: '#6b2038', roughness: 0.5, sheen: 0.75 }),
    );
    cyl.rotation.z = Math.PI / 2;
    cyl.position.y = 0.085;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.036, 20), brassMat);
    band.rotation.z = Math.PI / 2;
    band.position.y = 0.085;
    g7.add(cyl, band);
    g7.position.set(-1.55, 0, -0.58);
    g7.rotation.y = 0.75;
    g7.userData.floatable = true;
    parent.add(g7);

    // 8. Small Pine-Green Velvet Cube perched beside hearth/tree
    const g8 = this.buildAccentGift('#245c44', '#c93440', 0.2, 0.2, 0.2);
    g8.position.set(-2.22, 0, -0.68);
    g8.rotation.y = 0.18;
    g8.userData.floatable = true;
    parent.add(g8);
  }

  /**
   * Cozy Stone & Brass Fireplace + Tall Chimney Flue + 4 Hanging Knitted Christmas Stockings!
   */
  private buildFireplaceAndStockings(
    parent: THREE.Group,
    stockingsParent: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    darkBronzeMat: THREE.MeshStandardMaterial,
  ): {
    fireMaterial: THREE.ShaderMaterial;
    emberMaterial: THREE.ShaderMaterial;
    stockingPivots: THREE.Group[];
  } {
    const stoneTex = createHearthStoneTexture();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.028,
      roughness: 0.86,
      metalness: 0.08,
    });
    const sootMat = new THREE.MeshStandardMaterial({
      color: '#0e0b0a',
      roughness: 0.96,
    });

    // Raised stone hearth plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.72), stoneMat);
    plinth.position.set(0, 0.07, 0.08);
    plinth.receiveShadow = true;
    parent.add(plinth);

    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.025, 0.75), brassMat);
    plinthTrim.position.set(0, 0.145, 0.08);
    parent.add(plinthTrim);

    // Fireplace left/right piers & upper header (hollow firebox cavity!)
    for (const sx of [-0.52, 0.52]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.06, 0.56), stoneMat);
      pier.position.set(sx, 0.67, 0);
      pier.castShadow = true;
      parent.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.58), stoneMat);
    lintel.position.set(0, 1.12, 0);
    parent.add(lintel);

    // Dark firebox back & side interior walls
    const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.08), sootMat);
    backBox.position.set(0, 0.56, -0.22);
    parent.add(backBox);

    // Tall tapered brass-banded Chimney Flue rising right up to cabin ceiling (y = 3.2m!)
    const chimneyHood = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.66, 0.65, 4), stoneMat);
    chimneyHood.rotation.y = Math.PI / 4;
    chimneyHood.position.set(0, 1.62, -0.02);
    parent.add(chimneyHood);

    const chimneyFlue = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.4, 0.48), stoneMat);
    chimneyFlue.position.set(0, 2.55, -0.04);
    parent.add(chimneyFlue);

    // Brushed bronze structural chimney straps
    for (const cy of [1.92, 2.46, 3.05]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.54), darkBronzeMat);
      strap.position.set(0, cy, -0.04);
      parent.add(strap);
    }

    // Thick Walnut & Brass Mantelpiece Shelf
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.68), walnutMat);
    mantel.position.set(0, 1.29, 0.05);
    mantel.castShadow = true;
    parent.add(mantel);

    const mantelBrass = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.022, 0.7), brassMat);
    mantelBrass.position.set(0, 1.345, 0.05);
    parent.add(mantelBrass);

    // Evergreen pine garland & glowing pillar candles atop mantelpiece
    const garlandMat = new THREE.MeshStandardMaterial({ color: '#184a30', roughness: 0.85 });
    for (let i = 0; i < 11; i++) {
      const gx = -0.62 + i * 0.124;
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), garlandMat);
      tuft.position.set(gx, 1.385, 0.24 + Math.sin(i * 0.9) * 0.02);
      tuft.scale.set(1.2, 0.65, 0.85);
      parent.add(tuft);
    }

    const waxMat = new THREE.MeshStandardMaterial({ color: '#f5ebd6', roughness: 0.5 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffa030',
      emissiveIntensity: 2.15,
    });
    for (const [cx, ch, cz] of [
      [-0.58, 0.19, 0.1],
      [-0.44, 0.13, 0.16],
      [0.46, 0.17, 0.14],
      [0.6, 0.22, 0.08],
    ]) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, ch, 14), waxMat);
      candle.position.set(cx, 1.35 + ch / 2, cz);
      parent.add(candle);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.042, 8), flameMat);
      flame.position.set(cx, 1.37 + ch, cz);
      parent.add(flame);
    }

    // Charred birch logs + glowing ember bed + animated 3D crossed-plane GLSL flames!
    const logMat = new THREE.MeshStandardMaterial({
      color: '#2b1810',
      roughness: 0.92,
      emissive: '#4d1404',
      emissiveIntensity: 0.45,
    });
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.54, 12), logMat);
    log1.rotation.set(0.15, 0.25, Math.PI / 2);
    log1.position.set(0, 0.22, -0.02);
    parent.add(log1);

    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.48, 12), logMat);
    log2.rotation.set(-0.2, -0.4, Math.PI / 2 - 0.12);
    log2.position.set(0.02, 0.26, 0.04);
    parent.add(log2);

    const coalBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.05, 0.32),
      new THREE.MeshStandardMaterial({
        color: '#e65218',
        emissive: '#e8410c',
        emissiveIntensity: 1.75,
      }),
    );
    coalBed.position.set(0, 0.17, 0);
    parent.add(coalBed);

    // Brass protective fireplace grate bars
    for (let g = -2; g <= 2; g++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 8), brassMat);
      bar.position.set(g * 0.12, 0.27, 0.24);
      parent.add(bar);
    }
    const grateRail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.022, 0.022), brassMat);
    grateRail.position.set(0, 0.36, 0.24);
    parent.add(grateRail);

    // Animated crossed-plane volumetric GLSL fire + rising embers
    const fireMaterial = createFireplaceFireMaterial();
    const firePlaneGeo = new THREE.PlaneGeometry(0.58, 0.56, 12, 16);
    for (const rotY of [-0.3, 0.3, 0]) {
      const flameMesh = new THREE.Mesh(firePlaneGeo, fireMaterial);
      flameMesh.position.set(0, 0.46, 0.02);
      flameMesh.rotation.y = rotY;
      flameMesh.userData.ignoreCad = true;
      parent.add(flameMesh);
    }

    const embers = createFireplaceEmbers(38);
    embers.points.position.set(0, 0.24, 0.02);
    parent.add(embers.points);

    // 4 Sculpted 3D Knitted Christmas Stockings hanging on brass hooks along the mantelpiece!
    const stockingSpecs: Array<{ x: number; bodyColor: string; accentColor: string }> = [
      { x: -0.51, bodyColor: '#a61f2b', accentColor: '#e8c474' },
      { x: -0.17, bodyColor: '#1b573e', accentColor: '#c9323e' },
      { x: 0.17, bodyColor: '#213b63', accentColor: '#e8c474' },
      { x: 0.51, bodyColor: '#8f2438', accentColor: '#f0e2c6' },
    ];
    const cuffMat = new THREE.MeshPhysicalMaterial({
      color: '#f5ede0',
      roughness: 0.94,
      sheen: 0.5,
    });

    const stockingPivots: THREE.Group[] = [];
    for (const spec of stockingSpecs) {
      // Brass mantel stocking hook
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 14), brassMat);
      hook.position.set(spec.x, 1.24, 0.38);
      stockingsParent.add(hook);

      const pivot = new THREE.Group();
      pivot.position.set(spec.x, 1.24, 0.39);
      stockingsParent.add(pivot);
      stockingPivots.push(pivot);

      const knitMat = new THREE.MeshPhysicalMaterial({
        color: spec.bodyColor,
        roughness: 0.88,
        sheen: 0.65,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        roughness: 0.72,
      });

      // Plush white fleece cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.085, 16), cuffMat);
      cuff.position.set(0, -0.055, 0);
      cuff.scale.set(1.15, 1, 0.7);
      pivot.add(cuff);

      // Knit leg shaft
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.22, 16), knitMat);
      leg.position.set(0, -0.19, 0);
      leg.scale.set(1.1, 1, 0.68);
      pivot.add(leg);

      // Festive horizontal knit stripe around leg
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.032, 16), accentMat);
      stripe.position.set(0, -0.17, 0);
      stripe.scale.set(1.1, 1, 0.7);
      pivot.add(stripe);

      // Rounded heel & toe boot curve pointing playfully to the side!
      const heel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), accentMat);
      heel.position.set(-0.01, -0.31, 0);
      heel.scale.set(1.05, 1, 0.72);
      pivot.add(heel);

      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.085, 8, 14), knitMat);
      foot.position.set(0.055, -0.33, 0);
      foot.rotation.z = Math.PI * 0.42;
      foot.scale.set(1, 1, 0.72);
      pivot.add(foot);

      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), accentMat);
      toe.position.set(0.11, -0.34, 0);
      toe.scale.set(1, 0.92, 0.72);
      pivot.add(toe);
    }

    return {
      fireMaterial,
      emberMaterial: embers.material,
      stockingPivots,
    };
  }

  /**
   * Grand Cozy Upright Christmas Piano + Animated 3D Keys + Sheet Music + Tufted Bench!
   */
  private buildUprightPiano(
    parent: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): {
    whiteKeys: THREE.Mesh[];
    pianoNoteMaterial: THREE.ShaderMaterial;
  } {
    const glossWalnut = walnutMat.clone();
    glossWalnut.roughness = 0.24;
    glossWalnut.metalness = 0.16;

    // Main tall upright body
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.24, 0.42), glossWalnut);
    upperBody.position.set(0, 0.62, -0.12);
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    parent.add(upperBody);

    // Top beveled lid + brass trim
    const topLid = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.05, 0.48), glossWalnut);
    topLid.position.set(0, 1.26, -0.1);
    parent.add(topLid);

    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.022, 0.025), brassMat);
    frontTrim.position.set(0, 1.18, 0.095);
    parent.add(frontTrim);

    // Keybed shelf extending forward + twin carved front legs
    const keybed = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 0.36), glossWalnut);
    keybed.position.set(0, 0.71, 0.22);
    keybed.castShadow = true;
    parent.add(keybed);

    for (const lx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.68, 12), glossWalnut);
      leg.position.set(lx, 0.34, 0.34);
      parent.add(leg);

      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.32), glossWalnut);
      cheek.position.set(lx * 1.06, 0.79, 0.22);
      parent.add(cheek);
    }

    // 14 individual animated 3D white keys + 10 ebony black keys
    const whiteKeyMat = new THREE.MeshPhysicalMaterial({
      color: '#faf4e8',
      roughness: 0.18,
      clearcoat: 0.8,
    });
    const blackKeyMat = new THREE.MeshStandardMaterial({
      color: '#141315',
      roughness: 0.26,
      metalness: 0.15,
    });

    const whiteKeys: THREE.Mesh[] = [];
    const whiteCount = 14;
    const keySpan = 1.24;
    const kw = keySpan / whiteCount;
    const blackPattern = [true, true, false, true, true, true, false];

    for (let i = 0; i < whiteCount; i++) {
      const kx = -keySpan / 2 + kw * (i + 0.5);
      const wKey = new THREE.Mesh(new THREE.BoxGeometry(kw - 0.008, 0.032, 0.22), whiteKeyMat);
      wKey.position.set(kx, 0.768, 0.24);
      wKey.userData.restY = 0.768;
      parent.add(wKey);
      whiteKeys.push(wKey);

      if (i < whiteCount - 1 && blackPattern[i % 7]) {
        const bKey = new THREE.Mesh(new THREE.BoxGeometry(kw * 0.56, 0.034, 0.13), blackKeyMat);
        bKey.position.set(kx + kw * 0.5, 0.792, 0.19);
        parent.add(bKey);
      }
    }

    // Music rack + Christmas Carol Sheet Music
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.022, 0.07), brassMat);
    rack.position.set(0, 0.87, 0.12);
    parent.add(rack);

    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.34),
      new THREE.MeshStandardMaterial({
        map: createSheetMusicTexture(),
        roughness: 0.52,
      }),
    );
    sheet.position.set(0, 1.03, 0.105);
    sheet.rotation.x = -0.14;
    parent.add(sheet);

    // 3 Brass Foot Pedals at bottom center
    for (const px of [-0.11, 0, 0.11]) {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.1), brassMat);
      pedal.position.set(px, 0.055, 0.12);
      parent.add(pedal);
    }

    // Twin warm brass candlestick sconces perched on piano lid
    const flameMat = new THREE.MeshStandardMaterial({
      color: '#fff2cc',
      emissive: '#ffae3e',
      emissiveIntensity: 2.15,
    });
    for (const cx of [-0.56, 0.56]) {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.03, 14), brassMat);
      holder.position.set(cx, 1.3, -0.02);
      parent.add(holder);
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.024, 0.15, 12),
        new THREE.MeshStandardMaterial({ color: '#f5ebd6', roughness: 0.5 }),
      );
      wax.position.set(cx, 1.385, -0.02);
      parent.add(wax);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.038, 8), flameMat);
      flame.position.set(cx, 1.48, -0.02);
      parent.add(flame);
    }

    // Matching tufted velvet piano bench
    const benchSeat = new THREE.Mesh(
      createRoundedBoxGeometry(0.76, 0.08, 0.36, 0.04, 0.015),
      new THREE.MeshPhysicalMaterial({ color: '#6b1f27', roughness: 0.65, sheen: 0.75 }),
    );
    benchSeat.position.set(0, 0.44, 0.84);
    parent.add(benchSeat);

    const benchFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.32), glossWalnut);
    benchFrame.position.set(0, 0.42, 0.84);
    parent.add(benchFrame);

    for (const bx of [-0.31, 0.31]) {
      for (const bz of [0.71, 0.97]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.42, 10), glossWalnut);
        leg.position.set(bx, 0.21, bz);
        parent.add(leg);
      }
    }

    // Rising golden music notes above piano keys when playing!
    const notes = createMusicNoteSprites(12);
    notes.points.position.set(0, 0.92, 0.25);
    parent.add(notes.points);

    return { whiteKeys, pianoNoteMaterial: notes.material };
  }

  private buildChristmasBell(
    parent: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.28), brassMat);
    bracket.position.set(0, 0.04, -0.14);
    parent.add(bracket);

    const pivot = new THREE.Group();
    parent.add(pivot);

    const ribbon = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.015, 10, 18),
      new THREE.MeshStandardMaterial({ color: '#a8222e', roughness: 0.5 }),
    );
    ribbon.position.y = -0.02;
    pivot.add(ribbon);

    const bellGold = new THREE.MeshStandardMaterial({
      color: '#f2cb72',
      metalness: 0.92,
      roughness: 0.16,
      emissive: '#5e3c0e',
      emissiveIntensity: 0.25,
    });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bellGold,
    );
    dome.position.y = -0.1;
    pivot.add(dome);

    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.115, 0.13, 22, 1, true), bellGold);
    flare.position.y = -0.165;
    pivot.add(flare);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 10, 24), bellGold);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -0.228;
    pivot.add(lip);

    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), brassMat);
    clapper.position.y = -0.238;
    pivot.add(clapper);

    return pivot;
  }

  private buildGiftBox(parent: THREE.Group, brassMat: THREE.MeshStandardMaterial): void {
    const velvetMat = new THREE.MeshPhysicalMaterial({
      color: '#9e1f2c',
      roughness: 0.52,
      metalness: 0.05,
      sheen: 0.85,
      sheenColor: new THREE.Color('#ff7a88'),
      sheenRoughness: 0.42,
    });
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: '#f4cd74',
      roughness: 0.22,
      metalness: 0.78,
      clearcoat: 0.5,
      emissive: '#5c3c0a',
      emissiveIntensity: 0.35,
    });

    const base = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.34, 0.42, 0.045, 0.016), velvetMat);
    base.castShadow = true;
    base.receiveShadow = true;
    parent.add(base);

    const lid = new THREE.Mesh(createRoundedBoxGeometry(0.455, 0.082, 0.455, 0.048, 0.014), velvetMat);
    lid.position.y = 0.32;
    lid.castShadow = true;
    parent.add(lid);

    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.464, 0.41, 0.068), ribbonMat);
    rib1.position.y = 0.205;
    parent.add(rib1);

    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.41, 0.464), ribbonMat);
    rib2.position.y = 0.205;
    parent.add(rib2);

    for (let i = 0; i < 6; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.018, 12, 24), ribbonMat);
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      loop.position.set(Math.cos(ang) * 0.058, 0.445, Math.sin(ang) * 0.058);
      loop.rotation.set(Math.PI * 0.34, ang, 0);
      parent.add(loop);
    }

    for (const side of [-1, 1]) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.43, 0),
        new THREE.Vector3(side * 0.14, 0.44, 0.14),
        new THREE.Vector3(side * 0.22, 0.36, 0.23),
        new THREE.Vector3(side * 0.25, 0.24, 0.26),
      ]);
      parent.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.015, 6, false), ribbonMat));
    }

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), brassMat);
    knot.position.y = 0.435;
    parent.add(knot);
  }

  private buildAccentGift(
    boxColor: string,
    ribbonColor: string,
    w: number,
    h: number,
    d: number,
  ): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      createRoundedBoxGeometry(w, h, d, Math.min(w, d) * 0.12, 0.01),
      new THREE.MeshPhysicalMaterial({
        color: boxColor,
        roughness: 0.46,
        sheen: 0.55,
      }),
    );
    box.castShadow = true;
    g.add(box);

    const ribMat = new THREE.MeshStandardMaterial({
      color: ribbonColor,
      metalness: 0.74,
      roughness: 0.24,
    });
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.008, h + 0.008, 0.034), ribMat);
    r1.position.y = h / 2;
    g.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.034, h + 0.008, d + 0.008), ribMat);
    r2.position.y = h / 2;
    g.add(r2);

    // Small sculpted bow on top
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 16), ribMat);
      bow.position.y = h + 0.018;
      bow.rotation.set(Math.PI * 0.35, a, 0);
      g.add(bow);
    }
    return g;
  }

  private buildGoldenArtemisKeepsake(brassMat: THREE.MeshStandardMaterial): THREE.Group {
    const group = new THREE.Group();
    group.name = 'ArtemisGoldenKeepsake';

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.09, 28), brassMat.clone());
    plinth.position.y = 0.045;
    group.add(plinth);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.016, 12, 32),
      new THREE.MeshStandardMaterial({
        color: '#ffe39a',
        emissive: '#d89a32',
        emissiveIntensity: 0.85,
        metalness: 0.85,
        roughness: 0.2,
      }),
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.095;
    group.add(collar);

    const rocketMat = new THREE.MeshStandardMaterial({
      color: '#f7d88a',
      metalness: 0.9,
      roughness: 0.18,
      emissive: '#754c12',
      emissiveIntensity: 0.45,
    });
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.22, 18), rocketMat);
    hull.position.y = 0.24;
    group.add(hull);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 18), rocketMat);
    nose.position.y = 0.392;
    group.add(nose);

    const coreLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 12),
      new THREE.MeshStandardMaterial({
        color: '#fff2d0',
        emissive: '#ffb84d',
        emissiveIntensity: 2.0,
      }),
    );
    coreLight.position.y = 0.135;
    group.add(coreLight);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.06), rocketMat);
      fin.position.set(Math.cos(ang) * 0.048, 0.16, Math.sin(ang) * 0.048);
      fin.rotation.y = -ang;
      group.add(fin);
    }

    const ringMat = new THREE.MeshStandardMaterial({
      color: '#f2cf7e',
      metalness: 0.92,
      roughness: 0.16,
      emissive: '#8f6018',
      emissiveIntensity: 0.55,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.008, 12, 48), ringMat);
    ring1.position.y = 0.27;
    ring1.rotation.set(0.55, 0.3, 0.4);
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.006, 12, 48), ringMat);
    ring2.position.y = 0.27;
    ring2.rotation.set(-0.65, 0.8, -0.3);
    group.add(ring2);

    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 32, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#fff6e4',
        transparent: true,
        opacity: 0.26,
        roughness: 0.06,
        metalness: 0.05,
        depthWrite: false,
      }),
    );
    globe.position.y = 0.27;
    group.add(globe);

    return group;
  }

  private buildBedFrame(
    parent: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
    darkBronzeMat: THREE.MeshStandardMaterial,
  ): void {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.36, 2.26), walnutMat);
    base.position.y = 0.18;
    base.castShadow = true;
    base.receiveShadow = true;
    parent.add(base);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.042, 2.3), brassMat);
    rail.position.y = 0.35;
    parent.add(rail);

    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.08, 0.11), walnutMat);
    headboard.position.set(0, 0.7, 1.12);
    headboard.castShadow = true;
    parent.add(headboard);

    const cushion = new THREE.Mesh(
      createRoundedBoxGeometry(1.48, 0.66, 0.08, 0.06, 0.02),
      new THREE.MeshPhysicalMaterial({
        color: '#4f281f',
        roughness: 0.72,
        sheen: 0.75,
        sheenColor: new THREE.Color('#a66448'),
      }),
    );
    cushion.rotation.x = Math.PI / 2;
    cushion.position.set(0, 1.12, 1.07);
    parent.add(cushion);

    const btnGeo = new THREE.SphereGeometry(0.018, 10, 8);
    for (const bx of [-0.52, -0.17, 0.17, 0.52]) {
      for (const by of [0.76, 0.98]) {
        const btn = new THREE.Mesh(btnGeo, brassMat);
        btn.position.set(bx, by, 1.055);
        parent.add(btn);
      }
    }

    const headBrass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.13), darkBronzeMat);
    headBrass.position.set(0, 1.24, 1.12);
    parent.add(headBrass);

    const mattress = new THREE.Mesh(
      createRoundedBoxGeometry(1.48, 0.23, 2.12, 0.08, 0.03),
      new THREE.MeshPhysicalMaterial({
        color: '#eee5d7',
        roughness: 0.9,
        sheen: 0.4,
      }),
    );
    mattress.position.set(0, 0.36, 0);
    mattress.receiveShadow = true;
    parent.add(mattress);

    const pillowMat = new THREE.MeshPhysicalMaterial({
      color: '#f5ece0',
      roughness: 0.88,
      sheen: 0.5,
    });
    const pillowGeo = new THREE.SphereGeometry(0.32, 24, 18);
    pillowGeo.scale(0.95, 0.3, 0.68);
    for (const px of [-0.36, 0.36]) {
      const pillow = new THREE.Mesh(pillowGeo, pillowMat);
      pillow.position.set(px, 0.655, 0.76);
      pillow.rotation.x = -0.16;
      pillow.castShadow = true;
      pillow.userData.floatable = true;
      parent.add(pillow);
    }
  }

  private buildHiddenCard(parent: THREE.Group): void {
    const tex = createGreetingCardTexture();
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.008, 0.22), [
      new THREE.MeshStandardMaterial({ color: '#d7b56b', roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: '#d7b56b', roughness: 0.4 }),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.45,
        emissive: '#3d2a10',
        emissiveIntensity: 0.26,
      }),
      new THREE.MeshStandardMaterial({ color: '#ede2cb', roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: '#d7b56b', roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: '#d7b56b', roughness: 0.4 }),
    ]);
    card.name = 'HiddenHolidayCardMesh';
    parent.add(card);
  }

  /**
   * Fixed Captain's Desk with TRUE HOLLOW 3-sided recessed drawer bay (no front occlusion!)
   */
  private buildDesk(
    parent: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): void {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.78), walnutMat);
    top.position.y = 0.77;
    top.castShadow = true;
    top.receiveShadow = true;
    parent.add(top);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.018, 0.8), brassMat);
    trim.position.y = 0.74;
    parent.add(trim);

    for (const lx of [-0.78, 0.78]) {
      for (const lz of [-0.31, 0.31]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.74, 12), walnutMat);
        leg.position.set(lx, 0.37, lz);
        leg.castShadow = true;
        parent.add(leg);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.08, 12), brassMat);
        foot.position.set(lx, 0.04, lz);
        parent.add(foot);
      }
    }

    // Hollow recessed drawer housing bay (left wall, right wall, back wall, bottom shelf — OPEN front!)
    const bayLeft = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.62), walnutMat);
    bayLeft.position.set(-0.35, 0.66, 0.02);
    parent.add(bayLeft);

    const bayRight = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.62), walnutMat);
    bayRight.position.set(0.35, 0.66, 0.02);
    parent.add(bayRight);

    const bayBack = new THREE.Mesh(new THREE.BoxGeometry(0.735, 0.16, 0.03), walnutMat);
    bayBack.position.set(0, 0.66, -0.28);
    parent.add(bayBack);

    const bayBottom = new THREE.Mesh(new THREE.BoxGeometry(0.735, 0.024, 0.62), walnutMat);
    bayBottom.position.set(0, 0.575, 0.02);
    parent.add(bayBottom);

    // Side decorative aprons flanking the drawer cavity flush at z = +0.32
    for (const sx of [-0.57, 0.57]) {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.03), walnutMat);
      apron.position.set(sx, 0.665, 0.32);
      parent.add(apron);
    }

    // Digital cabin clock
    const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.07), brassMat);
    clockBody.position.set(-0.08, 0.855, -0.24);
    clockBody.rotation.y = 0.15;
    parent.add(clockBody);

    const clockFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.092),
      new THREE.MeshBasicMaterial({ map: createDigitalClockTexture() }),
    );
    clockFace.position.set(-0.074, 0.855, -0.203);
    clockFace.rotation.y = 0.15;
    parent.add(clockFace);

    // Banker's brass desk lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 18), brassMat);
    lampBase.position.set(-0.62, 0.815, -0.2);
    parent.add(lampBase);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.42, 10), brassMat);
    stem.position.set(-0.62, 1.02, -0.2);
    parent.add(stem);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.12, 0.11, 18),
      new THREE.MeshStandardMaterial({ color: '#1b4f3a', roughness: 0.35, metalness: 0.2 }),
    );
    lampShade.position.set(-0.56, 1.22, -0.15);
    lampShade.rotation.z = -0.32;
    parent.add(lampShade);

    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#ffefcc',
        emissive: '#ffba5c',
        emissiveIntensity: 1.95,
      }),
    );
    lampBulb.position.set(-0.55, 1.18, -0.15);
    parent.add(lampBulb);
  }

  /**
   * Complete 5-sided beveled sliding wooden drawer box aligned strictly flush with desk cavity!
   */
  private buildDeskDrawer(
    parent: THREE.Group,
    secretGiftSlot: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): void {
    const innerMat = new THREE.MeshStandardMaterial({ color: '#3b2116', roughness: 0.82 });
    const velvetLinerMat = new THREE.MeshStandardMaterial({ color: '#5c1820', roughness: 0.92 });

    // Front face plate sits flush at local z = +0.29 (world desk z = 0.04 + 0.29 = 0.33, matching apron!)
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.135, 0.032), walnutMat);
    face.position.set(0, 0, 0.29);
    face.castShadow = true;
    parent.add(face);

    const faceTrim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.105, 0.008), brassMat);
    faceTrim.position.set(0, 0, 0.307);
    parent.add(faceTrim);

    // Sculpted arched brass drawer pull handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 10, 22, Math.PI), brassMat);
    handle.position.set(0, 0, 0.312);
    handle.rotation.x = Math.PI / 2;
    parent.add(handle);

    // Side & back walls of drawer box
    for (const sx of [-0.3, 0.3]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.105, 0.54), innerMat);
      wall.position.set(sx, -0.01, 0.015);
      parent.add(wall);
    }
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.105, 0.022), innerMat);
    backWall.position.set(0, -0.01, -0.25);
    parent.add(backWall);

    // Recessed crimson velvet drawer liner bottom
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.018, 0.53), velvetLinerMat);
    bottom.position.set(0, -0.056, 0.015);
    parent.add(bottom);

    // Polaroid snapshot inside recessed drawer
    const polaroid = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.19),
      new THREE.MeshStandardMaterial({
        map: createPolaroidTexture(),
        roughness: 0.45,
      }),
    );
    polaroid.rotation.set(-Math.PI / 2, 0, -0.18);
    polaroid.position.set(-0.13, -0.044, 0.08);
    parent.add(polaroid);

    // Brass pocket compass inside drawer
    const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 20), brassMat);
    compass.position.set(-0.02, -0.038, -0.12);
    parent.add(compass);

    // Secret Mini-Gift resting neatly inside drawer right half
    const miniGift = this.buildAccentGift('#8f212d', '#f2ca70', 0.11, 0.085, 0.11);
    secretGiftSlot.add(miniGift);
  }

  private buildWallBookshelf(
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const g = new THREE.Group();
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.28), walnutMat);
    g.add(shelf);

    for (const bz of [-0.46, 0.46]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.026), brassMat);
      bracket.position.set(-0.02, -0.07, bz);
      g.add(bracket);
    }

    const bookColors = ['#7d2028', '#1d4436', '#213654', '#7a5228', '#52293e', '#2d4b42'];
    for (let i = 0; i < 9; i++) {
      const bh = 0.2 + (i % 3) * 0.04;
      const bt = 0.042;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, bh, bt),
        new THREE.MeshStandardMaterial({
          color: bookColors[i % bookColors.length],
          roughness: 0.65,
        }),
      );
      book.position.set(0.01, bh / 2 + 0.02, -0.45 + i * 0.056);
      book.rotation.x = i === 8 ? 0.18 : 0;
      g.add(book);
    }

    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.03, 14), brassMat);
    lanternBase.position.set(0.01, 0.035, 0.42);
    g.add(lanternBase);

    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.13, 14),
      new THREE.MeshStandardMaterial({
        color: '#ffedc4',
        emissive: '#ffb24c',
        emissiveIntensity: 1.85,
      }),
    );
    lanternGlass.position.set(0.01, 0.115, 0.42);
    g.add(lanternGlass);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.055, 14), brassMat);
    lanternCap.position.set(0.01, 0.205, 0.42);
    g.add(lanternCap);

    return g;
  }

  private buildBedsideGlobeLamp(brassMat: THREE.MeshStandardMaterial): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.028, 20), brassMat);
    base.position.y = 0.014;
    g.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 12), brassMat);
    stem.position.y = 0.13;
    g.add(stem);

    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 22, 18),
      new THREE.MeshStandardMaterial({
        color: '#fff1d4',
        emissive: '#ffb860',
        emissiveIntensity: 1.65,
        roughness: 0.28,
      }),
    );
    globe.position.y = 0.28;
    g.add(globe);
    return g;
  }

  private buildVinylPlayer(
    parent: THREE.Group,
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): {
    platter: THREE.Group;
    tonearm: THREE.Group;
    musicNoteMaterial: THREE.ShaderMaterial;
  } {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.072, 0.38), walnutMat);
    plinth.position.y = 0.036;
    plinth.castShadow = true;
    parent.add(plinth);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.012, 0.39), brassMat);
    trim.position.y = 0.072;
    parent.add(trim);

    const platter = new THREE.Group();
    platter.position.set(-0.04, 0.082, 0);
    parent.add(platter);

    const metalBase = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.014, 32), brassMat);
    platter.add(metalBase);

    const vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.006, 36),
      new THREE.MeshStandardMaterial({
        map: createVinylTexture(),
        roughness: 0.22,
        metalness: 0.24,
      }),
    );
    vinylDisc.position.y = 0.01;
    platter.add(vinylDisc);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 10), brassMat);
    spindle.position.y = 0.018;
    platter.add(spindle);

    const tonearm = new THREE.Group();
    tonearm.position.set(0.17, 0.095, -0.11);
    parent.add(tonearm);

    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.032, 16), brassMat);
    tonearm.add(pivot);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.21, 10), brassMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0.01, 0.1);
    tonearm.add(arm);

    const headshell = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.012, 0.036),
      new THREE.MeshStandardMaterial({ color: '#1b1a1c', roughness: 0.4 }),
    );
    headshell.position.set(-0.01, 0.006, 0.205);
    headshell.rotation.y = 0.25;
    tonearm.add(headshell);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.008, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#ffc964',
        emissive: '#ffa230',
        emissiveIntensity: 1.65,
      }),
    );
    led.position.set(0.18, 0.08, 0.14);
    parent.add(led);

    const notes = createMusicNoteSprites(10);
    notes.points.position.set(-0.04, 0.14, 0);
    parent.add(notes.points);

    return { platter, tonearm, musicNoteMaterial: notes.material };
  }

  private buildCoffeeCup(
    parent: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.ShaderMaterial {
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.052, 0.012, 24),
      new THREE.MeshStandardMaterial({ color: '#ebe1d0', roughness: 0.22 }),
    );
    saucer.position.y = 0.006;
    parent.add(saucer);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.095, 22),
      new THREE.MeshPhysicalMaterial({
        color: '#992a32',
        roughness: 0.22,
        clearcoat: 0.7,
      }),
    );
    mug.position.y = 0.058;
    mug.castShadow = true;
    parent.add(mug);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.004, 10, 24), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.105;
    parent.add(rim);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 10, 18, Math.PI), brassMat);
    handle.position.set(0.046, 0.06, 0);
    handle.rotation.z = -Math.PI / 2;
    parent.add(handle);

    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.043, 20),
      new THREE.MeshStandardMaterial({ color: '#2b160c', roughness: 0.1 }),
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.098;
    parent.add(coffee);

    const steam = createCoffeeSteamParticles(26);
    steam.points.position.set(0, 0.11, 0);
    steam.points.userData.ignoreCad = true;
    parent.add(steam.points);

    return steam.material;
  }

  private buildAstronautPlush(
    parent: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): void {
    const suitMat = new THREE.MeshPhysicalMaterial({
      color: '#f2ece1',
      roughness: 0.85,
      sheen: 0.4,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#b8323c', roughness: 0.65 });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: '#ffca66',
      metalness: 0.94,
      roughness: 0.08,
      clearcoat: 1.0,
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.075, 10, 18), suitMat);
    torso.position.y = 0.11;
    torso.castShadow = true;
    parent.add(torso);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 10, 20), trimMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.175;
    parent.add(scarf);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.082, 22, 18), suitMat);
    helmet.position.y = 0.255;
    helmet.castShadow = true;
    parent.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.066,
        20,
        16,
        -Math.PI * 0.35,
        Math.PI * 0.7,
        Math.PI * 0.26,
        Math.PI * 0.45,
      ),
      visorMat,
    );
    visor.position.set(0, 0.255, 0.024);
    parent.add(visor);

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.11, 14), trimMat);
    hat.position.set(0.012, 0.365, -0.008);
    hat.rotation.z = -0.22;
    parent.add(hat);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), suitMat);
    pom.position.set(0.036, 0.415, -0.01);
    parent.add(pom);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.05), brassMat);
    pack.position.set(0, 0.13, -0.07);
    parent.add(pack);

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.055, 6, 12), suitMat);
      arm.position.set(sx * 0.082, 0.13, 0.02);
      arm.rotation.z = sx * 0.55;
      arm.rotation.x = 0.4;
      parent.add(arm);

      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.045, 6, 12), trimMat);
      boot.position.set(sx * 0.042, 0.028, 0.068);
      boot.rotation.x = Math.PI / 2;
      parent.add(boot);
    }
  }

  private buildTelemetryConsole(
    parent: THREE.Group,
    darkBronzeMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.ShaderMaterial {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.08), darkBronzeMat);
    parent.add(housing);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.04), brassMat);
    bezel.position.z = -0.015;
    parent.add(bezel);

    const screenMat = createTelemetryScreenMaterial();
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.44), screenMat);
    screen.position.z = 0.042;
    screen.name = 'CabinTelemetryScreen';
    parent.add(screen);

    return screenMat;
  }

  private buildSideTable(
    walnutMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 28), walnutMat);
    top.position.y = 0.7;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.01, 10, 32), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.715;
    g.add(rim);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.68, 16), brassMat);
    stem.position.y = 0.34;
    g.add(stem);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.035, 24), brassMat);
    foot.position.y = 0.018;
    g.add(foot);
    return g;
  }

  private buildMiniArmillary(
    brassMat: THREE.MeshStandardMaterial,
    darkBronzeMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.035, 20), darkBronzeMat);
    base.position.y = 0.018;
    g.add(base);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11 - i * 0.014, 0.006, 10, 32), brassMat);
      ring.position.y = 0.16;
      ring.rotation.set(i * 0.6, i * 0.9, i * 0.4);
      g.add(ring);
    }

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 16, 12),
      new THREE.MeshStandardMaterial({
        color: '#ffe29c',
        emissive: '#d8932c',
        emissiveIntensity: 1.4,
        metalness: 0.7,
        roughness: 0.2,
      }),
    );
    core.position.y = 0.16;
    g.add(core);
    return g;
  }

  private buildSpaceshipExterior(
    shipParent: THREE.Group,
    thrusterSlot: THREE.Group,
    brassMat: THREE.MeshStandardMaterial,
  ): {
    thrusterMaterials: THREE.ShaderMaterial[];
    ionSparkMaterial: THREE.ShaderMaterial;
  } {
    const bronzeHullMat = new THREE.MeshStandardMaterial({
      color: '#a3754a',
      roughness: 0.3,
      metalness: 0.78,
    });
    const ivoryHullMat = new THREE.MeshStandardMaterial({
      color: '#e1d8c9',
      roughness: 0.34,
      metalness: 0.44,
    });
    const darkHullMat = new THREE.MeshStandardMaterial({
      color: '#1f222a',
      roughness: 0.44,
      metalness: 0.7,
    });
    const goldFoilMat = new THREE.MeshStandardMaterial({
      color: '#dba84b',
      roughness: 0.24,
      metalness: 0.92,
    });
    const crimsonAccentMat = new THREE.MeshStandardMaterial({
      color: '#9c2630',
      roughness: 0.4,
      metalness: 0.32,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#132a4f',
      roughness: 0.2,
      metalness: 0.8,
      emissive: '#0c1f3f',
      emissiveIntensity: 0.45,
    });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 5.4, 32), ivoryHullMat);
    fuselage.rotation.x = Math.PI / 2;
    shipParent.add(fuselage);

    const midBronze = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.78, 1.65, 32), bronzeHullMat);
    midBronze.rotation.x = Math.PI / 2;
    midBronze.position.z = -0.15;
    shipParent.add(midBronze);

    for (const sz of [-1.25, 1.0]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.74, 0.32, 32), crimsonAccentMat);
      band.rotation.x = Math.PI / 2;
      band.position.z = sz;
      shipParent.add(band);
    }

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.42), darkHullMat);
      pod.position.set(Math.cos(ang) * 1.68, Math.sin(ang) * 1.68, -2.05);
      pod.rotation.z = ang;
      shipParent.add(pod);
    }

    const noseRing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.56, 1.25, 32), goldFoilMat);
    noseRing.rotation.x = Math.PI / 2;
    noseRing.position.z = -3.32;
    shipParent.add(noseRing);

    const cabinViewportGlow = new THREE.Mesh(
      new THREE.SphereGeometry(1.06, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({
        color: '#ffe0a3',
        emissive: '#ffb652',
        emissiveIntensity: 2.5,
        roughness: 0.14,
      }),
    );
    cabinViewportGlow.rotation.x = -Math.PI / 2;
    cabinViewportGlow.position.z = -3.48;
    shipParent.add(cabinViewportGlow);

    const domeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.28, 24), brassMat);
    domeCollar.position.set(0, 1.68, -0.5);
    shipParent.add(domeCollar);

    const dorsalDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.74, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: '#ffe6ba',
        emissive: '#9c6324',
        emissiveIntensity: 0.72,
        roughness: 0.06,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.74,
      }),
    );
    dorsalDome.position.set(0, 1.78, -0.5);
    shipParent.add(dorsalDome);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.0, 10), brassMat);
    mast.position.set(0, 2.05, 1.45);
    shipParent.add(mast);

    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.35),
      goldFoilMat,
    );
    dish.position.set(0, 2.58, 1.45);
    dish.rotation.x = Math.PI * 0.72;
    shipParent.add(dish);

    for (const sy of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 1.85), ivoryHullMat);
      fin.position.set(0, sy * 2.15, 3.1);
      shipParent.add(fin);

      const finRim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 1.88), goldFoilMat);
      finRim.position.set(0, sy * 2.86, 3.1);
      shipParent.add(finRim);
    }

    for (const rz of [-2.4, -0.4, 1.7]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.07, 12, 32), brassMat);
      rib.position.z = rz;
      shipParent.add(rib);
    }

    const aftModule = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.52, 1.8, 28), darkHullMat);
    aftModule.rotation.x = Math.PI / 2;
    aftModule.position.z = 3.55;
    shipParent.add(aftModule);

    for (const side of [-1, 1]) {
      for (const tz of [-0.25, 0.25]) {
        const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 10), brassMat);
        boom.rotation.z = Math.PI / 2;
        boom.position.set(side * 2.4, 0, 0.4 + tz);
        shipParent.add(boom);
      }

      const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.06, 1.72), goldFoilMat);
      panelFrame.position.set(side * 4.55, 0, 0.4);
      panelFrame.rotation.x = 0.22;
      shipParent.add(panelFrame);

      const cells = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.08, 1.56), solarMat);
      cells.position.set(side * 4.55, 0, 0.4);
      cells.rotation.x = 0.22;
      shipParent.add(cells);

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshStandardMaterial({
          color: side < 0 ? '#ff5460' : '#58ff9a',
          emissive: side < 0 ? '#ff2a38' : '#26ff78',
          emissiveIntensity: 3.9,
        }),
      );
      navLight.position.set(side * 6.55, 0.04, 0.4);
      shipParent.add(navLight);
    }

    const thrusterMaterials: THREE.ShaderMaterial[] = [];
    const nozzleOffsets: [number, number, number][] = [
      [0, 0.48, 4.6],
      [-0.68, -0.42, 4.6],
      [0.68, -0.42, 4.6],
    ];

    for (const [nx, ny, nz] of nozzleOffsets) {
      const bell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.48, 0.78, 22, 1, true),
        darkHullMat,
      );
      bell.rotation.x = Math.PI / 2;
      bell.position.set(nx, ny, nz);
      shipParent.add(bell);

      const coreGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 20),
        new THREE.MeshBasicMaterial({ color: '#fff4d4', side: THREE.DoubleSide }),
      );
      coreGlow.position.set(nx, ny, nz + 0.16);
      shipParent.add(coreGlow);

      const outerMat = createThrusterPlumeMaterial();
      thrusterMaterials.push(outerMat);
      const outerGeo = new THREE.ConeGeometry(0.54, 4.4, 24, 16, true);
      outerGeo.translate(0, -2.2, 0);
      outerGeo.rotateX(-Math.PI / 2);
      const outerPlume = new THREE.Mesh(outerGeo, outerMat);
      outerPlume.position.set(nx, ny, nz + 0.35);
      outerPlume.userData.ignoreCad = true;
      thrusterSlot.add(outerPlume);

      const innerMat = createThrusterPlumeMaterial();
      innerMat.uniforms.uMidColor.value.set('#ffe499');
      thrusterMaterials.push(innerMat);
      const innerGeo = new THREE.ConeGeometry(0.26, 2.5, 18, 12, true);
      innerGeo.translate(0, -1.25, 0);
      innerGeo.rotateX(-Math.PI / 2);
      const innerPlume = new THREE.Mesh(innerGeo, innerMat);
      innerPlume.position.set(nx, ny, nz + 0.32);
      innerPlume.userData.ignoreCad = true;
      thrusterSlot.add(innerPlume);
    }

    const ionSparks = createSpaceIonSparks(165);
    thrusterSlot.add(ionSparks.points);

    return { thrusterMaterials, ionSparkMaterial: ionSparks.material };
  }
}
