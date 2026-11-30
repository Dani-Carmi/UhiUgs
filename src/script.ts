import * as THREE from 'three';

const canvas: HTMLCanvasElement | null = document.querySelector('canvas.webgl');
if (!canvas) throw new Error('Canvas element .webgl was not found.');
