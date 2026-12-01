declare module "Tile" {
  type TileData = {
    width: number;
    height: number;
    values: Float32Array | Float64Array | Int16Array | Int32Array | Uint16Array | Uint32Array | Uint8Array;
    originX: number;
    originY: number;
    resolutionX: number;
    resolutionY: number;
    min: number;
    max: number;
    noData: number | null;
  };
}