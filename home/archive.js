const {subtle}=crypto
const text=s=>new TextEncoder().encode(s)
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const encode=data=>btoa(String.fromCharCode(...data)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const hex=data=>Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('')
const raw=(key,usage)=>subtle.importKey('raw',key,'AES-GCM',false,[usage])
const random=size=>crypto.getRandomValues(new Uint8Array(size))
const options=(iv,label)=>({name:'AES-GCM',iv,additionalData:text('yun-life:v1:'+label)})
async function pack(key,data,label){
 const iv=random(12)
 const box=await subtle.encrypt(options(iv,label),key,data)
 return encode(new Uint8Array([...iv,...new Uint8Array(box)]))
}
function unseal(key,s,label){
 const box=bytes(s)
 return subtle.decrypt(options(box.slice(0,12),label),key,box.slice(12))
}
async function derive(device,code,salt,usage){
 const source=await subtle.importKey('raw',text(device+':'+code),'PBKDF2',false,['deriveKey'])
 return subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},source,{name:'AES-GCM',length:256},false,[usage])
}
export async function openKey(device,code,vault){
 const wrapping=await derive(device,code,bytes(vault.salt),'decrypt')
 const key=await unseal(wrapping,vault.pass,'pass')
 return raw(key,'decrypt')
}
const packageId='810d37ef115549b5a65f0153447c6c162f9de98d87f90eac92210c037e037c56'
const localPackageKey='yun.life.package.v2'
export async function havePackage(){
 const saved=await session('get',undefined,localPackageKey)
 return saved?.id===packageId
}
export async function privateFile(config){
 const {box}=await session('get',undefined,localPackageKey)
 return new Blob([JSON.stringify(config),'\n',box],{type:'application/octet-stream'})
}
export async function importPackage(file){
 if(file.size>32*1024*1024)throw Error('size')
 const bytes=new Uint8Array(await file.arrayBuffer())
 const cut=bytes.indexOf(10)
 if(cut<=0||cut>2048)throw Error('format')
 const config=new TextDecoder().decode(bytes.slice(0,cut))
 const box=bytes.slice(cut+1)
 if(hex(await subtle.digest('SHA-256',box))!==packageId)throw Error('version')
 return {config,save:()=>session('put',{id:packageId,box},localPackageKey)}
}
async function readPackage(key){
 const saved=await session('get',undefined,localPackageKey)
 if(saved?.id!==packageId)throw Error('asset')
 const box=saved.box
 if(hex(await subtle.digest('SHA-256',box))!==packageId)throw Error('asset')
 const data=await subtle.decrypt({name:'AES-GCM',iv:box.slice(0,12),additionalData:text('yun-life:v2:app')},key,box.slice(12))
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).json()
}
export async function readLake(key){
 const {files,html}=await readPackage(key)
 const urls=Object.create(null)
 const fill=value=>value.replace(/@@([\w./-]+)@@/g,(_,name)=>{
  if(!urls[name])throw Error('asset')
  return urls[name]
 })
 const types={html:'text/html;charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png',mp3:'audio/mpeg'}
 for(const [name,kind,value] of files){
  const type=types[name.split('.').pop()]
  const data=kind==='text'?fill(value):bytes(value)
  urls[name]=URL.createObjectURL(new Blob([data],{type}))
 }
 window.privateMedia=urls
 return fill(html)
}
export async function rekey(owner,code,vault){
 if(!/^[\w-]{43}$/.test(owner)||encode(bytes(owner))!==owner)throw Error('key')
 const secret=bytes(owner)
 const info=new Uint8Array(await unseal(await raw(secret,'decrypt'),vault.recovery,'recovery'))
 const device=hex(info.slice(32))
 if(device!==vault.device)throw Error('key')
 const key=info.slice(0,32),salt=random(16)
 const pass=await pack(await derive(device,code,salt,'encrypt'),key,'pass')
 const next={...vault,salt:encode(salt),pass,updated:Math.max(Date.now(),vault.updated+1)}
 await readPackage(await openKey(device,code,next))
 return next
}
// Keep a non-extractable session key only when the user opts in.
export function session(op,data,id=1){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('yun.life.home.session',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('access')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('access',op==='get'?'readonly':'readwrite')
   const store=tx.objectStore('access')
   const task=op==='put'?store.put(data,id):op==='get'?store.get(id):store.delete(id)
   tx.oncomplete=()=>{db.close();resolve(task.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
