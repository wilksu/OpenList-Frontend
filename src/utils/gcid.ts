import { createSHA1, type IHasher } from "hash-wasm"

const GCID_MIN_BLOCK_SIZE = 0x40000 // 256 KiB
const GCID_MAX_BLOCK_SIZE = 0x200000 // 2 MiB
const GCID_MAX_BLOCKS_BEFORE_SCALE = 0x200 // 512

/**
 * Matches OpenList backend pkg/utils/hash/gcid.go block size calculation.
 */
export function calcGcidBlockSize(fileSize: number): number {
  let psize = GCID_MIN_BLOCK_SIZE
  while (
    fileSize / psize > GCID_MAX_BLOCKS_BEFORE_SCALE &&
    psize < GCID_MAX_BLOCK_SIZE
  ) {
    psize <<= 1
  }
  return psize
}

export interface GcidHasher {
  update(chunk: Uint8Array): void
  digest(): string
}

/**
 * Streaming Thunder GCID hasher (two-layer block SHA-1) matching
 * github.com/OpenListTeam/OpenList/v4/pkg/utils/hash.NewGcid.
 */
export async function createGcidHasher(fileSize: number): Promise<GcidHasher> {
  const [outerHash, blockHash]: [IHasher, IHasher] = await Promise.all([
    createSHA1(),
    createSHA1(),
  ])
  outerHash.init()
  blockHash.init()

  const blockSize = calcGcidBlockSize(fileSize)
  let offset = 0

  return {
    update(chunk: Uint8Array) {
      let pos = 0
      while (pos < chunk.length) {
        const remaining = blockSize - offset
        const take = Math.min(remaining, chunk.length - pos)
        blockHash.update(chunk.subarray(pos, pos + take))
        offset += take
        pos += take

        if (offset >= blockSize) {
          outerHash.update(blockHash.digest("binary"))
          blockHash.init()
          offset = 0
        }
      }
    },
    digest(): string {
      if (offset > 0) {
        outerHash.update(blockHash.digest("binary"))
        blockHash.init()
        offset = 0
      }
      return outerHash.digest("hex")
    },
  }
}
