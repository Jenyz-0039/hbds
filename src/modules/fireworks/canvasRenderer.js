import { Color, Matrix4, Vector3 } from 'three';

export function createCanvasRenderer(frames) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const matrix = new Matrix4();
  const position = new Vector3();
  const topLeft = new Vector3(), topRight = new Vector3(), bottomLeft = new Vector3();
  const color = new Color();
  let width, height, camera;

  function project(point) {
    point.project(camera);
    point.x = (point.x + 1) * width / 2;
    point.y = (1 - point.y) * height / 2;
    return point;
  }

  function drawPixels(mesh) {
    if (!mesh.visible) return;
    const projectionScale = camera.projectionMatrix.elements[5] * height / 2;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const size = matrix.elements[0];
      if (size < .001) continue;
      position.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      const depth = camera.position.z - position.z;
      if (depth <= camera.near) continue;
      project(position);
      const pixels = Math.max(1, size * projectionScale / depth);
      mesh.getColorAt(i, color);
      ctx.fillStyle = color.getStyle();
      ctx.fillRect(position.x - pixels / 2, position.y - pixels / 2, pixels, pixels);
    }
  }

  function drawFrame(mesh) {
    if (!mesh.visible || mesh.material.opacity < .001) return;
    const { width, height } = mesh.geometry.parameters;
    project(topLeft.set(-width / 2, height / 2, 0).applyMatrix4(mesh.matrixWorld));
    project(topRight.set(width / 2, height / 2, 0).applyMatrix4(mesh.matrixWorld));
    project(bottomLeft.set(-width / 2, -height / 2, 0).applyMatrix4(mesh.matrixWorld));
    ctx.save();
    ctx.globalAlpha = mesh.material.opacity;
    ctx.transform(topRight.x - topLeft.x, topRight.y - topLeft.y,
      bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y, topLeft.x, topLeft.y);
    const image = mesh.material.map?.image;
    if (image) ctx.drawImage(image, 0, 0, 1, 1);
    else {
      ctx.fillStyle = mesh.material.color.getStyle();
      ctx.fillRect(0, 0, 1, 1);
    }
    ctx.restore();
  }

  return {
    domElement: canvas,
    setPixelRatio() {},
    setSize(w, h) {
      width = canvas.width = Math.max(1, Math.round(w));
      height = canvas.height = Math.max(1, Math.round(h));
    },
    render(scene, activeCamera) {
      camera = activeCamera;
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      ctx.clearRect(0, 0, width, height);
      scene.traverse(mesh => {
        if (mesh.isInstancedMesh) drawPixels(mesh);
      });
      for (const frame of frames) drawFrame(frame);
    },
    dispose() {},
  };
}
