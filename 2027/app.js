'use strict';
const $=id=>document.getElementById(id), body=document.body, TAU=Math.PI*2;
const {sin,cos,PI,min,max,pow,abs,round,floor,random}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),pick=a=>a[floor(random()*a.length)];
function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
let W,H,dpr,flat,mode='start',station=0,world,beat=0,autoBurst=0,shot=0;
const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const sky=$('sky').getContext('2d'),orb=$('orbit').getContext('2d'),lights=$('glitter').getContext('2d'),town=$('town').getContext('2d'),show=$('show').getContext('2d'),clouds=$('clouds').getContext('2d');
function fit(ctx,w=W,h=H,d=dpr){
 const el=ctx.canvas;el.width=round(w*d);el.height=round(h*d);ctx.setTransform(el.width/w,0,0,el.height/h,0,0)
}
function radial(ctx,x,y,rx,ry,c,a=1){
 ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.globalAlpha*=a;
 let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,c);g.addColorStop(.32,c+'85');g.addColorStop(1,c+'00');
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function star(ctx,x,y,r,c,glow=true){
 if(glow)radial(ctx,x,y,r*2.4,r*2.4,c,.32);
 ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();
 ctx.moveTo(0,-r*1.25);for(let i=0;i<4;i++){ctx.quadraticCurveTo(r*.09,-r*.1,r*.94,0);ctx.rotate(PI/2)}ctx.closePath();ctx.fill();ctx.restore()
}
const palettes=[['#060914','#18254a','#62537b','#2c2954','#070918'],['#140e22','#462943','#c57a82','#572947','#160e26'],['#090f24','#223962','#ed966e','#454465','#07132a'],['#100d1b','#32213c','#95516a','#412434','#100b18']];
let stars=[],rings=[];
function paintSky(){
 const rand=seed(191);stars=[];let warm=mode!='story';
 let g=sky.createLinearGradient(0,0,0,H);
 const colors=warm?['#020305','#050608','#0b0b10','#0a0a0d','#030406']:palettes[station];
 [0,.32,.56,.71,1].forEach((v,i)=>g.addColorStop(v,colors[i]));sky.fillStyle=g;sky.fillRect(0,0,W,H);
 if(warm){radial(sky,W*.49,H*.43,W*.49,H*.43,'#2a1c10',.23);radial(sky,W*.49,H*.96,W*.58,H*.18,'#492916',.21)}
 else{
 radial(sky,W*.53,H*.545,W*.68,H*.34,['#e9a787','#ffb172','#ffb379','#ff9f55'][station],.42);
 const x=W*(flat?.426:W<650?.868:.77),y=H*(flat?.21:W<650?.25:.235),r=min(W*.047,H*.052);
 if(station!=2){radial(sky,x,y,r*3.5,r*3.5,'#fff6dd',.22);
 sky.save();sky.translate(x,y);sky.rotate(.42);
 sky.beginPath();sky.moveTo(0,-r);sky.arc(0,0,r,-PI/2,PI/2,true);sky.bezierCurveTo(-.64*r,.51*r,-.64*r,-.51*r,0,-r);sky.fillStyle='#ffedc9';sky.fill();sky.restore()}
 }
 for(let i=0;i<W*H/840;i++){
  let x=rand()*W,y=rand()*H,size=rand()**5*1.18+.27;
  let a=(.21+rand()*.8)*(y>H*.84?.3:1)*(warm?.82:.95);
  sky.globalAlpha=a;sky.fillStyle=rand()>.28?'#ffe0a9':'#d4dfff';
  if(size>1.25&&i%3===0)stars.push([x,y,size*(rand()*3+1.5),rand()*7]);
  else {sky.beginPath();sky.arc(x,y,size*.62,0,TAU);sky.fill()}
 }
 sky.globalAlpha=1;
 if(warm){
 for(let [px,py,s] of [[.188,.24,4],[.79,.193,2.6],[.82,.58,4.5],[.13,.626,2.5],[.624,.115,2.5],[.31,.701,3],[.885,.33,2.8]]){
  stars.push([px*W,py*H,s,rand()*8]);
 }
 for(let [x,y,l] of [[.13,.38,.1],[.92,.2,.14],[.76,.73,.052],[.38,.095,.048]]){
  const xx=x*W,yy=y*H,len=l*min(1200,W);
  const g=sky.createLinearGradient(xx,yy,xx+len,yy-len*.55);g.addColorStop(0,'#ffd8a7ae');g.addColorStop(1,'#b2814800');
  sky.strokeStyle=g;sky.lineWidth=.68;sky.beginPath();sky.moveTo(xx,yy);sky.lineTo(xx+len,yy-len*.55);sky.stroke();star(sky,xx,yy,1.9,'#ffe8cc')
 }}
 // Tiny luminous granules scattered across the horizon.
 for(let i=0;i<W*H/135;i++){
  let x=rand()*W,y=H*(.84+.066*(rand()+rand()+rand()-1.5)+.044*sin(x/W*TAU*1.5));
  sky.globalAlpha=.4*rand();sky.fillStyle='#ffcc87';sky.fillRect(x,y,rand()*1.1,rand()*1.1)
 }
 sky.globalAlpha=1
}
function hills(){
 const rand=seed(211);
 clouds.clearRect(0,0,W,H);
 if(mode!=='story')return;
 if(station===2){
 let x=W*(flat?.16:(W<650?.84:.76)),y=H*.36,r=min(W*.067,H*.08);
 radial(clouds,x,y,r*4,r*4,'#ffdc82',.52);clouds.fillStyle='#fff2c9';clouds.beginPath();clouds.arc(x,y,r,0,TAU);clouds.fill();
 }
 for(let l=0;l<4;l++){
 const y=H*(.475+l*.056),col=['#392d51','#54274b','#262e56','#492137'][station];clouds.globalAlpha=.21+.14*l;
 clouds.fillStyle=col;clouds.beginPath();clouds.moveTo(0,H*.81);
 for(let i=0;i<=180;i++){let x=i*W/180;let top=y+H*(.034*sin(i*.1+l*4)+.014*cos(i*.29-l)+.048*sin(i*.05-3)+.01*rand());clouds.lineTo(x,top)}
 clouds.lineTo(W,H*.86);clouds.closePath();clouds.fill()
 }
 clouds.globalAlpha=1;
 let g=clouds.createLinearGradient(0,H*.56,0,H*.89);g.addColorStop(0,'#11102300');g.addColorStop(.93,palettes[station][4]);clouds.fillStyle=g;clouds.fillRect(0,H*.56,W,H*.44);
 for(let i=0;i<W/1.7;i++){
  let x=rand()*W,y=H*(.646+.05*(rand()+rand()-1));
  clouds.globalAlpha=rand()*.7;clouds.fillStyle='#ffd8a2';clouds.fillRect(x,y,rand()*3+.4,rand()*1.8+.5)
 }
 clouds.globalAlpha=1;
}
function drawOrbit(){
 let w=$('orbit').clientWidth,h=$('orbit').clientHeight;
 if(!w||!h)return;fit(orb,w,h);let rand=seed(23);
 orb.translate(w*.5,h*.493);orb.rotate(-.19);
 let a=w*.422,b=h*.198;
 for(let i=0;i<4;i++){
  orb.beginPath();orb.ellipse(0,0,a*(1-.018*i),b*(1+.04*i),i*.023,-PI,PI);
  orb.lineWidth=i===0?.82:.42;orb.strokeStyle=i===0?'#f9c97989':'#d6aa6045';orb.stroke()
 }
 orb.globalCompositeOperation='destination-out';
 // Let the orbit slip behind the numbers on its far side.
 orb.save();orb.rotate(.19);
 let g=orb.createLinearGradient(0,-h*.24,0,.05*h);
 g.addColorStop(0,'#0008');g.addColorStop(.1,'#000');g.addColorStop(.78,'#000');g.addColorStop(1,'#0000');
 orb.fillStyle=g;orb.fillRect(-w*.272,-h*.236,w*.545,h*.29);orb.restore();orb.globalCompositeOperation='source-over';
 for(let i=0;i<1650;i++){
  const t=rand()*TAU,jitter=(rand()+rand()+rand()-1.5)*h*(rand()**3*.115+.014);
  if(sin(t)<-.6&&abs(cos(t))<.63)continue;
  let x=(a+jitter)*cos(t),y=(b+jitter)*sin(t);orb.globalAlpha=rand()**2*.9;
  orb.fillStyle=rand()>.5?'#ffdda0':'#fff3d0';orb.beginPath();orb.arc(x,y,.18+rand()**3*1.13,0,TAU);orb.fill()
 }
 orb.globalAlpha=1;
 for(let [t,r,f] of [[.2,1,1],[2.74,.88,1],[3.35,.42,1],[1.26,.39,1.08],[.91,.3,.92],[2.25,.34,1.04],[5.74,.5,1.04]]){
  let x=a*cos(t)*f,y=b*sin(t)*f;orb.save();orb.translate(x,y);orb.rotate(.19);
  let size=r*min(13.5,w*.024);radial(orb,0,0,size*3,size*3,'#ffba57',.29);star(orb,0,0,size,'#fff1c8');orb.restore()
 }
}
function skyline(c=town,W=window.innerWidth,H=window.innerHeight){
 let R=seed(771),s=min(W/1050,H*.00096),wide=W/s,base=H-max(53,H*.084);
 c.clearRect(0,0,W,H);c.save();c.translate(W/2,base);c.scale(s,s);
 const gold='#d5a56b',dark='#09090c',amber='#ffcc7b',dim='#916840';
 const line=(pts,color=gold,alpha=.77,lw=1.15)=>{c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=lw;c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()};
 function rect(x,y,w,h,col=dark,stroke=dim,a=.8){c.globalAlpha=a;c.fillStyle=col;c.fillRect(x,y,w,h);if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.strokeRect(x,y,w,h)}}
 function disk(x,y,r,col,a=1){c.globalAlpha=a;c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
 function glow(x,y,r){c.globalAlpha=1;radial(c,x,y,r,r,'#ffaf43',.47);disk(x,y,r/7,'#fff1bb')}
 function pine(x,y,h){
  line([x,y,x,y-h],dim,.8);
  for(let i=0;i<14;i++){let a=h*(i+1)/18;line([x-a*.34,y-h+a*1.22,x,y-h+a*.82,x+a*.34,y-h+a*1.22],i%3?dim:gold,.48,1.4)}
 }
 // A continuous copper engraving: distant blocks, poplars, the old hall,
 // school gate, clock and a small train easing across the bridge.
 for(let x=-wide/2-40;x<wide/2;){
   let h=R()**2*69+15,w=16+R()*36;rect(x,-h,w,h,'#141014','#7c532c',.36);
   for(let a=4;a<w-3;a+=6)for(let b=5;b<h-2;b+=8)if(R()<.55)rect(x+a,-h+b,2.4,3.7,amber,null,.09+R()*.45);
   x+=w+R()*4
 }
 for(let i=0;i<wide/13;i++){let x=(R()-.5)*wide;if(abs(x)>130)pine(x,0,18+R()*61)}
 function hall(x,y){
  rect(x-140,y-57,280,55,dark,gold);
  for(let i=-13;i<=13;i++)for(let j=0;j<3;j++)rect(x+10*i-2,y-49+j*16,4,9,amber,null,.09+R()*.7);
  for(let i=-14;i<=14;i+=3)line([x+i*10,y-58,x+i*10,y],dim,.65);
  line([x-146,y-58,x-117,y-81,x+117,y-81,x+146,y-58,x-146,y-58]);
  line([x-144,y-55,x+144,y-55]);for(let i=-114;i<=114;i+=6)line([x+i,y-80,x+i*1.13,y-58],dim,.64);
  rect(x-20,y-105,40,105,dark,gold,1);
  for(let i=-12;i<=12;i+=8){rect(x+i-2,y-78,4,55,amber,dim,.55);line([x+i-1,y-80,x+i-1,y-21])}
  line([x-25,y-103,x,y-126,x+25,y-103,x-25,y-103]);line([x-25,y-99,x+25,y-99]);
  let p=[];for(let i=0;i<=10;i++){let r=i%2?3:7;p.push(x+sin(i*PI/5)*r,y-111-cos(i*PI/5)*r)}line(p,amber,1);
 }
 hall(-375,-6);
 const gx=-101;rect(gx-108,-67,216,16,dark,gold,1);
 for(let x of [-102,-66,61,95]){rect(gx+x,-51,9,51,dark,gold,1);line([gx+x+4,-49,gx+x+4,0],dim)}
 rect(gx-75,-79,150,25,dark,gold,1);c.font='18px Pen,serif';c.textAlign='center';c.fillStyle='#edc187';c.fillText('石 家 庄 铁 道 大 学',gx,-61);
 for(let i of [-52,-43,42,51])line([gx+i,-80,gx+i,-100,gx+i+9,-96,gx+i,-92],gold);
 const k=93;rect(k-14,-115,28,115,dark,gold);rect(k-5,-80,10,80,'#090911',dim,.89);rect(k-17,-114,34,34,dark,gold,1);
 disk(k,-97,14,'#ebc188',.78);disk(k,-97,12.5,dark);line([k-8,-105,k,-97,k+7,-102],amber,1,2);
 for(let i=-13;i<=13;i+=6)line([k+i,-115,k+i,-130+abs(i)*.65],gold,.8,2);
 line([k-22,-122,k+21,-122]);star(c,k,-139,5,'#ffd999');
 for(let i of [-184,-145,23,50,139,492])pine(i,0,38+R()*41);
 let ax=410;for(let x of [ax,ax+147]){line([x-12,-25,x-5,-156,x+6,-156,x+10,-25],gold,.85,2.2);line([x-10,-105,x+9,-105],gold);
 for(let i=1;i<=6;i++)for(let sign of [-1,1])line([x+sign*5,-153+i*7,x+sign*(10+i*12),-27],gold,.64);glow(x,-160,9)}
 for(let i=190;i<wide/2+12;i+=55)rect(i,-27,6,26,dark,dim,.94);
 rect(162,-28,wide/2-162,6,dark,gold,.95);
 for(let j=0;j<3;j++){
 let x=174+j*101;rect(x,-58,96,29,'#0d0d11',gold,1);line([x,-58,x+6,-63,x+90,-63,x+96,-58],gold,.9);
 for(let k=0;k<9;k++)rect(x+6+k*10,-53,6,10,'#ffd184',null,.3+.54*R());line([x,-38,x+95,-38],gold)
 }
 glow(174,-51,14);
 for(let x of [-305,-225,12,160,520,-526]){
  line([x,0,x,-57,x+8,-62,x+16,-61],gold,.8,1.8);glow(x+16,-58,19)
 }
 for(let j=0;j<4;j++)line([-wide/2,j*3,wide/2,j*3],gold,.8-j*.19);
 for(let i=0;i<wide*.65;i++){let x=(R()-.5)*wide,y=R()**2*41;line([x,y+10,x+R()*11,y+10],amber,R()*.38*(1-y/41),1.2)}
 c.restore();c.save();c.globalCompositeOperation='destination-in';const grad=c.createLinearGradient(0,H*.76,0,H);grad.addColorStop(0,'#0007');grad.addColorStop(.65,'#000e');grad.addColorStop(.99,'#0000');c.fillStyle=grad;c.fillRect(0,0,W,H);c.restore()
}
function resize(){
 W=window.innerWidth;H=window.innerHeight;flat=H<=530&&W/H>=1.2;
 dpr=min(2.25,window.devicePixelRatio||1,Math.sqrt(3600000/(W*H)));
 for(let c of [sky,lights,show,town,clouds])fit(c);
 paintSky();hills();skyline();drawOrbit();world?.resize(W,H,dpr,flat);
}
window.addEventListener('resize',resize);
let sparks=[],shells=[],flares=[],fall=[],lanterns=[],meteors=[];
const colors=['#ffb06c','#f5d9ac','#f88a99','#9edbff','#bdadff','#ffc95f','#ffadbc','#78ffd8'];
function launch(x,y,type=0,scale=1,instant=false){
 let xx=clamp(x,6,W-6),yy=clamp(y,12,H-10);
 let c=pick(colors);if(type===1)c='#ff778d';if(type===2)c='#ffd37a';
 shells.push({x:xx,y:yy,start:x+(random()-.5)*min(W*.36,240),c,type,scale,duration:quiet||instant?.05:.27+.24*(1-yy/H),age:0})
}
function explode(s){
 const {x,y,c,type}=s;let size=min(258,min(W,H)*(.217+.078*random()))*s.scale;
 let n=quiet?36:W<650?164:241;
 let blink=random()>.52,c2=type===1?'#ffb598':pick(colors);
 flares.push({x,y,c,r:size,age:0});
 for(let i=0;i<n;i++){
  let a=i*TAU*.618,r=pow(random(),.36),dx=cos(a)*r,dy=sin(a)*r;
  if(type===1&&i<n*.8){
    a=TAU*i/(n*.8);dx=sin(a)**3;dy=-(13*cos(a)-5*cos(a*2)-2*cos(a*3)-cos(4*a))/16;
    dx+=(random()-.5)*.04;dy+=(random()-.5)*.04
  }else if(type===2&&i%3){r=.89+random()*.12;dx=cos(a)*r;dy=sin(a)*r}
  const hue=i%8===0?'#fff9d6':i%4===1?(type===2?'#ffbb67':c2):c;
  sparks.push({x,y,dx:dx*size,dy:dy*size,vy:.055*size,life:.94+random()*.99,c:hue,age:0,sw:random()*1.42+.48,blink:blink&&i%2});
 }
 if(sparks.length>2200)sparks.splice(0,sparks.length-2200)
}
let trailCleared=false;
function fireworks(dt){
 if(!sparks.length&&!shells.length&&!flares.length&&!blossoms.length){if(!trailCleared)show.clearRect(0,0,W,H);trailCleared=true;return}trailCleared=false;
 let c=show;c.clearRect(0,0,W,H);c.globalCompositeOperation='lighter';
 shells=shells.filter(s=>{
  s.age+=dt;if(s.age>=s.duration){explode(s);return false}
  let u=1-(1-s.age/s.duration)**1.8,x=s.start+(s.x-s.start)*u,y=H+(s.y-H)*u;
  for(let i=0;i<28;i++){
   c.globalAlpha=(1-i/28)*.95;c.fillStyle=s.c;c.fillRect(x+i*(s.start-s.x)/185+random()*2,y+i*3,random()*2.5,random()*4)
  }c.globalAlpha=1;star(c,x,y,6,'#ffe7b4');return true
 });
 flares=flares.filter(s=>{
  s.age+=dt;if(s.age>1.2)return false;
  radial(c,s.x,s.y,s.r*1.2,s.r*1.2,s.c,.17*(1-s.age/1.2));if(s.age<.27)radial(c,s.x,s.y,s.r*.46,s.r*.46,s.c,(1-s.age/.27)*.65);return true
 });
 sparks=sparks.filter(p=>{
   p.age+=dt;let t=p.age,u=t/p.life;if(u>=1)return false;
   let f=1-Math.exp(-3.26*t),x=p.x+p.dx*f,y=p.y+p.dy*f+p.vy*t*t;
   let alpha=min(1,(1-u)*1.67)*(p.blink&&u>.54&&random()>.68?.13:1);
   c.strokeStyle=p.c;c.fillStyle=p.c;
   c.lineWidth=p.sw*(1.1-u*.54);
   c.globalAlpha=alpha*.9;
   c.beginPath();c.moveTo(x,y);
   for(let j=1;j<6;j++){
     let l=max(0,t-(.032+t*.033)*j),b=1-Math.exp(-3.26*l),xx=p.x+p.dx*b,yy=p.y+p.dy*b+p.vy*l*l;
     c.lineTo(xx,yy);if(j===2||j===5){c.stroke();c.beginPath();c.moveTo(xx,yy);c.globalAlpha*=.33}
   }
   c.globalAlpha=alpha;c.fillRect(x-1,y-1,p.sw+.8,p.sw+.8);
   if(p.sw>1.63&&random()>.3){c.globalAlpha=alpha*.21;c.fillRect(x-2,y-2,4,4);if(u<.7&&random()>.7)star(c,x,y,2.1,'#fff3c3',false)}
   return true
 });c.globalAlpha=1;c.globalCompositeOperation='source-over'
}
function atmosphere(t,dt){
 let c=lights;c.clearRect(0,0,W,H);
 for(let [x,y,r,a] of stars){
  c.globalAlpha=quiet?.74:.53+.41*sin(t*1.84+a);star(c,x,y,r,'#ffe2aa')
 }
 c.globalAlpha=1;
 if(!quiet&&random()<dt*.36)meteors.push({x:W*random()*1.25,y:H*random()*.44,a:0});
 meteors=meteors.filter(m=>{m.a+=dt*.9;if(m.a>=1)return false;let l=min(W*.35,355),x=m.x-l*m.a,y=m.y+l*m.a*.47;c.globalAlpha=sin(m.a*PI)*.72;let g=c.createLinearGradient(x,y,x+98,y-46);g.addColorStop(0,'#fff8d9');g.addColorStop(1,'#f4cd7800');c.strokeStyle=g;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+98,y-46);c.stroke();star(c,x,y,2,'#ffeec5');return true});
 c.globalAlpha=1;
 if(mode==='story'&&!quiet){
  if(fall.length<min(140,W*H/3250)&&random()<.53)fall.push({x:random()*W,y:random()*H,r:random()**2*2.8+.8,a:random()*TAU});
  for(let p of fall){p.y+=dt*(p.r*(station===0?11:5)+4)*(station>1?-1:1);p.x+=dt*(13*sin(p.a+t+p.r)+(station===1?10:3));
    if(p.y>H+5)p.y=-5;if(p.y< -6)p.y=H;if(p.x>W+6)p.x=-6;if(p.x< -7)p.x=W;
    c.globalAlpha=(.3+.26*sin(p.a+t*.8))*min(1,p.y/(H*.15));c.fillStyle=['#fff6ed','#ffbbcb','#ffedce','#ffdb80'][station];
    c.beginPath();c.ellipse(p.x,p.y,p.r,p.r*(station===1?.45:1),t*1.7+p.a,0,TAU);c.fill()
  }c.globalAlpha=1
 }
 lanterns=lanterns.filter(l=>{l.y-=dt*l.v;l.x+=sin(t+l.a)*dt*8;
  let r=l.r;c.save();c.translate(l.x,l.y);c.rotate(.12*sin(t+l.a));radial(c,0,0,r*4,r*4,'#ff9233',.42);let g=c.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#ff7545');g.addColorStop(.84,'#ffc45d');g.addColorStop(1,'#fff5be');c.fillStyle=g;c.beginPath();c.moveTo(-r*.7,-r*.96);c.quadraticCurveTo(0,-r*1.24,r*.7,-r*.96);c.lineTo(r*.53,r);c.lineTo(-r*.53,r);c.closePath();c.fill();c.restore();return l.y>-100})
}
function init(){
 let str='';
 for(let i=0;i<12;i++)str+='<g transform="rotate('+i*30+' 24 24)"><path d="M24 '+(i%2?15:14)+'v-'+(i%2?4:7)+'"/><circle fill="currentColor" stroke="none" cx="24" cy="'+(i%2?7:3)+'" r="'+(i%2?1:1.3)+'"/></g>';
 $('burst').innerHTML=str+'<use href="#spark" x="17" y="17" width="14" height="14" fill="currentColor"/>';
 resize();document.fonts.ready.then(()=>{skyline();drawOrbit()});
}
init();atmosphere(0,0)

// Edit the trip here. Each stop has three tiny discoveries, in model order.
const stops=[
 {name:'铁大的第一场雪',place:'石家庄铁道大学',line:'想和你在铁大等一场雪。|手冷的话，分你一半衣兜。',notes:[
 ['铁道兵号','听，铁道兵号要发车了。|靠窗的位置给你，我坐你旁边。'],
 ['世纪钟','世纪钟走到零点了。|新年的第一秒，我想抱抱你。'],
 ['开元楼','等雪落满开元楼的屋顶，|我们绕远一点，再多走一会儿。']]},
 {name:'去赴春天的约',place:'花开的山坡',line:'等暖和了，我们去野餐吧。|挑一个不用早起的周末，睡醒再出发。',notes:[
 ['野餐篮','蛋糕切得一大一小。|你挑走大的，我偷吃你那颗草莓。'],
 ['热气球','有一天，真想和你坐上热气球，|看看我们住的城市有多小。'],
 ['花树','别动，你头发上有片花瓣。|让我先拍张照，再帮你摘下来。']]},
 {name:'等一场海上日出',place:'海边的小站',line:'我们坐夜车去海边吧。|醒来的时候，窗外刚好是天亮。',notes:[
 ['灯塔','以后再忙，也给彼此留一盏灯。|想我了就打来，没什么事也可以。'],
 ['栈桥','太阳升起来的时候，|你看海，我偷偷看你。'],
 ['帆船','如果没赶上回去的那班车，|就再多吃一顿海鲜，明天再走。']]},
 {name:'留一盏灯，等你回家',place:'我们的家',line:'想有一天，我推开门说「我回来啦」，|就能听见你在屋里喊「洗手吃饭！」',notes:[
 ['小屋的灯','我们轮流做饭，另一个人洗碗。|谁都不想动的晚上，就一起点外卖。'],
 ['信箱','以后每过一年，我都想给你写封信。|攒满一盒，等头发白了再一起拆。'],
 ['橘猫','要是养了一只小猫，|它会先跑向你，还是先跑向我？']]}
];
const letter=[
 '刚才放烟花的时候，<br>我在想，明年的今天我们会在哪儿。',
 '也许在去看海的火车上，<br>也许就窝在沙发里，争最后一颗橘子。',
 '想到这里，我忽然很期待那些<br>没有假期、没有烟花的普通星期二。<br>我想听你讲今天遇见的小事，<br>也想把我的一整天慢慢讲给你听。',
 '新年快乐。我爱你。'
];
let memory=stops.map(()=>[false,false,false]),pressed=stops.map(()=>[false,false,false]),buttons=[],blossoms=[],queue=[],drag=null,lastClick=0,muted=false,pausing=false,sceneTime=0;
const music=$('music'); music.volume=.72;
function syncAudio(){let on=!music.paused;$('audio').setAttribute('aria-pressed',String(on));$('audio').setAttribute('aria-label',on?'关闭音乐':'打开音乐')}
function playMusic(){if(!muted)music.play().catch(()=>syncAudio())}
music.addEventListener('playing',syncAudio);music.addEventListener('pause',syncAudio);
$('audio').onclick=()=>{if(music.paused){muted=false;playMusic()}else{muted=true;music.pause()}};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pausing=!music.paused;if(pausing)music.pause()}
 else if(pausing){pausing=false;playMusic()}
});
function later(ms,fn){queue.push(setTimeout(fn,ms))}
function resetTimers(){queue.forEach(clearTimeout);queue=[];blossoms=[];lanterns=[];autoBurst=0}
function setMode(m){
 mode=body.dataset.mode=m;
 for(let [id,key] of [['opening','start'],['mini','story'],['story','story'],['ending','letter'],['wishView','wish']])$(id).hidden=m!==key;
 if(m!=='start')$('hotspots').replaceChildren();
 $('app').style.cursor=m==='story'?'grab':m==='start'?'crosshair':'default';
 paintSky();hills();fall=[];drag=null;resetTimers()
}
function reanimate(el){el.classList.remove('appear');void el.offsetWidth;el.classList.add('appear')}
function intro(){
 setMode('start');$('opening').className='';$('year').setAttribute('aria-label','2026');$('ignite').disabled=false;
 $('toYou').textContent='写给我最喜欢的人';$('toYou').style.opacity=1;
 beat=0;shot=0;sparks=[];shells=[];flares=[];drawOrbit();reanimate($('opening'))
}
function firstFire(x,y){
 if(mode!=='start'||!$('modal').hidden)return;
 let fresh=!beat;
 if(fresh){
  beat=performance.now();$('opening').classList.add('started');$('ignite').disabled=true;
  if(music.paused)playMusic();
  later(quiet?50:680,()=>{$('toYou').style.opacity=0;launch(W*.23,H*.33,2,.95)});
  later(quiet?160:1190,()=>{
   $('year').setAttribute('aria-label','2027');$('opening').classList.add('turned');$('toYou').textContent='和你一起走进';$('toYou').style.opacity=1;
   launch(.768*W,H*.36,1,1.15)
  });
  later(quiet?270:2010,()=>{if(!quiet){launch(.47*W,H*.206,2,1.23);launch(.865*W,H*.52,0,.77)}});
  later(quiet?390:2630,()=>{$('opening').classList.add('arrived');autoBurst=performance.now()+990})
 }
 launch(x,y,fresh?2:shot%4===2?1:shot%3===0?2:0,fresh?1.2:1);
 if(fresh&&!quiet)later(190,()=>launch(W*.64,H*.23,0,.89));shot++
}
$('ignite').onclick=e=>firstFire(e.detail?e.clientX:W*.5,e.detail?e.clientY:H*.45);
$('depart').onclick=()=>travel(0);
function message(txt){
 let box=$('line');box.replaceChildren();txt.split('|').forEach((part,i)=>{if(i)box.append(document.createElement('br'));box.append(document.createTextNode(part))});reanimate(box)
}
function travel(n){
 if(n<0)return intro();if(n>3)return envelope();
 station=n;body.dataset.stop=n;setMode('story');
 const s=stops[n];$('title').textContent=s.name;$('route').textContent='第 '+['一','二','三','四'][n]+' 站';$('hint').textContent='拖动旋转 · 点亮星光';
 $('next').innerHTML=n===3?'拆开信'+icon('letter'):'下一站'+icon('arrow');
 $('progress').innerHTML=Array.from({length:5},(_,i)=>(i?'<span></span>':'')+'<i class="'+(i<n?'past':i===n?'here':'')+'"></i>').join('');
 message(s.line);
 if(!world){world=makeWorld($('model'),$('light'));world.resize(W,H,dpr,flat)}
 world.make(n,pressed[n]);sceneTime=performance.now();
 buttons=s.notes.map(([name],i)=>{
  let b=document.createElement('button');b.className='pin'+(memory[n][i]?' seen':'');b.setAttribute('aria-label',name);b.title=name;
  b.innerHTML=icon('spark');b.onclick=()=>touch(i);$('hotspots').appendChild(b);return b
 });
 refreshPins(world.render(0,!quiet));
 reanimate($('story'));reanimate($('mini'));updateHint();
 if(!quiet&&n===0){launch(W*.74,H*.277,2,.88);later(525,()=>launch(.192*W,H*.312,1,.91))}
}
function refreshPins(arr){
 const placed=[];
 arr.forEach(([x,y],i)=>{
   const b=buttons[i];x=clamp(x,26,W-26);y=clamp(y,H*(flat?.12:.235),H*(flat?.9:.713));
   for(let [a,b] of placed)if(Math.hypot(x-a,y-b)<43){x=clamp(x+(x<a?-41:41),24,W-24);y-=16}
   placed.push([x,y]);b.style.transform='translate('+(x-25.5)+'px,'+(y-25.5)+'px)'
 })
}
function updateHint(){
 const n=memory[station].filter(Boolean).length;
 $('hint').textContent=!n?'拖动旋转 · 点亮星光':n===3?'三颗星都亮了 · 再点可以重温':'已点亮 '+n+' / 3 · 继续找星光'
}
function petals(x,y,type,count){
 for(let i=0;i<count;i++){let a=random()*TAU,v=(random()*.85+.15)*min(W,H)*.33;
  blossoms.push({x,y,type,dx:cos(a)*v,dy:sin(a)*v-66,w:random()*4+2.7,age:0,life:1+random()*1.4,spin:random()*7})
 }
}
function touch(i){
 const m=memory[station],p=pressed[station];m[i]=true;p[i]=!p[i];
 buttons[i].classList.add('seen');message(stops[station].notes[i][1]);updateHint();
 let [x,y]=world.pins[i];if(station===0&&i<2||station===1&&i>0||station===2&&i!==1||station===3&&i===0)world.make(station,p,false);
 if(station===0){
  if(i===0)petals(x,y,'light',35);
  if(i===1){launch(W*.27,H*.34,2,1);later(345,()=>launch(W*.77,H*.29,1,1.07));later(710,()=>launch(W*.41,H*.21,0,1))}
  if(i===2){petals(x,y,'snow',80);lantern(6)}
 }else if(station===1){petals(x,y,i===2?'flower':i===0?'heart':'light',i===2?94:32)}
 else if(station===2){
  if(i===1){launch(W*.68,H*.31,1,.98);petals(x,y,'heart',23)}else petals(x,y,i===2?'foam':'light',47)
 }else {petals(x,y,i===2?'heart':'light',30);if(i===1)lantern(5)}
}
function drawPetals(dt){
 blossoms=blossoms.filter(p=>{
  p.age+=dt;if(p.age>=p.life)return false;let t=p.age,k=1-Math.exp(-2*t),u=t/p.life;
  const x=p.x+p.dx*k+sin(t*6+p.spin)*10,y=p.y+p.dy*k+(p.type==='heart'?-52:52)*t*t;
  show.save();show.translate(x,y);show.globalAlpha=min(1,(1-u)*2.5);show.rotate(p.type==='heart'?sin(t+p.spin)*.5:t*3+p.spin);
  let r=p.w;
  if(p.type==='heart'){
   show.fillStyle='#ff8f99';show.beginPath();show.moveTo(0,r);show.bezierCurveTo(r*2,-.32*r,r*.8,-r*1.4,0,-r*.58);show.bezierCurveTo(-r*.8,-r*1.4,-r*2,-.32*r,0,r);show.fill()
  }else if(p.type==='light')star(show,0,0,r,'#ffde91');
  else {show.fillStyle=p.type==='flower'?'#ffc1cc':'#fffbf1';show.beginPath();show.ellipse(0,0,r,p.type==='flower'?r*.54:r*.8,0,0,TAU);show.fill()}
  show.restore();return true
 })
}
function lantern(count){
 for(let j=0;j<count;j++)lanterns.push({x:W*((random()<.5?.04:.78)+random()*.18),y:H*(1+random()*.43),v:(.108+random()*.115)*H,a:random()*TAU,r:random()*9+5})
}
function envelope(){
 setMode('letter');$('message').innerHTML=letter.map(s=>'<p>'+s+'</p>').join('');
 $('ending').scrollTop=0;reanimate($('ending'));if(!quiet)lantern(12);
 if(allStars()&&!quiet){later(780,()=>launch(W*.15,H*.3,1,.81));later(1120,()=>launch(W*.85,H*.35,1,.81))}
}
function inspectWish(){
 setMode('wish');$('form').hidden=false;$('sent').hidden=true;$('wishView').querySelector('h1').textContent='把心愿放上夜空';
 $('wishView').scrollTop=0;reanimate($('wishPanel'));
 try{$('form').querySelector('input').value=localStorage.getItem('train-2027-wish')||''}catch{}
}
function allStars(){return memory.every(m=>m.every(Boolean))}
function sendWish(e){
 e.preventDefault();let value=$('form').querySelector('input').value.trim();
 try{localStorage.setItem('train-2027-wish',value)}catch{}
 if(document.activeElement)document.activeElement.blur();
 $('form').hidden=true;$('sent').hidden=false;
 $('medal').hidden=!allStars();if(allStars())$('medal').innerHTML=icon('spark')+'十二颗星都给你'+icon('spark');$('wishWords').textContent=value||'愿岁岁年年，身边是你。';$('wishView').querySelector('h1').textContent='愿望升空啦';reanimate($('sent'));lantern(27);
 launch(W*.26,H*.27,2,1.07);later(450,()=>launch(W*.78,H*.31,1,1.21));later(1220,()=>launch(W*.52,H*.2,2,1.23));
 autoBurst=performance.now()+3700
}
function souvenir(){
 let el=document.createElement('canvas');el.width=1080;el.height=1500;
 let c=el.getContext('2d'),g=c.createLinearGradient(0,0,0,1150);
 g.addColorStop(0,'#040816');g.addColorStop(.72,'#282340');g.addColorStop(1,'#714551');c.fillStyle=g;c.fillRect(0,0,1080,1500);
 c.fillStyle='#ffebcb';c.fillRect(0,1050,1080,450);
 let rand=seed(1949);
 for(let i=0;i<450;i++){let x=rand()*1080,y=rand()*920;c.globalAlpha=rand()*.8;star(c,x,y,rand()**4*5+.6,'#ffdea2',false)}c.globalAlpha=1;
 for(let [x,y,r,z] of [[148,360,194,'#ffbb71'],[938,213,221,'#ffa59b'],[917,483,77,'#ffe5a5']]){
  radial(c,x,y,r,r,z,.16);
  for(let i=0;i<119;i++){let a=i*2.4,b=(.25+rand()*.8)*r,dx=b*cos(a),dy=b*sin(a);c.strokeStyle=z;c.lineWidth=1.2+rand()*2;c.globalAlpha=.36+rand()*.5;c.beginPath();c.moveTo(x+.2*dx,y+.2*dy);c.quadraticCurveTo(x+.73*dx,y+dy*.64,x+dx,y+dy+b*.149);c.stroke();c.fillStyle=z;c.fillRect(x+dx,y+dy+b*.149,4,4)}
  c.globalAlpha=1
 }
 function words(txt,y,size,f='Song',col='#ffe7ba',x=540,w=915){
  c.textAlign='center';c.fillStyle=col;c.font=size+'px '+f+',serif';c.fillText(txt,x,y,w)
 }
 words('下 一 站 ， 和 你',124,38);words('2027',423,266,'Time');words('新年快乐，亲爱的。',557,69,'Pen');
 let lines=[],curr='';c.font='42px Song,serif';
 for(let ch of $('wishWords').textContent){if(c.measureText(curr+ch).width>837){lines.push(curr);curr=''}curr+=ch}if(curr)lines.push(curr);
 lines.forEach((l,i)=>words(l,704+i*65-lines.length*20,42));
 if(allStars()){
  for(let i=0;i<12;i++){let a=[0,.69,1.28,1.95,2.32,2.64,3.14,3.64,3.96,4.33,5,5.59][i];star(c,540+83*sin(a)**3,861-3.87*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)),9,'#ffdf90')}
 }
 let src=document.createElement('canvas');src.width=2160;src.height=1500;
 skyline(src.getContext('2d'),src.width,src.height);
 c.drawImage(src,0,1060,2160,405,0,860,1080,225);
 c.fillStyle='#ffebcb';c.fillRect(0,1050,1080,26);let ink='#573629';
 words('石家庄铁道大学',1168,51,'Song',ink,284,408);words('我们的未来',1168,51,'Song',ink,834,345);
 c.strokeStyle=ink;c.lineWidth=4;c.beginPath();c.moveTo(506,1146);c.lineTo(635,1146);c.lineTo(605,1126);c.moveTo(635,1146);c.lineTo(605,1166);c.stroke();
 c.setLineDash([9,9]);c.strokeStyle='#b79665';c.lineWidth=2;c.beginPath();c.moveTo(45,1221);c.lineTo(1035,1221);c.stroke();
 words('双人票     /     01 车   01A   01B',1307,37,'Song',ink);words('2026.12.31     /     2027.01.01',1399,52,'Time',ink);
 for(let i=0;i<115;i++){c.fillStyle=ink;c.fillRect(70+i*8.18,1435,rand()*5+1,21)}
 const url=el.toDataURL('image/png');$('keepsake').querySelector('img').src=url;$('keepsake').querySelector('a').href=url;openMap(true)
}
let lastFocused;
function openMap(save=false){
 lastFocused=document.activeElement;$('map').hidden=save;$('keepsake').hidden=!save;$('modal').hidden=false;
 const dest=stops.map(s=>s.place).concat('往后的每一年');$('stations').replaceChildren();
 dest.forEach((s,i)=>{let b=document.createElement('button');let p=i===4?'一封信':memory[i].filter(Boolean).length+' / 3';b.innerHTML='0'+(i+1)+'　'+s+'<span>'+p+'</span>';
 if((mode==='story'&&station===i)||((mode==='letter'||mode==='wish')&&i===4))b.className='current';
 b.onclick=()=>{closeMap();travel(i)};$('stations').appendChild(b)
 });
 $('modal').querySelector('.close').focus({preventScroll:true})
}
function closeMap(){$('modal').hidden=true;if(lastFocused)lastFocused.focus({preventScroll:true})}
$('modal').onclick=e=>{if(e.target===$('modal'))closeMap()};
$('modal').querySelector('.close').onclick=closeMap;
$('next').onclick=()=>travel(station+1);$('prev').onclick=()=>travel(station-1);
$('brand').onclick=$('progress').onclick=$('route').onclick=()=>openMap();
$('wishOpen').onclick=inspectWish;$('letterBack').onclick=envelope;$('form').onsubmit=sendWish;
$('save').onclick=souvenir;
$('again').onclick=$('restart').onclick=()=>{closeMap();intro()};
const fingers=new Map();let span=0;
$('app').addEventListener('pointerdown',e=>{
 if(e.target.closest('button,input,a,aside')||!$('modal').hidden||e.button!==0)return;
 let x=e.clientX,y=e.clientY;
 if(mode==='start'){firstFire(x,y);return}
 if(mode!=='story')return;
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size===2){const [a,b]=fingers.values();span=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null;return}
 drag={x,y,sx:x,sy:y,move:false,id:e.pointerId};$('app').setPointerCapture(e.pointerId);$('app').style.cursor='grabbing'
});
$('app').addEventListener('pointermove',e=>{
 if(!fingers.has(e.pointerId)||mode!=='story')return;
 const x=e.clientX,y=e.clientY;
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size===2){const [a,b]=fingers.values();let d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(span>0)world.magnify(d/span);span=d;return}
 if(!drag||e.pointerId!==drag.id)return;
 if(Math.hypot(x-drag.sx,y-drag.sy)>4)drag.move=true;
 if(drag.move){world.spin(x-drag.x,drag.y-y);drag.x=x;drag.y=y}
});
for(let action of ['pointerup','pointercancel'])window.addEventListener(action,e=>{
 fingers.delete(e.pointerId);
 if(mode!=='story'||!drag||drag.id!==e.pointerId)return;
 const {x,y,move}=drag;drag=null;$('app').style.cursor='grab';
 if(!move&&action==='pointerup'){
  let t=performance.now();
  if(t-lastClick<340)world.magnify(1.12);
  else if(y<H*.75)launch(x,y,shot++%3===2?1:0,.68);
  lastClick=t
 }
});
$('app').addEventListener('wheel',e=>{if(mode==='story'&&$('modal').hidden){e.preventDefault();world.magnify(Math.exp(-e.deltaY*.0014))}},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('modal').hidden)closeMap();else if(mode==='story')openMap();else if(mode==='wish')envelope();return}
 if(!$('modal').hidden||e.target.tagName==='INPUT')return;
 if(mode==='story'){
  if(e.key==='ArrowRight')travel(station+1);
  if(e.key==='ArrowLeft')travel(station-1);
  if(e.key.toLowerCase()==='a'||e.key.toLowerCase()==='d')world.spin(e.key.toLowerCase()==='a'?-26:26,0)
 }
 if(e.target.closest('button,a'))return;
 if(e.code==='Space'||e.key==='Enter'){
  if(mode==='start')firstFire(.5*W,.39*H);else if(mode==='story')travel(station+1);
  e.preventDefault()
 }
});
let previous=0,paintAt=0,renderAt=0;
function frame(ts){
 requestAnimationFrame(frame);
 if(document.hidden||ts-previous<13)return;
 let dt=min(.064,(ts-previous)*.001);previous=ts;
 if(autoBurst&&ts>autoBurst&&!quiet&&$('modal').hidden){
   let x=(shot%2===0?.07+random()*.21:.72+random()*.21);
   launch(x*W,(.12+random()*.45)*H,shot%4===2?1:shot%3===0?2:0,.86);shot++;autoBurst=ts+1370+random()*1640
 }
 if(ts-paintAt>(mode==='start'&&!beat?50:32)){atmosphere(ts/1000,min(.08,(ts-paintAt)/1000));paintAt=ts}
 if(mode==='story'&&(ts-renderAt>32||drag||fingers.size)){
  renderAt=ts;refreshPins(world.render((ts-sceneTime)/1000,!quiet))
 }
 fireworks(dt);drawPetals(dt)
}
requestAnimationFrame(frame);

