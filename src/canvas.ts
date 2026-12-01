export const getCanvas: () => HTMLCanvasElement= () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.webgl');
    if (!canvas) throw new Error('Canvas element .webgl was not found.');
    return canvas;
};