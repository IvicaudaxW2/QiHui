import test from 'node:test'
import assert from 'node:assert/strict'
import {detailed, isRTL, languageNames, loadMessages} from '../extension/locale-settings.mjs'
import {translator} from '../extension/locale-text.mjs'
import {patternCopy} from '../extension/patterns-copy.mjs'

const topics=['loose','danger','check','trade','center','save','pressure','king','other']

test('the headline counts games and treats a single game as an example',()=>{
  const zh=patternCopy('zh')
  assert.equal(zh.headline('danger',3,5),'5 局里有 3 局，你给了对手将杀机会')
  assert.equal(zh.headline('danger',1,5),'5 局里有 1 局，你给了对手将杀机会')
  assert.doesNotMatch(zh.headline('danger',1,1),/反复|经常|局里有|1 \/ 1/)
  assert.equal(zh.quick(3),'练这 3 局')
  assert.equal(zh.all(12),'全部 12 题')
  const en=patternCopy('en')
  assert.match(en.quick(1),/1 game$/)
  assert.match(en.all(1),/1 puzzle$/)
  assert.match(en.quick(3),/3 games$/)
  assert.match(en.all(12),/12 puzzles$/)
  assert.match(en.headline('danger',3,5),/3 of 5 games/)
  assert.doesNotMatch(en.headline('danger',1,1),/1 games|repeatedly|often|1 of 1/)
})

test('all 55 locale choices have short labels and native coaching text for each mistake type',async()=>{
  for(const id of Object.keys(languageNames)){
    const compact=!detailed.includes(id)
    const messages=compact?await loadMessages(id):null
    const copy=patternCopy(id,compact?translator(messages,id):undefined)
    for(const text of [copy.spread,copy.recent,copy.previous,copy.solved,copy.example,copy.quick(3),copy.all(12)]){
      assert.ok(text?.trim()&&!/undefined|NaN|\[object|�/.test(text),id)
    }
    assert.ok(copy.quick(3).includes('3')&&copy.all(12).includes('12'),id)
    const tips=new Set()
    for(const key of topics){
      const label=messages?.['Other mistakes']||'Test'
      const headline=copy.headline(key,3,5,label)
      assert.ok(headline.includes('3')&&headline.includes('5'),id+' '+key)
      if(compact)assert.ok(headline.includes(label))
      if(isRTL(id))assert.ok(headline.includes('\u20663 / 5\u2069'))
      const tip=copy.tip(key)
      assert.ok(tip?.trim(),id+' '+key)
      if(compact){
        assert.ok(!Object.hasOwn(messages,tip),id+' has an untranslated prompt for '+key)
        if(['loose','check','trade','center','other'].includes(key)){
          assert.ok(Object.values(messages).includes(tip),id+' '+key)
        }
      }
      tips.add(tip)
    }
    assert.equal(tips.size,topics.length,id)
  }
})

test('short review always distinguishes the entire queue from this round in all interface languages',()=>{
  for(const id of Object.keys(languageNames)){
    const label=patternCopy(id).dueBatch(137)
    assert.doesNotMatch(label,/%|undefined|�/,id)
    assert.match(label,/137/,id)
    assert.match(label.replace('137',''),/3/,id)
    if(!/^en(?:_|$)/.test(id))assert.notEqual(label,patternCopy('en').dueBatch(137),id)
    if(isRTL(id))assert.ok(label.includes('\u2066137\u2069')&&label.includes('\u20663\u2069'),id)
  }
})

test('unknown keys and locales cannot select inherited values',()=>{
  for(const id of ['__proto__','constructor',undefined,'bad-code','zh']){
    const copy=patternCopy(id)
    assert.ok(copy.dueBatch(9).includes('9'))
    for(const topic of ['constructor','__proto__','future']){
      assert.equal(copy.tip(topic),copy.tip('other'))
      assert.ok(copy.headline(topic,2,4,'Custom').includes('Custom'))
    }
  }
})
