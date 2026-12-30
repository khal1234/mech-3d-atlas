// Exercise the embedded shot functions, including hidden controls and joint limits.
const engine={target:new THREE.Vector3()},dualMode=false,plans=[];
let activeSpec;
for(const [k,entry] of Object.entries(catalog)){
 activeSpec=map.get(entry.id);
 const spec=activeSpec;
 for(const [j,v] of spec.variants.entries()){
  const base={...Object.fromEntries((spec.params||[]).map(q=>[q.key,q.default])),...v.presetParams}
  const cases=[base];
  for(const q of spec.params||[]){
   if(v.hiddenParams?.includes(q.key))continue;
   for(const n of v.paramLimits?.[q.key]||[q.min,q.max]){
    const state={...base,[q.key]:n};
    if((spec.resolveVariant?.(state,j)??j)===j)cases.push(state);
   }
  }
  for(const params of cases)for(const cutaway of spec.hasCutaway?[false,true]:[!!spec.defaultCutaway]){
   const state={variantIndex:j,variantId:v.id,params,cutaway,p:0,t:0};
   const get=p=>shotAt({...state,p,t:p*(spec.period||10)});
   const first=get(0);
   const key=JSON.stringify([k,j,cutaway,params]);
   assert(first,key);
   for(const p of [0,.21,first[1],.85,1]){
    const s=get(p)
    assert(s?.length===11&&s.slice(0,9).every(Number.isFinite),key+' '+JSON.stringify(s));
    const [a,b,c,z]=s;
    assert(0<=a&&a<b&&b<c&&c<=1&&z>1,key+' '+[a,b,c,z]);
    assert(s[9]&&s[10]&&!/NaN|undefined|Infinity/.test(s[9]+s[10]),key);
    assert(Math.abs(b-first[1])<1e-9,key+' changing stop '+first[1]+' '+b);
   }
   plans.push([k,j,params,cutaway,first[1],get(first[1]).slice(-2)])
  }
 }
}
assert.equal(new Set(plans.map(([n,j])=>n+'-'+j)).size,200);
console.log(JSON.stringify(plans));
