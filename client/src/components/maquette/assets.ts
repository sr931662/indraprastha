/**
 * Fetches a binary that scripts/maquette/pack.mjs gzipped.
 *
 * Sniffs the gzip magic rather than trusting the extension, because a host may
 * already have inflated it in transit — in which case there is nothing to do.
 */
export async function readBinary(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  const buffer = await response.arrayBuffer();
  const [a, b] = new Uint8Array(buffer, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return buffer;
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

/** Can, and should, this visitor get the live model? */
export function canRunLive(): boolean {
  if (typeof window === "undefined" || typeof DecompressionStream === "undefined") return false;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return false;
  try {
    // Software rendering would be a slideshow; the stills are better than that.
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}
