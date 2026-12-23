export function parseConfig(value){
 const {version,device,salt,pass,recovery,updated}=JSON.parse(value)
 const valid=(s,len)=>typeof s==='string'&&s.length===len&&/^[a-zA-Z0-9_-]+$/.test(s)
 if(version!==1||!valid(device,64)||!valid(salt,22)||!valid(pass,80)||!valid(recovery,123)||
   !Number.isSafeInteger(updated)||updated<0)throw Error('Invalid launcher')
 return {version,device,salt,pass,recovery,updated}
}
