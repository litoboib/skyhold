// Rebuilds vendor/three.min.js (three.js for the 3D town) from npm:
//   npm i --no-save three@0.170.0 esbuild && node scripts/vendor3d.js
const path = require('path');
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'vendor', 'three-entry.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  legalComments: 'eof',
  outfile: path.join(__dirname, '..', 'vendor', 'three.min.js'),
});
console.log('Built vendor/three.min.js');
