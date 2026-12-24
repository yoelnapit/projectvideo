import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {textileKind} from '../engine/textile-maps.js'
test('outfit materials resolve without overwriting eyes and skin',()=>{
 for(const [name,kind] of Object.entries({'Bento washed indigo denim':'denim','Bento worn denim cuff':'denim',MustardKnit:'knit',MustardRib:'rib',BootLeather:'leather',OxfordCream:'linen',RichChestnut:'hair'}))assert.equal(textileKind(name),kind)
 for(const name of ['FacePeach','WarmAmberIris','EarConcha'])assert.equal(textileKind(name),undefined)
})
test('all six swatches have 1024px scalar dye, XY relief and roughness data',()=>{
 for(const k of ['knit','rib','denim','linen','leather','hair'])for(const ch of ['albedo','surface']){
  const png=readFileSync(new URL('../engine/textures/'+k+'-'+ch+'.png',import.meta.url))
  assert.equal(png.readUInt32BE(16),1024)
  assert.equal(png.readUInt32BE(20),1024)
  const data=inflateSync(png.subarray(41,41+png.readUInt32BE(33)))
  const channels=ch==='albedo'?1:3
  assert.equal(data.length,(1024*channels+1)*1024)
  for(let i=0;i<channels;i++){
   const values=new Set()
   for(let x=0;x<1024;x++)values.add(data[1+i+x*channels])
   assert.ok(values.size>12,k+' '+ch+' '+i)
  }
 }
})
