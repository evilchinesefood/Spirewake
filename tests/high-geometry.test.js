import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

// The arena module creates a shared wear texture and queues the three metal
// maps on import. These tests need only the vertex buffers.
const ctx = {fillRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}};
globalThis.document = {
  createElement: () => ({getContext: () => ctx}),
  createElementNS: () => ({addEventListener(){}}),
};
const {compactArchitecture} = await import('../public/art/arena.js');
delete globalThis.document;

function compact(g) {
  const root = new T.Group();
  const layer = new T.Group();
  layer.add(new T.Mesh(g, new T.MeshBasicMaterial({vertexColors:true})));
  root.add(layer, new T.Group());
  compactArchitecture(root);
  assert.deepEqual(root.children, [layer]);
}

test('High batches preserve every triangle, color, UV seam and hard edge', () => {
  const g = new T.BoxGeometry().toNonIndexed();
  const colors = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(.5), 3);
  colors.setX(3, .1);
  g.setAttribute('color', colors);
  g.attributes.uv.setY(4, .6);
  const before = g.clone();
  compact(g);
  assert.ok(g.index.array instanceof Uint16Array);
  assert.ok(g.attributes.position.count < before.attributes.position.count);
  const after = g.toNonIndexed();
  for (const [name, attribute] of Object.entries(before.attributes)) {
    assert.deepEqual(after.attributes[name].array, attribute.array);
  }
});

test('large High batches can reference vertices beyond 16-bit indices', () => {
  const g = new T.BufferGeometry();
  const data = new Float32Array(65538 * 3);
  for (let i = 0; i < data.length; i += 3) data[i] = i;
  for (const name of ['position','normal','color']) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  compact(g);
  assert.ok(g.index.array instanceof Uint32Array);
  assert.equal(g.index.array.at(-1), 65537);
});
