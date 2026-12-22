import test from "node:test";
import assert from "node:assert/strict";
import { encodeMemoryData, decodeMemoryPixels } from "../memory-matrix.js";

const sample = {
  memories: [{ title: "Mémoire", body: "Été à Grenoble 🥰", category: "Personnel" }],
  notes: [{ title: "Note", body: "Données intactes" }],
  projects: [{ title: "MARVIN", body: "Memory Matrix", status: "En cours" }],
  messages: [{ role: "user", text: "Bonjour" }],
  knowledge: [{ title: "Source", text: "Texte scientifique", url: "https://example.org" }]
};

test("encode puis décode une sauvegarde sans perte", async () => {
  const encoded = await encodeMemoryData(sample);
  const restored = await decodeMemoryPixels(encoded.pixels, encoded.width, encoded.height);
  assert.deepEqual(restored, sample);
});

test("refuse une image qui n'est pas une sauvegarde MARVIN", async () => {
  await assert.rejects(() => decodeMemoryPixels(new Uint8ClampedArray(4 * 4 * 4), 4, 4), /trop petite|ne contient pas/i);
});

test("détecte une altération des pixels", async () => {
  const encoded = await encodeMemoryData(sample);
  const changed = new Uint8ClampedArray(encoded.pixels);
  changed[58] = changed[58] ^ 1;
  await assert.rejects(() => decodeMemoryPixels(changed, encoded.width, encoded.height), /intégrité/i);
});

test("accepte une sauvegarde minimale avec les collections requises", async () => {
  const encoded = await encodeMemoryData({ memories: [], notes: [], projects: [], messages: [] });
  const restored = await decodeMemoryPixels(encoded.pixels, encoded.width, encoded.height);
  assert.deepEqual(restored.memories, []);
});
