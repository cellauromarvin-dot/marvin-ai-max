import test from "node:test";
import assert from "node:assert/strict";
import {encodeMemoryData,decodeMemoryPixels} from "../memory-matrix.js";
const sample={memories:[{title:"Mémoire",body:"Grenoble 🥰"}],notes:[{title:"Note"}],projects:[],messages:[],knowledge:[{title:"Source"}]};
function cover(width=1200,height=1200){const pixels=new Uint8ClampedArray(width*height*4);for(let i=0;i<pixels.length;i+=4){pixels[i]=126;pixels[i+1]=164;pixels[i+2]=198;pixels[i+3]=255}return {width,height,pixels}}
test("cache puis restaure une sauvegarde dans les bits de poids faible",async()=>{const c=cover(),encoded=await encodeMemoryData(sample,c),restored=await decodeMemoryPixels(encoded.pixels,encoded.width,encoded.height);assert.deepEqual(restored,sample);assert.equal(encoded.pixels.length,c.pixels.length)});
test("préserve les 7 bits de poids fort de chaque canal RGB",async()=>{const c=cover(),encoded=await encodeMemoryData(sample,c);for(let i=0;i<c.pixels.length;i+=4){for(let k=0;k<3;k++)assert.equal(encoded.pixels[i+k]&254,c.pixels[i+k]&254);assert.equal(encoded.pixels[i+3],255)}});
test("refuse une image ordinaire",async()=>{const c=cover();await assert.rejects(()=>decodeMemoryPixels(c.pixels,c.width,c.height),/ne contient pas/i)});
test("détecte une modification du contenu caché",async()=>{const e=await encodeMemoryData(sample,cover()),changed=new Uint8ClampedArray(e.pixels);changed[500]^=1;await assert.rejects(()=>decodeMemoryPixels(changed,e.width,e.height),/intégrité/i)});
test("refuse une photo porteuse trop petite",async()=>{await assert.rejects(()=>encodeMemoryData(sample,cover(20,20)),/trop petite/i)});
test("accepte une sauvegarde minimale",async()=>{const e=await encodeMemoryData({memories:[],notes:[],projects:[],messages:[]},cover());assert.deepEqual((await decodeMemoryPixels(e.pixels,e.width,e.height)).memories,[])});
test("refuse une sauvegarde invalide avant de l'encoder",async()=>{await assert.rejects(()=>encodeMemoryData({memories:[],notes:[]},cover()),/Structure de sauvegarde MARVIN invalide/i)});
test("refuse des dimensions de photo hors limites avant l'allocation",async()=>{await assert.rejects(()=>encodeMemoryData(sample,{width:8193,height:1,pixels:new Uint8ClampedArray(0)}),/Dimensions ou pixels/i)});
