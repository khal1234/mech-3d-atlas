// Read registrations in the atlas without mounting its UI or altering the source.
const fs=require('fs'),vm=require('vm'),sha=b=>require('crypto').createHash('sha256').update(b).digest('hex')
const base='./base/src/', spec=JSON.parse(fs.readFileSync('scenes.json','utf8'))
const items={},hashes={}
let buf,file
const c={THREE:require('./vendor/three/build/three.cjs'),registerScene(v){
 const idx=Object.keys(spec).find(k=>spec[k][0]===v.id)
 if(!idx||items[idx])throw Error(v.id)
 const pos=buf.search(new RegExp("id\\s*:\\s*['\"]"+v.id+"['\"]"))
 if(pos===-1)throw Error('line '+v.id)
 items[idx]={id:v.id,subject:v.courses,unit:v.unit,title:v.title,file,line:buf.slice(0,pos).split('\n').length,question:v.question,variants:v.variants.map(z=>({id:z.id,label:z.label,refs:z.info?.refs||v.info.refs||[]}))}
}}
c.window=c
vm.createContext(c)
for(file of ['core/cad3d.js','core/diagram2d.js',...fs.readdirSync(base+'scenes').filter(x=>x.endsWith('.js')).map(x=>'scenes/'+x)]){
 buf=fs.readFileSync(base+file,'utf8')
 hashes[file]=sha(buf)
 vm.runInContext(buf,c,{filename:file,timeout:8000})
}
const all=Object.values(items),modes=all.flatMap(x=>x.variants)
console.log(all.length,modes.length,[...new Set(all.flatMap(x=>x.subject))])
if(all.length!==61||modes.length!==127)throw Error('inventory mismatch')
fs.writeFileSync('references/catalog.json',JSON.stringify({hashes,items},null,2))
