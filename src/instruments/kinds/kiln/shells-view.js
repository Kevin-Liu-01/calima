import * as THREE from 'three';

/**
 * THE KILN'S SHELLS, DRAWN (Milestone 3 wave 4, area C; IK4). A pool of six: a dark cinder shell on its lob from the
 * stack's mouth, and the shadow on the ground where it will land (from the lob's top to the impact: ./rules.js
 * shellWarning; it shrinks and darkens). Two materials, both unlit or plain, warmed while the kinds stand up, so a first
 * volley compiles nothing. The impact's dust is the machine's own puff (entities/machines/machine.js `_dustPuff`).
 */
const N = 6;

export class ShellsView {
  constructor(scene, groundAt) {
    this.scene = scene; this.groundAt = groundAt;
    this.group = new THREE.Group(); this.group.name = 'kiln-shells';
    this.ballGeo = new THREE.SphereGeometry(0.17, 10, 8);
    this.discGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    this.ballMat = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.6, metalness: 0.3 });
    this.slots = [];
    for (let i = 0; i < N; i++) {
      const ball = new THREE.Mesh(this.ballGeo, this.ballMat);
      const disc = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.01, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      ball.scale.setScalar(1e-3); disc.scale.setScalar(1e-3);
      ball.frustumCulled = disc.frustumCulled = false;
      this.group.add(ball, disc);
      this.slots.push({ ball, disc });
    }
    this._warm = 20;
    scene?.add(this.group);
  }

  /** `list`: YardsFight.inFlight(); `mouthOf(kilnId)`: the stack's mouth in the world now. */
  draw(list, mouthOf) {
    if (this._warm > 0 && !list.length) { if (--this._warm === 0) for (const s of this.slots) { s.ball.visible = false; s.disc.visible = false; } return; }
    this._warm = 0;
    for (let i = 0; i < N; i++) {
      const s = this.slots[i], q = list[i];
      const fly = q && q.u > 0 && q.u < 1;
      s.ball.visible = !!fly;
      if (fly) {
        const m = q.mouth || (q.key.mouth = mouthOf(q.kiln)), gy = this.groundAt(q.shell.x, q.shell.z), u = q.u;
        s.ball.scale.setScalar(1);
        s.ball.position.set(m.x + (q.shell.x - m.x) * u, m.y + (gy - m.y) * u + 4 * q.shell.top * u * (1 - u), m.z + (q.shell.z - m.z) * u);
      }
      const w = q?.warn?.shadow;
      s.disc.visible = !!w;
      if (w) { s.disc.position.set(w.x, this.groundAt(w.x, w.z) + 0.05, w.z); s.disc.scale.setScalar(w.r); s.disc.material.opacity = 0.5 * w.k; }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.ballGeo.dispose(); this.discGeo.dispose(); this.ballMat.dispose();
    for (const s of this.slots) s.disc.material.dispose();
  }
}
