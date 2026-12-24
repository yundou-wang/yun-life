import {parseConfig} from './install.js?v=pearl5'
import {openKey,readLake,rekey,session,havePackage,importPackage,privateFile} from './archive.js?v=pearl5'
const $=id=>document.getElementById(id)
const page=document.querySelector('main'),form=$('access'),code=$('code'),secret=$('secret'),again=$('again')
const submit=$('submit'),status=$('status'),link=$('download')
const deviceKey='yun-life:paper:device',eventKey='yun-life:home:locked'
const configKey='yun-life:home:private-v1'
addEventListener('hashchange',()=>{
 if(location.hash.startsWith('#install='))location.reload()
})
const activation=location.hash.startsWith('#install=')?location.hash.slice(9):''
if(activation||/^#(activate|enable)=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let vault,recovery=false,busy=false,opened=false,objectURL,expiry=0
let readyPackage=false
const importer=$('import'),picker=$('installer')
importer.onclick=()=>picker.click()
async function install(file){
 if(busy||opened||!file)return
 wait(true)
 try{
  const received=await importPackage(file)
  const candidate=parseConfig(received.config)
  if(vault&&candidate.device!==vault.device)throw Error('owner')
  await received.save()
  if(!vault||candidate.updated>vault.updated)vault=candidate
  readyPackage=true;importer.hidden=true
  msg('已载入，请输入访问密码')
  code.focus()
 }catch(e){
  msg(e.name==='QuotaExceededError'?'浏览器空间不足，请先释放存储空间':'请选择匹配的 .yunapp 私人文件',true)
 }finally{wait(false);picker.value=''}
}
picker.onchange=()=>install(picker.files[0])
page.addEventListener('dragover',e=>e.preventDefault())
page.addEventListener('drop',e=>{e.preventDefault();install(e.dataTransfer.files[0])})
let attempts=0,retryAt=0
function msg(message='',bad=false){
 status.textContent=message
 page.classList.toggle('error',bad)
 if(bad&&!reduced.matches)$('panel').animate([{translate:'0'},{translate:'-5px'},{translate:'4px'},{translate:'-2px'},{translate:'0'}],{duration:270})
}
function removeDownload(){
 if(objectURL)URL.revokeObjectURL(objectURL)
 objectURL=null;link.hidden=true;link.removeAttribute('href')
}
function progress(){
 const n=code.value.length/8
 $('painting').style.filter='saturate('+(.87+n*.13)+') brightness(1.025)'
 $('light').style.width=(7+n*7)+'%'
}
function eye(input,button,visible,name){
 input.type=visible?'text':'password'
 button.setAttribute('aria-pressed',String(visible))
 button.setAttribute('aria-label',(visible?'隐藏':'显示')+name)
}
const secondEye=$('eye').cloneNode(true)
secondEye.id='confirmEye'
secondEye.querySelector('#slash').removeAttribute('id')
again.after(secondEye)
const eyes=[[code,$('eye'),'密码'],[again,secondEye,'确认密码']]
for(const [input,button,name] of eyes){
 eye(input,button,false,name)
 button.onclick=()=>{eye(input,button,input.type==='password',name);input.focus()}
}
function mode(reset){
 if(busy)return
 if(!readyPackage){importer.hidden=false;return msg('请先载入私人文件',true)}
 recovery=reset;removeDownload();msg()
 code.value=again.value=secret.value=''
 for(const [input,button,name] of eyes)eye(input,button,false,name)
 progress()
 $('title').textContent=reset?'Password Recovery':'Private Archive'
 $('recovery').hidden=$('confirm').hidden=!reset
 $('remember').hidden=reset
 $('forgot').textContent=reset?'返回登录':'忘记密码？'
 $('prompt').textContent=reset?'设置新的八位数字密码':'请输入访问密码'
 code.autocomplete=reset?'new-password':'current-password'
 submit.querySelector('span').textContent=reset?'重置首页密码':'Unlock'
 ;(reset?secret:code).focus()
}
function wait(on){
 busy=on;submit.disabled=on
 for(const input of [secret,code,again])input.readOnly=on
 for(const id of ['forgot','eye','confirmEye','keep'])$(id).disabled=on
}
$('forgot').onclick=()=>mode(!recovery)
page.addEventListener('keydown',e=>{if(e.key==='Escape'&&recovery)mode(false)})
for(const field of [secret,code,again]){
 field.oninput=()=>{
  if(field!==secret)field.value=field.value.replace(/[^0-9]/g,'').slice(0,8)
  msg();removeDownload();progress()
 }
}
function replaceWithLock(){
 document.documentElement.style.visibility='hidden'
 location.replace('./?v=pearl5')
}
async function lock(){
 document.documentElement.style.visibility='hidden'
 try{await session('clear')}catch{}
 try{localStorage.setItem(eventKey,crypto.randomUUID())}catch{}
 replaceWithLock()
}
function checkExpiry(){
 if(opened&&Date.now()>=expiry)lock()
}
addEventListener('storage',e=>{
 if(!opened&&e.key===configKey){location.reload();return}
 if(opened&&(e.key===eventKey||e.key===deviceKey||e.key===configKey||e.key===null))replaceWithLock()
})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
addEventListener('pagehide',()=>{if(opened)document.documentElement.style.visibility='hidden'})
document.addEventListener('visibilitychange',checkExpiry)
function attach(element,parent){
 return new Promise((resolve,reject)=>{
  element.onload=resolve
  element.onerror=()=>reject(Error('asset'))
  parent.append(element)
 })
}
async function mount(html,until,animate){
 const lake=new DOMParser().parseFromString(html,'text/html')
 const scripts=[...lake.querySelectorAll('script[src]')]
 scripts.forEach(s=>s.remove())
 if(animate&&!reduced.matches){
  page.classList.add('success')
  await new Promise(done=>setTimeout(done,965))
 }
 opened=true;expiry=until
 setTimeout(checkExpiry,Math.max(1,until-Date.now()+20))
 document.documentElement.style.visibility='hidden'
 try{
  document.title=lake.title
  document.querySelector('link[rel=stylesheet]').remove()
  document.body.replaceWith(document.adoptNode(lake.body))
  await Promise.all([...lake.querySelectorAll('link[rel=stylesheet]')].map(l=>attach(l.cloneNode(),document.head)))
  $('lockHome').onclick=lock
  for(const s of scripts){
   const script=document.createElement('script')
   script.src=s.getAttribute('src')
   await attach(script,document.body)
  }
 }catch{
  const retry=document.createElement('button')
  retry.textContent='湖畔资源加载失败，点击重新加载'
  retry.onclick=()=>location.reload()
  document.body.replaceChildren(retry)
 }finally{document.documentElement.style.visibility=''}
}
async function reset(){
 if(!secret.value.trim())return msg('请输入专属恢复密钥',true)
 if(code.value!==again.value)return msg('两次输入的新密码不一致',true)
 const updated=await rekey(secret.value.trim(),code.value,vault)
 code.value=again.value=secret.value=''
 removeDownload()
 const nextFile=await privateFile(updated)
 await session('clear').catch(()=>{})
 localStorage.setItem(configKey,JSON.stringify(updated))
 vault=updated
 objectURL=URL.createObjectURL(nextFile)
 link.href=objectURL;link.hidden=false
 msg('本机密码已更新，请保存新的私人启用文件。')
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 if(!vault||!readyPackage){importer.hidden=false;return msg('请先选择 .yunapp 私人文件',true)}
 if(Date.now()<retryAt)return msg('请稍候 30 秒再试',true)
 if(!/^\d{8}$/.test(code.value))return msg('请输入八位数字',true)
 wait(true);msg(recovery?'正在验证恢复密钥…':'正在解锁…')
 try{
  if(recovery)return await reset()
  const key=await openKey(vault.device,code.value,vault)
  code.value=''
  const html=await readLake(key)
  localStorage.setItem(configKey,JSON.stringify(vault))
  localStorage.setItem(deviceKey,vault.device)
  const until=Date.now()+86400000
  if($('keep').checked){
   try{await session('put',{key,until,version:vault.pass})}
   catch{$('keep').checked=false;return msg('无法保持解锁，请重新输入密码',true)}
  }
  msg()
  await mount(html,until,true)
 }catch(error){
  if(error.name==='SecurityError'||error.name==='QuotaExceededError')return msg('请允许浏览器保存网站数据后重试',true)
  if(error.message==='asset'||error.name==='TypeError')return msg('加载失败，请检查网络后重试',true)
  const wrong=recovery?'恢复密钥不正确，请重试':'密码不正确，请重试'
  if(++attempts>=5){retryAt=Date.now()+30000;attempts=0;msg('请稍候 30 秒再试',true)}
  else msg(wrong,true)
  if(recovery){secret.value='';secret.focus()}else{code.value='';progress();code.focus()}
 }finally{if(!opened)wait(false)}
}
async function init(){
 try{
  if(!crypto.subtle)throw Error()
  const saved=localStorage.getItem(configKey)
  if(saved)vault=parseConfig(saved)
  if(activation){
   const incoming=parseConfig(atob(activation))
   if(!vault||incoming.updated>vault.updated)vault=incoming
  }
  readyPackage=await havePackage()
  if(!vault||!readyPackage){importer.hidden=false;wait(false);return}
  const savedSession=await session('get').catch(()=>null)
  if(savedSession){
   if(savedSession.until>Date.now()&&savedSession.version===vault.pass){
    try{return await mount(await readLake(savedSession.key),savedSession.until,false)}catch{}
   }
   await session('clear').catch(()=>{})
  }
  wait(false)
 }catch{msg('加载失败，请检查网络和网站存储后刷新',true)}
}
wait(true)
init()
