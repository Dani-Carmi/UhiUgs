import * as THREE from 'three';
import { TileData } from 'Tile';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PerspectiveCamera } from 'three';

export function fitCamera(data: TileData, camera: THREE.PerspectiveCamera, controls: OrbitControls<PerspectiveCamera>): void {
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