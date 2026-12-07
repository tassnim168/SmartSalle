import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, RoundedBox, ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

const STATUS_COLOR = { ok: '#2fbf8a', warn: '#f0a030', danger: '#e5484d', degraded: '#7c8cf0' };
const WALL_SALON = '#efe6da';
const WALL_KITCHEN = '#e2eae1';
const WALL = '#ece6dc';
const WOOD = '#a97b52';
const DARK_WOOD = '#4e3829';
const SOFA = '#b5543a';
const SOFA_L = '#c4624a';
const SOFA_CUSHION = '#d4735a';

const VIEWS = {
  all: { pos: new THREE.Vector3(0, 4.6, 7), target: new THREE.Vector3(0, 0.4, 0) },
  salon: { pos: new THREE.Vector3(-1.55, 3.4, 5.0), target: new THREE.Vector3(-1.55, 0.4, 0) },
  cuisine: { pos: new THREE.Vector3(1.55, 3.4, 5.0), target: new THREE.Vector3(1.55, 0.4, 0) },
};

/* ---------- Textures procédurales (aucune image à charger) ---------- */
const TEX = {};
function canvasTex(key, w, h, draw, repeat = [1, 1]) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
  TEX[key] = tex;
  return tex;
}

const getWoodTexture = () => canvasTex('wood', 512, 512, (g) => {
  const planks = 8, h = 512 / planks;
  for (let i = 0; i < planks; i++) {
    g.fillStyle = `hsl(${30 + Math.random() * 6}, ${36 + Math.random() * 10}%, ${56 + Math.random() * 9}%)`;
    g.fillRect(0, i * h, 512, h);
    for (let k = 0; k < 28; k++) {
      const y = i * h + Math.random() * h;
      g.strokeStyle = `rgba(90,55,25,${0.04 + Math.random() * 0.08})`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(150, y + (Math.random() - 0.5) * 6, 350, y + (Math.random() - 0.5) * 6, 512, y + (Math.random() - 0.5) * 3);
      g.stroke();
    }
    g.fillStyle = 'rgba(45,28,14,0.55)';
    g.fillRect(0, i * h, 512, 1.5);
    g.fillRect(Math.random() * 512, i * h, 1.5, h);
  }
}, [1.5, 1.6]);