// A real shared ten-second countdown in China, independent of the
// replayable 2026 → 2027 opening. Do not interrupt someone typing.
const newYear=Date.parse('2027-01-01T00:00:00+08:00');
let tickId=0,lastTick=11;
function midnight(){
 const left=(newYear-Date.now())/1000;
 const cover=$('midnight');
 if(left>10){tickId=setTimeout(midnight,min(60000,max(40,(left-10)*1000)));return}
 if(left< -3.2){
  cover.hidden=true;body.classList.remove('chiming');clearTimeout(tickId);return
 }
 if(!$('modal').hidden||document.activeElement?.tagName==='INPUT'){cover.hidden=true;body.classList.remove('chiming')}
 else if(left>0||lastTick<=10){
  const v=max(0,Math.ceil(left));if(v!==lastTick){
   cover.hidden=false;lastTick=v;body.classList.add('chiming');
   cover.querySelector('strong').textContent=v||'2027';
   cover.querySelector('span').textContent=v?'和你一起倒数':'新年快乐，我爱你';
   reanimate(cover.querySelector('strong'));
   if(!quiet)launch(W*(v%2?.18:.82),H*(.16+.36*random()),v===0?1:2,.8);
   if(!v){
    if(!quiet){launch(W*.21,H*.28,2,1.05);launch(W*.52,H*.23,1,1.08)}
    if(mode==='start'){
     resetTimers();beat=performance.now();autoBurst=beat+2500;
     $('opening').className='started turned arrived';$('ignite').disabled=true;
     $('year').setAttribute('aria-label','2027');$('toYou').textContent='和你一起走进';$('toYou').style.opacity=1
    }
   }
  }
 }
 tickId=setTimeout(midnight,110)
}
midnight();document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(tickId);midnight()}});
