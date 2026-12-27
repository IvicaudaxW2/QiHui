// W3C Web Cryptography API, CryptoKey storage and AES-GCM
// https://w3c.github.io/webcrypto/#concepts-key-storage
// https://w3c.github.io/webcrypto/#aes-gcm
// A non-exportable profile key keeps plaintext out of persisted chess records.
// Code running with extension privileges can still use this key to decrypt.
const fields=['vaultKey','vaultData','vaultOriginal']
const legacyFields=['before','upgrade09']
const encoder=new TextEncoder()
const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
const memoLimit=4*1024*1024
const valid=ok=>{if(!ok)throw Error('vault')}
const unchanged=ok=>{if(!ok)throw Error('changed')}
function records(value) {
  valid(value && [Object.prototype,null].includes(Object.getPrototypeOf(value)) &&
    Object.values(value).every(item=>typeof item==='string'))
  return value
}
function params(type,revision,iv) {
  valid(iv instanceof Uint8Array && iv.length===12)
  valid(Number.isSafeInteger(revision) && revision>0)
  return {name:'AES-GCM',iv,tagLength:128,
    additionalData:encoder.encode('QiHui/v1/'+type+'/'+revision)}
}
async function seal(key,type,revision,bytes) {
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const ciphertext=await crypto.subtle.encrypt(params(type,revision,iv),key,bytes)
  return {revision,iv,ciphertext}
}
async function unseal(key,type,{revision,iv,ciphertext}) {
  valid(ciphertext instanceof ArrayBuffer && ciphertext.byteLength>=16)
  const data=await crypto.subtle.decrypt(params(type,revision,iv),key,ciphertext)
  return decoder.decode(data)
}
const encoded=data=>encoder.encode(JSON.stringify(data))
const empty=row=>fields.every(field=>row[field]===undefined)
function keyOf(row) {
  const key=row.vaultKey
  valid(key?.type==='secret' && key.extractable===false && key.algorithm.name==='AES-GCM' &&
    key.algorithm.length===256 && key.usages.includes('encrypt') && key.usages.includes('decrypt'))
  return key
}
async function readAll(row) {
  const key=keyOf(row)
  valid(row.vaultOriginal?.revision===1)
  const [live,copy]=await Promise.all([
    unseal(key,'library',row.vaultData),unseal(key,'original',row.vaultOriginal)
  ])
  const original=JSON.parse(copy)
  if(original!==null)records(original)
  return {key,revision:row.vaultData.revision,values:records(JSON.parse(live)),original}
}

// Crypto runs outside the short-lived IDB transactions. A writer must check
// the authenticated revision again inside the final read/write transaction.
export function vaultForJournal(transaction,close) {
  async function read() {
    const row=await transaction(fields)
    if(empty(row))return null
    const {revision,values}=await readAll(row)
    return {revision,values}
  }
  async function original() {
    const row=await transaction(fields)
    if(empty(row))return null
    return (await readAll(row)).original
  }
  async function initialize(values,original) {
    const live=encoded(records(values))
    const copy=encoded(original===null?null:records(original))
    const vaultKey=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    const [vaultData,vaultOriginal]=await Promise.all([
      seal(vaultKey,'library',1,live),seal(vaultKey,'original',1,copy)
    ])
    await transaction(fields,row=>{
      unchanged(empty(row))
      return {vaultKey,vaultData,vaultOriginal,before:undefined,upgrade09:undefined}
    })
    return 1
  }
  async function write(expectedRevision,values,signal) {
    signal?.throwIfAborted()
    const bytes=encoded(records(values))
    const previous=await transaction(fields)
    const {key,revision}=await readAll(previous)
    unchanged(revision===expectedRevision)
    const vaultData=await seal(key,'library',revision+1,bytes)
    await transaction(fields,row=>{
      signal?.throwIfAborted()
      keyOf(row)
      unchanged(row.vaultData?.revision===revision && row.vaultOriginal?.revision===1 &&
        previous.vaultData.iv.every((b,i)=>row.vaultData.iv[i]===b) &&
        previous.vaultOriginal.iv.every((b,i)=>row.vaultOriginal.iv[i]===b))
      return {vaultData}
    })
    return revision+1
  }
  const memoKey=async()=>keyOf(await transaction(['vaultKey']))
  async function sealMemo(text) {
    valid(typeof text==='string' && text.length<=memoLimit)
    const bytes=encoder.encode(text)
    valid(bytes.byteLength<=memoLimit)
    const {iv,ciphertext}=await seal(await memoKey(),'memo',1,bytes)
    const out=new Uint8Array(iv.length+ciphertext.byteLength)
    out.set(iv)
    out.set(new Uint8Array(ciphertext),iv.length)
    let binary=''
    for(let i=0;i<out.length;i+=32768)binary+=String.fromCharCode(...out.subarray(i,i+32768))
    return 'qh1.'+btoa(binary)
  }
  async function openMemo(sealed) {
    valid(typeof sealed==='string' && sealed.startsWith('qh1.') &&
      sealed.length<=4+4*Math.ceil((memoLimit+28)/3))
    const bytes=Uint8Array.from(atob(sealed.slice(4)),x=>x.charCodeAt(0))
    valid(bytes.length>=28 && bytes.length<=memoLimit+28)
    return unseal(await memoKey(),'memo',{revision:1,iv:bytes.slice(0,12),ciphertext:bytes.buffer.slice(12)})
  }
  return {read,original,initialize,write,close,sealMemo,openMemo,
    legacy:()=>transaction(legacyFields)}
}

// W3C Indexed Database API 3.0, transaction lifetime and commit
// https://w3c.github.io/IndexedDB/#transaction-lifecycle
function run(db,keys,change) {
  return new Promise((resolve,reject)=>{
    const tx=change ? db.transaction('journal','readwrite',{durability:'strict'})
                    : db.transaction('journal','readonly')
    const store=tx.objectStore('journal')
    const row={}
    let failure,remaining=keys.length
    tx.onabort=()=>reject(failure||tx.error||Error('journal'))
    tx.oncomplete=()=>resolve(row)
    for(const key of keys){
      const req=store.get(key)
      req.onsuccess=()=>{
        try {
          row[key]=req.result
          if(--remaining || !change)return
          for(const [name,value] of Object.entries(change(row))) {
            if(value===undefined)store.delete(name)
            else store.put(value,name)
          }
        } catch(e) {failure=e;tx.abort()}
      }
    }
  })
}
export async function openVaultDB() {
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('QiHuiRecovery',2)
    let blocked=false
    req.onupgradeneeded=()=>{
      if(blocked){req.transaction.abort();return}
      if(!req.result.objectStoreNames.contains('journal'))req.result.createObjectStore('journal')
    }
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>{blocked=true;reject(Error('busy'))}
    req.onsuccess=()=>{
      if(blocked)req.result.close()
      else resolve(req.result)
    }
  })
  db.onversionchange=()=>db.close()
  return vaultForJournal((keys,change)=>run(db,keys,change),()=>db.close())
}
