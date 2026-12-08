import { TileData } from "Tile";
import * as THREE from "three";
import { scene } from "./scene";
import { controls } from "./controls";
import { camera } from "./camera";
import { fitCamera } from "./utils";

let tile: TileData | null = null;
let terrain: THREE.Mesh | null = null;
let basePlane: THREE.Mesh | null = null;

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

const parse = (
  gridHeight: number,
  gridWidth: number,
  strideY: number,
  strideX: number,
  positions: Float32Array,
  uvs: Float32Array,
  data: TileData,
  indices: number[],
) => {
  for (let row = 0; row < gridHeight; row += 1) {
    const sourceRow = Math.round(row * strideY);
    for (let col = 0; col < gridWidth; col += 1) {
      const sourceCol = Math.round(col * strideX);
      const sourceIndex = sourceRow * data.width + sourceCol;
      const height = data.values[sourceIndex];
      const vertex = row * gridWidth + col;
      positions[vertex * 3] =
        (sourceCol - (data.width - 1) / 2) * Math.abs(data.resolutionX);
      positions[vertex * 3 + 1] =
        Number.isFinite(height) && height !== data.noData ? height : data.min;
      positions[vertex * 3 + 2] =
        ((data.height - 1) / 2 - sourceRow) * Math.abs(data.resolutionY);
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
};

const buildMesh = (
  positions: Float32Array,
  colors: Float32Array,
  uvs: Float32Array,
  indices: number[],
) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const wireframe = new THREE.WireframeGeometry(geometry);
  const wireframeMaterial = new THREE.LineBasicMaterial();
  const wireframeMesh = new THREE.LineSegments(wireframe, wireframeMaterial);
  scene.add(wireframeMesh);
};

export function renderTerrain(data: TileData): void {
  clearTerrain();
  tile = data;

  const gridWidth = Math.min(50, data.width);
  const gridHeight = Math.min(50, data.height);
  const vertexCount = gridWidth * gridHeight;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];
  const strideX = (data.width - 1) / (gridWidth - 1);
  const strideY = (data.height - 1) / (gridHeight - 1);

  parse(gridHeight, gridWidth, strideY, strideX, positions, uvs, data, indices);
  buildMesh(positions, colors, uvs, indices);
  fitCamera(data, camera, controls);
}
