'use client';
import { useEffect, useRef, useState } from 'react';
import type { BufferGeometry, Material } from 'three';
export default function Bottle({ tone = 'cherry' }: { tone?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const toneRef = useRef(tone);
  const [failed, setFailed] = useState(false);
  useEffect(() => { toneRef.current = tone; }, [tone]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    const node = host.current;
    if (!node) return;
    (async () => {
      const T = await import('three/webgpu');
      const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
      const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
      if (disposed) return;
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(32, 1, .1, 100);
      camera.position.set(0, .6, 9.5); camera.lookAt(0, .1, 0);
      const renderer = new T.WebGPURenderer({ antialias: true, alpha: true, forceWebGL: new URLSearchParams(location.search).get('renderer') === 'webgl' });
      const resources: { dispose(): void }[] = [];
      const pmrem = new T.PMREMGenerator(renderer);
      let observer: ResizeObserver | undefined;
      let initializing = true, cleaned = false;
      let dragging = false, previous = 0, target = -.2, current = -.2, visible = true;
      function down(e: PointerEvent) { dragging = true; previous = e.clientX; node!.setPointerCapture(e.pointerId); }
      function move(e: PointerEvent) { if (dragging) { target += (e.clientX - previous) * .009; previous = e.clientX; } }
      function up() { dragging = false; }
      function visibility() { visible = !document.hidden; }
      cleanup = () => { if (initializing || cleaned) return; cleaned = true; renderer.setAnimationLoop(null); observer?.disconnect(); node.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.removeEventListener('visibilitychange', visibility); renderer.domElement.remove(); resources.forEach(r => r.dispose()); pmrem.dispose(); renderer.dispose(); };
      try {
        await renderer.init();
        initializing = false;
        if (disposed) { cleanup(); return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7)); renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
        node.appendChild(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true');
        const room = new RoomEnvironment(); const environment = pmrem.fromScene(room, .04); resources.push(environment); room.dispose();
        scene.environment = environment.texture; scene.environmentIntensity = 1.4;
        scene.add(new T.HemisphereLight(0xfff0da, 0x401020, 2));
        const key = new T.DirectionalLight(0xffe6ce, 5); key.position.set(-3, 5, 5); scene.add(key);
        const rim = new T.DirectionalLight(0xffffff, 3); rim.position.set(4, 2, -2); scene.add(rim);
        const group = new T.Group(); scene.add(group);
        const gold = new T.MeshStandardMaterial({ color: 0xcaa971, metalness: 1, roughness: .23 });
        const glass = new T.MeshPhysicalMaterial({ color: 0x5c152b, metalness: .06, roughness: .12, transmission: .42, thickness: 1.8, ior: 1.5, clearcoat: 1, clearcoatRoughness: .12 });
        const liquidMaterial = new T.MeshPhysicalMaterial({ color: 0x6e0d29, roughness: .2, metalness: .05, clearcoat: 1 });
        const dark = new T.MeshStandardMaterial({ color: 0x310d18, metalness: .45, roughness: .2 });
        resources.push(gold, glass, liquidMaterial, dark);
        function mesh(geo: BufferGeometry, mat: Material, y: number) { const m = new T.Mesh(geo, mat); m.position.y = y; group.add(m); resources.push(geo); return m; }
        mesh(new RoundedBoxGeometry(1.95, 2.45, .96, 7, .28), glass, -.15);
        mesh(new RoundedBoxGeometry(1.67, 1.83, .67, 5, .2), liquidMaterial, -.28);
        mesh(new RoundedBoxGeometry(1.83, .12, .85, 5, .05), glass, -1.32);
        mesh(new T.CylinderGeometry(.31, .31, .28, 48), gold, 1.15);
        mesh(new T.CylinderGeometry(.37, .37, .09, 48), gold, 1.33);
        mesh(new RoundedBoxGeometry(.9, .8, .72, 4, .11), dark, 1.76);
        mesh(new RoundedBoxGeometry(.92, .055, .74, 3, .025), gold, 1.4);
        for (let i = 0; i < 13; i++) { const line = mesh(new T.BoxGeometry(.012, .63, .008), gold, 1.76); line.position.set(-.35 + i * .058, 1.76, .361); }
        const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 768; const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#f6eddb'; ctx.fillRect(0, 0, 768, 768); ctx.strokeStyle = '#b89b72'; ctx.lineWidth = 3; ctx.strokeRect(25, 25, 718, 718);
        ctx.fillStyle = '#5c2632'; ctx.textAlign = 'center'; ctx.font = '23px Georgia'; ctx.fillText('B E A U T Y   S P A C E', 384, 120);
        ctx.font = 'italic 108px Georgia'; ctx.fillText('Cherry', 384, 325); ctx.font = '70px Georgia'; ctx.fillText('muse', 384, 415);
        ctx.font = '22px Georgia'; ctx.fillText('E A U   D E   P A R F U M', 384, 540); ctx.font = '19px Georgia'; ctx.fillText('ÉTUDE № 01   ·   50 ML', 384, 650);
        const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
        const labelMat = new T.MeshBasicMaterial({ map: texture, toneMapped: false }); resources.push(texture, labelMat);
        const label = mesh(new T.PlaneGeometry(1.32, 1.32), labelMat, -.1); label.position.z = .489;
        const podium = new T.Mesh(new T.CylinderGeometry(1.8, 1.92, .24, 96), new T.MeshStandardMaterial({ color: 0xebc2b5, roughness: .85 }));
        podium.position.y = -1.56; scene.add(podium); resources.push(podium.geometry, podium.material);
        const ring = new T.Mesh(new T.TorusGeometry(1.76, .012, 8, 100), gold); ring.rotation.x = Math.PI / 2; ring.position.y = -1.43; scene.add(ring); resources.push(ring.geometry);
        function resize() { if (!node) return; const w = node.clientWidth, h = node.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
        observer = new ResizeObserver(resize); observer.observe(node); resize();
        const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting && !document.hidden; }); intersection.observe(node);
        const originalCleanup = cleanup; cleanup = () => { intersection.disconnect(); originalCleanup(); };
        node.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); document.addEventListener('visibilitychange', visibility);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; let last = 0;
        renderer.setAnimationLoop((time: number) => {
          if (disposed || !visible) return; const dt = Math.min((time - last) / 1000, .05); last = time;
          if (!dragging && !pausedRef.current && !reduced) target += dt * .09;
          current += (target - current) * .08; group.rotation.y = current; group.rotation.z = Math.sin(time * .00035) * (reduced || pausedRef.current ? 0 : .025);
          const palette = toneRef.current === 'amber' ? 0xa96421 : toneRef.current === 'rose' ? 0xbd617b : 0x6e0d29;
          liquidMaterial.color.lerp(new T.Color(palette), .06); renderer.render(scene, camera);
        });
        node.dataset.renderer = renderer.backend.constructor.name; setReady(true);
      } catch (error) { initializing = false; cleanup(); if (!disposed) { console.warn('3D preview unavailable', error); setFailed(true); } }
    })().catch(error => { console.warn(error); if (!disposed) setFailed(true); });
    return () => { disposed = true; cleanup(); };
  }, []);
  return <div className="bottle-stage"><div className="stage-halo"/><span className="stage-orbit orbit-one"/><span className="stage-orbit orbit-two"/><div className="stage-caption">ÉTUDE OLFACTIVE <span>№ 01 / 03</span></div><div className="bottle-canvas" ref={host} role="img" aria-label="Интерактивная концептуальная модель флакона Cherry Muse. Потяните, чтобы повернуть."/>{!ready && <div className="bottle-fallback" aria-hidden="true"><div className="fallback-cap"/><div className="fallback-glass"><span>Cherry<br/><i>muse</i></span></div></div>}<div className="stage-bottom"><span><i className="live-dot"/>{failed ? 'Эскиз флакона' : ready ? 'Потяни, чтобы рассмотреть' : 'Готовим свет и стекло…'}</span><button onClick={() => setPaused(!paused)} aria-label={paused ? 'Включить вращение' : 'Остановить вращение'}>{paused ? '▶' : 'Ⅱ'}</button></div></div>;
}
