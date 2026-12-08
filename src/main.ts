import * as THREE from "three";
import { fromBlob } from "geotiff";
import { TileData } from "Tile";
import { scene } from "./scene";
import { renderer } from "./renderer";
import { camera } from "./camera";
import { controls } from "./controls";
import { renderTerrain } from "./rendering";

async function loadGeoTiff(
  openTiff: () => ReturnType<typeof fromBlob>,
): Promise<void> {
  try {
    const tiff = await openTiff();
    const image = await tiff.getImage();
    const width = image.getWidth();
    const height = image.getHeight();
    const origin = image.getOrigin();
    const resolution = image.getResolution();
    const geoKeys = image.getGeoKeys();
    const noData = image.getGDALNoData();
    if (!origin || !resolution || !geoKeys)
      throw new Error("The file is missing GeoTIFF georeferencing metadata.");
    if (image.getSamplesPerPixel() !== 1)
      throw new Error(
        "This first pass expects a single-band elevation GeoTIFF.",
      );
    if (geoKeys.ProjectedCSTypeGeoKey !== 32632) {
      throw new Error(
        `This one-tile test expects EPSG:32632. Found EPSG:${geoKeys.ProjectedCSTypeGeoKey ?? "unknown"}.`,
      );
    }

    const raster = await image.readRasters({ samples: [0], interleave: true });
    const values = raster as TileData["values"];
    let min = Infinity;
    let max = -Infinity;
    // Find the minimum and maximum elevation values
    for (let i = 0; i < values.length; i += 1) {
      const value = values[i];
      if (!Number.isFinite(value) || value === noData) continue;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max))
      throw new Error("No valid elevation pixels were found.");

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
    const status = document.querySelector<HTMLElement>("#status");
    if (status)
      status.textContent = `Loaded ${width.toLocaleString()} × ${height.toLocaleString()} elevation pixels.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Could not load GeoTIFF:", error);
    const status = document.querySelector<HTMLElement>("#status");
    if (status) status.textContent = `Could not load GeoTIFF: ${message}`;
  }
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

await loadGeoTiff(async () => {
  const response = await fetch("/.tif/w50555_s10.tif");
  if (!response.ok)
    throw new Error(`TIFF request failed with HTTP ${response.status}.`);
  return fromBlob(await response.blob());
});

function animate(): void {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
