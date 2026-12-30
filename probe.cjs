// Inspect the actual compiled scenes. No camera, CSS, annotations or overlays participate.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
global.window=global
global.THREE=require('./vendor/three/build/three.cjs')
// Geometry check only. Ignore the two kinds of canvas-backed text labels.
global.document={createElement(type){
 assert.equal(type,'canvas')
 return {getContext(mode){assert.equal(mode,'2d');return new Proxy({},{get:(obj,k)=>obj[k]||(()=>{})})}}
}}
const map=new Map()
global.registerScene=spec=>map.set(spec.id,spec)
global.ATLAS={sceneMap:map}
const input=JSON.parse(fs.readFileSync(0,'utf8'))
for(const code of input.modules)vm.runInThisContext(code)
const catalog=JSON.parse(fs.readFileSync('references/catalog.json','utf8')).items
assert.equal(map.size,61)
if(input.extend){
 for(const code of input.extend)vm.runInThisContext(code)
 for(const id of map.keys())if(id.startsWith('explore-'))catalog['x'+Number(id.slice(8))]={id}
 assert.equal(map.size,97)
}
const round=x=>Math.round(x*1e5)
function pose(root,excludeMarks=false){
 root.updateMatrixWorld(true)
 let count=0,coords=new Map(),appearance=new Map(),lines=0
 root.traverseVisible(obj=>{
  if((!obj.isMesh && !obj.isLine && !obj.isPoints) || obj.material?.map?.isCanvasTexture)return
  let g=obj.geometry,attr=g?.attributes?.position
  if(!attr||g.drawRange.count===0||obj.material?.visible===false||obj.material?.opacity===0)return
  if(excludeMarks){
    if(obj.isLine||obj.isPoints)return
    for(let a=obj;a;a=a.parent){
      if(a.userData?.isHelper||a.userData?.isArrow||a.userData?.isEdge||
        a.userData?.headLen||/^(arrowhead|arrowshaft)$/i.test(a.name)||
        /arrow|marker|tracer|force|pointer|label|guide|trace|vector|display/i.test(a.userData?.partId||''))return
    }
  }
  if(obj.isLine)lines++
  const coord=[]
  for(const x of obj.matrixWorld.elements)coord.push(round(x))
  if(obj.isInstancedMesh){
   coord.push(obj.count)
   const a=obj.instanceMatrix.array
   for(let i=0;i<obj.count;i+=Math.max(1,Math.floor(obj.count/43)))
    for(let j=0;j<16;j++)coord.push(round(a[i*16+j]))
  }
  // Sample 19 vertices per object and topology; preserve per-object identity while mounted.
  coord.push(attr.count,g.drawRange.start,Math.min(attr.count,g.drawRange.count))
  for(let j=0;j<attr.count;j+=Math.max(1,Math.floor(attr.count/19)))
   coord.push(round(attr.getX(j)),round(attr.getY(j)),round(attr.getZ(j)))
  assert(coord.every(Number.isFinite),'invalid geometry')
  coords.set(obj.id,coord.join(','))
  const colors=g.attributes.color,sample=[obj.material?.color?.getHex(),obj.material?.opacity]
  if(colors){
   for(let j=0;j<colors.count;j+=Math.max(1,Math.floor(colors.count/37)))sample.push(round(colors.getX(j)),round(colors.getY(j)),round(colors.getZ(j)))
  }
  appearance.set(obj.id,sample.join(','))
  count++
 })
 if(!excludeMarks)assert(count>0)
 return {count,coords,appearance,lines}
}
function delta(a,b){let n=0;for(const [k,v] of a)if(b.get(k)!==v)n++
 for(const k of b.keys())if(!a.has(k))n++
 return n}
const rows=[]
for(const [k,c] of Object.entries(catalog)){
 const spec=map.get(c.id)
 for(let i=0;i<spec.variants.length;i++){
  const v=spec.variants[i]
  const state={p:0,t:0,variantIndex:i,variantId:v.id,cutaway:!!spec.defaultCutaway,params:{...Object.fromEntries((spec.params||[]).map(q=>[q.key,q.default])),...v.presetParams}}
  const view=spec.mount(state),steps=19
  let before,oldBody,points=[],geom=[],color=[],bodies=[]
  for(let j=0;j<=steps;j++){
   state.p=j/steps;state.t=state.p*(spec.period||10)
   view.update(state)
   const p=pose(view.root),body=pose(view.root,true)
   if(oldBody)bodies.push(delta(body.coords,oldBody.coords))
   oldBody=body
   points.push(p.count)
   if(before){geom.push(delta(p.coords,before.coords));color.push(delta(p.appearance,before.appearance))}
   before=p
  }
  rows.push({k,i,name:v.label,points,geom,color,bodies})
  view.dispose?.()
 }
}
assert.equal(rows.length,input.extend?200:127)
console.log(JSON.stringify(rows))
