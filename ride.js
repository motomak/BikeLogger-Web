'use strict'
const $=id=>document.getElementById(id),put=(id,value)=>$(id).textContent=value
const finite=Number.isFinite,rad=Math.PI/180,now=()=>performance.now()
if($('dial')) {
for(let a=-60;a<=60;a+=5){
 const c=a<0?'#61dcd1':a>0?'#ff845b':'white'
 $('dial').innerHTML+='<g transform="rotate('+a+' 170 185)"><path d="M170 24v'+(a%15?7:14)+'" stroke="'+c+'" stroke-width="'+(a%15?2:4)+'"/>'+(a%15?'':'<text x="170" y="56" fill="'+c+'" text-anchor="middle" font-size="13" transform="rotate('+(-a)+' 170 51)">'+Math.abs(a)+'°</text>')+'</g>'
}
for(let y=131;y<179;y+=10)$('tread').innerHTML+='<path d="M154 '+y+'l11 7m10 0 11 -7"/>'
} else for(let a=0;a<=180;a+=10){
 $('marks').innerHTML+='<path transform="rotate('+a+' 180 222)" d="M25 222h'+(a%30?6:12)+'" stroke="#f5fcff" stroke-width="2"/>'
}
function peakArc(id,side,amount){
 const theta=Math.min(75,amount)*rad
 $(id).setAttribute('d',amount?'M'+(180+155*side)+' 222 A155 155 0 0 '+(side===1?0:1)+' '+(180+155*side*Math.cos(theta))+' '+(222-155*Math.sin(theta)):'')
}
const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
let r=null,cal,last=0,bias=0,base=0,gyro=false,bank=null,watch=null,prev=null,fix=0,speed=null,rate=null,events=[],trace=[],timer,wake,gpsText='',saved=true,phase='',rest=0
const ctx=$('plot').getContext('2d')
function render(){
 const a=bank??0
 const gauge=$('gauge')
 if(gauge?.getBoundingClientRect){
 const rect=gauge.getBoundingClientRect()
 const ratio=Math.min(rect.width/360,rect.height/285)
 const y=142.5+(222-142.5)*ratio*285/rect.height
 const tilt=Math.max(-75,Math.min(75,a))*rad
 // Approximate the rounded contact patch on the fixed tire.
 const drop=25*(1-Math.cos(tilt))/Math.cos(tilt)*ratio*285/rect.height
 const scale=(rect.width/360)/(rect.height/285)
 const v=Math.sin(tilt),u=Math.cos(tilt)
 $('ground').setAttribute('transform','translate(180 '+(y+drop)+') matrix('+[u,v*scale,-v/scale,u,0,0].join(' ')+') translate(-180 -222)')
 peakArc('lp',-1,r?.left||0);peakArc('rp',1,r?.right||0)
 }else if($('bike')){
  $('bike').setAttribute('transform','rotate('+Math.max(-65,Math.min(65,a))+' 170 185)')
 }
 put('angle',bank==null?'—':Math.abs(a).toFixed(1)+'°')
 put('hz',rate??'—');put('speed',speed==null?'—':Math.round(speed))
 put('distance',r?.points?(r.m/1000).toFixed(2):'—')
 for(const k of ['left','right'])put(k,r?.valid?r[k].toFixed(1)+'°':'—')
 ctx.clearRect(0,0,900,128);ctx.strokeStyle='#33424e';ctx.lineWidth=2
 ctx.beginPath();for(let y of [14,64,114]){ctx.moveTo(0,y);ctx.lineTo(900,y)}ctx.stroke()
 for(let i=1;i<trace.length;i++){
  const [t,b]=trace[i],[p,d]=trace[i-1]
  if(b==null||d==null||t-p>500)continue
  ctx.strokeStyle=b>=0?'#ff845b':'#61dcd1';ctx.lineWidth=4;ctx.beginPath()
  ctx.moveTo(900-(trace.at(-1)[0]-p)*.03,64-d);ctx.lineTo(900-(trace.at(-1)[0]-t)*.03,64-b);ctx.stroke()
 }
}
function reset(){
 cal=[];last=0;bank=null;gyro=false;rest=0;rate=null;events=[];phase='cal'
 put('note','直立のまま約1秒静止してください');$('zero').disabled=true
}
function motion(e){
 if(!r||r.demo||!phase)return
 const t=now(),raw=e.accelerationIncludingGravity,w=e.rotationRate
 if(!raw||![raw.x,raw.y,raw.z].every(finite))return
 // Upright portrait calibration normalizes opposite gravity conventions.
 if(!r.polarity && Math.abs(raw.y)>=4)r.polarity=Math.sign(raw.y)
 const sign=r.polarity||1
 const g={x:raw.x*sign,y:raw.y*sign,z:raw.z*sign}
 if(Math.hypot(g.x,g.y,g.z)<2)return
 const ok=w&&[w.alpha,w.beta,w.gamma].every(finite)
 const dt=last?(t-last)/1000:0;last=t
 events.push(t);r.samples++;r.first??=t;r.latest=t
 if(dt>.1)r.gaps++
 r.gap=Math.max(r.gap,dt*1000)
 const angle=Math.atan2(-g.x,Math.hypot(g.y,g.z))/rad
 if(phase==='cal'||phase==='waiting'){
  phase='cal'
  if(g.y<4||Math.abs(angle)>20||Math.abs(Math.hypot(g.x,g.y,g.z)-9.81)>1||(ok&&Math.hypot(w.alpha,w.beta,w.gamma)>5)){
   cal=[];put('note','画面を手前に向け、縦向き・直立で静止してください');return
  }
  if(dt>.25)cal=[];cal.push({t,angle,y:g.y,z:g.z,a:ok?w.alpha:null,h:ok?w.gamma:null})
  const elapsed=t-cal[0].t
  put('note','基準姿勢を測定中　'+Math.max(0,Math.ceil((1000-elapsed)/1000))+' 秒')
  if(elapsed<1000||cal.length<8)return
  const mean=k=>cal.reduce((s,v)=>s+v[k],0)/cal.length
  base=mean('angle');r.pitch=Math.atan2(mean('z'),mean('y'))
  gyro=cal.every(v=>v.a!=null)
  bias=gyro?mean('h')*Math.sin(r.pitch)-mean('a')*Math.cos(r.pitch):0
  bank=0;phase='live';$('zero').disabled=false
  put('note',gyro?'バンク角を推定中　／　操作は停車中に':'加速度のみ　／　傾きは静止確認専用')
 }else if(phase==='live'){
  if(dt>.25||(gyro&&!ok)){phase='lost';bank=null;put('note','計測が途切れました。停車して 0° 補正してください');return}
  const acc=angle-base
  if(gyro){
   const roll=w.gamma*Math.sin(r.pitch)-w.alpha*Math.cos(r.pitch)-bias
   bank+=roll*dt
   // Only trim near rest. Cornering acceleration is not a gravity reference.
   rest=Math.hypot(w.alpha,w.beta,w.gamma)<1.6&&Math.abs(Math.hypot(g.x,g.y,g.z)-9.81)<.32&&(speed??0)<3?rest+dt:0
   if(rest>.45)bank+=(acc-bank)*(1-Math.exp(-dt/.45))
  }else bank+=(acc-bank)*(1-Math.exp(-dt/.12))
  if(Math.abs(bank)>90){phase='lost';bank=null;put('note','推定範囲外です。停車して 0° 補正してください')}
 }
 peaks()
}
function peaks(){
 if(bank==null)return
 r.valid=true;r.left=Math.max(r.left,-bank);r.right=Math.max(r.right,bank)
}
function position(p){
 const {latitude:lat,longitude:lon,accuracy:acc,speed:v}=p.coords
 if(!finite(acc)||acc>50){gpsText='GPS 精度不足';speed=null;return}
 const point={lat,lon,acc,t:p.timestamp}
 speed=finite(v)?v*3.6:null
 if(prev){
  const dt=(point.t-prev.t)/1000
  const d=6371000*rad*Math.hypot(lat-prev.lat,(lon-prev.lon)*Math.cos(lat*rad))
  if(dt>0&&dt<=15&&d/dt<100&&d>Math.max(2,acc*.4)&&(speed==null||speed>2))r.m+=d
  else if(dt<=15&&d<=Math.max(2,acc*.4)&&speed==null){fix=now();return}
 }
 prev=point;fix=now();r.points++;gpsText='GPS ±'+Math.round(acc)+' m'
}
const prefix='blweb1:'
function save(){
 try{localStorage.setItem(prefix+r.id,JSON.stringify(r));saved=true}catch{saved=false}
}
function tick(force=false){
 if(!phase)return
 const t=now(),s=(t-r.idTime)/1000
 r.seconds=s;put('time',clock(s))
 if(r.demo){
  bank=33*Math.sin(s*1.02)*Math.cos(s*.29);speed=48+12*Math.sin(.8*s);r.m+=speed*(t-r.tick)/3600;r.points=1;peaks()
 }else{
  if(s>5&&!last&&phase==='cal'){phase='waiting';put('note','モーション未取得。ブラウザのセンサー権限を確認してください')}
  if(last&&t-last>1000&&phase==='live'){phase='lost';bank=null;put('note','モーション停止。停車して 0° 補正してください')}
  while(events.length&&events[0]<t-2000)events.shift()
  rate=events.length>1?Math.round((events.length-1)*1000/(events.at(-1)-events[0])):null
  if(fix&&t-fix>6000){speed=null;gpsText='GPS 更新待ち'}
 }
 r.tick=t
 const mode=r.demo?'デモ':phase==='live'?(gyro?'加速度＋ジャイロ':'加速度のみ'):phase==='lost'?'要補正':last?'補正中':'未取得'
 put('imu','IMU　'+mode)
 r.avg=r.latest>r.first?((r.samples-1)*1000/(r.latest-r.first)).toFixed(1):null
 put('stats',r.demo?'デモ用の模擬データです。保存されません。':gpsText+'　／　'+(wake?'画面維持中':'画面維持なし')+'\n平均 '+(r.avg??'—')+' Hz　最大間隔 '+Math.round(r.gap)+' ms　100 ms超 '+r.gaps+' 回'+(saved?'':'\n保存不可。停止後に CSV をダウンロードしてください。'))
 trace.push([t,bank]);while(trace.length&&trace[0][0]<t-30000)trace.shift()
 render()
 if(!r.demo&&(force||s>=r.next)){
  const p=fix&&t-fix<6000?prev:null
  r.rows.push([new Date().toISOString(),s.toFixed(2),mode,bank?.toFixed(2),speed?.toFixed(1),r.m.toFixed(1),p?.lat,p?.lon,p?.acc,rate,r.samples,Math.round(r.gap),r.gaps,r.valid?r.left.toFixed(2):null,r.valid?r.right.toFixed(2):null].join(','))
  r.next=Math.floor(s)+1
  if(s>=r.flush){r.flush=s+5;save()}
 }
}
async function begin(demo){
 if(phase)return
 const id=Date.now()
 r={id,idTime:now(),tick:now(),demo,rows:[],m:0,left:0,right:0,points:0,samples:0,gaps:0,gap:0,next:0,flush:5}
 const current=r
 trace=[];speed=prev=null;fix=0;reset()
 $('gps').disabled=true;$('demo').disabled=!demo;$('demo').classList.toggle('on',demo)
 put('demo',demo?'デモ終了':'▷ デモ');put('state',demo?'● DEMO':'● REC')
 put('start','STOP');$('start').classList.add('stop')
 gpsText=$('gps').checked?'GPS 待機中':'GPS オフ'
 if(demo){phase='demo';put('note','デモ走行　／　実測するにはデモを終了してください')}
 timer=setInterval(()=>tick(),100);tick()
 if(demo)return
 const active=()=>r===current&&phase
 navigator.wakeLock?.request('screen').then(lock=>{if(active()){wake=lock;lock.onrelease=()=>{if(wake===lock)wake=null}}else lock.release()}).catch(()=>{})
 try{
  if(window.DeviceMotionEvent?.requestPermission&&await window.DeviceMotionEvent.requestPermission()!=='granted')throw Error()
  if(!active())return
  window.addEventListener('devicemotion',motion)
 }catch{if(!active())return;phase='waiting';put('note','モーション権限なし。GPS のみ利用できます')}
 if($('gps').checked){
  if(navigator.geolocation)watch=navigator.geolocation.watchPosition(p=>{if(active())position(p)},e=>{if(active())gpsText=e.code===1?'GPS 権限なし':'GPS 未取得'},{enableHighAccuracy:true,maximumAge:0,timeout:15000})
  else gpsText='GPS 非対応'
 }
}
function stop(reason){
 if(!phase)return
 clearInterval(timer);tick(true);phase=''
 window.removeEventListener('devicemotion',motion)
 if(watch!=null)navigator.geolocation.clearWatch(watch)
 watch=null;wake?.release();wake=null
 $('gps').disabled=$('demo').disabled=false;$('zero').disabled=true;$('demo').classList.remove('on')
 put('demo','▷ デモ');put('start','START');$('start').classList.remove('stop')
 if(r.demo){r=null;put('note','停止中に縦向きで固定して START');bank=speed=rate=null;trace=[];render();put('time','00:00:00');put('imu','IMU　未測定');put('stats','直近30秒の傾き　／　上が右、下が左');put('state','● 待機中');put('note','スマホを縦に固定し、車体を直立させて START');return}
 r.reason=reason
 if(!r.samples&&!r.points){put('state','● データなし');put('note','センサー・GPS とも未取得のため保存しませんでした');try{localStorage.removeItem(prefix+r.id)}catch{};return}
 save();put('state','● 記録終了');put('note',reason+(saved?'　／　走行ログに保存しました':'　／　保存できません。今すぐ CSV を取得してください'))
 historyList();if($('viewer')?.showModal){
  if(!document.hidden && !document.querySelector('dialog[open]'))$('viewer').showModal()
 }else if($('history'))$('history').open=true
}
function historyList(){
 const list=$('logs');list.replaceChildren()
 let all=[]
 try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))all.push(JSON.parse(localStorage.getItem(k)))}catch{}
 if(!saved&&r&&!r.demo){all=all.filter(x=>x.id!==r.id);all.push(r)}
 put('count',all.length+' 件')
 for(const x of all.sort((a,b)=>b.id-a.id)){
  const el=document.createElement('div');el.className='log'
  const row=document.createElement('div');row.className='row'
  row.textContent=new Date(x.id).toLocaleString('ja-JP')+'　'+clock(x.seconds)
  for(const name of ['CSV','削除']){
   const b=document.createElement('button');b.textContent=name
   b.onclick=()=>{
    if(name==='削除'){
     if(!confirm('このログを削除しますか？'))return
     try{localStorage.removeItem(prefix+x.id)}catch{}
     if(r?.id===x.id)saved=true
     historyList();return
    }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob(['\ufeffutc,elapsed_s,mode,bank_right_deg,speed_kmh,distance_m,latitude,longitude,accuracy_m,event_hz,samples,max_gap_ms,gaps_over_100ms,left_max_deg,right_max_deg\r\n'+x.rows.join('\r\n')],{type:'text/csv;charset=utf-8'}))
    link.download='BikeLoggerWeb_'+x.id+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
   };row.append(b)
  }
  el.append(row,document.createTextNode((x.reason||'中断')+'　'+(x.valid?'左 '+Math.round(x.left)+'°　右 '+Math.round(x.right)+'°':'角度なし')+'　'+(x.avg??'—')+' Hz　'+(x.m/1000).toFixed(2)+' km'));list.append(el)
 }
}
$('start').onclick=()=>phase?stop('停止'):begin(false)
$('demo').onclick=()=>phase?stop('終了'):begin(true)
$('zero').onclick=reset
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('画面非表示で終了')})
window.addEventListener('pagehide',()=>stop('ページ終了'))
historyList();render();window.addEventListener('resize',render)
