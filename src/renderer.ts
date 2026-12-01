import * as THREE from 'three';
import { getCanvas } from './canvas';
export const renderer = new THREE.WebGLRenderer({ canvas: getCanvas(), antialias: true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);