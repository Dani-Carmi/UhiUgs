import * as THREE from 'three';
import { hemisphereLight, sun } from './light';
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#101418');
scene.add(hemisphereLight);
scene.add(sun);