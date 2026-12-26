// The few sums on three.js's matrices (16 numbers, column by column) that baking needs.
export const mat4 = {
  /** Moves corners (and turns their normals) by matrix m, in place. */
  place(m, pos, nor) {
    // (normals go by the cofactors, right also for things stretched unevenly)
    const [a, b, c, , d, e, f, , g, h, i] = m,
      n = [
        e * i - f * h,
        f * g - d * i,
        d * h - e * g,
        c * h - b * i,
        a * i - c * g,
        b * g - a * h,
      ].concat([b * f - c * e, c * d - a * f, a * e - b * d]),
      sign = a * n[0] + b * n[1] + c * n[2] < 0 ? -1 : 1;
    for (let k = 0; k < pos.length; k += 3) {
      const [x, y, z] = [pos[k], pos[k + 1], pos[k + 2]];
      pos[k] = a * x + d * y + g * z + m[12];
      pos[k + 1] = b * x + e * y + h * z + m[13];
      pos[k + 2] = c * x + f * y + i * z + m[14];
      if (!nor) continue;
      const [p, q, r] = [nor[k], nor[k + 1], nor[k + 2]],
        u = (n[0] * p + n[3] * q + n[6] * r) * sign,
        v = (n[1] * p + n[4] * q + n[7] * r) * sign,
        w = (n[2] * p + n[5] * q + n[8] * r) * sign,
        l = Math.hypot(u, v, w) || 1;
      nor[k] = u / l;
      nor[k + 1] = v / l;
      nor[k + 2] = w / l;
    }
  },
};
