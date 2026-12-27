// File format v2. The encrypted payload is the validated v1 snapshot, including
// its creation time. No account IDs, dates, preferences or game counts in headers.
// References: MDN contributors, Web Crypto APIs
// https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey
// https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams
// OWASP Cheat Sheet Series, PBKDF2-HMAC-SHA256 work factor
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2
import {encode as serialize,decode as validate,limit} from './transfer.mjs'

const header=Object.freeze({
  format:'QiHui',version:2,kdf:'PBKDF2-SHA256',iterations:600000,cipher:'AES-GCM-256'
})
const encoder=new TextEncoder()
const additionalData=encoder.encode('QiHui backup v2')
export const fileLimit=43*1024*1024 // 32 MiB plus tag, base64 expansion and header.
export const maxPassword=256

function base64(bytes){
  if(bytes.toBase64)return bytes.toBase64()
  // Chunks divisible by three have no padding before the last chunk.
  const parts=[]
  for(let i=0;i<bytes.length;i+=24576)
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
  return parts.join('')
}
function unbase64(value,min,max=min){
  if(typeof value!=='string'||value.length>Math.ceil(max/3)*4||value.length%4)throw Error('invalid')
  let bytes
  try {
    if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(value)
    else {
      const raw=atob(value)
      bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    }
  } catch {throw Error('invalid')}
  if(bytes.length<min||bytes.length>max||base64(bytes)!==value)throw Error('invalid')
  return bytes
}

function checkPassword(password){
  if(typeof password!=='string'||password.length>maxPassword||
    Array.from(password.trim()).length<12||/[\r\n\uD800-\uDFFF]/u.test(password))throw Error('password')
}
async function derive(password,salt,usage){
  const bytes=encoder.encode(password)
  try {
    const source=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey'])
    return await crypto.subtle.deriveKey(
      {name:'PBKDF2',hash:'SHA-256',salt,iterations:header.iterations},
      source,{name:'AES-GCM',length:256},false,[usage])
  } finally {bytes.fill(0)}
}
function parse(text){
  if(typeof text!=='string'||text.length>fileLimit)throw Error('limit')
  const size=new Blob([text]).size
  if(size>fileLimit)throw Error('limit')
  let file
  try {file=JSON.parse(text)}catch{throw Error('invalid')}
  if(file?.format!=='QiHui')throw Error('invalid')
  // Pin all parameters. Imported data cannot request a different algorithm,
  // arbitrarily many PBKDF2 rounds or an oversized IV.
  if(file.version===1){
    if(size>limit)throw Error('limit')
    if(Object.keys(file).length!==5||!Object.hasOwn(file,'checksum')||
      !Object.hasOwn(file,'created')||!Object.hasOwn(file,'data'))throw Error('invalid')
  }else if(!Object.entries(header).every(([k,v])=>file[k]===v)||
    Object.keys(file).length!==Object.keys(header).length+3||
    !['salt','iv','ciphertext'].every(k=>typeof file[k]==='string'))throw Error('invalid')
  return file
}

export function isLegacy(text){return parse(text).version===1}

export async function encode(data,password,confirmation){
  checkPassword(password)
  if(password!==confirmation)throw Error('mismatch')
  const plain=encoder.encode(await serialize(data))
  try {
    const salt=crypto.getRandomValues(new Uint8Array(16))
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const key=await derive(password,salt,'encrypt')
    const result=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData,tagLength:128},key,plain)
    return JSON.stringify({...header,salt:base64(salt),iv:base64(iv),ciphertext:base64(new Uint8Array(result))})
  } finally {plain.fill(0)}
}

export async function decode(text,password){
  const file=parse(text)
  if(file.version===1)return {...await validate(text),legacy:true}
  checkPassword(password)
  const salt=unbase64(file.salt,16)
  const iv=unbase64(file.iv,12)
  const ciphertext=unbase64(file.ciphertext,17,limit+16)
  const key=await derive(password,salt,'decrypt')
  let bytes
  try {
    bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData,tagLength:128},key,ciphertext))
  } catch {throw Error('locked')}
  try {
    const plain=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    return {...await validate(plain),legacy:false}
  } finally {bytes.fill(0)}
}
