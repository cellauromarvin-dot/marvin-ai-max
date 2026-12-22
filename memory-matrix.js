const MAGIC = new Uint8Array([77,65,82,86,73,78,50,0]); // MARVIN2\0
const HEADER_BYTES = 44;
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 8192;
function getCrypto(){if(!globalThis.crypto?.subtle)throw new Error("Web Crypto indisponible : utilise MARVIN en HTTPS.");return globalThis.crypto}
function capacityBytes(width,height){return Math.floor(width*height*3/8)}
function validateSnapshot(data){if(!data||typeof data!=="object"||Array.isArray(data)||!["memories","notes","projects","messages"].every(k=>Array.isArray(data[k])))throw new Error("Structure de sauvegarde MARVIN invalide.")}
export async function encodeMemoryData(data,cover){
 validateSnapshot(data);
 const json=JSON.stringify(data),payload=new TextEncoder().encode(json);
 if(payload.byteLength>MAX_PAYLOAD_BYTES)throw new Error("Sauvegarde trop volumineuse (maximum 4 Mio). Utilise l’export JSON.");
 if(!cover||!Number.isInteger(cover.width)||!Number.isInteger(cover.height)||cover.width<1||cover.height<1||cover.width>MAX_IMAGE_DIMENSION||cover.height>MAX_IMAGE_DIMENSION||!cover.pixels||cover.pixels.length!==cover.width*cover.height*4)throw new Error("Dimensions ou pixels de la photo porteuse invalides.");
 if(cover.width*cover.height*3< (HEADER_BYTES+payload.length)*8)throw new Error("Photo trop petite pour cette sauvegarde. Choisis une image plus grande.");
 const digest=new Uint8Array(await getCrypto().subtle.digest("SHA-256",payload));
 const packed=new Uint8Array(HEADER_BYTES+payload.length);packed.set(MAGIC);new DataView(packed.buffer).setUint32(8,payload.length,false);packed.set(digest,12);packed.set(payload,HEADER_BYTES);
 const pixels=new Uint8ClampedArray(cover.pixels);
 for(let bit=0;bit<packed.length*8;bit++){const byte=packed[bit>>3],value=(byte>>(7-(bit&7)))&1,channel=Math.floor(bit/3)*4+(bit%3);pixels[channel]=(pixels[channel]&254)|value}
 return {width:cover.width,height:cover.height,pixels,payloadBytes:payload.length,capacityBytes:capacityBytes(cover.width,cover.height)};
}
export async function decodeMemoryPixels(rgba,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>MAX_IMAGE_DIMENSION||height>MAX_IMAGE_DIMENSION||!rgba||rgba.length!==width*height*4)throw new Error("Dimensions ou pixels PNG invalides.");
 const read=(count)=>{const out=new Uint8Array(count);for(let bit=0;bit<count*8;bit++){const channel=Math.floor(bit/3)*4+(bit%3);out[bit>>3]=(out[bit>>3]<<1)|(rgba[channel]&1)}return out};
 if(width*height*3<HEADER_BYTES*8)throw new Error("Image trop petite.");
 const header=read(HEADER_BYTES);if(!MAGIC.every((v,i)=>header[i]===v))throw new Error("Cette image ne contient pas une sauvegarde MARVIN MEMORY MATRIX.");
 const length=new DataView(header.buffer).getUint32(8,false);
 if(!length||length>MAX_PAYLOAD_BYTES||(HEADER_BYTES+length)*8>width*height*3)throw new Error("Taille de sauvegarde invalide ou incomplète.");
 const payload=read(HEADER_BYTES+length).slice(HEADER_BYTES),expected=header.slice(12,44),actual=new Uint8Array(await getCrypto().subtle.digest("SHA-256",payload));
 if(!expected.every((v,i)=>v===actual[i]))throw new Error("Contrôle d’intégrité échoué : image modifiée ou endommagée.");
 let restored;try{restored=JSON.parse(new TextDecoder().decode(payload))}catch{throw new Error("Données JSON invalides.")}
 validateSnapshot(restored);
 return restored;
}
