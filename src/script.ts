import * as THREE from 'three';
import { fromBlob } from 'geotiff';
import { TileData } from 'Tile';
import { scene } from './scene';
import { renderer } from './renderer';
import { camera } from './camera';
import { controls } from './controls';

scene.add(new THREE.HemisphereLight(0xe4f1ff, 0x24313a, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-25_000, 40_000, 30_000);
scene.add(sun);

let tile: TileData | null = null;
let terrain: THREE.Mesh | null = null;
let basePlane: THREE.Mesh | null = null;


function fitCamera(data: TileData): void {
    const widthSize = data.width * Math.abs(data.resolutionX);
    const heightSize = data.height * Math.abs(data.resolutionY);

    const horizontalSize = Math.max(widthSize, heightSize);
    
    // Average height for camera target
    const targetHeight = (data.min + data.max) / 2;
    controls.target.set(0, targetHeight, 0);
    camera.position.set(horizontalSize * 0.82, Math.max(data.max * 2.5, horizontalSize * 0.48), horizontalSize * 0.95);
    camera.near = 0.1;
    camera.far = horizontalSize * 10;
    camera.updateProjectionMatrix();
    controls.update();
}

function clearTerrain(): void {
  if (terrain) {
    scene.remove(terrain);
    terrain.geometry.dispose();
    (terrain.material as THREE.Material).dispose();
    terrain = null;
  }
  if (basePlane) {
    scene.remove(basePlane);
    basePlane.geometry.dispose();
    (basePlane.material as THREE.Material).dispose();
    basePlane = null;
  }
}

function renderTerrain(data: TileData): void {
  clearTerrain();
  tile = data;

  // About 250k vertices keep the 5,010 × 5,010 test tile responsive in WebGL.
  const gridWidth = Math.min(501, data.width);
  const gridHeight = Math.min(501, data.height);
  const vertexCount = gridWidth * gridHeight;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];
  const strideX = (data.width - 1) / (gridWidth - 1);
  const strideY = (data.height - 1) / (gridHeight - 1);

  for (let row = 0; row < gridHeight; row += 1) {
    const sourceRow = Math.round(row * strideY);
    for (let col = 0; col < gridWidth; col += 1) {
      const sourceCol = Math.round(col * strideX);
      const sourceIndex = sourceRow * data.width + sourceCol;
      const height = data.values[sourceIndex];
      const vertex = row * gridWidth + col;
      positions[vertex * 3] = (sourceCol - (data.width - 1) / 2) * Math.abs(data.resolutionX);
      positions[vertex * 3 + 1] = Number.isFinite(height) && height !== data.noData ? height : data.min;
      positions[vertex * 3 + 2] = ((data.height - 1) / 2 - sourceRow) * Math.abs(data.resolutionY);
      uvs[vertex * 2] = sourceCol / (data.width - 1);
      uvs[vertex * 2 + 1] = 1 - sourceRow / (data.height - 1);
    }
  }

  for (let row = 0; row < gridHeight - 1; row += 1) {
    for (let col = 0; col < gridWidth - 1; col += 1) {
      const a = row * gridWidth + col;
      const b = a + 1;
      const c = a + gridWidth;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  terrain = new THREE.Mesh(geometry, material);
  terrain.name = 'GeoTIFF elevation surface';
  scene.add(terrain);
  
  fitCamera(data);
}

async function loadGeoTiff(openTiff: () => ReturnType<typeof fromBlob>): Promise<void> {
  try {
    const tiff = await openTiff();
    const image = await tiff.getImage();
    const width = image.getWidth();
    const height = image.getHeight();
    const origin = image.getOrigin();
    const resolution = image.getResolution();
    const geoKeys = image.getGeoKeys();
    const noData = image.getGDALNoData();
    if (!origin || !resolution || !geoKeys) throw new Error('The file is missing GeoTIFF georeferencing metadata.');
    if (image.getSamplesPerPixel() !== 1) throw new Error('This first pass expects a single-band elevation GeoTIFF.');
    if (geoKeys.ProjectedCSTypeGeoKey !== 32632) {
      throw new Error(`This one-tile test expects EPSG:32632. Found EPSG:${geoKeys.ProjectedCSTypeGeoKey ?? 'unknown'}.`);
    }

    const raster = await image.readRasters({ samples: [0], interleave: true });
    const values = raster as TileData['values'];
    let min = Infinity;
    let max = -Infinity;
    // Find the minimum and maximum elevation values
    for (let i = 0; i < values.length; i += 1) {
      const value = values[i];
      if (!Number.isFinite(value) || value === noData) continue;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) throw new Error('No valid elevation pixels were found.');

    renderTerrain({
      width,
      height,
      values,
      originX: origin[0],
      originY: origin[1],
      resolutionX: resolution[0],
      resolutionY: resolution[1],
      min,
      max,
      noData,
    });
    const status = document.querySelector<HTMLElement>('#status');
    if (status) status.textContent = `Loaded ${width.toLocaleString()} × ${height.toLocaleString()} elevation pixels.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Could not load GeoTIFF:', error);
    const status = document.querySelector<HTMLElement>('#status');
    if (status) status.textContent = `Could not load GeoTIFF: ${message}`;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

await loadGeoTiff(async () => {
  const response = await fetch('/.tif/w50555_s10.tif');
  if (!response.ok) throw new Error(`TIFF request failed with HTTP ${response.status}.`);
  return fromBlob(await response.blob());
});

function animate(): void {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
