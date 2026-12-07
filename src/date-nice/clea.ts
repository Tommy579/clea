import * as THREE from "three";
import type { CleaExpression, CleaOutfit } from "./types";

/**
 * Modèle 3D de Cléa : silhouette féminine stylisee, expressive.
 *
 * Le personnage est entierement procedural (primitives + materiaux) pour rester
 * autonome. Les expressions passent par :
 *   - la forme des yeux (ouverts, plisses, etincelants),
 *   - la courbure de la bouche,
 *   - l'inclinaison de la tete et des sourcils,
 *   - une respiration / oscillation du buste.
 */

export interface CleaRig {
  root: THREE.Group;
  /** Pivote tout le corps (orientation). */
  body: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** Elements d'expression. */
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouth: THREE.Mesh;
  blushL: THREE.Mesh;
  blushR: THREE.Mesh;
  hair: THREE.Group;
  outfit: {
    top: THREE.MeshStandardMaterial;
    bottom: THREE.MeshStandardMaterial;
    scarf: THREE.MeshStandardMaterial;
    accessory: THREE.Object3D;
  };
}

const SKIN = "#f0c8a8";
const HAIR = "#4a2f22";

export function createClea(): CleaRig {
  const root = new THREE.Group();
  root.name = "clea";

  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(SKIN),
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(HAIR),
    roughness: 0.55,
    metalness: 0.05,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e8e2d4"),
    roughness: 0.8,
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#3a4a6a"),
    roughness: 0.85,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#c0392b"),
    roughness: 0.75,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#fbfbf8"),
    roughness: 0.25,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2a1f18"),
    roughness: 0.2,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#b04a52"),
    roughness: 0.5,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e88a8a"),
    roughness: 0.9,
    transparent: true,
    opacity: 0,
  });

  /* --- Jambes ------------------------------------------------------ */
  const legL = new THREE.Group();
  legL.position.set(-0.11, 0.86, 0);
  const legLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.62, 4, 8), bottomMat);
  legLMesh.position.y = -0.42;
  legLMesh.castShadow = true;
  legL.add(legLMesh);
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: new THREE.Color("#2a2a2e"), roughness: 0.6 }));
  shoeL.position.set(0, -0.8, 0.05);
  legL.add(shoeL);
  body.add(legL);

  const legR = legL.clone();
  legR.position.x = 0.11;
  body.add(legR);

  /* --- Buste ------------------------------------------------------- */
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  body.add(torso);

  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.16, 4, 10), bottomMat);
  hips.position.y = 0.1;
  hips.scale.set(1.05, 1, 0.85);
  hips.castShadow = true;
  torso.add(hips);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 10), topMat);
  chest.position.y = 0.42;
  chest.scale.set(1.02, 1, 0.82);
  chest.castShadow = true;
  torso.add(chest);

  // Ceinture / foulard a la taille.
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), scarfMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.2;
  belt.scale.set(1.02, 0.85, 1);
  torso.add(belt);

  // Cou.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8), skinMat);
  neck.position.y = 0.66;
  torso.add(neck);

  /* --- Bras -------------------------------------------------------- */
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.6, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), topMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 4, 8), skinMat);
    fore.position.y = -0.44;
    fore.castShadow = true;
    arm.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skinMat);
    hand.position.y = -0.6;
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  /* --- Tete -------------------------------------------------------- */
  const head = new THREE.Group();
  head.position.y = 0.78;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), skinMat);
  skull.scale.set(0.94, 1.06, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Machoire / menton.
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), skinMat);
  jaw.position.set(0, -0.07, 0.02);
  jaw.scale.set(0.95, 0.8, 0.9);
  head.add(jaw);

  // Nez.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.15);
  head.add(nose);

  /* --- Yeux -------------------------------------------------------- */
  const eyeGeo = new THREE.SphereGeometry(0.032, 12, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeL.position.set(-0.058, 0.028, 0.132);
  eyeL.scale.set(1, 1, 0.6);
  head.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  eyeR.position.set(0.058, 0.028, 0.132);
  eyeR.scale.set(1, 1, 0.6);
  head.add(eyeR);

  const pupilGeo = new THREE.SphereGeometry(0.017, 10, 8);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(-0.058, 0.028, 0.152);
  head.add(pupilL);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.set(0.058, 0.028, 0.152);
  head.add(pupilR);

  // Sourcils.
  const browGeo = new THREE.BoxGeometry(0.055, 0.011, 0.012);
  const browMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(HAIR), roughness: 0.7 });
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(-0.058, 0.078, 0.14);
  head.add(browL);
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.058, 0.078, 0.14);
  head.add(browR);

  // Joues (rougeur, opacite animee).
  const blushGeo = new THREE.CircleGeometry(0.035, 12);
  const blushL = new THREE.Mesh(blushGeo, blushMat);
  blushL.position.set(-0.088, -0.028, 0.128);
  blushL.rotation.y = -0.5;
  head.add(blushL);
  const blushR = new THREE.Mesh(blushGeo, blushMat);
  blushR.position.set(0.088, -0.028, 0.128);
  blushR.rotation.y = 0.5;
  head.add(blushR);

  // Bouche : tore aplati dont on anime l'echelle.
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 14, Math.PI), mouthMat);
  mouth.position.set(0, -0.062, 0.142);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  /* --- Cheveux ----------------------------------------------------- */
  const hair = new THREE.Group();
  head.add(hair);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.163, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  cap.position.y = 0.012;
  cap.scale.set(0.98, 1.05, 1);
  cap.castShadow = true;
  hair.add(cap);

  // Frange.
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI, 0, Math.PI * 0.4), hairMat);
  fringe.position.set(0, 0.06, 0.03);
  fringe.rotation.x = 0.35;
  hair.add(fringe);

  // Longue chevelure dans le dos.
  const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 4, 10), hairMat);
  backHair.position.set(0, -0.16, -0.1);
  backHair.scale.set(1.1, 1, 0.55);
  backHair.castShadow = true;
  hair.add(backHair);

  // Deux meches sur les cotes.
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), hairMat);
    lock.position.set(side * 0.14, -0.1, 0.02);
    lock.rotation.z = side * 0.12;
    hair.add(lock);
  }

  /* --- Accessoire (change selon l'heure) --------------------------- */
  const accessory = new THREE.Group();
  head.add(accessory);

  // Fleur de jasmin (jour).
  const flower = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({ color: new THREE.Color("#fbf6e8"), roughness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), petalMat);
    const a = (i / 5) * Math.PI * 2;
    petal.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
    petal.scale.set(1, 1, 0.5);
    flower.add(petal);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color("#e8c84a"), roughness: 0.5 }));
  flower.add(center);
  flower.position.set(0.115, 0.075, 0.09);
  flower.rotation.z = -0.4;
  flower.name = "acc-flower";
  accessory.add(flower);

  // Foulard leger (soir).
  const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 16), new THREE.MeshStandardMaterial({ color: new THREE.Color("#8a3a5a"), roughness: 0.8 }));
  shawl.rotation.x = Math.PI / 2.2;
  shawl.position.y = 0.62;
  shawl.name = "acc-shawl";
  shawl.visible = false;
  torso.add(shawl);

  // Petit sac (nuit).
  const bag = new THREE.Group();
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.07), new THREE.MeshStandardMaterial({ color: new THREE.Color("#3a2a2a"), roughness: 0.6 }));
  bag.add(bagBody);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 4, 12, Math.PI), new THREE.MeshStandardMaterial({ color: new THREE.Color("#3a2a2a"), roughness: 0.6 }));
  strap.position.y = 0.1;
  bag.add(strap);
  bag.position.set(0.26, 0.3, 0.02);
  bag.name = "acc-bag";
  bag.visible = false;
  torso.add(bag);

  const rig: CleaRig = {
    root,
    body,
    head,
    torso,
    armL,
    armR,
    legL,
    legR,
    eyeL,
    eyeR,
    pupilL,
    pupilR,
    browL,
    browR,
    mouth,
    blushL,
    blushR,
    hair,
    outfit: { top: topMat, bottom: bottomMat, scarf: scarfMat, accessory },
  };

  applyOutfit(rig, "jour");
  applyExpression(rig, "sourire", 0);
  return rig;
}

