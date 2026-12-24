// Moscow Pixel Weather Card 1.7.1
// No external dependencies. All regional time calculations use Moscow time.
(()=>{
'use strict'
const tag='moscow-pixel-weather-card'
const defaults={show_forecast:true,pixel_font:true,city:'Москва',sun_entity:'sun.sun',show_temperature:true,show_feels_like:true,show_condition:true,show_clock:true,show_wind:true,dynamic_lighting:true,dynamic_weather:true,moon_phases:true,seasons:true,holidays:true,wind_threshold:10,storm_threshold:15,stale_minutes:180}
const effects={birds:true,cars:true,clouds:true,reflections:true,lightning:true,precipitation:true}
function config(raw){
 if(!/^weather\.[a-z0-9_]+$/.test(raw?.entity))throw Error('Выберите сущность weather.*')
 return {...defaults,...raw,animations:{...effects,...raw.animations},performance:{fps:16,pause_when_hidden:true,...raw.performance}}
}
const num=v=>typeof v==='boolean'||v==null||String(v).trim()===''||!Number.isFinite(+v)?null:+v
const ok=e=>e?.state!=null&&!['unavailable','unknown',''].includes(e.state)
function speed(v,u){
 const scale={'m/s':1,'м/с':1,'км/ч':1/3.6,'km/h':1/3.6,'mph':.44704,'kn':.514444,'kt':.514444,'knots':.514444,'ft/s':.3048}[u]
 return scale&&num(v)!=null?+v*scale:null
}
function celsius(v,u){return num(v)==null?null:R(u==='°F'?(+v-32)/1.8:+v)}
function code(s){return String(s||'').toLowerCase().replaceAll('_','-')}
const yandexLabels={
 clear:'Ясно','partly-cloudy':'С прояснениями',cloudy:'Облачно',overcast:'Пасмурно',
 'light-rain':'Небольшой дождь',rain:'Дождь','heavy-rain':'Сильный дождь',showers:'Ливень',
 sleet:'Снег с дождём','light-snow':'Небольшой снег',snow:'Снег',snowfall:'Снегопад',hail:'Град',
 thunderstorm:'Гроза','thunderstorm-with-rain':'Гроза с дождём','thunderstorm-with-hail':'Гроза с градом'
}
function classify(state,detail,v,c){
 const map={sunny:0,clear:0,'clear-night':0,partlycloudy:1,'partly-cloudy':1,cloudy:6,overcast:6,snowy:2,snow:2,'light-snow':2,'wet-snow':2,'snowy-rainy':2,'sleet':2,'snow-showers':2,snowfall:2,blizzard:3,fog:4,mist:4,windy:5,'windy-variant':5,rain:7,rainy:7,'light-rain':11,drizzle:11,'moderate-rain':7,'heavy-rain':8,showers:8,pouring:8,hail:8,lightning:9,'lightning-rainy':9,thunderstorm:9,'thunderstorm-with-rain':9,'thunderstorm-with-hail':9,storm:10,exceptional:6}
 const get=s=>Object.prototype.hasOwnProperty.call(map,code(s))?map[code(s)]:null
 let w=get(detail)??get(state)
 if(['hail','sleet','snowy-rainy','wet-snow'].includes(get(detail)!=null?code(detail):code(state)))return w
 if(w===9||w===null||!c.dynamic_weather||v==null)return w
 if(w===2&&v>=c.wind_threshold)return 3
 if([7,8,11].includes(w)&&v>=c.storm_threshold)return 10
 if([0,1,6].includes(w)&&v>=c.wind_threshold)return 5
 return w
}
function moscow(ms){
 let date=new Date(ms+10800000),h=date.getUTCHours(),m=date.getUTCMinutes(),month=date.getUTCMonth()+1,d=date.getUTCDate()
 return {h,m,month,d,time:[h,m].map(i=>('0'+i).slice(-2)).join(':')}
}
function model(c,states,now,forecast){
 const e=states[c.entity],a=e?.attributes||{},at=forecast?Date.parse(forecast.datetime):now
 const sensor=k=>ok(states[c[k]])?states[c[k]]:null
 const units=a.temperature_unit||'°C',f=forecast||a
 const detail=forecast?null:sensor('condition_entity')?.state
 const v=speed(f.wind_speed,a.wind_speed_unit),gust=speed(f.wind_gust_speed,a.wind_speed_unit)
 const state=forecast?f.condition:e?.state
 const rawCode=code(detail)
 const key=Object.prototype.hasOwnProperty.call(yandexLabels,rawCode)?rawCode:code(state)
 const w=classify(state,detail,Math.max(v||0, gust||0),c)
 const feels=forecast?null:sensor('feels_like_entity')
 const updated=sensor('updated_entity')?.state||e?.last_reported||e?.last_updated
 const age=(now-Date.parse(updated))/60000
 const sun=states[c.sun_entity],solar=!forecast&&c.dynamic_lighting&&ok(sun)?sun.attributes:{}
 let el=num(solar?.elevation),az=num(solar?.azimuth)??180
 const {h,m,month,d,time}=moscow(at)
 let night=el!=null?el<-.833:code(state)==='clear-night'||(code(state)!=='sunny'&&(h<6||h>=20))
 let sky=night?(h>=12?21:2):Math.max(6,Math.min(19,h))
 if(el!=null)sky=el<-12?0:el<-6?5:el<1?6:el<9?7:12
 else if((h<6||h>=20)===night)sky=h
 const plain=classify(state,detail,null,c)
 const visual=w===5&&plain!==5?plain:w
 let scene=settings(sky,visual??6)
 if(el!=null){
   const stops=[[-15,0],[-9,5],[-2,6],[4,7],[15,12]]
   for(let j=1;j<stops.length;j++){
     const [x,i]=stops[j-1],[y,k]=stops[j]
     if(el>=x&&el<=y)scene[3]=settings(i,visual??6)[3].map((color,n)=>mix(color,settings(k,visual??6)[3][n],(el-x)/(y-x)))
   }
 }
 // Daylight comes in gradually through civil twilight.
 const daylight=night?0:el===null?([6,19].includes(h)?.24:[7,18].includes(h)?.55:1):Math.max(0,Math.min(1,(el-3)/9))
 scene.push(night,el,az,daylight,key,w===5)
 const season=c.seasons?[4,4,1,1,1,2,2,2,3,3,3,4][month-1]:0
 const holiday=c.holidays?((month===12&&d>=15||month===1&&d<=10)?1:month===5&&d===9?2:0):0
 const phase=c.moon_phases?((at-947182440000)/2551442844%1+1)%1:null
 const short={'exceptional':'Особые условия','snowy-rainy':'Снег с дождём','wet-snow':'Мокрый снег',lightning:'Гроза','lightning-rainy':'Гроза с дождём',partlycloudy:'С прояснениями',drizzle:'Морось'}
 const text=w==null?(forecast?'':'Нет данных'):w===0?(night?'Ясно':'Солнечно'):w===3?'Метель':w===10?'Дождь с ветром':short[key]||yandexLabels[key]||names[w]
 const prob=num(f.precipitation_probability),uv=num(f.uv_index)
 return {h,m,month,d,time,at,scene,w,season,holiday,phase,text,valid:forecast?(w!=null||num(f.temperature)!=null||prob!=null):ok(e)&&w!=null,stale:age>c.stale_minutes,updated,
 probability:prob!=null&&prob>=0&&prob<=100?R(prob):null,uv:uv!=null&&uv>=0?uv:null,gust,
 temp:celsius(f.temperature,units),feels:num(feels?.state)!=null?celsius(feels.state,feels.attributes?.unit_of_measurement||units):celsius(f.apparent_temperature,units),v}
}

const {sin,cos,round:R,floor:F,abs:A,sqrt:S,PI}=Math,T=2*PI
const palettes=[
'090e2a 192454 434586 996799 fbc08b fff1c7',
'10132f 293965 576792 ab9fbd ffd596 fff4df',
'291639 612d62 b05275 f98d79 ffc38b fff1bf',
'411e38 943749 cc5544 ff914c ffd482 fff4ca',
'102645 28527c 478ec2 81cadd fdd998 fff7d5',
'101e31 2b4357 4a697a 89acaf ced7bc fff4ce',
'100f29 2b284e 594779 977ca9 f6b989 fff2dc',
'132438 314e65 65849b a6c6cf e1e5d5 fff9e4'
].map(s=>s.split(' ').map(c=>parseInt(c,16)))

const names=['Ясно','Облачно с прояснениями','Снег','Метель','Туман','Ветер','Пасмурно','Дождь','Ливень','Гроза','Шторм','Морось']
const keys=['clear','partly-cloudy','snow','blizzard','fog','wind','overcast','rain','downpour','thunder','storm','drizzle']
const label=(h,w)=>w==0&&h>=6&&h<20?'Солнечно':names[w]
function mix(a,b,t){let c=0;for(let n of [0,8,16])c|=R(((a>>n)&255)*(1-t)+((b>>n)&255)*t)<<n;return c}
function settings(h,w){
let night=h<6||h>=20
let a=[0,0,0,0,1,6,2,3,4,4,4,4,4,4,4,4,4,3,3,2,6,1,0,0][h],b=[4,7,7,5,7,4,5,5,5,6,5,7][w]
let weight=[0,.26,.6,.72,.67,.16,.73,.75,.85,.78,.86,.65][w]*(night?.42:h<=7||h>=17?.74:1)
let pal=palettes[a].map((c,i)=>mix(c,palettes[b][i],weight))
let light=(night?-.16:.06)+.095*cos((h-13)*T/24)-([3,8,9,10].includes(w)?.17:0)
pal=pal.map((c,i)=>mix(c,light>0?0xffedcf:0x040826,A(light)*(i>=4?.32:1)))
return [a,w,0,pal]}
let buf=new Uint32Array(65536),seed
function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return F(seed/4294967296*n)}
const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
function frame(h,t,scene,o,minute,clock,season,festival,phase,traffic=t/6){buf.fill(0)
let [p,w,temp,pal]=scene,wind=scene[9]||w==5||w==10||w==3,u=T*t,night=scene[4],rain=[7,8,9,10,11].includes(w),snow=w==2||w==3,flash=o.lightning&&w==9&&(A(t-.35)<.02||A(t-.43)<.014)
const condition=scene[8],hail=condition==='hail'||condition==='thunderstorm-with-hail'
const sleet=['wet-snow','snowy-rainy','sleet'].includes(condition)
const dryStorm=condition==='lightning'||condition==='thunderstorm'
const base=pal,daylight=scene[7]||0
const haze=[0,.14,.52,.72,.67,.15,.61,.68,.8,.88,.9,.61][w]
const winter=season===4
function paint(colors,cloudy=colors){
 pal=base.map((c,i)=>mix(c,mix(colors[i],cloudy[i],haze),daylight))
}
const blue=winter?[0x679ed0,0x94c8ef,0xc3e4fa,0xe8f6ff,0xffecae,0xfffbdf]:[0x35a7f3,0x63c4ff,0x96e0ff,0xd1f5ff,0xffea78,0xfffec8]
paint(blue,[0x667f98,0x91a8bd,0xb1c4d2,0xdce6ea,0xffe598,0xffffff])
const skyColors=pal
let d=(x,y)=>bayer[(x&3)+4*(y&3)]/16
function dot(x,y,c){x=R(x);y=R(y);if(x>=0&&x<256&&y>=0&&y<256)buf[x+y*256]=pal[c]}
function rect(x,y,a,b,c){for(let j=0;j<b;j++)for(let i=0;i<a;i++)dot(x+i,y+j,c)}
function line(x,y,X,Y,c){let n=Math.max(A(X-x),A(Y-y),1);for(let i=0;i<=n;i++)dot(x+(X-x)*i/n,y+(Y-y)*i/n,c)}
function oval(x,y,a,b,c){for(let j=-b;j<=b;j++){let r=R(a*S(1-j*j/b/b));rect(x-r,y+j,r*2+1,1,c)}}
function grad(x,y,z){dot(x,y,Math.max(0,Math.min(5,F(z+d(x,y)))))}
seed=771
let sx=night?76+((h+4)%24)*12:34+(h-6)*15,sy=night?88+R(13*cos(h)):149-R(66*sin((h-6)*PI/12))
if(h==18)sx=205;if(h==17)sx=194;if(h==6)sy=114;if(h==7)sy=108;if(h==18)sy=116;if(h==17)sy=110
if(scene[5]!=null&&!night){sy=R(122-44*Math.min(1,Math.max(0,scene[5]/48)));sx=R(42+172*Math.max(0,Math.min(1,(scene[6]-54)/252)))}
for(let y=16;y<183;y++)for(let x=16;x<240;x++){
let z=(night?.14:p==4||p==7?.7:1)+Math.max(0,y-44)/48+(flash?1:0)
let dist2=(x-sx)**2+(y-sy)**2
if(!rain&&!snow&&w!=6&&w!=4&&dist2<2916)z+=(1-S(dist2)/54)*1.32
if(daylight){
 let sunny=Math.max(0,Math.min(3,(y-18)/44))
 if(!rain&&!snow&&w!=6&&w!=4&&dist2<2500)sunny+=1.6*(1-S(dist2)/50)
 z=z*(1-daylight)+(sunny+(flash?1:0))*daylight
}
grad(x,y,z)}
if(night&&[0,1,5].includes(w))for(let i=0;i<108;i++){let x=rand(224)+16,y=rand(72)+56,c=sin(u+rand(50))>.7?5:2;dot(x,y,c);if(i%13==0&&c==5){line(x-2,y,x+2,y,3);line(x,y-2,x,y+2,3);dot(x,y,5)}}
if(!rain&&!snow&&w!=6&&w!=4){if(!night&&daylight>.35)oval(sx,sy,19,19,4);oval(sx,sy,night?11:17,night?11:17,5);if(night&&phase!=null){
for(let y=-11;y<=11;y++)for(let x=-11;x<=11;x++){
let z=121-x*x-y*y
if(z>=0&&sin(phase*T)*x-cos(phase*T)*S(z)<0)dot(sx+x,sy+y,1)}
}else if(night)oval(sx-3,sy-3,9,9,1)}
paint([0x65bffc,0x95d3fa,0xc3e6fa,0xe0f3ff,0xfffbef,0xffffff],[0x607a92,0x7f98ae,0xabc1d4,0xc6d4e3,0xeaf1f4,0xffffff])
if(o.clouds&&w!==4){seed=871+w*47+h*13
for(let i=0;i<(w==0?1:w==6?(condition==='cloudy'?21:38):rain||snow?25:14);i++){
let x=(rand(256)+(wind?256-F(t*256):R((i%2?7:4)*sin(u+i))))%256,y=76+rand(58),a=(w==6&&condition!=='cloudy'?28:12)+rand(20),b=3+rand(10)
for(let j=-a;j<a;j++){
let X=(x+j+256)%256,k=F(b*(1-A(j/a))*(1+.27*sin(j*.46)+.15*sin(j*1.2)))
for(let l=0;l<=k;l++){let Y=y-l;if(Y<62||daylight>.3&&w===0&&(X-sx)**2+(Y-sy)**2<410||night&&[0,1,5].includes(w)&&Math.hypot(X-sx,Y-sy)<13)continue
if(d(X,Y)<.2&&l<k*.8)continue
grad(X,Y,rain||snow||w==6?1.1+l/b+(flash?1:0):night?1+l/b:3.1+l/b*1.8)}
}}
}
if(flash){let x=138;for(let y=66;y<155;y+=4){let X=x+rand(9)-6;line(x,y,X,y+4,5);if(y==97)line(x,y,x+21,y+25,4);x=X}}
paint([0x315883,0x5897c6,0x88c6e7,0xc7ebf5,0xffefd9,0xffffff],[0x445974,0x698ca3,0x9bb6c9,0xc9d5dd,0xeaf4f7,0xffffff])
// Fog spreads in layers. The skyline is farther away than the river bank.
const mist=w===4||w===11
const daylightFog=night?0:0.32+daylight*.68
const fogColor=mix(0x93adc0,0xeaf3f6,daylightFog)
function veil(x,y,strength){
 const i=y*256+x,opacity=Math.min(.96,strength*Math.max(0,Math.min(1,(y-75)/23))*(w===11?.33:1))
 buf[i]=mix(buf[i],fogColor,opacity)
}
if(w===4){
 const top=mix(0x1c304a,0x9eb7c9,daylightFog),horizon=mix(0x7892a7,0xe4eef2,daylightFog)
 for(let y=16;y<183;y++){
   const tint=mix(top,horizon,Math.min(1,(y-16)/126))
   buf.fill(tint,256*y,256*(y+1))
 }
}
seed=45
for(let x=0;x<256;){let a=3+rand(10),y=138+rand(26);rect(x,y,a,180-y,2);for(let i=0;i<10;i++)dot(x+rand(a),y+rand(20),3);x+=a}
// Evolution Tower and the tapered glass towers of Moscow City.
for(const [x,y,a] of [[16,121,9],[33,96,11],[46,106,8]]){
 for(let i=0;i<a;i++){
  let top=y+F((a-i)*.68)
  line(x+i,top,x+i,165,i<a*.57?2:1)
  for(let j=top;j<160;j++)if(j%4===0)dot(x+i,j,night&&rand(6)===0?4:3)
 }
 line(x,y+F(a*.68),x,161,3)
}
for(let j=0;j<48;j++){
 let left=R(24+3*sin(j*.095)),width=R(9+3*cos(j*.12))
 rect(left,112+j,width,1,1)
 rect(left,112+j,R(width*(.52+.3*cos(j*.1))),1,2)
 dot(left,112+j,3);dot(left+width-1,112+j,3)
 if(!(j%4))rect(left,112+j,width,1,3)
}
// Ostankino: height 101px, narrow antenna, enclosed pod and flared concrete foot.
{
 const x=63, saved=pal
 const concrete=[0x394659,0x59677a,0x93a0aa,0xe1e5e5,0xf8f0db,0xef362a]
 const lit=[0x161930,0x373856,0x665fa1,0xb7beff,0xffdc94,0xff352e]
 pal=concrete.map((v,i)=>mix(lit[i],v,night?0:.55+.45*daylight))
 // Axial spire and narrow aerial collars
 line(x,53,x,84,0)
 for(let y of [58,63,68,74,80]){
   rect(x-1,y,3,1,0);dot(x-1,y,2)
 }
 for(let y=74;y<85;y++){dot(x-1,y,2);dot(x,y,0)}
 rect(x-1,80,3,6,1);line(x-1,80,x-1,85,3)
 // Tapered shaft with two groups of radio platforms
 for(let y=90;y<144;y++){
   let r=y<123?1:2
   rect(x-r,y,r*2+1,1,1)
   rect(x-r,y,r,1,night?2:3)
   dot(x,y,2);dot(x+r,y,0)
 }
 for(let y of [101,103,105,107,115,125,127,129]){
   let r=y===115?2:3
   rect(x-r,y,2*r+1,1,1)
   rect(x-r,y,r+1,1,night?3:2)
 }
 rect(x-2,106,5,2,2);rect(x-2,107,5,1,night?4:0)
 // Restaurant and observation gallery
 for(let [j,row] of [' 310 ',' 310 ','23110','22110','21000','33332','00000','34443','21110',' 310 '].entries()){
   for(let k=0;k<5;k++)if(row[k]!==' ')dot(x+k-2,83+j,+row[k])
 }
 rect(x-3,88,7,1,night?4:3);rect(x-3,89,7,1,0)
 // Bell-shaped lower section, ribs and visible arch openings
 for(let y=137;y<=153;y++){
   let r=2+R(5*((y-137)/16)**1.65)
   rect(x-r,y,2*r+1,1,1);rect(x-r,y,r,1,2)
   dot(x-r,y,3);dot(x+r,y,0)
   if(y>146)for(let k of [-1,1]){
     let a=x+k*(2+F((y-147)/3))
     rect(a-1,y,2,1,0);dot(a-2,y,3)
   }
 }
 line(x-1,139,x-1,153,3)
 for(let y of [53,74,86,104,126])dot(x+(y===86?2:0),y,sin(u*2)>.32?5:1)
 pal=saved
}
// Main building of Moscow State University with stepped wings and spire.
paint([0x627994,0x91a3b6,0xc6c6c5,0xf6e8ce,0xeeb45d,0xfff7df],[0x53677c,0x8494ab,0xacbdcc,0xdce2e4,0xe0b970,0xf7f5e3])
function universityBlock(x,y,r){
 rect(x-r,y,r*2+1,161-y,1)
 rect(x-r,y,r+2,161-y,2)
 for(let i=-r+1;i<r;i+=3){
  line(x+i,y+1,x+i,157,3)
  for(let j=y+3;j<156;j+=4)rect(x+i+1,j,1,2,night&&rand(6)==0?4:0)
 }
 rect(x-r-1,y,2*r+3,1,3);rect(x-r,y+2,r*2+1,1,0)
}
for(let k of [-1,1]){
 let x=134+k*17
 universityBlock(x,121,6);universityBlock(x,110,3)
 line(x,101,x,109,1);dot(x,101,4)
 oval(x,115,2,2,0);dot(x,115,4)
}
universityBlock(134,125,11);universityBlock(134,110,8)
universityBlock(134,103,5);universityBlock(134,98,3)
rect(133,91,3,7,1);line(134,81,134,98,night?4:0)
line(132,82,136,82,4);line(134,80,134,84,4)
for(let k of [-1,1])line(134+2*k,84,134,82,4)
const brick=[0x663c43,0xba4942,0xee7150,0xffad78,0xffedbd,0xffffea]
const coolBrick=[0x4e414c,0x984948,0xc2695d,0xe09779,0xf6d8b4,0xfff7e6]
if(mist)for(let x=0;x<256;x++){
 const crest=115+5*sin(x*.042+u)+3*cos(x*.12+u)
 for(let y=75;y<=179;y++)veil(x,y,.36+.44*Math.min(1,Math.max(0,(y-crest+20)/48)))
}
function masonry(){paint(brick,coolBrick)}
masonry()
function star(x,y){line(x-3,y-1,x+3,y-1,4);line(x,y-3,x,y+1,4);line(x-2,y+2,x+2,y-1,4);line(x+2,y+2,x-2,y-1,4);dot(x,y,5)}
function spire(x,y,a,b){const prev=pal;if(b>10)paint([0x194f55,0x227974,0x42aa89,0x86d7bc,0xffdb86,0xffffef]);for(let j=0;j<b;j++){let r=F(a*j/b);rect(x-r,y+j,r*2+1,1,0);rect(x-r,y+j,r,1,2);dot(x-r,y+j,4);if(j%7==0)rect(x-r,y+j,r*2+1,1,1)}pal=prev}
// White limestone trim, glazed roofs and illuminated ruby stars.
function ruby(x,y){
 const prev=pal
 pal=[0xb81429,0xf0293c,0xff8472,0xffdf88]
 for(const [i,row] of ['...1...','...1...','2111112','.21110.','..111..','.10.00.','.0...0.'].entries())
 for(let j=0;j<7;j++)if(row[j]!=='.')dot(x+j-3,y+i-3,+row[j])
 dot(x,y,2);pal=prev
}
function tent(x,y,r,h){
 const prev=pal
 paint([0x123d43,0x186259,0x319278,0x85c693,0xffe7ae,0xfff6da])
 for(let j=0;j<h;j++){
  const a=F(r*(j+1)/h)
  rect(x-a,y+j,2*a+1,1,0)
  rect(x-a,y+j,a+1,1,2)
  if(j%4===3)rect(x-a,y+j,a*2+1,1,1)
  if(a>1){dot(x-a,y+j,3);dot(x+F(a*.55),y+j,2)}
 }
 line(x,y,x,y+h-1,3);rect(x-r,y+h-1,r*2+1,1,4)
 pal=prev
}
function lancet(x,y,h){
 rect(x-1,y+1,3,h,0);dot(x,y,0)
 line(x-2,y+1,x-2,y+h,4);dot(x-1,y,4);dot(x,y-1,4);dot(x+1,y,4)
 if(night)line(x,y+2,x,y+h-1,4)
}
function pinnacle(x,y){
 rect(x-1,y+5,3,7,4);line(x,y+6,x,y+10,1)
 line(x,y,x,y+5,4);rect(x-1,y+3,3,3,4);dot(x,y-1,5)
}
function tower(x){
 rect(x-13,119,27,57,1);rect(x-12,119,20,57,2)
 for(let k of [-12,11])rect(x+k,118,2,42,4)
 for(let k of [-10,-6,6,10])lancet(x+k,147,6)
 oval(x,156,5,7,4);rect(x-5,156,11,14,4)
 oval(x,156,4,6,0);rect(x-4,156,9,14,0)
 rect(x-2,146,5,2,0);dot(x,146,4)
 rect(x-14,143,29,2,4);rect(x-14,145,29,1,0)
 for(let k=-12;k<=12;k+=4)rect(x+k,142,2,1,4)
 rect(x-10,104,21,16,2)
 for(let k=-6;k<=6;k+=6)lancet(x+k,107,8)
 for(let k of [-11,11])pinnacle(x+k,106)
 rect(x-13,117,27,2,4);rect(x-14,120,29,1,4)
 tent(x,76,10,29)
 for(let k of [-8,8])pinnacle(x+k,93)
 for(let k of [-4,0,4]){rect(x+k-1,100,3,4,4);dot(x+k,99,4);line(x+k,101,x+k,103,0)}
 rect(x-2,74,5,2,4);line(x,70,x,74,4);ruby(x,68)
 const prev=pal
 pal=[0x121d2a,0x55332a,0x66543a,0xc68c37,0xffcc59,0xfff2aa]
 const cy=131
 for(let i=0;i<4;i++)oval(x,cy,11-i,11-i,[1,4,3,0][i])
 for(let j=0;j<12;j++)line(R(x+7*sin(j*T/12)),R(cy-7*cos(j*T/12)),R(x+8*sin(j*T/12)),R(cy-8*cos(j*T/12)),4)
 line(x,cy,R(x+6*sin(minute*T/60)),R(cy-6*cos(minute*T/60)),5)
 line(x,cy,R(x+4*sin(clock*T/12)),R(cy-4*cos(clock*T/12)),4)
 dot(x,cy,5);pal=prev
}
tower(88)
for(let x=0;x<256;x+=6){if(x>=78&&x<=96)continue
 rect(x,158,6,19,1);rect(x,154,5,5,2)
 rect(x,153,2,2,2);rect(x+3,153,2,2,2)
 // Snow rests on the two tips of each merlon, behind the towers.
 if(snow||winter){
   const cap=mix(night?0x9baacc:0xd3dfec,0xf6fcff,daylight)
   for(const dx of [0,1,3,4])buf[152*256+x+dx]=cap
 }
 rect(x,159,6,1,4);rect(x,161,6,1,0)
 rect(x+1,165,4,12,0);rect(x+2,164,2,10,0)
}
// Water Tower: cylindrical drums, narrow openings and a broad stepped cornice.
function drum(x,y,r,h){
 rect(x-r,y,r*2+1,h,1);rect(x-r+2,y,r+1,h,2)
 rect(x-r-1,y,r*2+3,1,4);rect(x-r,y+2,r*2+1,1,0)
 for(let j=1-r;j<r;j+=4)rect(x+j,y+4,2,4,0)
}
drum(40,143,10,25);drum(40,132,7,11)
for(let i=-10;i<=10;i+=4)rect(39+i,140,3,3,4)
tent(40,115,8,17);line(40,111,40,115,4);ruby(40,109)
// Gothic white pinnacles of Nikolskaya Tower.
rect(107,144,19,24,1);rect(108,145,12,23,2)
for(let x of [110,116,122])lancet(x,148,8)
rect(106,144,21,1,4);rect(110,134,13,10,4)
for(let x of [113,119])lancet(x,136,6)
tent(116,114,6,20)
for(let x of [108,124])pinnacle(x,132)
for(let x of [111,121])pinnacle(x,123)
line(116,110,116,114,4);ruby(116,108)
rect(221,142,15,25,2)
for(let j=222;j<236;j+=4)lancet(j,146,5)
tent(228,122,8,20);line(228,119,228,123,4)

function dome(x,y,r,type){
rect(x-r+1,y,2*r-1,178-y,1)
for(let i=1-r;i<r;i+=4){rect(x+i,y,2,174-y,3);rect(x+i,y+6,2,6,0);dot(x+i,y+7,5)}
const prev=pal
const roof=x===176?0xe29916:x===197||x===140?0x148779:x===155?0xd73535:0x3394cf
paint([mix(roof,0x252940,.42),roof,mix(roof,0xffffff,.3),0xffdf94,x===176?0xffdb4c:0xfff8ce,0xffffff])
for(let j=-2*r;j<=1;j++){let a=R(r*sin(PI*Math.pow((j+2*r)/(2*r+2),1.65))**.75)
for(let i=-a;i<=a;i++)dot(x+i,y+j,i==a?0:i==-a?5:((type?i+F(j*.7):A(i)+j)%5+5)%5<2?i>2?2:4:i>1?0:1)}
rect(x-r,y+1,2*r+1,2,0);rect(x-r,y+2,2*r,1,4)
line(x,y-2*r-6,x,y-2*r,4);line(x-2,y-2*r-4,x+2,y-2*r-4,5);pal=prev}
rect(164,133,25,41,1);spire(176,96,14,40);dome(176,103,4,0)
for(let j=0;j<4;j++)for(let i=-j;i<=j;i++){let x=176+i*3,y=116+j*5;line(x-2,y,x,y-3,4);line(x,y-3,x+2,y,4)}
dome(155,138,10,1);dome(197,135,9,0);dome(176,151,11,0);dome(140,155,7,0);dome(211,154,7,1)
for(let i=0;i<6;i++){let x=139+i*14;oval(x,168,7,8,3);oval(x,169,6,7,0);rect(x-6,169,13,8,0);rect(x-2,166,4,8,4);line(x,166,x,175,1)}
if(mist)for(let x=0;x<256;x++){
 const near=149+8*sin(x*.033-u)+2*sin(x*.093+u)
 const high=122+6*cos(x*.045+u)
 for(let y=75;y<181;y++){
   let a=(y-near)/16,b=(y-high)/12
   veil(x,y,.10+.22*(y-75)/106+.40/(1+a*a)+.15/(1+b*b))
 }
}
let leaf=season===3?[0xbe5e29,0xed902d,0xffc843,0xffe694]:winter?[0x7092b2,0xb4d8eb,0xeaf7ff,0xffffff]:season===1?[0x57934b,0x96ce62,0xd4e67b,0xffcbda]:[0x28784d,0x52ae48,0x95d744,0xcdeb68]
paint([...leaf,0xffefb7,0xffffff])
seed=151
for(let i=0;i<80;i++){let x=rand(256),y=171-rand(7);if(x>133&&x<219)continue;oval(x,y,5,5,1);oval(x,y+2,5,5,0);if(daylight){oval(x-1,y-2,4,4,1);oval(x-2,y-4,3,2,2)}dot(x-3,y-3,3)}
paint([0x676776,0x455671,0xd65939,0xf6dbb7,0xc2a58e,0xfffaf1])
// Two independent streams. Slot spacing stays greater than the longest vehicle.
rect(0,167,256,13,0)
rect(0,167,256,1,3);rect(0,178,256,1,4)
for(let x=6;x<256;x+=22){
 line(x,161,x,167,1);oval(x,161,1,1,night?4:1);dot(x,161,5)
 rect(x,172,6,1,3)
}
if(o.cars){
 traffic=traffic%1; const before=pal
 const peak=(h>=7&&h<=10)||(h>=16&&h<=19),quiet=h<6||h>=23
 const color=[0x101d32,0x375776,0xa9deef,0xf9f5e8,0xffc526,0x0989df,0xd13940,0x83a2b2,0x2bba94,0xff583f,0xffffbf,0x93efff]
 pal=color.map((v,i)=>i>=9?v:mix(v,0x131d40,night?.38:.07*haze))
 function vehicle(x,y,dir,kind){
   const bus=kind===5,van=kind===7||kind===9,taxi=kind===4
   const length=bus?19:van?14:kind===8?8:10
   const coat=kind===9?3:kind
   function bar(a,b,width,height,c){rect(x+dir*a-(dir<0?width-1:0),y-b,width,height,c)}
   bar(0,0,length,1,0)
   bar(0,2,length,2,coat)
   if(bus){
     bar(0,5,length,4,5);bar(1,6,17,1,3)
     bar(1,5,17,2,night?10:1)
     for(let j of [4,8,12,15])bar(j,5,1,2,5)
     bar(14,5,1,5,1);bar(1,3,17,1,11)
   }else if(van){
     bar(0,5,9,4,coat);bar(0,6,9,1,3)
     bar(9,4,3,2,coat);bar(10,3,2,1,1)
     if(kind===9){
       bar(0,2,13,1,6);bar(3,4,3,1,6);bar(4,5,1,3,6)
       bar(7,7,2,1,5)
     }
   }else{
     bar(1,3,length-4,1,1);bar(2,4,length-6,1,coat);bar(4,3,1,1,coat)
     if(taxi){bar(3,5,2,1,10);bar(3,2,1,1,0);bar(5,2,1,1,0)}
   }
   for(let axle of [1,length-3])bar(axle,1,2,2,0)
   bar(0,2,1,1,9);bar(length-1,2,1,1,10)
   if(night){bar(length,1,2,1,10);if(rain)bar(length+2,0,2,1,7)}
 }
 function lane(y,dir,span,types,offset){
   const slot=span/types.length
   for(let i=0;i<types.length;i++){
     if(quiet&&!(dir<0?[1,5,9,13]:[0,4,9,14,18]).includes(i)||!quiet&&!peak&&i%4===3)continue
     const drift=3*sin(T*traffic+i*1.6)
     const x=R((i*slot+offset+span+dir*span*traffic+drift+32)%span)-32
     if(x>=-5&&x<262)vehicle(x,y,dir,types[i])
   }
 }
 lane(171,-1,512,[4,3,5,6,1,7,4,8,3,6,5,1,7,4,3,8],17)
 lane(177,1,672,[6,4,1,3,5,8,7,6,9,3,4,1,8,5,6,4,7,3,1,4,8],9)
 pal=before
}

// Raised granite quay. The two traffic lanes end above the pavement.
const waterline=193
{
 const stone=[0x364457,0x716b6c,0x9e8e82,0xc5afa0,0xead3b7,0xfff5dd]
 const shade=[0x10192f,0x272943,0x3b4059,0x68617a,0xb39284,0xffcf86]
 const sunlit=night?0:.25+.75*daylight
 pal=stone.map((c,i)=>mix(shade[i],mix(c,0x879ab2,haze*.42),sunlit))
 rect(0,178,256,1,4)
 rect(0,179,256,3,3)
 for(let x=0;x<256;x+=9)line(x,179,x-1,181,2)
 // Cast iron rail sits on the river side of the pavement.
 rect(0,179,256,1,0)
 for(let x=1;x<256;x+=4)rect(x,179,1,3,0)
 for(let x=3;x<256;x+=16){
   rect(x-1,178,3,4,1);rect(x-1,178,3,1,4);line(x-1,179,x-1,181,3)
 }
 rect(0,182,256,1,season===4||snow?5:4)
 rect(0,183,256,1,1)
 // Staggered courses and darker wet blocks at the foot.
 for(let row=0;row<3;row++){
   const y=184+row*3
   for(let x=-14+7*(row%2);x<256;x+=14){
     rect(x,y,14,3,row===2?1:2)
     rect(x,y,13,1,row===2?2:3)
     rect(x+13,y,1,3,row===2?0:1)
     dot(x+((x+29)*7+row*5)%12,y+1,row===2?0:1)
   }
 }
 for(let x=11;x<256;x+=48){
   rect(x-1,186,3,2,0);rect(x-2,185,5,1,3)
   rect(x,188,1,4,1)
 }
 rect(0,192,256,1,0)
}
paint(winter?[0x659cc3,0x8dc6e6,0xb2ddf5,0xecf7ff,0xfff6df,0xffffff]:[0x2498ce,0x49c2e4,0x78d8eb,0xc0f6ff,0xfff9ca,0xffffff],[0x437493,0x6997b0,0x9cc0ce,0xd1e9ee,0xfff0d8,0xffffff])
if(!o.reflections)rect(0,waterline,256,240-waterline,1);else for(let y=waterline;y<240;y++){
let j=y-waterline+1
for(let x=0;x<256;x++){let X=(256+x+R((1+j*.09)*(sin(j*2.7+u+x*.04)+sin(j*5-u*2+x*.09))))%256
buf[x+y*256]=mix(buf[X+(waterline-1-F(j*1.85))*256],pal[1],daylight*.63)
if(sin(j*4+x*.083+u)+cos(j*7-x*.17-u*2)<.55)grad(x,y,.28+j/62)
if(A(X-sx)<8+5*sin(j*2+u)&&!rain&&!snow&&w!=6&&w!=4&&sin(j*4+x*.4+u)>.52)dot(x,y,4)
if(!daylight&&X%22<2&&sin(j*2+u)>.4)dot(x,y,4)}}
for(let x=0;x<256;x++){const depth=2+R(sin(.18*x+u)+.6*cos(.49*x-u));for(let j=0;j<depth;j++){let i=x+(waterline+j)*256;buf[i]=mix(buf[i],0x071934,.52-j*.10)}}
seed=541
for(let i=0;i<100;i++){let x=rand(256),y=waterline+rand(35);rect(x,y,rand(8)+1,1,sin(i+u*2)>.4?3:1)}
paint([0x254461,0x46617b,0x728da2,0xeedab9,0xc6e4ef,0xe9faff])
if(mist)for(let x=0;x<256;x++){
 const bank=177+3*sin(x*.042+u)+2*cos(x*.091-u)
 const ripple=202+3*cos(x*.04-u)
 for(let y=155;y<223;y++){
   const a=(y-bank)/9,b=(y-ripple)/6
   veil(x,y,Math.min(1,(y-155)/10)*(.52/(1+a*a)+.22/(1+b*b)+.12*Math.min(1,(y-155)/15)))
 }
}
if(o.birds&&[0,1].includes(w)&&!night)for(let i=0;i<5;i++){let x=(F(t*256)+i*9)%256,y=78+R(6*sin(u+i*.6))+i%2*5,a=R(sin(u*5+i)*2);line(x-3,y+a,x,y+1,0);line(x,y+1,x+3,y+a,0)}
rect(0,229,256,12,0);rect(0,228,256,1,3)
for(let x=0;x<256;x+=6)rect(x,221,1,8,0)
rect(0,220,256,2,0);rect(0,220,256,1,2)
for(let x of [34,222]){rect(x-1,190,3,42,0);rect(x-3,225,7,7,0);rect(x-4,188,9,10,0);rect(x-3,189,7,7,4);rect(x-2,190,5,5,5);line(x,188,x,197,1);spire(x,182,6,7);dot(x,181,4)}

pal=base
if(!daylight&&(season==1||season==2||season==3)){
seed=247
for(let i=0;i<85;i++){
let x=rand(256),y=164+rand(8)
if(x>132&&x<220)continue
buf[y*256+x]=mix(pal[1],[0,0xedafbb,0x48a570,0xff872b][season],night?.35:.78)}
if(season==3)for(let i=0;i<24;i++)dot((rand(256)+256-128*t+6*sin(u+i))%256,143+(rand(80)+80*t)%80,4)}
if(festival===1){
 const bulbs=[0xff415d,0xffc33c,0x33efab,0x51baff,0xff78d3,0xffce56]
 for(const post of [81,128,175]){line(post,196,post,220,0);buf[196*256+post]=0xffda83}
 const cord=x=>197+R(11*A(sin((x-34)*PI/47)))
 for(let x=34;x<=222;x++){
   const k=cord(x)*256+x
   buf[k]=0x192238
   buf[k+256]=mix(buf[k+256],0x101833,.48)
 }
 for(let i=0;i<32;i++){
   const x=35+i*6,y=cord(x)+3,k=y*256+x
   const c=bulbs[i%6],pulse=.78+.22*cos(u+1.7*i)
   for(let j=-4;j<=4;j++)for(let a=-4;a<=4;a++){
     const d=a*a+j*j,b=k+j*256+a
     if(d<18)buf[b]=mix(buf[b],c,(1-d/18)**2*pulse*(night?.68:.4))
   }
   buf[k-512]=0x18202d
   for(const off of [-256,-1,0,1,255,256,257,512])buf[k+off]=mix(0x361937,c,pulse)
   buf[k]=mix(c,0xffffff,.8*pulse)
 }
}
if(festival==2&&night){
for(let j=0;j<3;j++){let f=(t*2+j/3)%1
for(let i=0;i<16;i++){let r=18*S(f)
if(f<.82)dot(55+72*j+cos(i*T/16)*r,87+sin(i*T/16)*r+8*f*f,f<.38?5:4)}}}
paint([0x294967,0x67809c,0x8ebcdc,0xc7e0e8,0xeaf6fc,0xffffff])
if(snow||season==4){
for(let x=0;x<256;x++){dot(x,228,5);if(x%7<4)dot(x,227,4);dot(x,220,4)}
for(let x of [34,222])line(x-5,188,x+5,188,5)}
if(wind){
seed=912
for(let i=0;i<23;i++){let X=(rand(256)+512-F(t*512))%256,Y=69+rand(143)+R(5*sin(2*u+i))
let len=6+rand(22);for(let j=0;j<len;j++)dot(X+j,Y+R(1.4*sin(j*.19+i+u)),j<3?5:3)
if(w==5){rect(X,Y,3,2,4);dot(X-1,Y+1,1)}}
}
if(o.precipitation&&(rain||sleet)&&!dryStorm&&!hail){
seed=417
for(let i=0;i<(w==11?9:32);i++){let x=rand(256),y=waterline+2+rand(23),a=(t*4+rand(99)/100)%1
if(a<.75){line(x-1-F(a*7),y,x+1+F(a*7),y,a<.32?5:3);dot(x,y-1,3)}}}
seed=689+h*33

const count=({'light-snow':74,snowfall:460,'heavy-rain':330,showers:510})[condition]??(w==10?385:w==3||w==8?460:w==11?92:220)
if(o.precipitation&&hail){
 for(let i=0;i<160;i++){
  let x=(rand(256)+256-t*256)%256,y=(rand(256)+t*1024)%256
  if(y<64||y>222)continue
  rect(x,y,2,2,5);dot(x+1,y+1,2)
 }
 for(let i=0;i<34;i++){
  let f=(t*7+i*.37)%1
  dot(rand(224)+16+f*4,177-5*sin(PI*f),5)
 }
}
if(o.precipitation&&!hail&&!dryStorm&&(snow||rain))for(let i=0;i<count;i++){
let k=1+rand(3),x=(rand(256)+512-(wind?512:rain?256:0)*t+(!rain?6*sin(u*(k+1)+i):0))%256,y=(rand(256)+t*256*(rain?w==11?2:k*2:k))%256
if(y<65||y>222)continue
if(rain||sleet&&i%2===0)line(x,y,x-(w==10?9:w==11?1:2),y+(w==11?3:w==10?5:condition==='showers'?k*4:k*3),k==3?5:3)
else {dot(x,y,5);if(k==3)dot(x+1,y,4);if(condition==='snowfall'&&k===3)dot(x,y+1,5)}}
return buf}
const nums=['3e6363636363633e','0c1c3c0c0c0c0c3f','3e6303030e38607f','3e63031e0363633e','060e1e36667f0606','7f60607e0303633e','1e30607e6363633e','7f6303060c181818','3e63633e6363633e','3e6363633f03063c','0000003e00000000','1c22221c00000000']

// Original 5x7 alphabet. Each pair encodes one row of pixels.
const glyphs={
 А:'0e11111f111111',Б:'1f10101e11111e',В:'1e11111e11111e',Г:'1f101010101010',Д:'060a0a0a0a1f11',Е:'1f10101e10101f',Ё:'0a001f101e101f',Ж:'1515150e151515',З:'1e01010e01011e',И:'11111315191111',Й:'0a041113151911',К:'11121418141211',Л:'0f090909090911',М:'111b1515111111',Н:'1111111f111111',О:'0e11111111110e',П:'1f111111111111',Р:'1e11111e101010',С:'0f10101010100f',Т:'1f040404040404',У:'1111110f01010e',Ф:'040e1515150e04',Х:'11110a040a1111',Ц:'12121212121f01',Ч:'1111110f010101',Ш:'1515151515151f',Щ:'15151515151f01',Ъ:'1818080e09090e',Ы:'1111111d15151d',Ь:'1010101e11111e',Э:'1e01010f01011e',Ю:'1215151d151512',Я:'0f11110f050911',
 0:'0e11111111110e',1:'040c040404040e',2:'0e11010204081f',3:'1e01010e01011e',4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204080808',8:'0e11110e11110e',9:'0e11110f01010e',
 ':':'00040000040000','·':'00000004000000','%':'18190204081303','/':'01010204081010','°':'06090600000000','-':'0000000e000000','.':'00000000000404',',':'00000000000408',' ':'00000000000000','+':'0004041f040400'
}
function pixelText(el,text,on){
 const key=String(on)+text
 if(el._pixel===key)return
 el._pixel=key;el.removeAttribute?.('data-bitmap');el.textContent=text
 if(!el.style)return
 if(!on||!text||!document.createElementNS)return
 const letters=Array.from(text.toUpperCase())
 if(letters.some(ch=>!Object.prototype.hasOwnProperty.call(glyphs,ch)))return
 let width=0,path=''
 for(const ch of letters){
   const bits=glyphs[ch],narrow=':·.,'.includes(ch)
   for(let y=0;y<7;y++){
     let row=parseInt(bits.slice(2*y,2*y+2),16)
     for(let x=0;x<5;x++)if(row&(16>>x))path+='M'+(width+x-(narrow?1:0))+' '+y+'h1v1h-1z'
   }
   width+=narrow?3:ch===' '?4:6
 }
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const ink=document.createElementNS(svg.namespaceURI,'path')
 svg.setAttribute('viewBox','0 0 '+width+' 7')
 svg.setAttribute('aria-hidden','true')
 svg.setAttribute('preserveAspectRatio','none')
 ink.setAttribute('d',path);ink.setAttribute('fill','currentColor')
 svg.append(ink);el.append(svg)
 el.style.setProperty('--length',String(width/7))
 el.setAttribute('data-bitmap','yes')
}
function weatherIcon(canvas,row){
 const g=canvas.getContext('2d')
 function p(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 const k=row.scene[8],w=row.scene[1],light='#ffdc85',ice='#9edcfe'
 if(w===0||w===1){
   const n=row.scene[4],x=w===1?7:11,y=w===1?6:8
   for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++)if(a*a+b*b<25&&(!n||(a-2)**2+(b+2)**2>15))p(x+a,y+b,1,1,n?ice:light)
   if(!n)for(let i=0;i<8;i++)p(x+R(7*cos(i*T/8)),y+R(7*sin(i*T/8)),1,1,light)
   if(w===0)return
 }
 if(w===4||w===5){for(let j=0;j<3;j++)p(3+j%2*4,5+4*j,14,2,ice);return}
 for(let [x,y,a,b] of [[3,7,18,4],[5,5,14,5],[9,2,7,6],[7,4,10,4]])p(x,y,a,b,'#dbe6f6')
 p(5,10,14,2,'#97b5da')
 if([2,3,7,8,10,11].includes(w)||w===9&&!['lightning','thunderstorm'].includes(k)){
   for(let i of [6,12,18]){
     if(k.includes('hail'))p(i,14,2,2,'white')
     else if([2,3].includes(w)){p(i-1,15,3,1,ice);p(i,14,1,3,ice)}
     else{p(i,13,1,2,ice);p(i-1,15,1,2,ice)}
   }
 }
 if(w===9){p(12,9,3,3,light);p(10,12,5,2,light);p(10,14,2,3,light)}
}
function event(el,type,detail){el.dispatchEvent(new CustomEvent(type,{detail,bubbles:true,composed:true}))}
const markup=`<style>
:host{display:block}ha-card{display:block;background:transparent!important;border:none!important;box-shadow:none!important;padding:0;overflow:hidden;border-radius:var(--ha-card-border-radius,16px)}
button{cursor:pointer;font:inherit;color:inherit;border:0;background:none;touch-action:pan-y}
#panel{width:100%;position:relative;display:block;padding:0;overflow:hidden;color:#fff4d5;text-align:left;font-family:system-ui,sans-serif;text-shadow:0 calc(.3 * var(--u,3.5px)) calc(.65 * var(--u,3.5px)) #15122c99}
canvas{width:100%;display:block;image-rendering:pixelated}
#header{position:absolute;inset:4.7% 5.7% auto;display:flex;justify-content:space-between;align-items:start;gap:1%}
#place{min-width:0;flex:1}#city{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:calc(5.6 * var(--u,3.5px));line-height:1.2;font-weight:550}
#condition{font-size:calc(3.5 * var(--u,3.5px));line-height:1.28;display:block;margin-top:calc(.6 * var(--u,3.5px))}
#degrees{image-rendering:pixelated;width:auto;height:calc(11.8 * var(--u,3.5px));max-width:44%;filter:drop-shadow(calc(.7 * var(--u,3.5px)) calc(.7 * var(--u,3.5px)) #1a1533)}
#foot{position:absolute;bottom:0;left:3%;right:3%;display:flex;gap:calc(2.5 * var(--u,3.5px));align-items:center;justify-content:center;height:calc(5 * var(--u,3.5px));font-size:calc(3.35 * var(--u,3.5px));font-weight:550;font-variant-numeric:tabular-nums;white-space:nowrap}
#panel.light #header{color:#082f52;text-shadow:0 calc(.25 * var(--u,3.5px)) calc(.3 * var(--u,3.5px)) #ffffff60}
#panel.light #degrees{filter:drop-shadow(calc(.55 * var(--u,3.5px)) calc(.55 * var(--u,3.5px)) #ffffff99)}
#foot{color:#fff9e9;text-shadow:0 calc(.2 * var(--u,3.5px)) calc(.35 * var(--u,3.5px)) #101d36}
#status{position:absolute;top:21%;left:50%;transform:translateX(-50%);background:#141324e8;color:white;font-size:calc(3.3 * var(--u,3.5px));padding:calc(.7 * var(--u,3.5px)) calc(2 * var(--u,3.5px));border-radius:calc(2 * var(--u,3.5px));white-space:nowrap}
#status:empty,[hidden]{display:none!important}#panel:focus-visible{outline:3px solid var(--primary-color,#99c);outline-offset:-4px}
ha-card{background:#111a30!important;color:#fff3d5}
#panel{border-radius:0;background:#111a30}
#scene{position:absolute;top:0;left:0}
#header{inset:calc(4.5 * var(--u,3.5px)) calc(5.7 * var(--u,3.5px)) auto}
#foot{height:calc(9.7 * var(--u,3.5px));bottom:0;left:0;right:0;background:#10182c;font-size:calc(4 * var(--u,3.5px))}
#status{transform:none;left:auto;top:calc(17.5 * var(--u,3.5px));right:5%;border-radius:calc(1.2 * var(--u,3.5px));padding:calc(1 * var(--u,3.5px)) calc(1.5 * var(--u,3.5px));font-size:calc(3 * var(--u,3.5px));background:#101a30e8}
#drawer{background:#19243e;min-width:0}
#strip{display:flex;overflow-x:auto;scroll-snap-type:x proximity;padding:0 calc(1.5 * var(--u,3.5px));scrollbar-width:thin;scrollbar-color:#40587d transparent}
#strip button{flex:0 0 16.666%;min-width:0;display:flex;align-items:center;flex-direction:column;gap:calc(2 * var(--u,3.5px));padding:calc(3 * var(--u,3.5px)) calc(.2 * var(--u,3.5px));scroll-snap-align:start;touch-action:auto;border-radius:calc(2 * var(--u,3.5px))}
#strip button:hover,#strip button[aria-pressed=true]{background:#2f4261}
#strip canvas{width:calc(9 * var(--u,3.5px))}
#extra,#message{text-align:center;font:500 calc(3.1 * var(--u,3.5px)) system-ui;color:#c6d9eb;padding:calc(1 * var(--u,3.5px)) 0 calc(2 * var(--u,3.5px))}
#extra:empty,#message:empty{display:none}
.hour,.chance{font-size:calc(3 * var(--u,3.5px));color:#c6daee}
.heat{font-size:calc(4 * var(--u,3.5px))}
.chance{color:#8bddff}
[data-bitmap=yes]{font-size:0!important;line-height:0!important;--size:calc(2.4 * var(--u,3.5px));max-width:100%}
[data-bitmap=yes]>svg{display:block;width:calc(var(--size)*var(--length));max-width:100%;height:var(--size);margin:auto}
#city{--size:calc(5.1 * var(--u,3.5px))}#condition{--size:calc(3.1 * var(--u,3.5px));margin-top:calc(1.8 * var(--u,3.5px))}#foot{--size:calc(3.75 * var(--u,3.5px));padding:0 calc(4 * var(--u,3.5px));box-sizing:border-box}
#status{--size:calc(2.2 * var(--u,3.5px))}.heat{--size:calc(3.5 * var(--u,3.5px))}
button{-webkit-appearance:none;appearance:none;margin:0}
#panel{height:calc(104.9 * var(--u,3.5px));aspect-ratio:auto}
#header{top:4.5%;left:5.7%;right:5.7%;align-items:flex-start}
:host{min-width:0;-webkit-text-size-adjust:100%}
</style><ha-card><button id="panel" type="button"><canvas id="scene" width="224" height="224"></canvas>
<span id="header"><span id="place"><span id="city"></span><span id="condition"></span></span><canvas id="degrees" height="8"></canvas></span>
<span id="status"></span><span id="foot"></span></button>
<div id="drawer" role="group" aria-label="Почасовой прогноз"><div id="inner"><div id="message" role="status"></div><div id="strip"></div><div id="extra"></div></div></div></ha-card>`
class Moscow extends HTMLElement{
 static getConfigElement(){return document.createElement(tag+'-editor')}
 static getStubConfig(hass){
   const ids=Object.keys(hass?.states||{}).filter(i=>i.startsWith('weather.'))
   return {entity:ids.find(i=>/yandex|pogoda/.test(i))||ids[0]||'weather.yandex_pogoda'}
 }
 getCardSize(){return Math.ceil((this.clientWidth||350)*(this.c?.show_forecast?1.37:1.05)/50)}
 getGridOptions(){return {columns:12,rows:'auto',min_columns:6}}
 constructor(){
   super()
   const root=this.attachShadow({mode:'open'})
   root.innerHTML=markup
   this.ui=Object.fromEntries([...root.querySelectorAll('[id]')].map(el=>[el.id,el]))
   this.ctx=this.ui.scene.getContext('2d')
   this.img=this.ctx.createImageData(256,256)
   this.pixels=new Uint32Array(this.img.data.buffer)
   this.index=0;this.visible=true;this.frames=[];this.revision=0
   this.resize=()=>{
     const w=this.clientWidth
     if(w>0&&w!==this.widthPx){this.widthPx=w;this.style.setProperty('--u',(w/100)+'px')}
   }
   const b=this.ui.panel
   b.onpointerdown=e=>{this.skip=false;this.touch=[e.clientX,e.clientY,performance.now()];b.setPointerCapture?.(e.pointerId)}
   b.onpointercancel=()=>{this.touch=null}
   b.onpointerup=e=>{
     if(!this.touch)return
     const [x,y,start]=this.touch;this.touch=null
     if(Math.abs(x-e.clientX)>35&&Math.abs(x-e.clientX)>Math.abs(y-e.clientY)){
       this.skip=true;this.step(x>e.clientX?1:-1)
     }else if(performance.now()-start>650){this.skip=true;this.options()}
   }
   b.onclick=e=>{
     if(this.skip&&e.detail){this.skip=false;return}
     if(this.index){this.index=0;this.refresh();return}
     if(this.c)event(this,'hass-more-info',{entityId:this.c.entity})
   }
   b.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();this.step(e.key==='ArrowRight'?1:-1)}}
   b.oncontextmenu=e=>e.preventDefault()
   this.resume=()=>{this.refresh();this.schedule()}
   this.motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 }
 options(){
   if(!this.c)return
   const d=document.createElement('dialog')
   d.style.cssText='border:0;border-radius:18px;padding:22px;background:var(--card-background-color,#202235);color:var(--primary-text-color,#fff)'
   d.innerHTML='<strong>Эффекты до перезагрузки</strong><p></p><button style="padding:10px;border:1px solid;border-radius:8px">Готово</button>'
   for(let [key,name] of Object.entries(effectLabels)){
     const l=document.createElement('label'),i=document.createElement('input')
     l.style.cssText='display:block;padding:6px'
     i.type='checkbox';i.checked=this.c.animations[key];i.onchange=()=>{this.c.animations[key]=i.checked;this.refresh()}
     l.append(i,' '+name);d.querySelector('p').append(l)
   }
   this.shadowRoot.append(d);d.onclose=()=>d.remove();d.querySelector('button').onclick=()=>d.close();d.showModal()
 }
 setConfig(raw){
   this.c=config(raw);this.renderKey=null;this.ui.drawer.hidden=!this.c.show_forecast;this.poll=0;this.index=0;this.frames=[];this.cached=null;this.data=null;this.revision++;this.busy=false
   this.refs=null;this.refresh();this.schedule()
 }
 set hass(hass){
   if(this.h?.connected===false&&hass.connected!==false)this.poll=0
   this.h=hass
   if(!this.c)return
   const refs=['entity','sun_entity','condition_entity','feels_like_entity','updated_entity'].map(k=>hass.states[this.c[k]])
   refs.push(hass.connected)
   if(this.refs&&refs.every((r,i)=>r===this.refs[i]))return
   this.refs=refs;this.refresh()
 }
 connectedCallback(){
   this.resize()
   if(typeof ResizeObserver!=='undefined'){
     this.ro=new ResizeObserver(this.resize);this.ro.observe(this)
   }else window.addEventListener('resize',this.resize)
   this.io=new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;this.resume()})
   this.io.observe(this)
   document.addEventListener('visibilitychange',this.resume)
   this.motion.addEventListener?.('change',this.resume)
   this.minute=setInterval(()=>this.refresh(),5000)
   this.resume()
 }
 disconnectedCallback(){
   clearInterval(this.minute);clearTimeout(this.timer);cancelAnimationFrame(this.raf)
   this.ro?.disconnect();window.removeEventListener('resize',this.resize)
   this.io?.disconnect();document.removeEventListener('visibilitychange',this.resume)
   this.motion.removeEventListener?.('change',this.resume)
 }
 async loadHours(){
   if(!this.c||!this.h||this.busy||this.h.connected===false)return
   const id=this.c.entity,rev=this.revision,now=this.now?.()??Date.now()
   if(!this.frames.length||now-this.fetched>600000||Date.parse(this.frames[0]?.datetime)<=now){
     this.busy=true
     try{
       let rows=this.h.states[id]?.attributes?.forecast_hourly
       if(!Array.isArray(rows)||!rows.some(r=>Date.parse(r?.datetime)>now)){
         const r=await this.h.callWS({type:'call_service',domain:'weather',service:'get_forecasts',service_data:{type:'hourly'},target:{entity_id:id},return_response:true})
         rows=r.response?.[id]?.forecast
       }
       if(rev!==this.revision)return
       this.frames=Array.from(new Map((rows||[]).filter(f=>Date.parse(f?.datetime)>now&&(classify(f.condition,null,0,this.c)!=null||num(f.temperature)!=null||num(f.precipitation_probability)!=null)).map(f=>[Date.parse(f.datetime),f])).values()).sort((a,b)=>Date.parse(a.datetime)-Date.parse(b.datetime)).slice(0,24)
       this.fetched=now
     }catch{if(rev!==this.revision)return;this.frames=this.frames.filter(f=>Date.parse(f.datetime)>now)}
     finally{if(rev===this.revision)this.busy=false}
   }
 }
 async step(n){
   if(n>0){if(this.busy)await this.pendingHours;else await this.loadHours()}
   if(n>0&&!this.frames.length){this.ui.status.textContent='Нет прогноза';this.ui.status.removeAttribute?.('data-bitmap');this.ui.status._pixel=null;return}
   this.selectHour(this.index+n)
 }
 selectHour(i){
   this.index=Math.max(0,Math.min(this.frames.length,i))
   this.until=(this.now?.()??Date.now())+30000
   this.refresh()
 }
 syncHours(){
   if(!this.c.show_forecast)return
   const now=Date.now()
   if(this.active()&&!this.busy&&this.h.connected!==false&&now-this.poll>=60000){
     this.poll=now
     this.pendingHours=this.loadHours().then(()=>{if(this.isConnected)this.renderHours()})
   }
   this.renderHours()
 }
 renderHours(){
   if(!this.c?.show_forecast||!this.h)return
   const ui=this.ui,now=this.now?.()??Date.now()
   const rows=this.frames.map(f=>model(this.c,this.h.states,now,f))
   const key=JSON.stringify([rows.map(r=>[r.time,r.text,r.temp,r.probability]),this.index,this.busy,this.h.connected,this.c.pixel_font,this.c.show_temperature,this.c.show_condition,this.data?.gust,this.data?.uv,rows.map(r=>[r.gust,r.uv])])
   if(this.renderKey===key){ui.message.textContent=this.lastMessage;return}
   this.renderKey=key
   this.lastMessage=rows.length?'':this.h.connected===false?'Нет связи':this.busy?'Загрузка прогноза…':'Нет почасовых данных'
   ui.message.textContent=this.lastMessage
   const pos=ui.strip.scrollLeft
   ui.strip.replaceChildren()
   for(let [i,row] of rows.entries()){
     const b=document.createElement('button')
     b.type='button';b.setAttribute('aria-pressed',String(i+1===this.index))
     const values=[row.time]
     if(this.c.show_condition&&row.w!=null)values.push(row.text)
     if(this.c.show_temperature&&row.temp!=null)values.push(row.temp+'°')
     if(row.probability!=null)values.push(row.probability+'%')
     b.setAttribute('aria-label',values.join(' · '))
     const item=(name,text)=>{
       const line=document.createElement('span');line.className=name
       pixelText(line,text,this.c.pixel_font);b.append(line)
     }
     item('hour',row.time)
     if(this.c.show_condition&&row.w!=null){
       const icon=document.createElement('canvas')
       icon.width=24;icon.height=18;icon.setAttribute('aria-hidden','true')
       weatherIcon(icon,row);b.append(icon);b.title=row.text
     }
     if(this.c.show_temperature&&row.temp!=null)item('heat',row.temp+'°')
     if(row.probability!=null)item('chance',row.probability+'%')
     b.onclick=()=>this.selectHour(this.index===i+1?0:i+1)
     ui.strip.append(b)
   }
   ui.strip.scrollLeft=pos||0
   const active=ui.strip.children[this.index-1]
   if(active&&active.offsetWidth){
     let left=active.offsetLeft-ui.strip.offsetLeft
     if(left<ui.strip.scrollLeft||left+active.offsetWidth>ui.strip.scrollLeft+ui.strip.clientWidth)ui.strip.scrollLeft=Math.max(0,left-2*active.offsetWidth)
   }
   const forecast=this.frames[this.index-1]
   const selected=forecast?model(this.c,this.h.states,now,forecast):this.data
   const details=[]
   if(rows.some(r=>r.probability!=null))details.push('% осадков')
   if(selected?.uv!=null)details.push('УФ '+selected.uv)
   if(this.c.show_wind&&selected?.gust!=null)details.push('Порывы '+(R(selected.gust*10)/10)+' м/с')
   pixelText(ui.extra,details.join(' · '),this.c.pixel_font)
 }
 refresh(){
   if(!this.c||!this.h||!this.isConnected)return
   const now=this.now?.()??Date.now(),c=this.c
   if(now>=this.until||Date.parse(this.frames[this.index-1]?.datetime)<=now)this.index=0
   if(this.h.connected===false||this.index>this.frames.length)this.index=0
   const f=this.frames[this.index-1]
   let data=model(c,this.h.states,now,f),lost=this.h.connected===false||!data.valid
   if(!f&&!lost)this.cached=data
   if(!f&&lost&&this.cached)data={...this.cached,...moscow(now)}
   const ui=this.ui
   const bad=lost&&!this.cached&&!f
   const status=f?'Прогноз · '+String(data.d).padStart(2,'0')+'.'+String(data.month).padStart(2,'0')+' · '+data.time:bad?'Нет данных':lost?'Нет связи':data.stale?'Устарело':''
   pixelText(ui.status,status,c.pixel_font)
   pixelText(ui.city,c.city,c.pixel_font);pixelText(ui.condition,c.show_condition&&!bad?data.text:'',c.pixel_font)
   const value=!bad&&data.temp!=null?data.temp+'°':'—'
   const daylight=data.w===4?!data.scene[4]&&data.scene[7]>.32:data.scene[7]>.58
   ui.panel.className=daylight?'light':''
   ui.degrees.hidden=!c.show_temperature||bad||data.temp==null
   if(c.show_temperature&&this.value!==value+daylight){this.value=value+daylight;this.digits(value,daylight)}
   const foot=[]
   if(c.show_clock)foot.push(data.time)
   if(!bad&&c.show_feels_like&&data.feels!=null)foot.push('Ощущается '+data.feels+'°')
   if(!bad&&c.show_wind&&data.v!=null)foot.push((R(data.v*10)/10).toLocaleString('ru')+' м/с')
   pixelText(ui.foot,foot.join(' · '),c.pixel_font);ui.foot.hidden=!foot.length;ui.panel.style.height=foot.length?'calc(104.9 * var(--u,3.5px))':'calc(100 * var(--u,3.5px))'
   ui.panel.setAttribute('aria-label',[c.city,ui.condition.textContent,ui.degrees.hidden?'':value,ui.foot.textContent,status].join(' '))
   this.data=data
   this.syncHours()
   if(this.active())this.draw(performance.now())
 }
 digits(value,daylight){
   const canvas=this.ui.degrees
   canvas.width=value.length*8-(value.endsWith('°')?2:1)
   const ctx=canvas.getContext('2d');ctx.fillStyle=daylight?'#082f52':'#fff2d0'
   Array.from(value).forEach((ch,i)=>{
     const n=nums[ch==='°'?11:/[0-9]/.test(ch)?+ch:10]
     for(let y=0;y<8;y++)for(let x=0;x<7;x++)if(parseInt(n.slice(2*y,2*y+2),16)&(64>>x))ctx.fillRect(i*8+x,y,1,1)
   })
 }
 active(){return this.isConnected&&this.c&&(!this.c.performance.pause_when_hidden||this.visible&&!document.hidden)}
 schedule(){
   clearTimeout(this.timer);cancelAnimationFrame(this.raf)
   if(!this.active()||this.motion.matches)return
   const rate=Math.min(30,Math.max(1,num(this.c.performance.fps)||16))
   this.timer=setTimeout(()=>{this.raf=requestAnimationFrame(t=>{if(this.active())this.draw(t);this.schedule()})},Math.max(0,1000/rate-9))
 }
 draw(ms){
   const d=this.data;if(!d)return
   const phase=this.motion.matches?0:(ms%4000)/4000
   const scene=d.scene.slice()
   const target=d.scene[3]
   if(this.target!==target.join()){
     this.from=this.lastPalette||target;this.since=ms;this.target=target.join()
   }
   const ratio=this.motion.matches?1:Math.min(1,Math.max(0,(ms-this.since)/1100))
   scene[3]=this.lastPalette=target.map((color,i)=>mix(this.from[i],color,ratio))
   frame(d.h,phase,scene,this.c.animations,d.m,d.h+d.m/60,d.season,d.holiday,d.phase,this.motion.matches?0:(ms%24000)/24000)
   for(let i=0;i<65536;i++){let c=buf[i];this.pixels[i]=0xff000000|(c&255)<<16|(c&65280)|c>>16}
   this.ctx.putImageData(this.img,-16,-16)
 }
}

