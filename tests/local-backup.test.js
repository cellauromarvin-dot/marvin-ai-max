import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const part = (startMarker, endMarker) => {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start);
  return html.slice(start, end);
};
const storageFunctions = part("async function save(", "\nfunction esc(");
const importHandler = part('$("import").onclick=', '\n$("memoryMatrixExport").onclick=');
const eraseHandler = html.split('\n').find(line=>line.startsWith('$("erase").onclick='));
const matrixHandler = part('$("memoryMatrixFile").onchange=', '\n$("erase").onclick=');

function harness({ fail = false, restored = undefined, sharedDisk = {} } = {}) {
  const old = {
    memories: [{id:"memory-old"}], notes: [], projects: [], messages: [],
    knowledge: [{id:"old", title:"Old"}], videoProjects: [], agents: [],
    endpoint: "", localOnly: true, agentLessons: [], agentDebates: []
  };
  if (!sharedDisk.value) sharedDisk.value = structuredClone(old);
  const attemptedStores = [];
  const dom = new Map(), element = id => {
    if (!dom.has(id)) dom.set(id, { textContent:"", value:"", checked:false,
      click(){}, files:[], getContext(){return {drawImage(){}, getImageData(){return {data:[]}}}} });
    return dom.get(id);
  };
  // Staged writes model the transaction boundary: abort discards the queued clear/put.
  const db = { close(){}, transaction(stores) {
    attemptedStores.push([...stores]);
    let draft = structuredClone(sharedDisk.value), aborted = false;
    const tx = {
      objectStore(name) {
        assert.ok(stores.includes(name), "write store must be declared in transaction");
        if (name === "state") return { put(snapshot) {
          draft = { ...structuredClone(snapshot), knowledge:draft.knowledge };
        }};
        return { clear(){ draft.knowledge = []; }, put(item) {
          if (fail) throw new Error("Injected IndexedDB synchronous write failure");
          draft.knowledge.push(structuredClone(item));
        }};
      },
      abort(){ aborted = true; queueMicrotask(() => tx.onabort?.()); }
    };
    queueMicrotask(() => { if (!aborted) { sharedDisk.value=draft; tx.oncomplete?.(); } });
    return tx;
  }};
  const context = vm.createContext({ initial:structuredClone(sharedDisk.value), openDB:async()=>db,
    render(){}, renderKnowledge(){}, renderVideoProjects(){}, alert(){},
    confirm:()=>true, console:{error(){}}, $:element, decodedBackup:restored,
    document:{createElement:()=>element("canvas")},
    createImageBitmap:async()=>({width:1,height:1,close(){}})
  });
  vm.runInContext(
    "let data=initial,knowledgeDirty=false;\n"+storageFunctions+"\n"+importHandler+"\n"+eraseHandler+"\n"+
    matrixHandler.replace('await import("./memory-matrix.js")','({decodeMemoryPixels:async()=>decodedBackup})'), context);
  return { old, disk:()=>sharedDisk.value, data:()=>vm.runInContext("data",context),
    dirty:()=>vm.runInContext("knowledgeDirty",context), attemptedStores,
    dom:element,
    async importJSON(next) { await element("file").onchange({target:{files:[{text:async()=>JSON.stringify({data:next})}], value:"file"}}) },
    async importPNG(){ await element("memoryMatrixFile").onchange({target:{files:[{type:"image/png",name:"backup.png"}],value:"file"}}) },
    async erase(){ await element("erase").onclick() }
  };
}

const backup = { memories:[],notes:[],projects:[],messages:[],knowledge:[{id:"new", title:"New knowledge"}] };

test("JSON restore writes the dedicated knowledge store before reporting success", async () => {
  const h = harness();
  await h.importJSON(backup);
  assert.deepEqual(h.disk().knowledge, backup.knowledge);
  assert.deepEqual(h.attemptedStores.at(-1), ["state","knowledge"]);
  assert.match(h.dom("backupMsg").textContent, /importée/i);
  assert.equal(h.dirty(), false);
});

test("Memory Matrix PNG restore uses the same durable knowledge replacement", async () => {
  const h = harness({restored: backup});
  await h.importPNG();
  assert.deepEqual(h.disk().knowledge, backup.knowledge, h.dom("memoryMatrixStatus").textContent);
  assert.match(h.dom("memoryMatrixStatus").textContent, /terminée/i);
});

test("clearing all local data also clears separately stored fragments", async () => {
  const h = harness();
  await h.erase();
  assert.deepEqual(h.disk().knowledge, []);
  assert.deepEqual(h.disk().memories, []);
  assert.match(h.dom("backupMsg").textContent, /effacées/i);
});

test("a synchronous fragment-write failure aborts both stores and rolls back in-memory state", async () => {
  const h = harness({fail:true});
  await h.importJSON(backup);
  assert.deepEqual(h.disk(), h.old);
  assert.deepEqual(h.data(), h.old);
  assert.equal(h.dirty(), false);
  assert.match(h.dom("backupMsg").textContent, /conservées/i);
});

test("invalid or duplicate fragment identifiers fail before opening a write transaction", async () => {
  for (const knowledge of [[{title:"missing ID"}],[{id:"x"},{id:"x"}],null]) {
    const h = harness();
    await h.importJSON({...backup, knowledge});
    assert.deepEqual(h.disk(), h.old);
    assert.deepEqual(h.data(), h.old);
    assert.equal(h.attemptedStores.length,0);
  }
});

test("older backups without a knowledge field retain the existing library", async () => {
  const h = harness();
  const {knowledge, ...older} = backup;
  await h.importJSON(older);
  assert.deepEqual(h.disk().knowledge, h.old.knowledge);
  assert.deepEqual(h.attemptedStores.at(-1), ["state"]);
  assert.match(h.dom("backupMsg").textContent, /importée/i);
});






test("an explicitly empty knowledge library replaces the old one", async () => {
  const h = harness();
  await h.importJSON({...backup, knowledge:[]});
  assert.deepEqual(h.disk().knowledge, []);
  assert.match(h.dom("backupMsg").textContent, /importée/i);
});

// Each harness is an independently loaded tab with its own in-memory snapshot.
// Both share the same staged IndexedDB backing store.
for (const format of ["JSON","PNG"]) {
  test(`legacy ${format} import from a stale tab leaves the other tab's additions and deletions intact`, async () => {
    const {knowledge, ...older} = backup;
    const sharedDisk = {};
    const stale = harness({sharedDisk, restored:older});
    const current = harness({sharedDisk});
    await current.importJSON({...backup, knowledge:[{id:"another-tab", title:"Collected after stale tab opened"}]});
    assert.deepEqual(stale.data().knowledge, stale.old.knowledge);
    if (format === "JSON") {
      await stale.importJSON(older);
      assert.match(stale.dom("backupMsg").textContent, /importée/i);
    } else {
      await stale.importPNG();
      assert.match(stale.dom("memoryMatrixStatus").textContent, /terminée/i);
    }
    assert.deepEqual(stale.attemptedStores.at(-1), ["state"]);
    assert.deepEqual(current.disk().knowledge, [{id:"another-tab", title:"Collected after stale tab opened"}]);
    assert.deepEqual(current.disk().memories, older.memories);
  });
}
