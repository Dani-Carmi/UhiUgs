import * as THREE from 'three';

export const hemisphereLight = new THREE.HemisphereLight(0xe4f1ff, 0x24313a, 2.2);
export const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-25_000, 40_000, 30_000);