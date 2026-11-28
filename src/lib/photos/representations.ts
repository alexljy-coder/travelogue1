// Shared pure rendering math; importing this does not load upload validation.
export const legacyDerivativeEdges = { large: 2400, medium: 1600, thumbnail: 600, tiny: 300 } as const;
export const derivativeEdges = { large: 3200, medium: 1920, thumbnail: 960, tiny: 480 } as const;
export function derivativeSize(width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