const effectLabels={cars:'Машины',birds:'Птицы',clouds:'Облака',reflections:'Отражения',precipitation:'Осадки',lightning:'Вспышки молнии'}
class Editor extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'})}
 setConfig(raw){this.raw=raw;this.render()}
 set hass(value){const first=!this.h;this.h=value;if(first)this.render()}
 render(){
   if(!this.raw||!this.h)return
   const root=this.shadowRoot,c=config(this.raw),ids=Object.keys(this.h.states)
   const focus=root.activeElement?.id
   root.innerHTML=`<style>
   :host{display:block;color:var(--primary-text-color,inherit);font:14px system-ui}
   label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0}
   input,select{font:inherit;min-width:0;max-width:60%;box-sizing:border-box;padding:8px;color:inherit;background:var(--card-background-color,#22283a);border:1px solid var(--divider-color,#707784);border-radius:8px}
   input[type=checkbox]{width:19px;height:19px;accent-color:var(--primary-color,#e5a94b)}
   input[type=number]{width:90px}details{padding:10px 0;border-top:1px solid #8885}summary{font-weight:600;cursor:pointer}
   </style>`
   const group=(title,key)=>{
     const d=document.createElement('details'),s=document.createElement('summary')
     s.textContent=title;d.open=!!this[key];d.ontoggle=()=>{this[key]=d.open}
     d.append(s);root.append(d);return d
   }
   const field=(target,key,title,kind='checkbox',section=null)=>{
     const v=section?c[section][key]:c[key],l=document.createElement('label')
     const select=['sensor','sun','weather'].includes(kind)
     const i=document.createElement(select?'select':'input')
     i.id=key
     if(select){
       if(kind!=='weather')i.add(new Option('Не выбран',''))
       for(const id of new Set([v,...ids.filter(id=>id.startsWith(kind+'.')).sort()]))if(id)i.add(new Option((this.h.states[id]?.attributes?.friendly_name||id)+' · '+id,id))
       i.value=v||''
     }else{
       i.type=kind
       if(kind==='checkbox')i.checked=v
       else {i.value=v;if(kind==='number'){i.min=1;i.max=key==='fps'?30:1440}}
     }
     i.onchange=()=>{
       if(!i.checkValidity())return
       let value=kind==='checkbox'?i.checked:kind==='number'?Number(i.value):i.value
       const next={...this.raw}
       if(section)next[section]={...next[section],[key]:value}
       else if(!value&&select&&kind==='sensor')delete next[key]
       else next[key]=value
       this.raw=next;event(this,'config-changed',{config:next})
     }
     l.append(title,i);target.append(l)
   }
   field(root,'entity','Погода','weather');field(root,'city','Подпись города','text')
   const sensors=group('Датчики Яндекса и солнца','sensors')
   field(sensors,'sun_entity','Солнце','sun')
   field(sensors,'condition_entity','Condition Yandex','sensor')
   field(sensors,'feels_like_entity','Ощущается как','sensor')
   field(sensors,'updated_entity','Время обновления','sensor')
   const labels=group('Показатели и освещение','labels')
   for(const [k,n] of Object.entries({show_forecast:'Почасовой прогноз',pixel_font:'Пиксельный шрифт',show_temperature:'Температура',show_condition:'Описание',show_clock:'Часы',show_feels_like:'Ощущается как',show_wind:'Скорость ветра',dynamic_lighting:'Освещение по солнцу',dynamic_weather:'Учитывать силу ветра',moon_phases:'Фазы Луны',seasons:'Времена года',holidays:'Гирлянды и салют'}))field(labels,k,n)
   const fx=group('Анимация и нагрузка','fx')
   for(const [k,n] of Object.entries(effectLabels))field(fx,k,n,'checkbox','animations')
   field(fx,'fps','Кадров в секунду','number','performance')
   field(fx,'pause_when_hidden','Пауза вне экрана','checkbox','performance')
   const wind=group('Пороги эффектов','wind')
   field(wind,'wind_threshold','Ветер / метель, м/с','number')
   field(wind,'storm_threshold','Шторм с дождём, м/с','number')
   field(wind,'stale_minutes','Устаревшие данные, мин','number')
   if(focus)root.getElementById(focus)?.focus()
 }
}
if(!customElements.get(tag)){
 customElements.define(tag+'-editor',Editor)
 customElements.define(tag,Moscow)
 window.customCards=window.customCards||[]
 window.customCards.push({type:tag,name:'Moscow Pixel Weather',description:'Москва · анимированная погода и прогноз',preview:true})
}
})()