// Carrelage de la cuisine
const getTileTexture = () => canvasTex('tile', 512, 512, (g) => {
  const n = 4, s = 512 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(36, 9%, ${80 + Math.random() * 7}%)`;
      g.fillRect(i * s, j * s, s, s);
      const grad = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s);
      grad.addColorStop(0, 'rgba(255,255,255,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0.06)');
      g.fillStyle = grad;
      g.fillRect(i * s, j * s, s, s);
    }
  }
  g.fillStyle = '#b4aca0';
  for (let k = 0; k <= n; k++) {
    g.fillRect(k * s - 1.5, 0, 3, 512);
    g.fillRect(0, k * s - 1.5, 512, 3);
  }
}, [1.5, 1.6]);

// Plâtre : bruit très léger, multiplié par la couleur du mur
const getPlaster = () => canvasTex('plaster', 256, 256, (g, w, h) => {
  g.fillStyle = '#f7f7f5';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.5)';
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}, [1.6, 0.9]);

// Granit du plan de travail
const getGranite = () => canvasTex('granite', 256, 256, (g, w, h) => {
  g.fillStyle = '#dcdcdc';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.45)';
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5);
  }
}, [3, 1]);

// Crédence en carrelage métro
const getSubway = () => canvasTex('subway', 256, 256, (g) => {
  const rows = 8, th = 256 / rows, tw = 64;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? tw / 2 : 0;
    for (let c = -1; c < 5; c++) {
      g.fillStyle = `hsl(100, 12%, ${92 + Math.random() * 4}%)`;
      g.fillRect(c * tw + off, r * th, tw, th);
    }
  }
  g.fillStyle = '#c3cbc0';
  for (let r = 0; r <= rows; r++) g.fillRect(0, r * th - 1, 256, 2);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? tw / 2 : 0;
    for (let c = -1; c < 5; c++) g.fillRect(c * tw + off - 1, r * th, 2, th);
  }
}, [2.46, 0.8]);

// Tissage du tapis
const getWeave = () => canvasTex('weave', 128, 128, (g, w, h) => {
  g.fillStyle = '#fafafa';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,0.07)';
  for (let i = 0; i < w; i += 4) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
  }
}, [8, 5]);

// Faisceau de soleil : opaque côté fenêtre, transparent vers le sol
const getBeamTex = () => canvasTex('beam', 64, 256, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,238,190,0.95)');
  grad.addColorStop(0.6, 'rgba(255,238,190,0.25)');
  grad.addColorStop(1, 'rgba(255,238,190,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
});

/* ---------- Caméra ---------- */
function CameraRig({ selected }) {
  const controls = useThree((s) => s.controls);
  const camera = useThree((s) => s.camera);
  const until = useRef(0);
  useEffect(() => { until.current = performance.now() + 1500; }, [selected]);
  useFrame((_, dt) => {
    if (!controls || performance.now() > until.current) return;
    const v = VIEWS[selected || 'all'];
    const k = 1 - Math.pow(0.002, dt);
    camera.position.lerp(v.pos, k);
    controls.target.lerp(v.target, k);
    controls.update();
  });
  return null;
}

/* Le reflet de l'environnement suit la luminosité du jour */
function EnvTune({ daylight }) {
  const scene = useThree((s) => s.scene);
  useFrame(() => {
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.2 + daylight * 0.7;
  });
  return null;
}

/* Lumière ponctuelle qui s'allume et s'éteint en douceur (toujours montée : pas de recompilation) */
function SmoothLight({ on, max, ...props }) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.intensity += ((on ? max : 0) - ref.current.intensity) * Math.min(1, dt * 6);
  });
  return <pointLight ref={ref} intensity={0} castShadow={false} {...props} />;
}

/* Halo lumineux (faux « bloom ») */
function Glow({ p, color, size, opacity = 0.2, visible = true }) {
  return (
    <mesh position={p} visible={visible} raycast={() => null}>
      <sphereGeometry args={[size, 16, 16]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

/* Faisceau de soleil de la fenêtre vers le sol */
function Beam({ x, y0, w, daylight }) {
  const dz = 1.2, dy = y0 - 0.1;
  const len = Math.hypot(dz, dy);
  const op = Math.max(0, daylight - 0.35) * 0.45;
  return (
    <mesh position={[x, (y0 + 0.1) / 2, -1.5 + dz / 2]} rotation={[-Math.atan2(dz, dy), 0, 0]}
      visible={op > 0.01} raycast={() => null}>
      <planeGeometry args={[w * 0.95, len]} />
      <meshBasicMaterial map={getBeamTex()} transparent opacity={op} depthWrite={false}
        blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  );
}

/* ---------- Briques de base ---------- */
function Box({ p, s, color, r = 0.03, rot, emissive = '#000', ei = 0, opacity = 1, rough = 0.65, metal = 0, shadow = true, map }) {
  return (
    <RoundedBox args={s} radius={Math.min(r, Math.min(...s) / 2.2)} smoothness={4} position={p} rotation={rot}
      castShadow={shadow} receiveShadow>
      <meshStandardMaterial color={color} map={map} emissive={emissive} emissiveIntensity={ei}
        transparent={opacity < 1} opacity={opacity} roughness={rough} metalness={metal} />
    </RoundedBox>
  );
}

function Cyl({ p, r, h, color, r2, emissive = '#000', ei = 0, seg = 28, rough = 0.6, metal = 0, rot }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
      <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={ei} roughness={rough} metalness={metal} />
    </mesh>
  );
}

function Smoke({ level }) {
  const g = useRef();
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.getElapsedTime();
    g.current.children.forEach((m, i) => {
      const k = (t * 0.35 + i / 9) % 1;
      m.position.set(Math.sin(t + i) * 0.25 - 0.6, 0.85 + k * 0.9, Math.cos(t * 0.7 + i) * 0.15 - 1.1);
      m.scale.setScalar(0.12 + k * 0.3);
      m.material.opacity = (1 - k) * Math.min(0.55, level / 160);
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 14, 14]} />
          <meshStandardMaterial color="#8d939e" transparent opacity={0.4} depthWrite={false} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Person() {
  const g = useRef();
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = 0.46 + Math.sin(clock.getElapsedTime() * 2.2) * 0.012;
  });
  return (
    <group ref={g} position={[0.3, 0.46, 0.15]}>
      <mesh castShadow>
        <capsuleGeometry args={[0.1, 0.3, 6, 16]} />
        <meshStandardMaterial color="#2a9d8f" roughness={0.55} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 0.14, 0.04, 0]} rotation={[0, 0, sx * 0.15]} castShadow>
          <capsuleGeometry args={[0.03, 0.22, 4, 10]} />
          <meshStandardMaterial color="#2a9d8f" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 0.34, 0]} castShadow>
        <sphereGeometry args={[0.09, 20, 20]} />
        <meshStandardMaterial color="#f1bf94" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.375, -0.01]} castShadow>
        <sphereGeometry args={[0.095, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.9]} />
        <meshStandardMaterial color="#3a2a22" roughness={0.8} />
      </mesh>
    </group>
  );
}

/* Suspension lumineuse */
function Pendant({ on }) {
  return (
    <group position={[0, 1.5, 0.2]}>
      <Cyl p={[0, 0.1, 0]} r={0.006} h={0.2} color="#2b2f3a" seg={8} />
      <mesh>
        <coneGeometry args={[0.2, 0.16, 32, 1, true]} />
        <meshStandardMaterial color="#f4efe6" side={THREE.DoubleSide} roughness={0.55}
          emissive="#ffd9a0" emissiveIntensity={on ? 0.45 : 0} />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.065, 18, 18]} />
        <meshStandardMaterial color={on ? '#fff2c8' : '#d8d8d8'} emissive="#ffd27a" emissiveIntensity={on ? 2.4 : 0} />
      </mesh>
      <Glow p={[0, -0.06, 0]} color="#ffd27a" size={0.24} opacity={0.16} visible={!!on} />
      <SmoothLight on={on} max={7} position={[0, -0.2, 0]} distance={6} decay={2} color="#ffd9a0" />
    </group>
  );
}

/* Fenêtre : le ciel change avec la luminosité */
function Window({ p, w = 0.6, h = 0.55, daylight }) {
  const f = 0.035;
  const sky = new THREE.Color('#141c44').lerp(new THREE.Color('#a9defa'), Math.min(1, Math.max(0, daylight)));
  return (
    <group position={p}>
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={sky} emissive={sky} emissiveIntensity={0.35 + daylight * 0.9} roughness={0.1} />
      </mesh>
      <Box p={[0, h / 2, 0.02]} s={[w + f * 2, f, 0.05]} color="#fbfbfb" r={0.01} shadow={false} />
      <Box p={[0, -h / 2, 0.02]} s={[w + f * 2, f, 0.05]} color="#fbfbfb" r={0.01} shadow={false} />
      <Box p={[-w / 2, 0, 0.02]} s={[f, h, 0.05]} color="#fbfbfb" r={0.01} shadow={false} />
      <Box p={[w / 2, 0, 0.02]} s={[f, h, 0.05]} color="#fbfbfb" r={0.01} shadow={false} />
      <Box p={[0, 0, 0.02]} s={[0.02, h, 0.03]} color="#fbfbfb" r={0.005} shadow={false} />
      <Box p={[0, 0, 0.02]} s={[w, 0.02, 0.03]} color="#fbfbfb" r={0.005} shadow={false} />
      <Box p={[0, -h / 2 - 0.03, 0.05]} s={[w + 0.12, 0.03, 0.1]} color="#fbfbfb" r={0.01} shadow={false} />
    </group>
  );
}

/* ---------- Pièce ---------- */
function Room({ id, x, label, room, status, selected, hovered, daylight, onPick, onHover, wall, floor, winPos, children }) {
  const g = useRef();
  const color = STATUS_COLOR[status];
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = selected ? 0.1 : hovered ? 0.05 : 0;
    g.current.position.y += (target - g.current.position.y) * Math.min(1, dt * 8);
  });
  const plaster = getPlaster();
  return (
    <group
      ref={g}
      position={[x, 0, 0]}
      onClick={(e) => { e.stopPropagation(); onPick(id); }}
      onPointerOver={(e) => { e.stopPropagation(); onHover(id); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { onHover(null); document.body.style.cursor = 'auto'; }}
    >
      {/* sol : parquet (salon) ou carrelage brillant (cuisine) */}
      <mesh position={[0, 0.05, 0]} receiveShadow castShadow>
        <boxGeometry args={[3, 0.1, 3.2]} />
        <meshStandardMaterial map={floor === 'tile' ? getTileTexture() : getWoodTexture()}
          roughness={floor === 'tile' ? 0.28 : 0.5} metalness={0.02} />
      </mesh>
      {/* voile d'état */}
      <mesh position={[0, 0.102, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[2.96, 3.16]} />
        <meshStandardMaterial color={color} transparent opacity={selected ? 0.28 : hovered ? 0.18 : 0.06} depthWrite={false} />
      </mesh>
      {/* liseré d'état */}
      <Box p={[0, 0.06, 1.62]} s={[3, 0.08, 0.05]} color={color} emissive={color} ei={selected ? 1.6 : 0.9} r={0.02} />

      {/* mur du fond + plinthe + corniche */}
      <Box p={[0, 0.8, -1.6]} s={[3.1, 1.6, 0.1]} color={wall} map={plaster} r={0.015} rough={0.95} />
      <Box p={[0, 0.1, -1.54]} s={[3.0, 0.14, 0.03]} color="#ffffff" r={0.008} rough={0.45} />
      <Box p={[0, 1.57, -1.54]} s={[3.0, 0.05, 0.04]} color="#ffffff" r={0.008} rough={0.45} />
      {/* rebord avant bas */}
      <Box p={[0, 0.14, 1.6]} s={[3.1, 0.28, 0.08]} color={wall} map={plaster} r={0.015} rough={0.95} />

      {children}
      {room.presence && <Person />}
      <Pendant on={room.devices.lamp} />
      <Window p={winPos} daylight={daylight} />
      <Beam x={winPos[0]} y0={winPos[1]} w={0.6} daylight={daylight} />

      <Html position={[0, 1.95, 0.2]} center style={{ pointerEvents: 'none' }}>
        <div className={`room-tag ${status} ${selected ? 'sel' : ''}`}>{label}</div>
      </Html>
    </group>
  );
}

/* ---------- Salon ---------- */
function Salon({ d }) {
  return (
    <>
      {/* tapis tissé */}
      <Box p={[0, 0.108, 0.4]} s={[2.0, 0.016, 1.4]} color="#e7dccb" map={getWeave()} r={0.008} rough={1} shadow={false} />
      <Box p={[0, 0.118, 0.4]} s={[1.8, 0.012, 1.2]} color="#2a9d8f" map={getWeave()} r={0.008} rough={1} shadow={false} />
      <Box p={[0, 0.126, 0.4]} s={[1.5, 0.01, 0.9]} color="#58c4b5" map={getWeave()} r={0.008} rough={1} shadow={false} />

      {/* canapé : pieds, assise, dossier, accoudoirs, coussins */}
      {[[-0.72, 0.8], [0.72, 0.8], [-0.72, 1.22], [0.72, 1.22]].map(([lx, lz], i) => (
        <Cyl key={i} p={[lx, 0.15, lz]} r={0.025} r2={0.018} h={0.1} color={DARK_WOOD} seg={10} />
      ))}
      <Box p={[0, 0.26, 1.0]} s={[1.7, 0.22, 0.66]} color={SOFA} r={0.05} rough={0.92} />
      <Box p={[0, 0.58, 1.3]} s={[1.7, 0.5, 0.16]} color={SOFA} r={0.07} rough={0.92} />
      <Box p={[-0.82, 0.4, 1.0]} s={[0.16, 0.34, 0.66]} color={SOFA} r={0.06} rough={0.92} />
      <Box p={[0.82, 0.4, 1.0]} s={[0.16, 0.34, 0.66]} color={SOFA} r={0.06} rough={0.92} />
      {[-0.5, 0, 0.5].map((cx) => (
        <React.Fragment key={cx}>
          <Box p={[cx * 0.98, 0.42, 0.95]} s={[0.48, 0.11, 0.5]} color={SOFA_L} r={0.05} rough={0.95} />
          <Box p={[cx * 0.98, 0.6, 1.17]} s={[0.48, 0.36, 0.1]} color={SOFA_CUSHION} r={0.05} rough={0.95} rot={[-0.18, 0, 0]} />
        </React.Fragment>
      ))}
      <Box p={[-0.6, 0.55, 0.98]} s={[0.26, 0.26, 0.08]} color="#ffd27a" r={0.04} rough={1} rot={[-0.3, 0.3, 0.2]} />
      <Box p={[0.62, 0.55, 0.98]} s={[0.26, 0.26, 0.08]} color="#2dd4bf" r={0.04} rough={1} rot={[-0.3, -0.3, -0.2]} />

      {/* table basse : plateau en bois, étagère basse, objets */}
      <Box p={[0, 0.3, 0.3]} s={[0.9, 0.04, 0.5]} color={WOOD} r={0.015} rough={0.4} />
      <Box p={[0, 0.16, 0.3]} s={[0.8, 0.03, 0.4]} color={DARK_WOOD} r={0.01} rough={0.6} />
      {[[-0.4, 0.1], [0.4, 0.1], [-0.4, 0.5], [0.4, 0.5]].map(([lx, lz], i) => (
        <Cyl key={i} p={[lx, 0.2, lz]} r={0.018} h={0.2} color="#2b2f3a" seg={8} metal={0.6} rough={0.35} />
      ))}
      <Box p={[-0.2, 0.34, 0.3]} s={[0.26, 0.04, 0.18]} color="#e9e2d6" r={0.005} rot={[0, 0.2, 0]} />
      <Box p={[-0.2, 0.375, 0.3]} s={[0.22, 0.03, 0.15]} color="#cf5d4e" r={0.005} rot={[0, 0.2, 0]} />
      <Cyl p={[0.2, 0.37, 0.3]} r={0.035} h={0.08} color="#f7f7f7" seg={20} rough={0.25} />

      {/* meuble TV */}
      <Box p={[0, 0.25, -1.42]} s={[1.7, 0.26, 0.34]} color="#efe9df" r={0.03} rough={0.5} />
      {[-0.7, 0.7].map((lx) => (
        <Cyl key={lx} p={[lx, 0.06, -1.42]} r={0.02} h={0.12} color={DARK_WOOD} seg={10} />
      ))}
      <Box p={[0, 0.25, -1.245]} s={[1.6, 0.02, 0.02]} color="#c9c1b3" r={0.005} shadow={false} />
      {/* TV : cadre noir + dalle brillante */}
      <Box p={[0, 0.8, -1.52]} s={[1.36, 0.78, 0.04]} color="#0b0d12" r={0.015} rough={0.3} metal={0.4} />
      <Box p={[0, 0.8, -1.495]} s={[1.3, 0.72, 0.01]} color={d.tv ? '#78b9ff' : '#12161f'}
        emissive="#4aa0ff" ei={d.tv ? 1.1 : 0} r={0.004} rough={0.05} metal={0.3} shadow={false} />
      <Cyl p={[0, 0.43, -1.5]} r={0.03} h={0.1} color="#0b0d12" seg={10} />
      <SmoothLight on={d.tv} max={1.6} position={[0, 0.8, -0.9]} distance={3.2} decay={2} color="#7fb6ff" />

      {/* climatiseur split */}
      <Box p={[1.0, 1.4, -1.48]} s={[0.76, 0.24, 0.2]} color={d.ac ? '#e3f2ff' : '#f4f5f8'}
        emissive="#58b8ff" ei={d.ac ? 0.55 : 0} r={0.07} rough={0.35} />
      <Box p={[1.0, 1.3, -1.39]} s={[0.62, 0.03, 0.05]} color={d.ac ? '#9fd8ff' : '#cfd3dc'} r={0.01} shadow={false} />
      <mesh position={[1.32, 1.43, -1.375]}>
        <sphereGeometry args={[0.012, 10, 10]} />
        <meshStandardMaterial color={d.ac ? '#3ddc97' : '#555'} emissive={d.ac ? '#3ddc97' : '#000'} emissiveIntensity={d.ac ? 2 : 0} />
      </mesh>

      {/* rideaux + tringle (fenêtre du salon) */}
      <Cyl p={[-1.0, 1.36, -1.46]} r={0.01} h={1.1} color="#2b2f3a" seg={8} metal={0.7} rough={0.3} rot={[0, 0, Math.PI / 2]} />
      <Box p={[-1.42, 0.82, -1.46]} s={[0.17, 1.1, 0.06]} color="#e0cfb4" r={0.03} rough={1} />
      <Box p={[-0.58, 0.82, -1.46]} s={[0.17, 1.1, 0.06]} color="#e0cfb4" r={0.03} rough={1} />

      {/* bibliothèque contre le mur de gauche */}
      <Box p={[-1.32, 0.65, -0.35]} s={[0.3, 1.1, 0.9]} color={WOOD} r={0.015} rough={0.5} />
      {[0.25, 0.55, 0.85].map((y, i) => (
        <React.Fragment key={y}>
          <Box p={[-1.22, y + 0.1, -0.35]} s={[0.1, 0.02, 0.84]} color="#8c6540" r={0.005} shadow={false} />
          {[0, 1, 2, 3, 4].map((k) => (
            <Box key={k} p={[-1.22, y + 0.17, -0.65 + k * 0.17 + i * 0.01]} s={[0.08, 0.12 + (k % 3) * 0.02, 0.05]}
              color={['#cf5d4e', '#2dd4bf', '#f2c14e', '#6bbf8a', '#d9481f'][(k + i) % 5]} r={0.004} shadow={false} />
          ))}
        </React.Fragment>
      ))}

      {/* lampadaire */}
      <Cyl p={[1.22, 0.115, 0.95]} r={0.11} h={0.03} color="#2b2f3a" seg={24} metal={0.6} rough={0.35} />
      <Cyl p={[1.22, 0.65, 0.95]} r={0.012} h={1.1} color="#2b2f3a" seg={8} metal={0.7} rough={0.3} />
      <Cyl p={[1.22, 1.2, 0.95]} r={0.15} r2={0.1} h={0.2} color="#f4efe6" seg={28} rough={0.7} emissive="#ffd9a0" ei={d.lamp ? 0.5 : 0} />
      <Glow p={[1.22, 1.2, 0.95]} color="#ffd9a0" size={0.26} opacity={0.14} visible={!!d.lamp} />

      {/* cadre mural */}
      <Box p={[1.0, 0.95, -1.5]} s={[0.36, 0.46, 0.03]} color="#2b2f3a" r={0.005} shadow={false} />
      <Box p={[1.0, 0.95, -1.485]} s={[0.3, 0.4, 0.01]} color="#e6d9c3" r={0.003} shadow={false} />
      <Box p={[1.0, 0.92, -1.478]} s={[0.2, 0.18, 0.005]} color="#d9481f" r={0.003} shadow={false} />

      {/* plante en pot */}
      <Cyl p={[-1.15, 0.2, 0.9]} r={0.13} r2={0.1} h={0.2} color="#e1d9cb" rough={0.8} />
      {[[0, 0.5, 0, 0.23], [0.1, 0.42, 0.05, 0.16], [-0.09, 0.4, -0.04, 0.15], [0.02, 0.62, 0.02, 0.14]].map(([dx, dy, dz, rr], i) => (
        <mesh key={i} position={[-1.15 + dx, dy, 0.9 + dz]} castShadow>
          <icosahedronGeometry args={[rr, 1]} />
          <meshStandardMaterial color={i % 2 ? '#2f9a5a' : '#3fae6a'} roughness={0.85} flatShading />
        </mesh>
      ))}
    </>
  );
}

function Chair({ p, ry = 0 }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box p={[0, 0.3, 0]} s={[0.3, 0.04, 0.3]} color={WOOD} r={0.012} rough={0.5} />
      <Box p={[0, 0.5, -0.14]} s={[0.3, 0.3, 0.025]} color={WOOD} r={0.012} rough={0.5} />
      {[[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]].map(([lx, lz], i) => (
        <Cyl key={i} p={[lx, 0.14, lz]} r={0.014} h={0.28} color={DARK_WOOD} seg={8} />
      ))}
    </group>
  );
}

/* ---------- Cuisine ---------- */
function Cuisine({ d, smoke }) {
  return (
    <>
      {/* crédence en carrelage métro (laisse la fenêtre libre) */}
      <mesh position={[-0.5375, 0.91, -1.543]} receiveShadow raycast={() => null}>
        <planeGeometry args={[1.475, 0.48]} />
        <meshStandardMaterial map={getSubway()} roughness={0.25} />
      </mesh>

      {/* caissons bas + portes + poignées */}
      <Box p={[-0.15, 0.36, -1.3]} s={[2.2, 0.52, 0.5]} color="#e9ece6" r={0.02} rough={0.5} />
      {[-1.0, -0.6, -0.2, 0.2, 0.6].map((cx, i) => (
        <React.Fragment key={cx}>
          <Box p={[cx - 0.05, 0.36, -1.045]} s={[0.36, 0.46, 0.015]} color={i === 1 ? '#cfd6cb' : '#f4f5f0'} r={0.008} rough={0.4} shadow={false} />
          <Box p={[cx + 0.08, 0.5, -1.03]} s={[0.012, 0.1, 0.02]} color="#b08a4a" r={0.004} metal={0.9} rough={0.25} shadow={false} />
        </React.Fragment>
      ))}
      {/* plan de travail en granit */}
      <Box p={[-0.15, 0.64, -1.3]} s={[2.25, 0.05, 0.56]} color="#454b58" map={getGranite()} r={0.012} rough={0.18} metal={0.1} />
      {/* four (porte vitrée) */}
      <Box p={[-0.6, 0.34, -1.032]} s={[0.54, 0.36, 0.015]} color={d.oven ? '#ff9a52' : '#161a22'}
        emissive="#ff5a1a" ei={d.oven ? 0.9 : 0} r={0.01} rough={0.1} metal={0.2} shadow={false} />
      <SmoothLight on={d.oven} max={1.4} position={[-0.6, 0.4, -0.7]} distance={1.8} decay={2} color="#ff8a3d" />
      {/* plaque 4 feux */}
      <Box p={[-0.6, 0.67, -1.3]} s={[0.64, 0.015, 0.48]} color="#0f1218" r={0.008} rough={0.1} metal={0.3} shadow={false} />
      {[[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.12], [0.17, 0.12]].map(([dx, dz], i) => (
        <Cyl key={i} p={[-0.6 + dx, 0.68, -1.3 + dz]} r={0.075 - (i % 2) * 0.012} h={0.008}
          color={d.oven ? '#ff8a3d' : '#2a2e39'} emissive="#ff5a1a" ei={d.oven ? 1.4 : 0} seg={28} />
      ))}
      {/* casserole sur la plaque */}
      <Cyl p={[-0.43, 0.75, -1.45]} r={0.08} h={0.12} color="#b9bfcc" seg={24} metal={0.8} rough={0.3} />
      <Cyl p={[-0.43, 0.815, -1.45]} r={0.085} h={0.012} color="#9aa0ad" seg={24} metal={0.8} rough={0.3} />
      {/* bouilloire, planche à découper, herbes aromatiques */}
      <Cyl p={[-0.95, 0.74, -1.4]} r={0.065} r2={0.08} h={0.16} color="#d9481f" seg={24} metal={0.4} rough={0.3} />
      <Box p={[0.3, 0.675, -1.25]} s={[0.3, 0.02, 0.2]} color="#c89a63" r={0.008} rough={0.6} />
      <Cyl p={[0.05, 0.72, -1.45]} r={0.045} r2={0.036} h={0.08} color="#c9744f" seg={16} rough={0.8} />
      {[[0, 0.79, 0, 0.05], [0.03, 0.82, 0.01, 0.04], [-0.03, 0.8, -0.01, 0.04]].map(([dx, dy, dz, rr], i) => (
        <mesh key={i} position={[0.05 + dx, dy, -1.45 + dz]}>
          <icosahedronGeometry args={[rr, 1]} />
          <meshStandardMaterial color="#4fb36a" roughness={0.85} flatShading />
        </mesh>
      ))}
      {/* évier + robinet */}
      <Box p={[0.55, 0.665, -1.3]} s={[0.4, 0.012, 0.34]} color="#aeb5c4" r={0.01} metal={0.9} rough={0.25} shadow={false} />
      <Box p={[0.55, 0.672, -1.3]} s={[0.34, 0.008, 0.28]} color="#7d8496" r={0.01} metal={0.9} rough={0.3} shadow={false} />
      <Cyl p={[0.55, 0.78, -1.5]} r={0.012} h={0.2} color="#cfd5e0" seg={10} metal={1} rough={0.15} />
      <Cyl p={[0.55, 0.875, -1.45]} r={0.011} h={0.12} color="#cfd5e0" seg={10} metal={1} rough={0.15} rot={[Math.PI / 2, 0, 0]} />

      {/* hotte + conduit */}
      <Box p={[-0.6, 1.2, -1.42]} s={[0.8, 0.1, 0.36]} color={d.hood ? '#b4ecd3' : '#c4cad6'}
        emissive="#39d99b" ei={d.hood ? 0.6 : 0} r={0.03} metal={0.6} rough={0.3} />
      <Box p={[-0.6, 1.42, -1.5]} s={[0.24, 0.34, 0.16]} color="#c4cad6" r={0.02} metal={0.6} rough={0.3} />
      {/* placard haut */}
      <Box p={[-1.25, 1.1, -1.44]} s={[0.5, 0.55, 0.32]} color="#f4f5f0" r={0.02} rough={0.45} />
      <Box p={[-1.25, 1.1, -1.275]} s={[0.46, 0.5, 0.01]} color="#e2e6dd" r={0.008} shadow={false} />

      {/* réfrigérateur */}
      <Box p={[1.13, 0.72, -1.3]} s={[0.5, 1.3, 0.5]} color="#dfe3ea" r={0.05} metal={0.55} rough={0.25} />
      <Box p={[1.13, 0.62, -1.045]} s={[0.46, 0.012, 0.01]} color="#a8afbe" shadow={false} r={0.003} />
      <Box p={[0.98, 0.95, -1.03]} s={[0.02, 0.38, 0.03]} color="#9aa3b5" r={0.008} metal={0.95} rough={0.2} />
      <Box p={[0.98, 0.38, -1.03]} s={[0.02, 0.2, 0.03]} color="#9aa3b5" r={0.008} metal={0.95} rough={0.2} />

      {/* table ronde + chaises + corbeille de fruits */}
      <Cyl p={[0.2, 0.43, 0.55]} r={0.48} h={0.04} color="#f4f1ea" rough={0.3} />
      <Cyl p={[0.2, 0.22, 0.55]} r={0.05} h={0.4} color={DARK_WOOD} seg={14} />
      <Cyl p={[0.2, 0.12, 0.55]} r={0.2} r2={0.05} h={0.04} color={DARK_WOOD} seg={20} />
      <Cyl p={[0.2, 0.47, 0.55]} r={0.11} r2={0.08} h={0.05} color="#d9cdb8" seg={24} rough={0.7} />
      {[[0.16, 0.5, 0.52, '#e5484d'], [0.25, 0.5, 0.57, '#f2c14e'], [0.2, 0.52, 0.6, '#6bbf8a']].map(([fx, fy, fz, fc], i) => (
        <mesh key={i} position={[fx, fy, fz]} castShadow>
          <sphereGeometry args={[0.035, 14, 14]} />
          <meshStandardMaterial color={fc} roughness={0.5} />
        </mesh>
      ))}
      <Chair p={[-0.42, 0, 0.55]} ry={Math.PI / 2} />
      <Chair p={[0.82, 0, 0.55]} ry={-Math.PI / 2} />
      <Chair p={[0.2, 0, 1.2]} ry={Math.PI} />

      {smoke > 50 && <Smoke level={smoke} />}
    </>
  );
}

export default function House3D({ ev }) {
  const rooms = useStore((s) => s.rooms);
  const daylight = useStore((s) => s.daylight);
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);
  const [hover, setHover] = useState(null);
  const t = useT();
  const smoke = rooms.cuisine.readings.smoke?.value ?? 0;
  const plaster = getPlaster();

  return (
    <div className="canvas-wrap" role="group" aria-label={t('house.label')}>
      <Canvas shadows camera={{ position: [0, 4.6, 7], fov: 40 }} dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        onPointerMissed={() => select(null)}>
        {/* reflets d'environnement générés sans fichier externe */}
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={1.4} position={[0, 6, 3]} rotation-x={Math.PI / 2} scale={[9, 5, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={0.8} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} color="#ffe9d2" />
          <Lightformer form="rect" intensity={0.6} position={[6, 2, 2]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} color="#d9f3ef" />
        </Environment>
        <EnvTune daylight={daylight} />

        <hemisphereLight args={['#fff6ea', '#9a8f86', 0.25 + daylight * 0.5]} />
        <ambientLight intensity={0.1 + daylight * 0.25} />
        <directionalLight position={[4, 7, 5]} intensity={0.2 + daylight * 1.1} color={daylight > 0.4 ? '#fff1dc' : '#9db4ff'}
          castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />

        {/* socle de la maison + liseré turquoise */}
        <Box p={[0, -0.12, 0]} s={[6.6, 0.24, 3.7]} color="#2b2622" r={0.12} rough={0.35} metal={0.25} />
        <Box p={[0, -0.02, 1.87]} s={[6.5, 0.025, 0.02]} color="#2dd4bf" emissive="#2dd4bf" ei={0.9} r={0.008} shadow={false} />

        <Room id="salon" x={-1.55} label={t('room.salon')} room={rooms.salon} status={ev.rooms.salon.status}
          selected={selected === 'salon'} hovered={hover === 'salon'} daylight={daylight} onPick={select} onHover={setHover}
          wall={WALL_SALON} floor="wood" winPos={[-1.0, 1.0, -1.545]}>
          <Salon d={rooms.salon.devices} />
        </Room>
        <Room id="cuisine" x={1.55} label={t('room.cuisine')} room={rooms.cuisine} status={ev.rooms.cuisine.status}
          selected={selected === 'cuisine'} hovered={hover === 'cuisine'} daylight={daylight} onPick={select} onHover={setHover}
          wall={WALL_KITCHEN} floor="tile" winPos={[0.5, 1.05, -1.545]}>
          <Cuisine d={rooms.cuisine.devices} smoke={smoke} />
        </Room>

        {/* cloisons */}
        <Box p={[0, 0.8, 0]} s={[0.1, 1.6, 3.2]} color={WALL} map={plaster} r={0.015} rough={0.95} />
        <Box p={[-3.1, 0.8, 0]} s={[0.1, 1.6, 3.2]} color={WALL} map={plaster} r={0.015} rough={0.95} />
        <Box p={[3.1, 0.8, 0]} s={[0.1, 1.6, 3.2]} color={WALL} map={plaster} r={0.015} rough={0.95} />

        <ContactShadows position={[0, -0.24, 0]} opacity={0.5} scale={14} blur={2.8} far={3} />

        <OrbitControls makeDefault enablePan={false} minDistance={3} maxDistance={11}
          maxPolarAngle={Math.PI / 2.1} target={[0, 0.4, 0]} />
        <CameraRig selected={selected} />
      </Canvas>
      <p className="canvas-hint">{t('house.hint')}</p>
    </div>
  );
}