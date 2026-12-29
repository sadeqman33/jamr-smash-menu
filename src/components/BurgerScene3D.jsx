import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildAnatomicalLayers } from '../lib/burgerBuilder';

// ==================== PROCEDURAL PBR CANVAS TEXTURES (CACHED ONCE) ====================
const textureCache = new Map();

function getCachedTexture(key, size, painter) {
  if (textureCache.has(key)) return textureCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  painter(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function getCachedBump(key, size, painter) {
  if (textureCache.has(key)) return textureCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  painter(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeBunTexture(variant) {
  return getCachedTexture(`bun-${variant}`, 512, (ctx, sz) => {
    const rand = seededRand(variant === 'charcoal' ? 31 : variant === 'potato' ? 19 : 7);
    const grad = ctx.createRadialGradient(sz * 0.5, sz * 0.45, sz * 0.05, sz * 0.5, sz * 0.5, sz * 0.56);
    if (variant === 'charcoal') {
      grad.addColorStop(0, '#323035');
      grad.addColorStop(0.65, '#1D1C20');
      grad.addColorStop(1, '#111013');
    } else if (variant === 'potato') {
      grad.addColorStop(0, '#F7D27A');
      grad.addColorStop(0.65, '#E4AD45');
      grad.addColorStop(1, '#C58425');
    } else {
      grad.addColorStop(0, '#E9A243');
      grad.addColorStop(0.55, '#CB7722');
      grad.addColorStop(1, '#8F4610');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, sz, sz);

    // Organic baking grain & toasted glaze flecks
    for (let i = 0; i < 900; i += 1) {
      const x = rand() * sz;
      const y = rand() * sz;
      const r = 1 + rand() * 3.5;
      ctx.fillStyle =
        variant === 'charcoal'
          ? `rgba(255,255,255,${0.015 + rand() * 0.035})`
          : variant === 'potato'
          ? `rgba(255,248,225,${0.05 + rand() * 0.07})`
          : `rgba(110,45,8,${0.04 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeBeefTexture() {
  return getCachedTexture('beef-seared', 512, (ctx, sz) => {
    const rand = seededRand(101);
    ctx.fillStyle = '#4B2415';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 1600; i += 1) {
      const x = rand() * sz;
      const y = rand() * sz;
      const r = 2 + rand() * 9;
      const palette = ['#2B1209', '#3D1C10', '#5E301B', '#1F0C06', '#723C22'];
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.35 + rand() * 0.45;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glistening caramelized sear flecks
    for (let i = 0; i < 320; i += 1) {
      ctx.fillStyle = 'rgba(255, 195, 130, 0.14)';
      ctx.beginPath();
      ctx.arc(rand() * sz, rand() * sz, 1 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function makeBeefBump() {
  return getCachedBump('beef-bump', 256, (ctx, sz) => {
    const rand = seededRand(202);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 1100; i += 1) {
      const v = Math.floor(rand() * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(rand() * sz, rand() * sz, 1.5 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function makeCrispyChickenTexture() {
  return getCachedTexture('crispy-chicken', 512, (ctx, sz) => {
    const rand = seededRand(303);
    ctx.fillStyle = '#D98022';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 1800; i += 1) {
      const x = rand() * sz;
      const y = rand() * sz;
      const w = 3 + rand() * 14;
      const h = 2 + rand() * 9;
      const colors = ['#F1A93B', '#C96914', '#A84E0B', '#F8C563', '#DD8424'];
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.globalAlpha = 0.45 + rand() * 0.45;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  });
}

function makeGrilledChickenTexture() {
  return getCachedTexture('grilled-chicken', 512, (ctx, sz) => {
    const rand = seededRand(404);
    ctx.fillStyle = '#DBA058';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 700; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(180,105,35,0.22)' : 'rgba(255,230,180,0.2)';
      ctx.beginPath();
      ctx.arc(rand() * sz, rand() * sz, 2 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Diagonal char-grill sear stripes
    ctx.strokeStyle = 'rgba(58, 24, 9, 0.72)';
    ctx.lineWidth = 22;
    for (let i = -sz; i < sz * 2; i += 72) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + sz * 0.7, sz);
      ctx.stroke();
    }
    // Fine herb flecks
    for (let i = 0; i < 160; i += 1) {
      ctx.fillStyle = 'rgba(42, 92, 36, 0.55)';
      ctx.fillRect(rand() * sz, rand() * sz, 3, 2);
    }
  });
}

function makeTomatoTexture() {
  return getCachedTexture('tomato-slice', 256, (ctx, sz) => {
    const cx = sz / 2;
    const cy = sz / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, sz * 0.5);
    grad.addColorStop(0, '#F57A67');
    grad.addColorStop(0.28, '#DC2F24');
    grad.addColorStop(0.84, '#C41D15');
    grad.addColorStop(1, '#8F120D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, sz, sz);

    // 5 juicy seed chambers
    for (let i = 0; i < 5; i += 1) {
      const ang = (i * Math.PI * 2) / 5;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * 50, cy + Math.sin(ang) * 50);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(130, 12, 8, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FBE5A4';
      for (let s = -12; s <= 12; s += 8) {
        ctx.beginPath();
        ctx.ellipse(s, (s % 2) * 3, 4, 2.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  });
}

function makePickleTexture() {
  return getCachedTexture('pickle-slice', 256, (ctx, sz) => {
    const cx = sz / 2;
    const cy = sz / 2;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, sz * 0.5);
    grad.addColorStop(0, '#C7DF8F');
    grad.addColorStop(0.55, '#8AB44A');
    grad.addColorStop(0.85, '#4A7A25');
    grad.addColorStop(1, '#2D5214');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, sz, sz);

    ctx.fillStyle = 'rgba(246, 250, 214, 0.72)';
    for (let i = 0; i < 9; i += 1) {
      const ang = (i * Math.PI * 2) / 9;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42, 7, 3.5, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeLettuceTexture() {
  return getCachedTexture('lettuce-leaf', 256, (ctx, sz) => {
    const grad = ctx.createRadialGradient(sz * 0.5, sz * 0.5, 16, sz * 0.5, sz * 0.5, sz * 0.52);
    grad.addColorStop(0, '#C5EE72');
    grad.addColorStop(0.55, '#73BC36');
    grad.addColorStop(1, '#3B8220');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = 'rgba(225, 250, 175, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i += 1) {
      const ang = (i * Math.PI * 2) / 10;
      ctx.beginPath();
      ctx.moveTo(sz / 2, sz / 2);
      ctx.lineTo(sz / 2 + Math.cos(ang) * sz * 0.48, sz / 2 + Math.sin(ang) * sz * 0.48);
      ctx.stroke();
    }
  });
}

function makeBaconTexture() {
  return getCachedTexture('beef-bacon', 256, (ctx, sz) => {
    ctx.fillStyle = '#6A1E15';
    ctx.fillRect(0, 0, sz, sz);
    const stripes = [
      { y: 24, h: 36, c: '#8F291D' },
      { y: 66, h: 26, c: '#E6BCA2' },
      { y: 98, h: 52, c: '#5B1810' },
      { y: 158, h: 22, c: '#DFB095' },
      { y: 188, h: 48, c: '#7D2218' },
    ];
    for (const s of stripes) {
      ctx.fillStyle = s.c;
      ctx.fillRect(0, s.y, sz, s.h);
    }
    const rand = seededRand(505);
    for (let i = 0; i < 200; i += 1) {
      ctx.fillStyle = 'rgba(30, 8, 4, 0.25)';
      ctx.fillRect(rand() * sz, rand() * sz, 12 + rand() * 20, 4);
    }
  });
}

function makeWoodTexture() {
  return getCachedTexture('dark-walnut', 512, (ctx, sz) => {
    ctx.fillStyle = '#2B1B13';
    ctx.fillRect(0, 0, sz, sz);
    const rand = seededRand(606);
    for (let y = 0; y < sz; y += 3) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(68, 42, 28, 0.35)' : 'rgba(20, 11, 7, 0.35)';
      ctx.fillRect(0, y, sz, 2 + rand() * 3);
    }
  });
}

function makeSauceTexture(color, flecks) {
  const key = `sauce-${color}-${flecks || 'plain'}`;
  return getCachedTexture(key, 256, (ctx, sz) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, sz, sz);
    const rand = seededRand(707 + color.charCodeAt(1));
    for (let i = 0; i < 180; i += 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(rand() * sz, rand() * sz, 2 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (flecks) {
      ctx.fillStyle = flecks;
      for (let i = 0; i < 240; i += 1) {
        ctx.beginPath();
        ctx.arc(rand() * sz, rand() * sz, 1.2 + rand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

function makeSwissTexture() {
  return getCachedTexture('swiss-cheese', 256, (ctx, sz) => {
    ctx.fillStyle = '#F6E3A4';
    ctx.fillRect(0, 0, sz, sz);
    const rand = seededRand(808);
    for (let i = 0; i < 22; i += 1) {
      const x = 24 + rand() * (sz - 48);
      const y = 24 + rand() * (sz - 48);
      const r = 6 + rand() * 14;
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, r);
      g.addColorStop(0, '#D4B463');
      g.addColorStop(1, '#E9D28A');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ==================== SCULPTED 3D BURGER LAYER BUILDERS ====================

function buildKetoLettuceShell(isTop) {
  const grp = new THREE.Group();
  const leafTex = makeLettuceTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: leafTex,
    roughness: 0.42,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < 4; i += 1) {
    const geo = new THREE.SphereGeometry(1.12, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v += 1) {
      const x = pos.getX(v);
      const y = pos.getY(v);
      const z = pos.getZ(v);
      const ang = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      const wave = Math.sin(ang * 7 + i) * 0.075 * r + Math.cos(ang * 11) * 0.035;
      pos.setY(v, y * 0.34 + wave);
      pos.setX(v, x * (1 + Math.sin(ang * 5 + i) * 0.06));
      pos.setZ(v, z * (1 + Math.cos(ang * 5 + i) * 0.06));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = (i * Math.PI) / 2 + 0.3;
    if (!isTop) {
      mesh.rotation.x = Math.PI;
      mesh.position.y = 0.06;
    } else {
      mesh.position.y = -0.05;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
  }
  return grp;
}

function buildTopBun(variant) {
  if (variant === 'keto-lettuce') return buildKetoLettuceShell(true);

  const grp = new THREE.Group();
  const bunTex = makeBunTexture(variant);
  const bunMat = new THREE.MeshPhysicalMaterial({
    map: bunTex,
    roughness: variant === 'potato' ? 0.62 : variant === 'charcoal' ? 0.56 : 0.32,
    clearcoat: variant === 'brioche' ? 0.38 : 0.08,
    clearcoatRoughness: 0.32,
  });

  // Sculpted dome with plump brioche shoulder
  const domeGeo = new THREE.SphereGeometry(1.16, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = domeGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = Math.max(0, y / 1.16);
    const bulge = 1 + 0.05 * Math.sin(ny * Math.PI);
    pos.setX(i, x * bulge);
    pos.setZ(i, z * bulge);
    pos.setY(i, y * 0.58);
  }
  domeGeo.computeVertexNormals();
  const dome = new THREE.Mesh(domeGeo, bunMat);
  dome.castShadow = true;
  dome.receiveShadow = true;
  grp.add(dome);

  // Toasted crumb bottom cap
  const baseGeo = new THREE.CircleGeometry(1.14, 36);
  const baseMat = new THREE.MeshStandardMaterial({
    color: variant === 'charcoal' ? '#242327' : '#F4D89C',
    roughness: 0.85,
  });
  const baseCap = new THREE.Mesh(baseGeo, baseMat);
  baseCap.rotation.x = Math.PI / 2;
  baseCap.position.y = 0.01;
  grp.add(baseCap);

  // 72 real 3D teardrop sesame seeds scattered across the brioche or charcoal crown!
  if (variant === 'brioche' || variant === 'charcoal') {
    const seedGeo = new THREE.SphereGeometry(0.032, 8, 6);
    seedGeo.scale(0.65, 0.36, 1.35);
    const seedMatLight = new THREE.MeshStandardMaterial({ color: '#FFF4D4', roughness: 0.45 });
    const seedMatDark = new THREE.MeshStandardMaterial({ color: '#1F1B18', roughness: 0.55 });
    const rand = seededRand(variant === 'charcoal' ? 88 : 42);

    for (let i = 0; i < 72; i += 1) {
      const phi = 0.14 + rand() * 0.92; // crown area
      const theta = rand() * Math.PI * 2;
      const sx = 1.16 * Math.sin(phi) * Math.cos(theta);
      const sy = 1.16 * Math.cos(phi) * 0.58;
      const sz = 1.16 * Math.sin(phi) * Math.sin(theta);
      const mat = variant === 'charcoal' && i % 4 === 0 ? seedMatDark : seedMatLight;
      const seed = new THREE.Mesh(seedGeo, mat);
      seed.position.set(sx * 1.01, sy + 0.012, sz * 1.01);
      seed.lookAt(sx * 2.2, sy * 3.1, sz * 2.2);
      seed.rotateZ(rand() * Math.PI);
      grp.add(seed);
    }
  }

  grp.position.y = -0.02;
  return grp;
}

function buildBottomBun(variant) {
  if (variant === 'keto-lettuce') return buildKetoLettuceShell(false);

  const grp = new THREE.Group();
  const bunTex = makeBunTexture(variant);
  const sideMat = new THREE.MeshStandardMaterial({
    map: bunTex,
    roughness: variant === 'potato' ? 0.65 : 0.45,
  });
  const crumbMat = new THREE.MeshStandardMaterial({
    color: variant === 'charcoal' ? '#2B2A2F' : '#F3D79B',
    roughness: 0.85,
  });

  // Rounded pillowy heel using LatheGeometry
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(1.08, 0.05),
    new THREE.Vector2(1.14, 0.16),
    new THREE.Vector2(1.12, 0.27),
    new THREE.Vector2(1.04, 0.30),
    new THREE.Vector2(0, 0.30),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  const mesh = new THREE.Mesh(geo, sideMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  grp.add(mesh);

  const topDisc = new THREE.Mesh(new THREE.CircleGeometry(1.06, 36), crumbMat);
  topDisc.rotation.x = -Math.PI / 2;
  topDisc.position.y = 0.305;
  topDisc.receiveShadow = true;
  grp.add(topDisc);

  return grp;
}

function buildProteinLayer(variant, seed = 1) {
  const grp = new THREE.Group();
  const bump = makeBeefBump();

  if (variant === 'crispy-chicken') {
    const geo = new THREE.CylinderGeometry(1.14, 1.18, 0.27, 48, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      const crag =
        Math.sin(ang * 7 + seed) * 0.08 +
        Math.cos(ang * 13 + y * 10) * 0.045 +
        Math.sin(ang * 3 + seed * 2) * 0.06;
      const scale = r > 0.3 ? 1 + crag : 1;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
      pos.setY(i, y + Math.sin(x * 7 + z * 6 + seed) * 0.028);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: makeCrispyChickenTexture(),
      bumpMap: bump,
      bumpScale: 0.065,
      roughness: 0.68,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.14;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return grp;
  }

  if (variant === 'grilled-chicken') {
    const geo = new THREE.CylinderGeometry(1.08, 1.12, 0.24, 40, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const organic = 1 + Math.sin(ang * 3 + seed) * 0.07 + Math.cos(ang * 5) * 0.03;
      pos.setX(i, x * organic);
      pos.setZ(i, z * organic * 0.94);
      if (y > 0) pos.setY(i, y + Math.max(0, 0.04 * (1 - Math.hypot(x, z) / 1.15)));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: makeGrilledChickenTexture(),
      bumpMap: bump,
      bumpScale: 0.03,
      roughness: 0.48,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.12;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return grp;
  }

  // Default: Hand-Smashed Iraqi Beef Patty with crispy lacy seared edges!
  const geo = new THREE.CylinderGeometry(1.18, 1.22, 0.23, 64, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const lacy =
      Math.sin(ang * 6 + seed * 1.7) * 0.055 +
      Math.cos(ang * 11 - seed) * 0.04 +
      Math.sin(ang * 19 + seed * 3) * 0.024;
    const factor = r > 0.4 ? 1 + lacy : 1;
    pos.setX(i, x * factor);
    pos.setZ(i, z * factor);
    pos.setY(i, y + Math.sin(x * 8 + z * 9 + seed) * 0.018);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: makeBeefTexture(),
    bumpMap: bump,
    bumpScale: 0.055,
    roughness: 0.36,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.115;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  grp.add(mesh);
  return grp;
}

function buildCheeseLayer(variant, seed = 0) {
  const grp = new THREE.Group();

  if (variant === 'cheese-sauce') {
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#FFB01E',
      roughness: 0.14,
      clearcoat: 0.75,
      clearcoatRoughness: 0.15,
    });
    const discGeo = new THREE.CylinderGeometry(1.16, 1.19, 0.06, 40, 2);
    const pos = discGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      if (r > 0.75) {
        const drip = Math.max(0, Math.sin(ang * 7 + seed * 2)) * 0.12;
        pos.setY(i, y - drip * (r - 0.75) * 2.2);
      }
    }
    discGeo.computeVertexNormals();
    const disc = new THREE.Mesh(discGeo, mat);
    disc.position.y = 0.03;
    disc.castShadow = true;
    grp.add(disc);

    // 9 glossy hanging molten cheese drips around the patty rim!
    const dripGeo = new THREE.SphereGeometry(0.085, 10, 10);
    dripGeo.scale(1, 1.9, 0.65);
    for (let i = 0; i < 9; i += 1) {
      const ang = (i * Math.PI * 2) / 9 + seed * 0.4;
      const d = new THREE.Mesh(dripGeo, mat);
      d.position.set(Math.cos(ang) * 1.15, -0.07 - (i % 3) * 0.04, Math.sin(ang) * 1.15);
      d.lookAt(0, d.position.y, 0);
      grp.add(d);
    }
    return grp;
  }

  // Draping 3D Cheddar or Swiss Cheese Slice with 4 melted corners drooping over the patty!
  const geo = new THREE.BoxGeometry(1.94, 0.042, 1.94, 20, 1, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    // Smooth downward melt past radius 0.96 so the 4 square corners drape realistically!
    if (r > 0.96) {
      const over = r - 0.96;
      const droop = Math.pow(over, 1.65) * 0.62;
      pos.setY(i, y - droop);
    }
  }
  geo.computeVertexNormals();

  const mat =
    variant === 'swiss'
      ? new THREE.MeshPhysicalMaterial({
          map: makeSwissTexture(),
          roughness: 0.28,
          clearcoat: 0.3,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#FFA114',
          roughness: 0.22,
          clearcoat: 0.45,
          clearcoatRoughness: 0.2,
        });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  mesh.rotation.y = (seed * Math.PI) / 4 + 0.25; // Alternate 45° per slice!
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  grp.add(mesh);
  return grp;
}

function buildToppingLayer(variant) {
  const grp = new THREE.Group();

  if (variant === 'lettuce') {
    const geo = new THREE.CircleGeometry(1.26, 48);
    // Subdivide via Ring / Plane for organic multi-wave ruffles
    const plane = new THREE.PlaneGeometry(2.45, 2.45, 26, 26);
    plane.rotateX(-Math.PI / 2);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const maxR = 1.24 + Math.sin(ang * 7) * 0.1;
      if (r > maxR) {
        const s = maxR / r;
        pos.setX(i, x * s);
        pos.setZ(i, z * s);
      }
      const nr = Math.min(r, maxR);
      const ruffle = Math.sin(ang * 9) * 0.08 * (nr / 1.2) + Math.cos(ang * 5 + nr * 4) * 0.035;
      pos.setY(i, 0.06 + ruffle);
    }
    plane.computeVertexNormals();
    geo.dispose();
    const mat = new THREE.MeshStandardMaterial({
      map: makeLettuceTexture(),
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(plane, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return grp;
  }

  if (variant === 'tomato') {
    const topMat = new THREE.MeshPhysicalMaterial({
      map: makeTomatoTexture(),
      roughness: 0.16,
      clearcoat: 0.65,
    });
    const sideMat = new THREE.MeshStandardMaterial({ color: '#B81C14', roughness: 0.25 });
    const sliceGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.095, 28);
    const offsets = [
      { x: -0.42, z: 0.22, y: 0.05, rz: 0.04 },
      { x: 0.44, z: -0.18, y: 0.065, rz: -0.05 },
      { x: 0.02, z: 0.44, y: 0.048, rz: 0.03 },
    ];
    for (const o of offsets) {
      const m = new THREE.Mesh(sliceGeo, [sideMat, topMat, topMat]);
      m.position.set(o.x, o.y, o.z);
      m.rotation.z = o.rz;
      m.castShadow = true;
      grp.add(m);
    }
    return grp;
  }

  if (variant === 'pickles') {
    const topMat = new THREE.MeshStandardMaterial({ map: makePickleTexture(), roughness: 0.35 });
    const sideMat = new THREE.MeshStandardMaterial({ color: '#3B661C', roughness: 0.45 });
    const pGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 22);
    const posList = [
      { x: -0.58, z: 0.42, y: 0.04 },
      { x: 0.56, z: 0.44, y: 0.045 },
      { x: -0.54, z: -0.46, y: 0.04 },
      { x: 0.58, z: -0.42, y: 0.048 },
      { x: 0.02, z: 0.04, y: 0.052 },
    ];
    for (const p of posList) {
      const m = new THREE.Mesh(pGeo, [sideMat, topMat, topMat]);
      m.position.set(p.x, p.y, p.z);
      m.castShadow = true;
      grp.add(m);
    }
    return grp;
  }

  if (variant === 'jalapeno') {
    const mat = new THREE.MeshStandardMaterial({ color: '#2E6F24', roughness: 0.32 });
    const ringGeo = new THREE.TorusGeometry(0.24, 0.055, 10, 20);
    ringGeo.rotateX(Math.PI / 2);
    const coords = [
      [-0.62, 0.32],
      [0.64, 0.25],
      [0.12, 0.68],
      [-0.25, -0.62],
      [0.52, -0.52],
      [-0.68, -0.25],
    ];
    for (const [x, z] of coords) {
      const r = new THREE.Mesh(ringGeo, mat);
      r.position.set(x, 0.04, z);
      r.castShadow = true;
      grp.add(r);
    }
    return grp;
  }

  if (variant === 'onion-rings') {
    const mat = new THREE.MeshStandardMaterial({
      map: makeCrispyChickenTexture(),
      bumpMap: makeBeefBump(),
      bumpScale: 0.05,
      roughness: 0.65,
    });
    const ringGeo = new THREE.TorusGeometry(0.56, 0.125, 14, 28);
    ringGeo.rotateX(Math.PI / 2);
    const positions = [
      { x: -0.34, z: 0.22, y: 0.095, rx: 0.08 },
      { x: 0.36, z: -0.18, y: 0.115, rx: -0.07 },
      { x: 0.04, z: 0.38, y: 0.088, rx: 0.05 },
    ];
    for (const p of positions) {
      const m = new THREE.Mesh(ringGeo, mat);
      m.position.set(p.x, p.y, p.z);
      m.rotation.x = p.rx;
      m.castShadow = true;
      grp.add(m);
    }
    return grp;
  }

  if (variant === 'caramelized-onion') {
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#7A3A12',
      roughness: 0.2,
      clearcoat: 0.55,
    });
    const arcGeo = new THREE.TorusGeometry(0.45, 0.045, 8, 18, Math.PI * 1.15);
    arcGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 11; i += 1) {
      const ang = (i * Math.PI * 2) / 11;
      const m = new THREE.Mesh(arcGeo, mat);
      m.position.set(Math.cos(ang) * 0.48, 0.045 + (i % 3) * 0.018, Math.sin(ang) * 0.48);
      m.rotation.y = ang * 1.8;
      m.rotation.z = ((i % 3) - 1) * 0.15;
      grp.add(m);
    }
    return grp;
  }

  if (variant === 'mushroom') {
    const capMat = new THREE.MeshStandardMaterial({ color: '#7D5A3C', roughness: 0.42 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#C7AE8B', roughness: 0.58 });
    const coords = [
      [-0.55, 0.38, 0.2],
      [0.54, 0.4, -0.5],
      [-0.52, -0.42, 1.1],
      [0.55, -0.36, 2.2],
      [0.0, 0.05, 0.8],
    ];
    for (const [x, z, rot] of coords) {
      const mGrp = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.08, 16, 1, false, 0, Math.PI), capMat);
      cap.scale.set(1.1, 1, 1.25);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.24), stemMat);
      stem.position.set(0, 0, -0.14);
      mGrp.add(cap, stem);
      mGrp.position.set(x, 0.05, z);
      mGrp.rotation.y = rot;
      grp.add(mGrp);
    }
    return grp;
  }

  if (variant === 'beef-bacon') {
    const mat = new THREE.MeshPhysicalMaterial({
      map: makeBaconTexture(),
      roughness: 0.28,
      clearcoat: 0.35,
    });
    for (let s = 0; s < 2; s += 1) {
      const stripGeo = new THREE.BoxGeometry(2.25, 0.045, 0.46, 20, 1, 4);
      const pos = stripGeo.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        pos.setY(i, y + Math.sin(x * 4.5 + s * 1.4) * 0.035);
      }
      stripGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(stripGeo, mat);
      mesh.position.y = 0.045 + s * 0.035;
      mesh.rotation.y = s === 0 ? 0.55 : -0.55;
      mesh.castShadow = true;
      grp.add(mesh);
    }
    return grp;
  }

  // Coleslaw mound
  const slawMat = new THREE.MeshStandardMaterial({
    map: makeSauceTexture('#F5F0E1', '#E67E22'),
    roughness: 0.55,
  });
  const slawGeo = new THREE.CylinderGeometry(1.04, 1.12, 0.11, 32);
  const slaw = new THREE.Mesh(slawGeo, slawMat);
  slaw.position.y = 0.055;
  grp.add(slaw);
  return grp;
}

function buildSauceLayer(color = '#E05A2B', flecks = null, seed = 0) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    map: makeSauceTexture(color, flecks),
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const geo = new THREE.CylinderGeometry(1.06, 1.1, 0.048, 36);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.6) {
      const wave = 1 + Math.sin(ang * 6 + seed * 1.9) * 0.06;
      pos.setX(i, x * wave);
      pos.setZ(i, z * wave);
    }
  }
  geo.computeVertexNormals();
  const disc = new THREE.Mesh(geo, mat);
  disc.position.y = 0.024;
  grp.add(disc);
  return grp;
}

function buildComboSidekicks() {
  const grp = new THREE.Group();

  // 1. 3D Crimson JAMR Fries Carton + 16 Golden Crispy Fries!
  const friesGrp = new THREE.Group();
  const cartonMat = new THREE.MeshStandardMaterial({ color: '#A31D1D', roughness: 0.45 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#FFB020', roughness: 0.35 });
  const cartonGeo = new THREE.CylinderGeometry(0.46, 0.32, 0.88, 4);
  cartonGeo.rotateY(Math.PI / 4);
  const carton = new THREE.Mesh(cartonGeo, cartonMat);
  carton.position.y = 0.44;
  carton.scale.set(1.1, 1, 0.68);
  carton.castShadow = true;
  friesGrp.add(carton);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.44), stripeMat);
  stripe.position.set(0, 0.42, 0);
  friesGrp.add(stripe);

  const fryMat = new THREE.MeshStandardMaterial({ color: '#F0B43A', roughness: 0.58 });
  const rand = seededRand(909);
  for (let i = 0; i < 16; i += 1) {
    const h = 0.52 + rand() * 0.38;
    const fry = new THREE.Mesh(new THREE.BoxGeometry(0.085, h, 0.085), fryMat);
    const fx = (rand() - 0.5) * 0.52;
    const fz = (rand() - 0.5) * 0.24;
    fry.position.set(fx, 0.72 + h * 0.32, fz);
    fry.rotation.z = (fx * -0.55) + (rand() - 0.5) * 0.22;
    fry.rotation.x = (rand() - 0.5) * 0.2;
    fry.castShadow = true;
    friesGrp.add(fry);
  }
  friesGrp.position.set(-1.18, 0.06, 0.62);
  friesGrp.rotation.y = 0.4;
  grp.add(friesGrp);

  // 2. 3D Chilled Cola Cup with Dome Lid & Red Straw!
  const cupGrp = new THREE.Group();
  const cupMat = new THREE.MeshPhysicalMaterial({
    color: '#2B110A',
    roughness: 0.16,
    clearcoat: 0.7,
  });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 1.25, 24), cupMat);
  cup.position.y = 0.625;
  cup.castShadow = true;
  cupGrp.add(cup);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.355, 0.36, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#C8281D', roughness: 0.4 })
  );
  band.position.y = 0.7;
  cupGrp.add(band);

  const lidMat = new THREE.MeshPhysicalMaterial({
    color: '#FFF8F2',
    roughness: 0.2,
    transmission: 0.2,
    opacity: 0.9,
    transparent: true,
  });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.44, 0.08, 24), lidMat);
  rim.position.y = 1.26;
  cupGrp.add(rim);

  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.55, 10),
    new THREE.MeshStandardMaterial({ color: '#FFB020', roughness: 0.3 })
  );
  straw.position.set(0.05, 1.5, 0);
  straw.rotation.z = -0.14;
  cupGrp.add(straw);

  cupGrp.position.set(-1.72, 0.06, -0.22);
  grp.add(cupGrp);

  return grp;
}

function buildLayerObject(desc) {
  if (desc.kind === 'bun-top') return buildTopBun(desc.variant);
  if (desc.kind === 'bun-bottom') return buildBottomBun(desc.variant);
  if (desc.kind === 'protein') return buildProteinLayer(desc.variant, desc.seed);
  if (desc.kind === 'cheese') return buildCheeseLayer(desc.variant, desc.seed);
  if (desc.kind === 'topping') return buildToppingLayer(desc.variant);
  if (desc.kind === 'sauce') return buildSauceLayer(desc.color, desc.flecks, desc.seed);
  return new THREE.Group();
}

function disposeObject3D(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
    }
  });
}

// ==================== INTERACTIVE 360° 3D SCENE COMPONENT ====================

export const BurgerScene3D = forwardRef(function BurgerScene3D(
  { spec, builderConfig, exploded = false, autoSpin = true, onUserInteract },
  ref
) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const layers = useMemo(() => buildAnatomicalLayers(spec, builderConfig), [spec, builderConfig]);
  const isComboMeal = Boolean(spec?.isComboMeal);

  const explodedRef = useRef(exploded);
  const autoSpinRef = useRef(autoSpin);
  const isComboRef = useRef(isComboMeal);

  useEffect(() => {
    explodedRef.current = exploded;
  }, [exploded]);
  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);
  useEffect(() => {
    isComboRef.current = isComboMeal;
  }, [isComboMeal]);

  // Persistent mutable Three.js engine refs
  const engineRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    rootGroup: null,
    burgerGroup: null,
    platterMesh: null,
    comboGroup: null,
    layerMap: new Map(), // key -> { obj, targetY, currentY, velY, thickness }
    yaw: 0.45,
    pitch: 0.28,
    targetZoom: 6.4,
    currentZoom: 6.4,
    velYaw: 0,
    velPitch: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    stackHeight: 1.5,
  });

  useImperativeHandle(ref, () => ({
    resetView() {
      const eng = engineRef.current;
      eng.yaw = 0.45;
      eng.pitch = 0.28;
      eng.velYaw = 0;
      eng.velPitch = 0;
      eng.targetZoom = Math.max(5.8, Math.min(9.5, 4.7 + eng.stackHeight * 0.95));
    },
    zoomBy(delta) {
      const eng = engineRef.current;
      eng.targetZoom = Math.max(4.1, Math.min(10.5, eng.targetZoom + delta));
    },
    captureSnapshot() {
      const eng = engineRef.current;
      if (eng.renderer && eng.scene && eng.camera) {
        eng.renderer.render(eng.scene, eng.camera);
        return eng.renderer.domElement.toDataURL('image/png');
      }
      return canvasRef.current?.toDataURL?.('image/png') || null;
    },
  }));

  // Mount WebGLRenderer & studio scene once
  useEffect(() => {
    const container = hostRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);

    // 3-Point Warm Culinary Studio Lighting
    const hemi = new THREE.HemisphereLight('#FFF4E4', '#3A140F', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E6', 2.45);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#FFB020', 1.5);
    rimLight.position.set(-5.2, 3.8, -4.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#FF7A45', 0.9, 14);
    fillLight.position.set(-3.2, 2.2, 4.2);
    scene.add(fillLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 3D Dark Walnut Serving Platter
    const platterGeo = new THREE.CylinderGeometry(1.75, 1.85, 0.12, 48);
    const platterMat = new THREE.MeshStandardMaterial({
      map: makeWoodTexture(),
      roughness: 0.58,
      metalness: 0.06,
    });
    const platterMesh = new THREE.Mesh(platterGeo, platterMat);
    platterMesh.position.y = -0.06;
    platterMesh.receiveShadow = true;
    rootGroup.add(platterMesh);

    const burgerGroup = new THREE.Group();
    rootGroup.add(burgerGroup);

    const comboGroup = buildComboSidekicks();
    comboGroup.visible = false;
    comboGroup.scale.set(0.01, 0.01, 0.01);
    rootGroup.add(comboGroup);

    const eng = engineRef.current;
    eng.renderer = renderer;
    eng.scene = scene;
    eng.camera = camera;
    eng.rootGroup = rootGroup;
    eng.burgerGroup = burgerGroup;
    eng.platterMesh = platterMesh;
    eng.comboGroup = comboGroup;

    const resize = () => {
      const w = Math.max(120, container.clientWidth || 360);
      const h = Math.max(180, container.clientHeight || 260);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth 360° orbit + inertial damping + idle showcase spin
      if (!eng.dragging) {
        eng.yaw += eng.velYaw * dt;
        eng.pitch += eng.velPitch * dt;
        eng.velYaw *= Math.pow(0.08, dt);
        eng.velPitch *= Math.pow(0.06, dt);
        if (autoSpinRef.current && Math.abs(eng.velYaw) < 0.08) {
          eng.yaw += 0.34 * dt;
        }
      }
      eng.pitch = Math.max(-0.28, Math.min(1.08, eng.pitch));

      // Smoothly position each layer with damped spring drop & Exploded View spread
      const gap = explodedRef.current ? 0.34 : 0;
      let yCursor = 0;
      const entries = [...eng.layerMap.values()];
      for (let i = 0; i < entries.length; i += 1) {
        const item = entries[i];
        const desiredY = yCursor + i * gap;
        const stiffness = 120;
        const damping = 15;
        const force = (desiredY - item.currentY) * stiffness;
        item.velY = (item.velY + force * dt) * Math.max(0, 1 - damping * dt);
        item.currentY += item.velY * dt;
        item.obj.position.y = item.currentY;

        // Subtle bobbing only on top crown when exploded
        if (explodedRef.current && i === entries.length - 1) {
          item.obj.position.y += Math.sin(now * 0.003) * 0.04;
        }
        yCursor += item.thickness;
      }

      const totalVisualHeight = yCursor + Math.max(0, entries.length - 1) * gap;
      eng.stackHeight = totalVisualHeight;

      // Animate Combo Meal Fries & Cola popping onto the platter!
      const comboOn = isComboRef.current;
      const targetBurgerX = comboOn ? 0.62 : 0;
      burgerGroup.position.x += (targetBurgerX - burgerGroup.position.x) * Math.min(1, dt * 8);
      const targetPlatterScale = comboOn ? 1.48 : 1;
      platterMesh.scale.x += (targetPlatterScale - platterMesh.scale.x) * Math.min(1, dt * 8);
      platterMesh.scale.z = platterMesh.scale.x;

      if (comboOn) {
        comboGroup.visible = true;
        const s = comboGroup.scale.x + (1 - comboGroup.scale.x) * Math.min(1, dt * 9);
        comboGroup.scale.set(s, s, s);
      } else if (comboGroup.visible) {
        const s = comboGroup.scale.x + (0.01 - comboGroup.scale.x) * Math.min(1, dt * 11);
        comboGroup.scale.set(s, s, s);
        if (s < 0.05) comboGroup.visible = false;
      }

      // Dynamic camera orbit framing (ensures full top bun stays cleanly framed even during Exploded 3D View!)
      const zoomSlope = explodedRef.current ? 1.18 : 0.92;
      const desiredZoom = Math.max(
        4.8,
        Math.min(13.8, (comboOn ? 5.9 : 4.7) + totalVisualHeight * zoomSlope)
      );
      if (!eng.dragging) {
        eng.targetZoom += (desiredZoom - eng.targetZoom) * Math.min(1, dt * 4.5);
      }
      eng.currentZoom += (eng.targetZoom - eng.currentZoom) * Math.min(1, dt * 8);

      const lookY = Math.max(0.55, totalVisualHeight * 0.5);
      const horiz = eng.currentZoom * Math.cos(eng.pitch);
      camera.position.set(
        Math.sin(eng.yaw) * horiz,
        lookY + eng.currentZoom * Math.sin(eng.pitch),
        Math.cos(eng.yaw) * horiz
      );
      camera.lookAt(0, lookY, 0);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      for (const item of eng.layerMap.values()) {
        burgerGroup.remove(item.obj);
        disposeObject3D(item.obj);
      }
      eng.layerMap.clear();
      disposeObject3D(comboGroup);
      platterGeo.dispose();
      platterMat.dispose();
      renderer.dispose();
      eng.renderer = null;
    };
  }, []);

  // Reconcile 3D layer meshes smoothly whenever `layers` change (preserves existing meshes & drops new ones in!)
  useEffect(() => {
    const eng = engineRef.current;
    const burgerGroup = eng.burgerGroup;
    if (!burgerGroup) return;

    const nextKeys = new Set(layers.map((l) => l.key));
    for (const [k, existing] of eng.layerMap.entries()) {
      if (!nextKeys.has(k)) {
        burgerGroup.remove(existing.obj);
        disposeObject3D(existing.obj);
        eng.layerMap.delete(k);
      }
    }

    const orderedMap = new Map();
    let yAcc = 0;
    for (const desc of layers) {
      let item = eng.layerMap.get(desc.key);
      if (!item) {
        const obj = buildLayerObject(desc);
        // Drop new ingredients cleanly from above with spring physics!
        const startY = yAcc + (desc.kind === 'bun-bottom' ? 0 : 1.35);
        obj.position.y = startY;
        burgerGroup.add(obj);
        item = {
          obj,
          currentY: startY,
          velY: 0,
          thickness: desc.thickness,
        };
      } else {
        item.thickness = desc.thickness;
      }
      orderedMap.set(desc.key, item);
      yAcc += desc.thickness;
    }
    eng.layerMap = orderedMap;
  }, [layers]);

  // 1-Finger / Mouse 360° Orbit & Vertical Tilt Handlers
  function handlePointerDown(e) {
    e.stopPropagation();
    const eng = engineRef.current;
    eng.dragging = true;
    eng.lastX = e.clientX;
    eng.lastY = e.clientY;
    eng.velYaw = 0;
    eng.velPitch = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onUserInteract?.();
  }

  function handlePointerMove(e) {
    e.stopPropagation();
    const eng = engineRef.current;
    if (!eng.dragging) return;
    const dx = e.clientX - eng.lastX;
    const dy = e.clientY - eng.lastY;
    eng.lastX = e.clientX;
    eng.lastY = e.clientY;
    const dYaw = dx * 0.0115;
    const dPitch = dy * 0.0085;
    eng.yaw -= dYaw;
    eng.pitch = Math.max(-0.28, Math.min(1.08, eng.pitch + dPitch));
    eng.velYaw = -dYaw * 22;
    eng.velPitch = dPitch * 14;
  }

  function handlePointerUp(e) {
    e.stopPropagation();
    engineRef.current.dragging = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }

  function handleWheel(e) {
    e.stopPropagation();
    const eng = engineRef.current;
    eng.targetZoom = Math.max(4.1, Math.min(10.5, eng.targetZoom + e.deltaY * 0.003));
  }

  if (webglFailed) {
    // Graceful non-WebGL fallback stack
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-white/80">
        <div className="text-3xl">🍔</div>
        <div className="text-xs font-bold">{layers.length} طبقة جاهزة</div>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      style={{ touchAction: 'none' }}
      className="relative h-full w-full cursor-grab select-none active:cursor-grabbing"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
});

export default BurgerScene3D;
