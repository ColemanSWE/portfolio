import * as THREE from 'three';

// A small pool of reusable objects moves between the bubbles and the hero scene.
export function prizes(scene: THREE.Scene, portrait: HTMLCanvasElement, name: HTMLCanvasElement) {
  // Colour the existing monochrome map before wrapping it around the miniature.
  const map = document.createElement('canvas');
  map.width = 512;
  map.height = 256;
  const ocean = map.getContext('2d')!;
  ocean.fillStyle = '#6378dc';
  ocean.fillRect(0, 0, map.width, map.height);
  const globe = new THREE.CanvasTexture(map);
  const land = new Image();
  land.onload = () => {
    ocean.drawImage(land, 0, 0, map.width, map.height);
    ocean.globalCompositeOperation = 'multiply';
    ocean.fillStyle = '#a4ffce';
    ocean.fillRect(0, 0, map.width, map.height);
    ocean.globalCompositeOperation = 'screen';
    ocean.fillStyle = '#5364d6';
    ocean.fillRect(0, 0, map.width, map.height);
    globe.needsUpdate = true;
  };
  land.src = '/textures/land.png';
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 32, 20),
    new THREE.MeshBasicMaterial({ map: globe }),
  );
  const icons = ['✦', '💾', 'Lulu', 'Hero'].map((label) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const g = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    if (label === 'Lulu') {
      const cat = new Image();
      cat.onload = () => {
        g.beginPath();
        g.arc(96, 96, 86, 0, Math.PI * 2);
        g.clip();
        g.drawImage(cat, 0, 0, 192, 192);
        texture.needsUpdate = true;
      };
      cat.src = '/_next/image?url=%2Flulu%2FIMG_0790.jpg&w=256&q=75';
    } else if (label === 'Hero') {
      g.drawImage(portrait, 0, 34, 192, 124);
      g.drawImage(name, 0, 34, 192, 124);
    } else {
      const gradient = g.createLinearGradient(0, 0, 180, 180);
      ['#b2ffef', '#efbbff', '#55428e', '#ffffff', '#b0d7ff'].forEach((color, i) =>
        gradient.addColorStop(i / 4, color),
      );
      g.fillStyle = gradient;
      g.font = '156px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 96, 100);
    }
    return new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 1.38),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }),
    );
  });
  const pool = [...icons, earth].map((mesh) => ({ mesh, age: 0 }));
  let next = Math.floor(Math.random() * pool.length);
  return {
    add(b: THREE.Mesh, r: number) {
      const item = pool[next];
      next = (next + 1) % pool.length;
      if (item.mesh.parent) return;
      item.mesh.scale.setScalar(r);
      item.mesh.position.set(0, 0, 0);
      b.add(item.mesh);
    },
    release(b: THREE.Mesh, reduce: boolean) {
      const item = pool.find((i) => i.mesh.parent === b);
      if (!item) return;
      item.mesh.removeFromParent();
      if (reduce) return;
      item.mesh.position.copy(b.position);
      item.mesh.position.z = 2.3;
      scene.add(item.mesh);
      item.age = 0;
    },
    frame(dt: number, t: number) {
      for (const { mesh } of pool) {
        if (!mesh.parent) continue;
        mesh.rotation.z = mesh.parent === scene ? t * 3 : -mesh.parent.rotation.z;
        if (mesh === earth) mesh.rotation.y = t * 1.6;
      }
      for (const item of pool) {
        if (item.mesh.parent !== scene) continue;
        item.age += dt;
        item.mesh.position.y += (2.6 - 8 * item.age) * dt;
        item.mesh.position.x += 0.45 * dt;
        if (item.age > 0.55) item.mesh.scale.multiplyScalar(Math.exp(-dt * 7));
        if (item.age > 1.1) item.mesh.removeFromParent();
      }
    },
    dispose() {
      for (const { mesh } of pool) {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
    },
  };
}
