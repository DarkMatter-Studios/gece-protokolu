import * as T from 'three';

// Keep the lettering on the same rigid joint as the shell. The static
// salvage copy uses the rest geometry, including these plates.
function plate(part, bone, text, w, h, xyz, rx, ry) {
  const skin = part.children.find(o => o.isSkinnedMesh);
  const joint = skin.skeleton.bones.indexOf(bone);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = Math.round(cv.width * h / w);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#101116';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#ed2319';
  ctx.fillRect(0, 0, 28, cv.height);
  ctx.fillStyle = '#fff9ef';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const rows = text.split(' ');
  const line = cv.height / rows.length;
  rows.forEach((row, i) => {
    ctx.font = '900 ' + Math.round(line * .88) + 'px Arial, sans-serif';
    ctx.fillText(row, 270, line * (i + .54), 445);
  });
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const rest = skin.bindMatrix.clone().invert()
    .multiply(skin.skeleton.boneInverses[joint].clone().invert());
  const geo = new T.PlaneGeometry(w, h);
  geo.rotateX(rx).rotateY(ry).translate(...xyz).applyMatrix4(rest);
  const idx = new T.Uint16BufferAttribute(new Uint16Array(16), 4);
  const weights = new T.Float32BufferAttribute(new Float32Array(16), 4);
  for (let i = 0; i < 4; i++) {
    idx.setX(i, joint);
    weights.setX(i, 1);
  }
  geo.setAttribute('skinIndex', idx);
  geo.setAttribute('skinWeight', weights);
  const label = new T.SkinnedMesh(geo, new T.MeshStandardMaterial({map, roughness:.72}));
  label.name = text;
  label.frustumCulled = false;
  label.bind(skin.skeleton, skin.bindMatrix);
  part.add(label);
}

export function addMarkings(robot) {
  const arm = robot.modules[0], head = robot.modules[3];
  const {bones} = robot;
  plate(head, bones.Head.obj, 'dms', .34, .122, [0, .568, .328], -Math.PI/4, 0);
  plate(head, bones.Head.obj, 'dms', .56, .234, [0, .311, -.391], 0, Math.PI);
  plate(arm, bones['Forearm.L'].obj, 'Woid DeWofflan', .211, .155,
    [.0926, .2144, -.1293], Math.PI, -.6215);
  plate(arm, bones['Hand.L'].obj, 'R–04', .224, .07, [0, .09, -.12], Math.PI, 0);
}