/* ------------------------------------------------------------------ */
/*  Tenues                                                             */
/* ------------------------------------------------------------------ */

export function applyOutfit(rig: CleaRig, outfit: CleaOutfit): void {
  const flower = rig.outfit.accessory.getObjectByName("acc-flower");
  const shawl = rig.torso.getObjectByName("acc-shawl");
  const bag = rig.torso.getObjectByName("acc-bag");

  if (outfit === "jour") {
    rig.outfit.top.color.set("#e8e2d4");
    rig.outfit.bottom.color.set("#3a4a6a");
    rig.outfit.scarf.color.set("#c0392b");
    if (flower) flower.visible = true;
    if (shawl) shawl.visible = false;
    if (bag) bag.visible = false;
  } else if (outfit === "soir") {
    rig.outfit.top.color.set("#c86a8a");
    rig.outfit.bottom.color.set("#2a2a3a");
    rig.outfit.scarf.color.set("#e0b23a");
    if (flower) flower.visible = false;
    if (shawl) shawl.visible = true;
    if (bag) bag.visible = false;
  } else {
    rig.outfit.top.color.set("#2a2a3a");
    rig.outfit.bottom.color.set("#1a1a24");
    rig.outfit.scarf.color.set("#8a3a5a");
    if (flower) flower.visible = false;
    if (shawl) shawl.visible = true;
    if (bag) bag.visible = true;
  }
}

/* ------------------------------------------------------------------ */
/*  Expressions                                                        */
/* ------------------------------------------------------------------ */

