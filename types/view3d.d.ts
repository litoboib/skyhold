// The shapes of the 3D views' state objects, for the type check (npm run types): the town (T3 in
// js/town3d.js), dungeons (D3 in js/delve3d.js) and building interiors (I3 in js/inside3d.js).
// Each is made when its view first opens and filled in as its parts load, so most fields are
// optional. Figures and per-frame lists keep looser shapes (any) where they hold game objects.

type Obj3 = import('three').Object3D;
type Mesh3 = import('three').Mesh;
type Mat3 = import('three').Material;
type Lambert3 = import('three').MeshLambertMaterial;
type Geo3 = import('three').BufferGeometry;
type Tex3 = import('three').Texture;
type Vec3 = import('three').Vector3;

/** A champion's own rigged model (art/custom), ready to clone. */
interface Rig3 {
  scene: Obj3;
  clips: Record<string, import('three').AnimationClip | null>;
  /** scale to the standard figure height, and the model's foot and centre */
  s: number;
  y0: number;
  cx: number;
  cz: number;
  /** how it holds its hands while it stands (js/town3drig.js) */
  stand?: { r: import('three').Quaternion; l: import('three').Quaternion };
}

/** The town in 3D (js/town3d.js and its parts). */
interface Town3D {
  ren: import('three').WebGLRenderer;
  /** a scene of its own that is never drawn: figures made without one stand in it */
  scene: import('three').Scene;
  /** kit pieces by name: each a list of geometry + material pairs */
  kit: Record<string, { geo: Geo3; mat: Mat3 }[]>;
  ready: boolean;
  /** whether a first frame was checked and found drawn */
  ok?: boolean;
  skins: Record<string, Lambert3>;
  vf: number;
  /** Blank looks in a row at the drawn picture (see t3Verify). */
  blank: number;
  /** When the next look at the picture may be taken (performance.now). */
  vNext: number;
  chars?: Record<string, Obj3>;
  rigs?: Record<string, Rig3>;
  mats?: Record<string, Lambert3>;
  clips?: Record<string, import('three').AnimationClip>;
  /** roof textures in grey, by material name */
  greyRoofs?: Record<string, Tex3 | null>;
  /** textures made on a canvas, by key (js/delve3d.js) */
  dtex?: Record<string, Tex3>;
  flame?: Tex3;
  /** figure geometry by kind (js/town3drig.js, js/beast3d.js) */
  cgeo?: Record<string, Geo3>;
}

/** A dungeon level or the goblin town in 3D (js/delve3d.js and its parts). */
interface Delve3D {
  /** the battle shown (R in js/raid.js) */
  R: any;
  /** whether it is the goblin-held town (level 1) rather than stone halls */
  town: boolean;
  scene: import('three').Scene;
  cam: import('three').PerspectiveCamera;
  /** figures by the champion or monster they show */
  figs: Map<any, any>;
  look: Vec3 | null;
  clock: number;
  /** whether its shaders have been asked for (js/battleshaders.js) */
  warm?: boolean;
  shaded?: boolean;
  /** fog of war: one texel per map cell, read by the floor and wall shaders */
  fog: {
    data: Uint8Array;
    tex: import('three').DataTexture;
    info: import('three').Vector4;
    lead: Vec3;
    unseen: number;
    at: number;
  };
  torches: any[];
  doors: { d: any; hinge: Obj3; a: number }[];
  chests: { c: any; lid: Obj3; a: number }[];
  /** every fire, whether it burns where the party has been, and whether that just changed */
  fires: { f: any; on: boolean }[];
  firesNew?: boolean;
  /** the goblin town's yards, by the cells of the fog (js/goblinprops.js) */
  yards?: any[];
  /** all their sticks and flames, and the sticks' whole index */
  flames?: {
    sticks: Mesh3;
    flames: Mesh3;
    all: number[];
  };
  /** parts of the level left out while off the screen, and how far each reaches */
  apart: { g: Obj3; box: import('three').Box3 }[];
  /** the party's rings, bands and stones (js/delve3dpaint.js) */
  trinkets: any;
  /** The goblin town's made ruins, until the props come (js/goblinprops.js); then the props. */
  ruins?: any;
  props?: any;
  banners: any[];
  /** what the opening's street does each frame (js/openingstreet3d.js) */
  step?: (look: Vec3) => void;
  /** the snow falling on a Mist trip (js/delve3dpaint.js) */
  snow?: { fall(to: Vec3): void };
  hemi?: import('three').HemisphereLight;
  /** the party's lantern, and the spotlight that casts its shadows */
  lamp?: import('three').PointLight;
  spot?: import('three').SpotLight;
  /** torches' and spells' lights, given to the nearest each frame */
  lights?: import('three').PointLight[];
  sparks?: import('three').PointLight[];
  sun?: import('three').DirectionalLight;
  /** the cool rim light from behind the party (LIGHT in js/delve3d.js) */
  rim?: import('three').DirectionalLight;
  /** the torches lit near the party this frame, for the screen glow */
  lit?: { x: number; y: number }[];
  /** marks drawn on the floor (rings, paths), from a canvas */
  decal?: import('three').Mesh<import('three').PlaneGeometry, import('three').MeshBasicMaterial>;
  /** the canvases it uses, by size in pixels */
  decals: Record<string, Tex3>;
  portal?: {
    pool: import('three').Mesh<Geo3, import('three').MeshBasicMaterial>;
    swirl: Mesh3;
    glow: import('three').PointLight;
  };
  /** braziers along the goblin town's wall */
  extraFires?: { x: number; y: number; p: number; camp: number }[];
  /** figures' places on the screen this frame, for names and taps */
  scr?: any[];
}

/** A building's interior in 3D (js/inside3d.js and its second part). */
interface Inside3D {
  /** the room shown (IN in js/interior.js) */
  IN: any;
  scene: import('three').Scene;
  cam: import('three').PerspectiveCamera;
  /** figures by the person they show */
  men: Map<any, any>;
  flames: import('three').Sprite[];
  lights: import('three').PointLight[];
  /** the screen size the camera was last fitted to, and the furniture it was built from */
  fit: string;
  sig: string;
  clock: number;
  hemi?: import('three').HemisphereLight;
  sun?: import('three').DirectionalLight;
  /** lit windows' material */
  glass?: Lambert3;
  /** the ring under whatever is selected */
  selRing?: import('three').Mesh<import('three').RingGeometry, import('three').MeshBasicMaterial>;
  furn?: import('three').Group;
  pieces?: Obj3[];
  /** the build grid shown in Build mode */
  grid?: Obj3;
  /** the Magic Tower's glowing orb and rune, which pulse */
  orb?: import('three').Mesh<Geo3, Lambert3>;
  rune?: import('three').Mesh<Geo3, Lambert3>;
  /** dashed outlines of decorations in Build mode */
  outlines?: import('three').Line<Geo3, import('three').LineDashedMaterial>[];
  /** how far the camera stands, and where it looks (eased) */
  dist?: number;
  look?: { x: number; z: number; d: number; rise: number };
  /** where you came in, and whether you have taken a step since (js/inside3dframe.js) */
  from?: { x: number; y: number };
  walked?: boolean;
  /** how many pixels the picture moves down to have the whole room in the free part of the screen */
  rise?: number;
  /** figures' places on the screen this frame, for names and taps */
  scr?: any[];
}
