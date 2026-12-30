// Replay the two endpoints as the UI does, including mounts that persist after user input.
const entries=[]
function run(spec,i,key,value){
 const v=spec.variants[i],initial={...Object.fromEntries(spec.params.map(q=>[q.key,q.default])),...v.presetParams}
 const s={variantIndex:i,variantId:v.id,cutaway:!!spec.defaultCutaway,p:0,t:0,params:{...initial}}
 const index=spec.resolveVariant?.({...initial,[key]:value},i)??i
 if(i!==index)return {index}
 if(spec.rebuildOnParam)s.params[key]=value
 const model=spec.mount(s)
 const result=[]
 s.params={...s.params,[key]:value}
 for(const p of [.11,.33,.58,.74,.94]){
  s.p=p;s.t=p*(spec.period||10)
  model.update(s)
  const r=pose(model.root)
  const readout=spec.readout?JSON.stringify(spec.readout(s)):''
  const diagram=spec.render2D?spec.render2D(s):''
  result.push([Array.from(r.coords.values()).join(';'),Array.from(r.appearance.values()).join(';'),readout,diagram])
 }
 model.dispose?.()
 return {index,result}
}
for(const [k,c] of Object.entries(catalog)){
 const spec=map.get(c.id)
 for(let i=0;i<spec.variants.length;i++){
  const v=spec.variants[i]
  for(const pd of spec.params||[]){
   if(v.hiddenParams?.includes(pd.key))continue
   const [lo,hi]=v.paramLimits?.[pd.key]||[pd.min,pd.max]
   const values=[lo,hi]
   const [a,b]=values.map(val=>run(spec,i,pd.key,val))
   const row={k,i,label:v.label,key:pd.key,lo,hi}
   if(a.index!==b.index)row.switch=true
   else {
    const dif=(a,b)=>[0,1,2,3].map(n=>a.result.reduce((d,r,j)=>d+(r[n]!==b.result[j][n]),0))
    row.change=dif(a,b)
    if(!row.change[0])row.control=dif(a,run(spec,i,pd.key,lo))
    if(!row.change.some(Boolean)){
      const mid=lo+Math.round((hi-lo)*.25/pd.step)*pd.step
      const c=run(spec,i,pd.key,mid)
      assert(c.index===a.index&&mid>lo&&mid<hi)
      row.interior={mid,change:dif(a,c)}
    }
   }
   entries.push(row)
  }
 }
}
console.log(JSON.stringify(entries))
