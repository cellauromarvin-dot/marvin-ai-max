const MAGIC = new Uint8Array([77, 65, 82, 86, 73, 78, 49, 0]); // MARVIN1\0
const HEADER_BYTES = 8 + 4 + 32;
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

function getCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error("Web Crypto indisponible : utilise MARVIN en HTTPS.");
  return globalThis.crypto;
}

export async function encodeMemoryData(data) {
  const json = JSON.stringify(data);
  const payload = new TextEncoder().encode(json);
  if (payload.byteLength > MAX_PAYLOAD_BYTES) {
    throw new Error("Sauvegarde trop volumineuse pour une image (maximum 8 Mio). Utilise l’export JSON.");
  }
  const digest = new Uint8Array(await getCrypto().subtle.digest("SHA-256", payload));
  const packed = new Uint8Array(HEADER_BYTES + payload.byteLength);
  packed.set(MAGIC, 0);
  new DataView(packed.buffer).setUint32(8, payload.byteLength, false);
  packed.set(digest, 12);
  packed.set(payload, HEADER_BYTES);

  const width = Math.max(1, Math.ceil(Math.sqrt(Math.ceil(packed.byteLength / 3))));
  const height = Math.ceil(packed.byteLength / (width * 3));
  const pixels = new Uint8ClampedArray(width * height * 4);
  pixels.fill(255);
  for (let i = 0; i < packed.length; i++) pixels[Math.floor(i / 3) * 4 + (i % 3)] = packed[i];
  return { width, height, pixels, payloadBytes: payload.byteLength };
}

export async function decodeMemoryPixels(rgba, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 4096 || height > 4096 || !rgba || rgba.length !== width * height * 4) {
    throw new Error("Dimensions ou pixels PNG invalides.");
  }
  const available = width * height * 3;
  if (available < HEADER_BYTES) throw new Error("Image trop petite pour contenir une sauvegarde MARVIN.");
  const readBytes = count => {
    const out = new Uint8Array(count);
    for (let i = 0; i < count; i++) out[i] = rgba[Math.floor(i / 3) * 4 + (i % 3)];
    return out;
  };
  const header = readBytes(HEADER_BYTES);
  if (!MAGIC.every((value, index) => header[index] === value)) {
    throw new Error("Cette image ne contient pas une sauvegarde MARVIN MEMORY MATRIX.");
  }
  const length = new DataView(header.buffer).getUint32(8, false);
  if (!length || length > MAX_PAYLOAD_BYTES || length + HEADER_BYTES > available) {
    throw new Error("Taille de sauvegarde invalide ou incomplète.");
  }
  const payload = readBytes(HEADER_BYTES + length).slice(HEADER_BYTES);
  const expected = header.slice(12, 44);
  const actual = new Uint8Array(await getCrypto().subtle.digest("SHA-256", payload));
  if (!expected.every((value, index) => value === actual[index])) {
    throw new Error("Contrôle d’intégrité échoué : l’image a été modifiée ou endommagée.");
  }
  let restored;
  try { restored = JSON.parse(new TextDecoder().decode(payload)); }
  catch { throw new Error("Les données de cette image ne sont pas un JSON valide."); }
  if (!restored || typeof restored !== "object" ||
      !["memories", "notes", "projects", "messages"].every(key => Array.isArray(restored[key]))) {
    throw new Error("La sauvegarde ne possède pas la structure attendue de MARVIN.");
  }
  return restored;
}
