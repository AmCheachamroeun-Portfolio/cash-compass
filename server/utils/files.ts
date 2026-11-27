const SIGNATURES = [
  { mime: 'image/jpeg', extension: 'jpg', matches: [[0, [0xff, 0xd8, 0xff]]] },
  {
    mime: 'image/png',
    extension: 'png',
    matches: [[0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]],
  },
  {
    mime: 'image/webp',
    extension: 'webp',
    matches: [
      [0, [0x52, 0x49, 0x46, 0x46]],
      [8, [0x57, 0x45, 0x42, 0x50]],
    ],
  },
  { mime: 'application/pdf', extension: 'pdf', matches: [[0, [0x25, 0x50, 0x44, 0x46, 0x2d]]] },
] as const

/** Identifies an allowed upload from its leading bytes. */
export function sniffFileType(data: Uint8Array) {
  const found = SIGNATURES.find((signature) =>
    signature.matches.every(([offset, bytes]) =>
      bytes.every((byte, index) => data[offset + index] === byte),
    ),
  )
  return found ? { mime: found.mime, extension: found.extension } : null
}
