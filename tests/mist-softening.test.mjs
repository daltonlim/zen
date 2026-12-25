import assert from 'node:assert/strict';
import test from 'node:test';
import { gaussianKernel, mistBufferSize } from '../zen/mist-softening.mjs';

test('mist resolution is independent of DPR and capped on the longest axis', () => {
  assert.deepEqual(mistBufferSize(421, 912), [152, 328]);
  assert.deepEqual(mistBufferSize(2074, 1166), [448, 252]);
  assert.deepEqual(mistBufferSize(1166, 2074), [252, 448]);
  assert.deepEqual(mistBufferSize(1, 2000), [1, 448]);
});

test('bilinear taps reconstruct a normalized, three-sigma Gaussian', () => {
  for (const sigma of [0.01, 1, 4.2, 5.6]) {
    const { center, taps, radius } = gaussianKernel(sigma);
    assert.equal(radius, Math.ceil(sigma * 3));
    const weights = [center, ...Array(radius).fill(0)];
    for (let i = 0; i < taps.length; i += 2) {
      const [offset, weight] = taps.subarray(i, i + 2);
      if (!weight) continue;
      const lower = Math.floor(offset);
      const fraction = offset - lower;
      weights[lower] += weight * (1 - fraction);
      if (fraction) weights[lower + 1] += weight * fraction;
    }

    const expected = weights.map((_, i) => Math.exp(-0.5 * (i / sigma) ** 2));
    const sum = expected[0] + 2 * expected.slice(1).reduce((a, b) => a + b, 0);
    weights.forEach((value, i) => assert.ok(Math.abs(value - expected[i] / sum) < 1e-7));
  }
});
