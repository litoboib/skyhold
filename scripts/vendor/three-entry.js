// The parts of three.js Skyhold's 3D town uses, bundled into vendor/three.min.js as window.THREE
// by scripts/vendor3d.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
window.THREE = { ...THREE, GLTFLoader, cloneSkinned, mergeGeometries };