export function applyExpression(rig: CleaRig, expr: CleaExpression, t: number): void {
  const { eyeL, eyeR, pupilL, pupilR, browL, browR, mouth, blushL, blushR, head } = rig;

  // Valeurs par defaut.
  let eyeScaleY = 1;
  let mouthScaleX = 1;
  let mouthScaleY = 1;
  let mouthRot = 0;
  let browY = 0.078;
  let browRot = 0;
  let headTilt = 0;
  let headPitch = 0;
  let blush = 0;
  let pupilScale = 1;

  switch (expr) {
    case "sourire":
      eyeScaleY = 0.85;
      mouthScaleX = 1.15;
      mouthScaleY = 1.1;
      browY = 0.08;
      headTilt = 0.04;
      blush = 0.15;
      break;
    case "rire":
      eyeScaleY = 0.35;
      mouthScaleX = 1.5;
      mouthScaleY = 1.9;
      browY = 0.086;
      headTilt = 0.09;
      headPitch = -0.06;
      blush = 0.35;
      break;
    case "reveuse":
      eyeScaleY = 0.7;
      mouthScaleX = 0.95;
      mouthScaleY = 0.9;
      browY = 0.082;
      browRot = 0.1;
      headTilt = 0.14;
      headPitch = 0.1;
      blush = 0.2;
      break;
    case "amoureuse":
      eyeScaleY = 0.55;
      mouthScaleX = 1.2;
      mouthScaleY = 1.25;
      browY = 0.084;
      browRot = 0.14;
      headTilt = 0.1;
      headPitch = 0.04;
      blush = 0.7;
      pupilScale = 1.25;
      break;
    case "boudeuse":
      eyeScaleY = 0.6;
      mouthScaleX = 0.8;
      mouthScaleY = 0.7;
      mouthRot = Math.PI;
      browY = 0.07;
      browRot = -0.2;
      headTilt = -0.08;
      headPitch = 0.08;
      blush = 0.25;
      break;
    case "surprise":
      eyeScaleY = 1.35;
      mouthScaleX = 0.7;
      mouthScaleY = 1.6;
      browY = 0.094;
      browRot = 0.05;
      headPitch = -0.08;
      blush = 0.1;
      pupilScale = 0.85;
      break;
    default:
      break;
  }

  // Respiration / micro-mouvement.
  const breathe = Math.sin(t * 1.6) * 0.012;

  eyeL.scale.set(1, eyeScaleY + breathe, 0.6);
  eyeR.scale.set(1, eyeScaleY + breathe, 0.6);
  pupilL.scale.setScalar(pupilScale);
  pupilR.scale.setScalar(pupilScale);

  browL.position.y = browY;
  browR.position.y = browY;
  browL.rotation.z = browRot;
  browR.rotation.z = -browRot;

  mouth.scale.set(mouthScaleX, mouthScaleY, 1);
  mouth.rotation.z = Math.PI + mouthRot;

  head.rotation.z = headTilt + Math.sin(t * 0.9) * 0.008;
  head.rotation.x = headPitch;

  const blushOpacity = blush * (0.85 + Math.sin(t * 1.2) * 0.15);
  (blushL.material as THREE.MeshStandardMaterial).opacity = blushOpacity;
  (blushR.material as THREE.MeshStandardMaterial).opacity = blushOpacity;
}

/* ------------------------------------------------------------------ */
/*  Animation de marche                                                */
/* ------------------------------------------------------------------ */

export function animateWalk(rig: CleaRig, t: number, speed: number): void {
  const amp = Math.min(1, speed / 3.2);
  const freq = 7.5;
  const swing = Math.sin(t * freq) * 0.55 * amp;

  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;
  rig.armL.rotation.x = -swing * 0.7;
  rig.armR.rotation.x = swing * 0.7;

  // Balancement lateral du buste.
  rig.torso.rotation.z = Math.sin(t * freq) * 0.035 * amp;
  rig.torso.position.y = 0.86 + Math.abs(Math.sin(t * freq)) * 0.035 * amp;
  rig.head.rotation.y = Math.sin(t * freq * 0.5) * 0.06 * amp;
}

export function animateIdle(rig: CleaRig, t: number): void {
  rig.legL.rotation.x *= 0.9;
  rig.legR.rotation.x *= 0.9;
  rig.armL.rotation.x = Math.sin(t * 1.1) * 0.05;
  rig.armR.rotation.x = -Math.sin(t * 1.1) * 0.05;
  rig.torso.rotation.z = Math.sin(t * 0.8) * 0.012;
  rig.torso.position.y = 0.86 + Math.sin(t * 1.6) * 0.008;
}

/** Tourne la tete vers un point du monde (regard). */
export function lookAtTarget(rig: CleaRig, target: THREE.Vector3, worldPos: THREE.Vector3): void {
  const dir = target.clone().sub(worldPos);
  // Cap monde -> cap local : la tete est enfant du corps deja oriente.
  let yaw = Math.atan2(dir.x, dir.z) - rig.root.rotation.y;
  while (yaw > Math.PI) yaw -= Math.PI * 2;
  while (yaw < -Math.PI) yaw += Math.PI * 2;
  const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  rig.head.rotation.y = THREE.MathUtils.clamp(yaw, -0.9, 0.9);
  rig.head.rotation.x = THREE.MathUtils.clamp(-pitch, -0.4, 0.4);
}
