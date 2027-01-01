import test from "node:test"
import assert from "node:assert/strict"
import crypto from "node:crypto"
import { calcGcidBlockSize, createGcidHasher } from "./gcid.ts"

function referenceGcid(buf) {
  const blockSize = calcGcidBlockSize(buf.length)
  const outer = crypto.createHash("sha1")
  for (let offset = 0; offset < buf.length; offset += blockSize) {
    const end = Math.min(offset + blockSize, buf.length)
    const inner = crypto
      .createHash("sha1")
      .update(buf.subarray(offset, end))
      .digest()
    outer.update(inner)
  }
  return outer.digest("hex")
}

test("calcGcidBlockSize matches OpenList Go algorithm", () => {
  assert.equal(calcGcidBlockSize(0), 0x40000)
  assert.equal(calcGcidBlockSize(1024), 0x40000)
  assert.equal(calcGcidBlockSize(0x40000 * 0x200), 0x40000)
  assert.equal(calcGcidBlockSize(0x40000 * 0x200 + 1), 0x80000)
  assert.equal(calcGcidBlockSize(0x80000 * 0x200 + 1), 0x100000)
  assert.equal(calcGcidBlockSize(0x100000 * 0x200 + 1), 0x200000)
  assert.equal(calcGcidBlockSize(10 * 1024 * 1024 * 1024), 0x200000)
})

test("createGcidHasher matches reference across empty, single-block, boundary, and multi-block streams", async () => {
  const cases = [
    { name: "empty", data: Buffer.alloc(0), chunkSize: 1024 },
    { name: "small", data: Buffer.from("hello thunder gcid"), chunkSize: 5 },
    { name: "exact-256k", data: Buffer.alloc(0x40000, 0x41), chunkSize: 4097 },
    {
      name: "multi-block",
      data: Buffer.concat([
        Buffer.alloc(300 * 1024, 0x41),
        Buffer.alloc(100 * 1024, 0x42),
      ]),
      chunkSize: 13107,
    },
  ]

  for (const tc of cases) {
    const hasher = await createGcidHasher(tc.data.length)
    for (let i = 0; i < tc.data.length; i += tc.chunkSize) {
      hasher.update(
        tc.data.subarray(i, Math.min(i + tc.chunkSize, tc.data.length)),
      )
    }
    const got = hasher.digest()
    const want = referenceGcid(tc.data)
    assert.equal(got, want, `mismatch for ${tc.name}`)
  }
})
