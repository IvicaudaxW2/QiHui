import test from 'node:test'
import assert from 'node:assert/strict'
import {createDecipheriv,pbkdf2Sync} from 'node:crypto'
import {encode as legacy} from '../extension/transfer.mjs'
import {encode,decode,isLegacy} from '../extension/backup-crypto.mjs'

const password='静静地在棋盘上走一步 ♞ 2026'
const sample={
  'qh.lang':'zh',
  'qh.log':JSON.stringify({'synthetic-mistake':{due:7,errors:1,streak:1}}),
  'qh.results':'"赢和输"',
  'qh.archive':JSON.stringify({games:[{key:'a'.repeat(64),idx:1,side:'b',model:'level-3',
    result:'赢',moves:['f2f3','e7e5','g2g4','d8h4'],errors:[],stars:[]}],skips:[]})
}
const protect=()=>encode(sample,password,password)

test('password backup conceals data and can be opened by a compatible independent reader',async()=>{
  const text=await protect()
  assert.equal(isLegacy(text),false)
  assert.doesNotMatch(text,/synthetic-mistake|"d8h4"|qh\.|赢和输|静静|"created"/)
  const {version,salt,iv,ciphertext,iterations}=JSON.parse(text)
  assert.equal(version,2)
  assert.equal(iterations,600000)
  const key=pbkdf2Sync(password,Buffer.from(salt,'base64'),iterations,32,'sha256')
  const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(iv,'base64'))
  const bytes=Buffer.from(ciphertext,'base64')
  decipher.setAAD(Buffer.from('QiHui backup v2'))
  decipher.setAuthTag(bytes.subarray(-16))
  const raw=Buffer.concat([decipher.update(bytes.subarray(0,-16)),decipher.final()])
  assert.deepEqual(JSON.parse(raw.toString()).data,sample)
  const opened=await decode(text,password)
  assert.equal(opened.legacy,false)
  assert.deepEqual(opened.data,sample)
})

test('the same backup gets new random salt and IV every time',async()=>{
  const [a,b]=await Promise.all([protect(),protect()]).then(files=>files.map(text=>JSON.parse(text)))
  for(const [field,size] of [['salt',16],['iv',12]]){
    assert.notEqual(a[field],b[field])
    assert.equal(Buffer.from(a[field],'base64').length,size)
  }
})

test('no backup is exported without matching passphrases of sufficient length',async()=>{
  for(const bad of ['',undefined,'one short',' '.repeat(24),'a'.repeat(257),'b'.repeat(12)+'\ud800'])
    await assert.rejects(encode(sample,bad,bad),/password/)
  await assert.rejects(encode(sample,password,'another passphrase'),/mismatch/)
  await assert.rejects(encode(sample,password),/mismatch/)
  await assert.rejects(encode({...sample,'qh.auto':'true'},password,password),/invalid/)
})

test('bad password, damaged ciphertext and tampered headers cannot yield restore data',async()=>{
  const raw=await protect()
  const file=JSON.parse(raw)
  await assert.rejects(decode(raw),/password/)
  await assert.rejects(decode(raw,password+'!'),/locked/)
  const flip=s=>(s[0]==='A'?'B':'A')+s.slice(1)
  await assert.rejects(decode(JSON.stringify({...file,ciphertext:flip(file.ciphertext)}),password),/locked/)
  for(const change of [{iterations:1},{iterations:100000000},{version:1},{version:3},{cipher:'none'},
    {iv:'AA'},{salt:''},{ciphertext:'abc'},{leak:'private'},{format:'other'}]){
    await assert.rejects(decode(JSON.stringify({...file,...change}),password),/invalid/)
  }
  await assert.rejects(decode(raw.slice(0,-3),password),/invalid/)
})

test('v1 imports explicitly indicate an unencrypted file and still require validation',async()=>{
  const raw=await legacy(sample)
  assert.equal(isLegacy(raw),true)
  assert.throws(()=>isLegacy(raw+' '.repeat(32*1024*1024)),/limit/)
  const parsed=await decode(raw)
  assert.equal(parsed.legacy,true)
  assert.deepEqual(parsed.data,sample)
  await assert.rejects(decode(raw.replace('赢和输','赢赢输')))
  await assert.rejects(decode('{}'))
})

test('large journals round trip through base64 conversion and file-size limits fail cleanly',async()=>{
  const bulk={...sample,'qh.results':JSON.stringify('赢和输'.repeat(90000))}
  const restored=await decode(await encode(bulk,password,password),password)
  assert.deepEqual(restored.data,bulk)
  await assert.rejects(decode(' '.repeat(43*1024*1024+1),password),/limit/)
})
