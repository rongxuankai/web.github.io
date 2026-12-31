'use strict';
/* The four scale models share a small orthographic renderer. Local axes are
   x across the platform, y up, z towards the viewer. All models are in code. */
window.makeWorld=function(canvas,overlay){
 const {sin,cos,sqrt,PI,hypot,round,min,max,abs}=Math,T=2*PI;
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:true,preserveDrawingBuffer:true});
 const paper=gl?null:canvas.getContext('2d',{alpha:true}),ctx=overlay.getContext('2d');
 let width=1,height=1,scale,cx,cy,wide,pixel,angle=.26,tilt=.435,zoom=1,index,flags=[];
 let groundLight=[],vertex=[],lamps=[],labels=[],points=[],anchors=[],obj=[],rng;
 let px=0,py=0,pz=0,turn=0,k=1,group=0,dirty=true,program,vbo,dims,camera,offset,position,tint;
 const snow='#e7e8ff',ivory='#fff1d3',red='#cf3743',iron='#334055',wood='#94503d',oak='#d59055',coal='#212139',bronze='#d4a35c',leaf='#387767',pineGreen='#215367',lamp='!ffdb89',bright='!fff1ae',coral='!ff6956',shade='#888eaf';
 function setup(){
  if(!gl)return;
  function shader(kind,src){const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
  program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`attribute vec3 p;attribute vec3 rgb; uniform vec4 dims;uniform vec4 camera;uniform vec3 offset;varying lowp vec3 color;
  void main(){vec3 v=p+offset;float z=dot(v.xz,camera.yx);
  gl_Position=vec4(dims.z+dims.x*(camera.x*v.x-camera.y*v.z),dims.w+dims.y*(camera.z*v.y-camera.w*z),-(z*camera.z+v.y*camera.w)*.045,1.);color=rgb;}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying lowp vec3 color;void main(){gl_FragColor=vec4(color,1.);}'));
  gl.linkProgram(program);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);position=gl.getAttribLocation(program,'p');tint=gl.getAttribLocation(program,'rgb');gl.enableVertexAttribArray(position);gl.enableVertexAttribArray(tint);gl.vertexAttribPointer(position,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(tint,3,gl.FLOAT,false,24,12);
  dims=gl.getUniformLocation(program,'dims');camera=gl.getUniformLocation(program,'camera');offset=gl.getUniformLocation(program,'offset')
 }
 setup();canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
 canvas.addEventListener('webglcontextrestored',()=>{setup();upload();dirty=true});
 function toWorld(x,y,z){return [px+k*(cos(turn)*x+sin(turn)*z),py+k*y,pz+k*(cos(turn)*z-sin(turn)*x)]}
 function at(x,y,z,a,s,draw){
  const saved=[px,py,pz,turn,k];[px,py,pz]=toWorld(x,y,z);turn+=a;k*=s;draw();[px,py,pz,turn,k]=saved
 }
 function moving(id,draw){group=id;vertex[id]=[];draw();group=0}
 function face(points,col,factor=1){
  const v=vertex[group],p=points.map(q=>toWorld(...q)),a=p[0],b=p[1],c=p[2];
  const i=b[0]-a[0],j=b[1]-a[1],l=b[2]-a[2],d=c[0]-a[0],e=c[1]-a[1],f=c[2]-a[2];
  const nx=j*f-l*e,ny=l*d-i*f,nz=i*e-j*d,m=hypot(nx,ny,nz)||1;
  const light=max(0,(ny*.8-nx*.47+nz*.38)/m),top=max(0,ny/m);
  const hex=parseInt(col.slice(1),16),fixed=col[0]==='!',r=hex>>16,g=hex>>8&255,bv=hex&255;
  let L=(.595+.465*light+.066*top)*factor;
  const cr=fixed?r:min(255,r*L*(1+light*.08)+3),cg=fixed?g:min(255,g*L+3),cb=fixed?bv:min(255,bv*(L*.81+.19)+11);
  function emit(P){v.push(P[0],P[1],P[2],cr/255,cg/255,cb/255)}
  for(let n=2;n<p.length;n++){emit(a);emit(p[n-1]);emit(p[n])}
 }
 function box(x,y,z,w,h,d,col,a=0){
  if(a)return at(x,y,z,a,1,()=>box(0,0,0,w,h,d,col));
  const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
  const A=[l,y,b],B=[r,y,b],C=[r,y,f],D=[l,y,f],E=[l,t,b],F=[r,t,b],G=[r,t,f],H=[l,t,f];
  face([E,H,G,F],col);face([D,C,G,H],col);face([B,A,E,F],col);face([A,D,H,E],col);face([C,B,F,G],col);face([A,B,C,D],col,.62)
 }
 // Truncated cones, spheres and polygonal beams.
 function drum(x,y,z,r,u,h,col,n=12,d=1,spin=0){
  const bottom=[],top=[];
  for(let i=0;i<n;i++){let a=spin+i*T/n;bottom.push([x+sin(a)*r,y,z+cos(a)*r*d]);top.push([x+sin(a)*u,y+h,z+cos(a)*u*d])}
  for(let i=0;i<n;i++){let j=(i+1)%n;face(u?[bottom[i],bottom[j],top[j],top[i]]:[bottom[i],bottom[j],top[j]],col)}
  if(u)face(top,col);if(r&&h>.02)face(bottom.reverse(),col,.65)
 }
 function ball(x,y,z,r,col,h=1,d=1,n=7){
  const steps=n>7?6:4;let prev;
  for(let j=0;j<=steps;j++){
   let b=PI*(j/steps-.5),row=[];
   for(let i=0;i<n;i++){let a=T*(i+(j%2)*.33)/n;row.push([x+r*cos(b)*sin(a),y+r*h*sin(b),z+r*d*cos(b)*cos(a)])}
   if(prev)for(let i=0;i<n;i++){let l=(i+1)%n;if(j>1)face([prev[i],prev[l],row[i]],col);if(j<steps)face([prev[l],row[l],row[i]],col)}
   prev=row
  }
 }
 function beam(a,b,r,col,n=5){
  const u=b.map((v,i)=>v-a[i]),m=hypot(...u)||1;let dir=u.map(v=>v/m),[x,y,z]=dir;
  let v=abs(y)>.99?[0,z,-y]:[-z,0,x];v=v.map(q=>q/hypot(...v));let [i,j,l]=v,w=[y*l-z*j,z*i-x*l,x*j-y*i];
  let edge;
  for(let t=0;t<=n;t++){let q=t*T/n,delta=v.map((f,i)=>r*(f*cos(q)+w[i]*sin(q))),pair=[a.map((s,i)=>s+delta[i]),b.map((s,i)=>s+delta[i])];
   if(edge)face([edge[0],pair[0],pair[1],edge[1]],col);edge=pair}
 }
 function glow(x,y,z,size=.4,color='#ff9e36',power=.58){lamps.push({p:toWorld(x,y,z),r:size*k,color,power,group})}
 function label(x,y,z,w,h,txt,col,font='Pen'){labels.push({p:toWorld(x,y,z),w:k*w,h:k*h,txt,col,font,a:turn})}
 function anchor(x,y,z){anchors.push({p:toWorld(x,y,z),group})}
 function shadow(x,z,rx,rz,y=.02,color){
  const col=color||['#929dc0','#758557','#bf926e','#48604e'][index];drum(x,y,z,rx,rx,.006,col,14,rz/rx)
 }
 // Directional light map from the mesh. Sample with a soft edge and a
 // separate overhead map for contact shadows in the snow and the grass.
 function shadeModel(){
  const N=192,size=N*N,a=.52,b=-.30,d=N/20,m=N*.5,range=(v,n)=>max(0,min(n,v));
  const lightDepth=new Float32Array(size),heightMap=new Float32Array(size),v=vertex[0];
  let vx=[],vz=[],vy=[];
  function cast(heights,dx,dz){
   for(let i=0;i<v.length;i+=18){
    if(max(v[i+1],v[i+7],v[i+13])<.17)continue;
    for(let j=0;j<3;j++){
     let n=i+j*6;vy[j]=v[n+1];vx[j]=m+(v[n]+dx*vy[j])*d;vz[j]=m+(v[n+2]+dz*vy[j])*d
    }
    const l=range(floorFast(min(...vx)),N-1),r=range(Math.ceil(max(...vx)),N-1),u=range(floorFast(min(...vz)),N-1),w=range(Math.ceil(max(...vz)),N-1);
    let X=vx[1]-vx[0],Y=vz[1]-vz[0],P=vx[2]-vx[0],Q=vz[2]-vz[0],f=X*Q-P*Y;
    if(abs(f)<.0001)continue;
    for(let z=u;z<=w;z++)for(let x=l;x<=r;x++){
     let i=(x-vx[0]),j=(z-vz[0]),s=(i*Q-j*P)/f,t=(j*X-i*Y)/f;
     if(s<-.01||t<-.01||s+t>1.01)continue;
     let n=z*N+x;heights[n]=max(heights[n],vy[0]+s*(vy[1]-vy[0])+t*(vy[2]-vy[0]))
    }
   }
  }
  function floorFast(x){return x|0}
  cast(lightDepth,a,b);cast(heightMap,0,0);
  for(let j=0;j<vertex.length;j++){
   let p=vertex[j];for(let i=0;i<p.length;i+=6){
    let x=p[i],y=p[i+1],z=p[i+2],r=p[i+3],g=p[i+4],bl=p[i+5];
    if(y<-.045||(r>.981&&g<.968&&bl<.72))continue;
    let sx=round(m+(x+a*y)*d),sz=round(m+(z+b*y)*d),gx=round(m+x*d),gz=round(m+z*d),s=0,c=0;
    for(let ix=-1;ix<=1;ix++)for(let iz=-1;iz<=1;iz++){
     if(lightDepth[(sz+iz)*N+sx+ix]>y+.25)s++;
     if(heightMap[(gz+iz*2)*N+gx+ix*2]>y+.35)c++
    }
    let f=min(.43,(s*.027+c*.015))*(index===2?.69:1);
    let warm=0;
    if(y<.11){
     for(let l of groundLight){
      let dx=x-l[0],dz=z-l[1],distance=dx*dx+dz*dz;
      warm+=.36/(1+3.42*distance*distance)
     }
    }
    const t=index===0?.88:index===3?.95:.995;
    p[i+3]=r*t*(1-f)+warm*.76;
    p[i+4]=g*(.32+.68*t)*(1-f*.86)+warm*.22;
    p[i+5]=bl*(1-f*.54)-warm*.19
   }
  }
 }
 function terrain(color){
  let rings=34,sides=96,last,vals=Array.from({length:sides},(_,j)=>[sin(T*j/sides),cos(T*j/sides)]);
  for(let i=0;i<=rings;i++){
   let r=8*i/rings,row=vals.map(([x,z])=>[x*r,0,z*r]);
   if(i)for(let j=0;j<sides;j++){
    let n=(j+1)%sides;
    if(i>1)face([last[j],row[j],row[n],last[n]],color);
    else face([last[j],row[j],row[n]],color)
   }
   last=row
  }
 }

 function base(color){
  drum(0,-1.65,0,6.3,7.5,1.24,'#343252',64);
  drum(0,-1.68,0,6.4,6.4,.075,bronze,64);drum(0,-1.54,0,6.56,6.62,.08,'!ffe09e',64);
  drum(0,-1.39,0,6.74,7.73,.7,'#55364d',64);drum(0,-.76,0,7.7,7.78,.12,bronze,64);drum(0,-.7,0,7.78,7.89,.18,coal,64);
  drum(0,-.58,0,7.91,7.93,.05,'!ffd484',64);drum(0,-.53,0,7.9,8,.45,['#8ba5c8','#698a4a','#297a96','#436354'][index],64);
  drum(0,-.18,0,8.02,8,.175,color,96);terrain(color);
  for(let i=0;i<48;i++){let a=i*T/48;
   box(7.85*sin(a),-.58,7.85*cos(a),.078,.12,.12,lamp,a);if(i%2===0)glow(sin(a)*7.91,-.45,cos(a)*7.91,.25,'#ffad38',.48)}
 }
 function pine(x,z,h=2.5,frost=false,y=0){
  at(x,y,z,rng()*T,h/3,()=>{
   drum(0,0,0,.116,.06,1.4,wood,7);
   for(let i=0;i<3;i++){let b=.37+.66*i,r=.74-i*.13,u=1.56-i*.139;
    drum(0,b,0,r,0,u,i===0?'#284356':pineGreen,8);
    if(frost)drum(0,b+.19,0,r*.91,0,u-.12,snow,8)}
   if(frost&&h>2.5)for(let j=0;j<9;j++){
    let a=j*2.44,t=j/9,r=.61-t*.39;ball(sin(a)*r,.7+t*1.75,cos(a)*r,.049,j%2?lamp:coral,1,1,4);if(j%3===0)glow(sin(a)*r,.7+t*1.75,cos(a)*r,.23)}
  })
 }
 function streetlight(x,z,h=2){
  groundLight.push(toWorld(x,0,z).filter((_,i)=>i!==1));at(x,0,z,0,h/2,()=>{
   drum(0,.01,0,.16,.08,.27,iron,8);drum(0,.15,0,.048,.04,1.52,iron,8);drum(0,1.65,0,.14,.21,.36,bright,6);drum(0,2,0,.25,.055,.18,bronze,6);drum(0,2.17,0,.045,.01,.15,iron,6);glow(0,1.85,0,.79,'#ffa63f',.78)
  })
 }
 function stringLights(a,b,n=13,dip=.5){
  let last;for(let i=0;i<=n;i++){let t=i/n,p=a.map((q,j)=>q*(1-t)+b[j]*t);p[1]-=sin(PI*t)*dip;
   if(last)beam(last,p,.016,iron,4);last=p;ball(...p,.06,i%4?bright:'!ff9573',1.32,1,5);glow(...p,.31,'#ff9c43',.49)}
 }
 function couple(x,z,s=1,a=0,y=0){
  at(x,y,z,a,s,()=>{
   for(let i of [-1,1])at(i*.235,0,0,-i*.17,i>0?.92:1,()=>{
    let coat=i>0?'#e84e4e':'#35496b',hat=i>0?ivory:'#c53c39';
    for(let j of [-1,1]){box(j*.075,0,0,.12,.37,.12,iron);box(j*.075,0,.025,.135,.1,.18,wood);beam([j*.14,.64,0],[j*.24,.4,.03],.066,coat)}
    drum(0,.26,0,.226,.155,.445,coat,9,.8);
    ball(0,.876,0,.203,'#fac296',1,1,10);ball(0,.921,-.046,.21,'#4e3029',.97,1,10);
    drum(0,.92,0,.224,.18,.14,hat,12);ball(0,1.065,0,.179,hat,.58);ball(0,1.17,0,.072,ivory);
    drum(0,.665,0,.2,.2,.084,i<0?'#f69b35':ivory,10);box(.09,.52,.156,.078,.19,.05,i<0?'#f69b35':ivory)
   })
  })
 }
 function roof(x,y,z,w,d,h,color){
  const a=[x-w/2,y,z-d/2],b=[x-w/2,y,z+d/2],c=[x+w/2,y,z+d/2],f=[x+w/2,y,z-d/2],e=[x-w/2+h*.35,y+h,z],g=[x+w/2-h*.35,y+h,z];
  face([b,c,g,e],color);face([a,b,e],color);face([c,f,g],color);face([f,a,e,g],color);
  box(x,y-.1,z,w,.11,d,iron);beam(e,g,.06,color)
 }
 function hall(){
  at(-1.38,0,-3.4,0,1,()=>{
   box(0,0,0,7.72,2.65,2.06,'#f1bf94');box(0,0,0,8,.2,2.33,iron);
   for(let y of [.19,1.03,1.77,2.52])box(0,y,0,7.95,.092,2.2,ivory);
   for(let i=-7;i<=7;i++){
    let x=i*.5;for(let j=0;j<3;j++)for(let q of [-1,1]){
      let y=j*.75+.36;box(x,y,1.046*q,.292,.51,.048,iron);
      let lit=rng()>.22;
      box(x,y+.042,1.077*q,.216,.408,.032,lit?lamp:'#425376');box(x,y+.34,1.1*q,.25,.032,.032,wood);
      if(lit&&q>0&&j>0&&i%3===0)glow(x,y+.26,1.1,.45,'#ff9c38',.35)
    }
    if(i%2)box(x+.23,.1,1.103,.062,2.45,.1,ivory)
   }
   roof(0,2.7,0,8.42,2.77,.89,snow);
   for(let x=-3.72;x<3.76;x+=.33)beam([x,2.74,1.38],[x,3.595,0],.018,'#bdcbe0');
   box(0,.04,.38,1.7,4.18,2.32,'#deb78c');box(0,1.27,1.58,1.6,2.42,.09,'#5d4350');
   for(let i=-2;i<=2;i++){box(i*.326,1.4,1.658,.168,2.22,.06,lamp);box(i*.326+.13,1.28,1.71,.104,2.47,.172,ivory)}
   box(0,3.73,1.62,1.96,.14,.3,ivory);box(0,4.15,.42,1.93,.14,2.63,ivory);roof(0,4.32,.36,2.23,2.94,.6,snow);
   for(let j of [-1,1])beam([j*1.11,4.3,1.84],[0,5,1.84],.082,ivory);
   face([[-1,4.34,1.8],[1,4.34,1.8],[0,5,1.8]],'#815554');
   for(let j=0;j<10;j++){const p=q=>[sin(q*PI/5)*(q%2?.115:.287),4.585+cos(q*PI/5)*(q%2?.115:.287),1.89];face([[0,4.585,1.89],p(j),p(j+1)],'!fa3932')}
   glow(0,4.6,1.96,.65,'#ff4d25',.32);
   box(0,0,1.56,1.45,1.28,.08,wood);for(let i of [-.38,0,.38])box(i,.12,1.63,.294,1.09,.073,bright);
   box(0,1.24,1.82,2,.125,.73,snow);for(let j=0;j<4;j++)box(0,j*.06,2-j*.14,2.1,.06,.5,shade)
  })
 }
 function gate(){
  at(-1.48,0,1.02,0,1,()=>{
   box(0,.016,0,6.22,.074,1.1,shade);
   for(let i of [-1,1]){
    box(i*2.45,.07,0,1.13,1.5,.7,'#536480');
    for(let j=0;j<3;j++)box(i*(2.1+.36*j),.13,.37,.04,1.42,.12,ivory);
    for(let a of [1.55,2.97]){box(i*a,.05,0,.34,1.76,.94,ivory);box(i*a,.05,0,.39,.33,.98,shade)}
    for(let z of [-.38,.32])box(i*1.08,.073,z,.172,1.59,.176,'#b97650');
    streetlight(i*3.32,.5,1.84)
   }
   box(0,1.61,0,6.43,.43,1,snow);box(0,1.56,.195,3.97,.66,1,ivory);box(0,2.21,.195,4.06,.074,1.05,snow);
   label(0,1.908,.709,3.62,.439,'石家庄铁道大学','#bf2432');
   for(let x of [-1.43,-1.17,1.17,1.43]){beam([x,2.24,.1],[x,2.79,.1],.018,iron);face([[x,2.78,.1],[x+.21,2.73,.08],[x,2.62,.1]],x<0?red:'#5286ad')}
  })
 }
 function clock(){
  at(2.38,.02,-.9,.04,1,()=>{
   for(let j=0;j<3;j++)box(0,j*.098,0,1.99-j*.23,.11,1.88-j*.24,shade);
   for(let j of [-1,1])for(let l of [-1,1]){box(.43*j,.28,.4*l,.313,4.15,.28,'#fff0cf');box(.43*j,.28,.55*l,.164,4.15,.026,'#dbac7b')}
   for(let i=0;i<7;i++)box(0,.66+.44*i,0,1.03,.065,.23,bronze);
   box(0,3.69,0,1.37,1.4,1.21,wood);
   for(let i=0;i<4;i++)at(0,4.39,0,i*T/4,1,()=>{
    let z=i%2?.695:.625;box(0,-.634,z,1.249,1.27,.076,bright);
    for(let j=0;j<12;j++){let a=T*j/12;beam([sin(a)*.46,cos(a)*.46,z+.068],[sin(a)*.566,cos(a)*.566,z+.068],.024,coal)}
    beam([0,0,z+.083],[flags[1]?0:-.23,flags[1]?.48:.37,z+.083],.037,iron);beam([0,0,z+.085],[.01,.33,z+.085],.043,iron);
    glow(0,0,z+.08,.96,'#ffb23c',.4)
   });
   box(0,5.1,0,1.48,.117,1.4,snow);
   for(let j=-2;j<=2;j++){drum(j*.21,5.2,0,.064,.057,.76-.16*abs(j),bronze,7)}
   ball(0,6.01,0,.12,lamp);glow(0,6.01,0,.48);anchor(0,6.42,0)
  })
 }
 function railway(){
  at(.56,0,4.37,-.115,1,()=>{
   box(0,.02,0,11.35,.132,1.53,'#66758d');
   for(let i=-16;i<=16;i++)box(i*.34,.152,0,.18,.071,1.32,wood);
   for(let i of [-1,1])box(0,.219,i*.445,11.62,.095,.085,'#bcc0c4');
   moving(1,()=>at(-1.04,.29,0,0,1,()=>{
    for(let x of [-1.9,1.96]){
     let loco=x>0;
     box(x,.15,0,3.73,.21,1.23,coal);
     for(let j of [-1.44,-1.06,1.06,1.44])for(let i of [-1,1]){ball(x+j,.196,i*.537,.22,'#151a2a',1,.46,8);ball(x+j,.185,i*.635,.096,shade,1,.4,6)}
     box(x,.37,0,3.68,1.32,1.304,loco?'#177364':'#375f50');
     for(let j of [.49,1.15])box(x,j,0,3.72,.094,1.333,'#ffbb42');
     box(x,1.65,0,3.76,.18,1.374,ivory);box(x,1.84,0,3.36,.08,1.06,shade);
     for(let i of [-1,1])for(let j=0;j<8;j++){
      if(loco&&j<6)box(x-1.52+.429*j,.78,.664*i,.314,.178,.043,'#244c4c');
      box(x-1.52+.429*j,loco?1.206:.929,.666*i,.297,loco?.31:.48,.041,loco&&j<6?'#214054':lamp);
     }
     if(loco){
      box(3.82,.31,0,.19,.21,1.4,red);
      for(let i of [-1,1]){
       box(3.82,1.156,i*.304,.083,.436,.49,bright);beam([3.87,.72,0],[3.87,1.07,i*.664],.043,'#ffbd24');
       ball(3.888,.67,i*.429,.076,bright);glow(3.9,.69,i*.429,flags[0]?1.5:.51)
      }
      ball(3.87,1.75,0,.129,bright);glow(3.93,1.79,0,flags[0]?2.4:.75);
      box(x,.69,.691,1.63,.39,.035,'#163f3b');label(x,.88,.72,1.35,.313,'铁道兵号','#ffe9a8');
      anchor(3.95,2.57,0)
     }
    }
   }))
  })
 }
 function campus(){
  base('#c2d1f5');
  box(-1.44,.008,.44,2.72,.037,5.89,'#adb3cd');for(let j=-2;j<5;j++)box(-1.44,.048,j*.64,2.67,.008,.022,shade);
  hall();gate();railway();clock();
  for(let [x,z,s] of [[-6,-3,3.24],[-5.76,-.6,2.46],[-6.8,-.5,2.92],[-6.2,1.7,2],[-4,-5.4,2.44],[-1,-6,3.26],[.4,-5.84,2.59],[2.1,-5.41,3.92],[3.5,-5.4,2.88],[5.7,-3.56,2.93],[6.71,-1.9,2.12],[6.65,.7,2.17],[4.8,1.45,2.17],[5.85,1.81,1.46],[-4.17,2.8,1.27],[-4.9,2.54,1.7]])pine(x,z,s,true);
  // Cable-stayed training bridge
  at(4.8,.1,-.76,-1.45,.89,()=>{
   box(0,.78,0,7.58,.236,1.33,shade);
   for(let i of [-1,1]){
    box(i*2.02,0,0,.21,.8,.92,iron);
    for(let d of [-1,1]){
     beam([i*2,.92,d*.656],[i*2,4.19,d*.176],.092,ivory);ball(i*2,4.27,d*.176,.11,lamp);glow(i*2,4.25,d*.17,.44);
     for(let l=1;l<=4;l++)for(let j of [-1,1])beam([i*2,4.23-l*.213,d*(.19+l*.027)],[i*2+j*.43*l,1,d*.6],.019,ivory)
    }
   }
  });
  couple(1.18,6.24,1.35,.215,.01);streetlight(.5,2.26,1.8);streetlight(2.56,6.02,1.95);
  at(-1.1,.015,6.37,.11,.91,()=>{
   for(let x of [-.95,.95]){box(x,0,0,.094,.68,.46,iron);box(x,0,.251,.111,.371,.088,iron)}
   for(let i=0;i<3;i++)box(0,.39,-.17+i*.207,2.5,.084,.189,oak);
   for(let i=0;i<3;i++)box(0,.6+i*.158,-.21,2.52,.134,.067,wood);
   box(0,1.034,-.21,2.54,.047,.124,snow)
  });
  for(let i=0;i<34;i++){
   let a=i*T/34+1.12,x=7.31*sin(a),z=7.31*cos(a);
   if(z<4.3&&abs(x)>4.23||z< -4.48)ball(x,0,z,.24+rng()*.36,snow,.51)
  }
  stringLights([-4.8,1.96,1.5],[-3,2.19,1.45],6,.29);
  stringLights([.13,2.19,1.4],[1.84,1.97,1.54],6,.23);
  anchor(-1.45,5.99,-1.56)
 }
 function flowers(n,skip){
  for(let i=0;i<n;i++){
   let x=rng()*15-7.5,z=rng()*15-7.5;if(x*x+z*z>57||skip(x,z))continue;
   let h=.13+rng()*.31;
   drum(x,.014,z,.036,.019,h,'#497541',4);ball(x,h,z,.085+rng()*.08,['#e97271','#ffe284','#f9edc2','#fc91ad','#ffad62'][i%5],.89,1,5)
  }
 }
 function sakura(x,z,s=1,c=0){
  at(x,0,z,rng()*3,s,()=>{
   
   drum(0,.01,0,.28,.154,2.36,'#71403d',8);
   let palette=c?['#fead4b','#d97443','#f8aa57','#cf5841','#ffd46e']:['#e8809e','#ffb6bf','#f8b6cd','#fb97ab','#ffd9d3'];
   for(let j=0;j<9;j++){
    let a=T*j/9,r=j%2?1.17:1.49,x=r*sin(a),z=r*cos(a),y=2.33+(j%2)*.96+rng()*.49;
    beam([0,1.17+rng()*.8,0],[x*.71,y-.69,z*.72],.107,wood);beam([x*.71,y-.69,z*.72],[x,y,z],.071,wood);
    ball(x,y,z,.85+rng()*.25,palette[j%5],.91,1,8);
    ball(x*1.15,y+.31,z*1.15,.68,palette[(j+2)%5],.96,1,7)
   }
   ball(0,3.81,0,1.21,palette[1],.846,1,10);ball(-.86,3.87,.27,.86,palette[4],.78,1,9)
  })
 }
 function fence(a,b,n){
  for(let i=0;i<=n;i++){
   let t=i/n,x=a[0]*(1-t)+b[0]*t,z=a[1]*(1-t)+b[1]*t;
   box(x,0,z,.122,.77,.122,ivory);drum(x,.77,z,.1,0,.113,oak,4)
  }
  for(let y of [.28,.61])beam([a[0],y,a[1]],[b[0],y,b[1]],.051,ivory,5)
 }
 function balloon(x,y,z,size,col){
  at(x,y,z,0,size,()=>{
   for(let j=0;j<9;j++){
    let a=j*T/9;
    ball(sin(a)*.46,0,cos(a)*.46,.39,j%2?ivory:col,2.13,1,8);
    if(!(j%2))beam([sin(a)*.534,-.48,cos(a)*.534],[sin(a)*.169,-1.24,cos(a)*.169],.013,wood)
   }
   drum(0,-1.48,0,.173,.235,.32,oak,7);ball(0,-.96,0,.12,lamp);glow(0,-.967,0,.47)
  })
 }
 function spring(){
  base('#acc56d');sakura(-3.47,-1.37,1.35);sakura(1.71,-3.75,1.06);sakura(-.52,-4.32,.82);
  fence([-6.55,2.23],[-4.65,5.08],7);fence([3.84,5.63],[6.24,2.87],8);fence([6.24,2.87],[6.81,-1.35],8);
  for(let i=0;i<15;i++){let x=-5+i*.747,z=2.35+1.13*cos(x*.69);
    drum(x,.024,z,.52,.52,.016,i%3?'#efd295':'#ffdfa2',9,.71);
  }
  flowers(345,(x,z)=>(z>-2&&z<3.61&&abs(x)<3.4)||abs(z-2.35-1.13*cos(x*.69))<.64);
  at(.46,.041,.44,-.19,1,()=>{
   for(let i=0;i<10;i++)for(let j=0;j<7;j++)box((i-4.5)*.447,0,(j-3)*.427,.448,.036,.428,(i+j)%2===0?'#ffceb6':i%2?'#f99079':'#dc5654');
   at(-1.5,.04,.24,.35,1,()=>{
    box(0,0,0,.94,.53,.684,wood);for(let j=0;j<4;j++)box(0,j*.134+.03,0,.96,.065,.7,'#edac60');
    for(let i of [-1,1])beam([i*.32,.45,0],[i*.245,.98,0],.042,oak);
    beam([-.25,.98,0],[.25,.98,0],.048,oak);
    for(let j=0;j<5;j++)ball((rng()-.5)*.74,.62,rng()*.46-.19,.16,j%2?red:'#f6d343')
   });
   for(let x of [.06,.89]){drum(x,.062,.93,.178,.195,.29,ivory);drum(x,.356,.93,.167,.165,.008,'#713d26')}
   drum(-.49,.07,.08,.527,.62,.08,ivory);drum(-.49,.15,.08,.423,.423,.312,'#f4af6b');drum(-.49,.46,.08,.445,.44,.07,ivory);
   for(let i=0;i<6;i++)ball(-.49+.323*sin(i*T/6),.56,.08+.323*cos(i*T/6),.082,red,1.36);
   anchor(-1.85,1.5,.34);
  });
  couple(.71,-.59,1.44,.1,.103);
  stringLights([-3.4,3.46,-.37],[1.81,3.18,-3.2],13,.75);
  moving(1,()=>{balloon(4.43,4.87,-1.36,1.54,'#fb675a');anchor(4.52,6.57,-1.36)});
  balloon(-5.61,4.89,-3.09,.78,'#ec9164');anchor(-3.46,5.37,.04);
  if(flags[2])balloon(5.4,3.24,2,.64,'#fc9472')
 }
 function boat(x,z,a,s){
  at(x,.17,z,a,s,()=>{
   drum(0,0,0,.96,1.19,.36,red,9,.36);box(0,.35,0,1.64,.1,.53,ivory);beam([0,.36,0],[0,2.52,0],.04,wood);
   face([[.056,.69,0],[1.14,.75,0],[.056,2.42,0]],ivory);face([[-.09,.7,0],[-.13,2.12,0],[-.92,.79,0]],'#ffba6f');
   face([[0,2.36,0],[0,2.74,0],[.52,2.53,0]],coral)
  })
 }
 function coast(){
  base('#409ab2');
  for(let j=0;j<280;j++){let x=rng()*16-8,z=rng()*16-8;if(x*x+z*z<59)box(x,.019,z,.06+rng()*.51,.021,.04+rng()*.06,['#a5eee0','#7ed3d6','#3d9db7','#61dae2','#fff3cf'][j%5],rng()*.145)}
  for(let i=0;i<16;i++){let a=T*i/16;ball(-1.74+3.59*sin(a),.02,-1.37+3.28*cos(a),.42+rng()*.54,i%2?'#f6cb80':'#ffdfac',.41)}
  drum(-1.76,.025,-1.36,4.08,3.65,.32,'#fdd490',24,.945);
  for(let j=0;j<39;j++){
   let a=rng()*T;ball(-1.84+3.47*sin(a),.29,-1.36+3.29*cos(a),rng()*.44+.19,j%3?'#776678':'#b6816c',1.02)
  }
  at(-2.07,.36,-1.65,0,1,()=>{
   drum(0,0,0,1.23,1.12,.33,shade,14);
   for(let j=0;j<5;j++)drum(0,.33+.83*j,0,1.013-.084*j,.93-.084*j,.845,j%2?red:ivory,14);
   box(0,.01,1,.47,.94,.24,wood);
   for(let j=0;j<3;j++){let z=.94-.132*j;box(0,1.36+j*1.07,z,.26,.491,.145,iron);box(0,1.42+j*1.07,z+.088,.17,.31,.041,lamp)}
   drum(0,4.44,0,1,1,.146,iron,16);drum(0,4.58,0,.61,.61,1.12,flags[0]?'!fffacc':lamp,12);
   for(let j=0;j<12;j++){let a=j*T/12,b=(j+1)*T/12;beam([sin(a)*.91,4.53,cos(a)*.91],[sin(a)*.91,5,cos(a)*.91],.024,iron);beam([sin(a)*.91,5,cos(a)*.91],[sin(b)*.91,5,cos(b)*.91],.03,iron);
   if(j%2)beam([sin(a)*.607,4.52,cos(a)*.607],[sin(a)*.61,5.69,cos(a)*.61],.033,iron)}
   drum(0,5.66,0,1,.142,.62,red,14);ball(0,6.36,0,.113,bright);glow(0,5.23,0,flags[0]?3.71:1.51,'#ffac47',.92);anchor(0,6.92,0)
  });
  at(.42,.37,-2.19,.15,1,()=>{
   box(0,0,0,1.89,1.53,1.64,ivory);roof(0,1.58,0,2.28,1.9,.76,red);box(-.4,0,.845,.47,1.03,.067,wood);box(.43,.64,.878,.523,.52,.1,lamp)
  });
  for(let j=0;j<15;j++)box(.28,.34,1.04+j*.37,1.96,.14,.34,j%2?oak:'#e8b271');
  for(let j=0;j<6;j++)for(let q of [-1,1]){drum(.28+q*.97,.025,1.04+j*1.014,.079,.086,.87,wood,8);ball(.28+q*.97,.927,1.04+j*1.014,.086,lamp);glow(.28+q*.97,.941,1.04+j*1.014,.385)}
  couple(.28,5.29,1.22,0,.49);anchor(.29,2.5,5.36);
  moving(1,()=>{boat(4.6,1.03,-.46,1.32);anchor(4.75,4.38,1)});boat(-4.51,4.25,.53,.73);
  for(let j=0;j<4;j++){let x=2+j*.73,y=3.61+sin(j*.92),z=-3.52;for(let d of [-1,1]){beam([x,y,z],[x+.28*d,y+.21,z],.035,ivory);beam([x+.28*d,y+.21,z],[x+.52*d,y+.12,z],.025,ivory)}}
 }
 function home(){
  base('#88a869');sakura(-4.41,-2.34,1.09,1);
  for(let [x,z,s] of [[3.91,-4.29,3.64],[4.92,-2.88,4.37],[5.69,-1.31,3.21],[-2.16,-5.4,3.26],[1.03,-5.54,4.09],[-5.99,-1.01,2.41]])pine(x,z,s);
  for(let i=0;i<8;i++)box(0,.023,1.79+i*.788,1.46,.047,.689,i%2?'#e0a36d':'#eabd88');
  at(.02,.08,-1.24,0,1,()=>{
   let lit=flags[0]?bright:'#d78854';
   box(0,0,0,6.56,.35,4.46,wood);box(0,.34,0,6,2.64,3.7,'#ffdcaf');
   for(let j=0;j<8;j++)box(0,.42+.32*j,0,6.064,.037,3.73,'#e4a372');
   roof(0,3,0,6.72,4.52,1.9,'#b13b40');
   for(let i=-3.15;i<3.16;i+=.22)beam([i,3.01,2.26],[i*.81,4.91,0],.042,'#d55847');
   box(2.02,3,-.39,.56,2.34,.58,wood);box(2.02,5.21,-.39,.72,.216,.69,coal);
   for(let i of [-1,1]){
    box(i*1.77,.81,1.9,1.37,1.59,.178,wood);
    for(let j=0;j<2;j++)for(let t=0;t<2;t++)box(i*1.77-.294+t*.59,1+j*.631,2.018,.538,.566,.114,lit);
    box(i*1.77,.77,2.1,1.52,.155,.33,iron);if(flags[0])glow(i*1.77,1.64,2.1,1.79,'#ffac41',.76);
    for(let j of [-1,1])box(i*3.02,.88,j*.85,.086,1.23,.97,lit);
    box(i*2.91,.31,2.34,.13,2.55,.143,wood)
   }
   box(0,.31,1.9,1.17,2.13,.151,wood);box(0,.32,1.98,.98,2,.129,'#255359');box(0,1.54,2.06,.65,.58,.08,lamp);ball(.31,1.2,2.13,.072,bronze);
   for(let j=0;j<3;j++)box(0,j*.115,2.79-j*.22,1.87,.129,.54,oak);
   box(0,2.797,2.19,6.63,.154,.961,wood);
   stringLights([-3.02,2.87,2.61],[0,2.88,2.61],9,.37);stringLights([0,2.88,2.61],[3.02,2.87,2.61],9,.37);
   anchor(1.87,2.06,2.09)
  });
  fence([-6.5,2.84],[-4.37,5.58],6);fence([-4.37,5.58],[-1.07,6.34],7);fence([1.07,6.34],[4.69,5.16],8);fence([4.69,5.16],[6.64,2.26],6);
  flowers(312,(x,z)=>abs(x)<1.4||abs(x)<3.45&&z<2.23);
  couple(0,3.04,1.19,0,.07);
  // The letter box and a ginger cat near the fence.
  at(1.51,0,5.65,.24,1,()=>{box(0,0,0,.17,1.16,.18,wood);box(0,1,0,.78,.67,.85,red);box(0,1.46,.444,.51,.08,.04,coal);box(0,1.68,0,.921,.094,.976,wood);box(0,1.06,.438,.33,.19,.04,ivory);anchor(0,2.29,0)});
  at(-2.84,0,3,.25,1,()=>{
   ball(0,.44,0,.48,oak,1.16,.81);ball(0,.966,.13,.403,'#f3ad5e',.88);
   ball(0,.88,.41,.25,ivory,.65,.52);for(let j of [-1,1]){drum(.24*j,1.15,.1,.149,0,.287,oak,5);ball(.18*j,1.01,.481,.042,coal)}
   beam([-.26,.27,0],[-.74,.22,.02],.12,oak);beam([-.74,.22,.02],[-.91,.64,.03],.122,oak);ball(-.91,.64,.03,.126,ivory);anchor(0,1.94,0)
  });
  streetlight(-2.36,5.66,2.29);streetlight(4.41,2.8,2.43)
 }
 function upload(){
  if(!gl)return;let all=new Float32Array(obj.reduce((sum,g)=>sum+g.v.length,0));let n=0;
  for(let section of obj){section.start=n/6;all.set(section.v,n);n+=section.v.length}
  gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW)
 }
 function make(n,bits,reset=true){
  index=n;flags=bits;
  if(reset){angle=[.244,-.24,.315,-.302][n];tilt=[.422,.442,.395,.398][n];zoom=1}
  groundLight=[];vertex=[[]];lamps=[];labels=[];anchors=[];points=[];rng=seed(n+428);group=0;
  [campus,spring,coast,home][n]();
  shadeModel();obj=vertex.map(v=>({v:new Float32Array(v),offset:[0,0,0]}));
  vertex=null;upload();dirty=true;return anchors.length
 }
 function resize(w,h,ratio,flat){
  width=w;height=h;wide=flat;pixel=ratio;
  canvas.width=overlay.width=round(width*pixel);canvas.height=overlay.height=round(height*pixel);ctx.setTransform(pixel,0,0,pixel,0,0);
  if(gl)gl.viewport(0,0,canvas.width,canvas.height);
  dirty=true
 }
 let cosa,sina,cost,sint;
 function project(p,g=0){
  const o=obj[g].offset,x=p[0]+o[0],y=p[1]+o[1],z=p[2]+o[2],d=sina*x+cosa*z;
  return [cx+scale*(x*cosa-z*sina),cy-scale*(y*cost-d*sint),d*cost+y*sint]
 }
 // A depth-buffered software rasterizer preserves all 3D scenes on browsers
 // without a WebGL context. Only redraw a still scene when it moves.
 let bit=null,depth=null,data=null;
 function paintSoft(){
  const w=canvas.width,h=canvas.height;
  if(!bit||bit.width!==w||bit.height!==h){bit=paper.createImageData(w,h);depth=new Float32Array(w*h);data=new Uint32Array(bit.data.buffer)}
  data.fill(0);depth.fill(-100);
  let p=[0,0,0],x=[],y=[],z=[];
  for(let j=0;j<obj.length;j++){let v=obj[j].v;
   for(let i=0;i<v.length;i+=18){
    for(let b=0;b<3;b++){
     let l=i+b*6;p[0]=v[l];p[1]=v[l+1];p[2]=v[l+2];let q=project(p,j);
     x[b]=q[0]*pixel;y[b]=q[1]*pixel;z[b]=q[2]
    }
    const x0=x[0],y0=y[0],dx1=x[1]-x0,dx2=x[2]-x0,dy1=y[1]-y0,dy2=y[2]-y0;
    const area=dx1*dy2-dx2*dy1;if(abs(area)<.004)continue;
    const x1=max(0,Math.floor(min(x0,x[1],x[2]))),x2=min(w-1,Math.ceil(max(x0,x[1],x[2]))),y1=max(0,Math.floor(min(y0,y[1],y[2]))),y2=min(h-1,Math.ceil(max(y0,y[1],y[2])));
    const color=0xff000000|round(v[i+5]*255)<<16|round(v[i+4]*255)<<8|round(v[i+3]*255);
    for(let yy=y1;yy<=y2;yy++)for(let xx=x1;xx<=x2;xx++){
     let fx=xx+.5-x0,fy=yy+.5-y0,u=(fx*dy2-fy*dx2)/area,t=(fy*dx1-fx*dy1)/area;
     if(u<-.00002||t<-.00002||u+t>1.00002)continue;
     let at=yy*w+xx,d=z[0]+u*(z[1]-z[0])+t*(z[2]-z[0]);
     if(d>=depth[at]){depth[at]=d;data[at]=color}
    }
   }
  }
  paper.putImageData(bit,0,0)
 }
 let transit=0,prevT=0;
 function render(t,active){
  if(!obj.length)return;
  const canMove=gl||dirty;
  if(canMove&&obj[1]){
   let o=obj[1].offset;
   if(t<prevT)transit=0;
   const state=flags[index===2?2:index===1?1:0]?1:0;
   const dt=max(0,t-prevT);prevT=t;
   transit=active&&gl?transit+(state-transit)*(1-Math.exp(-dt*2.7)):state;
   if(index===0)o[0]=transit*1.57;
   if(index===1)o[1]=transit*.88;
   if(index===2)o[2]=-transit*2.32;
   if(active&&gl){
    if(index===0){o[0]+=transit*.93*sin(t*.96);o[2]=o[0]*.115;}
    if(index===1)o[1]+=.21*sin(t*1.2);
    if(index===2){o[1]=.065*sin(t*1.56);o[0]=.448*cos(t*.74)}
   }
  }
  const a=angle+(active&&gl?.036*sin(t*.72)+.36*Math.exp(-2.52*t):0);
  cosa=cos(a);sina=sin(a);cost=cos(tilt);sint=sin(tilt);
  scale=(wide?min(width*.032,height*.059):min(width*.0572,height*.03745))*zoom;
  cx=width*(wide?.276:.5);cy=height*(wide?.598:.525)+.18*scale;
  if(gl){
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4f(camera,cosa,sina,cost,sint);
   gl.uniform4f(dims,scale*2/width,scale*2/height,cx*2/width-1,1-cy*2/height);
   for(let item of obj){gl.uniform3fv(offset,item.offset);gl.drawArrays(gl.TRIANGLES,item.start,item.v.length/6)}
  }else if(dirty)paintSoft();
  dirty=false;ctx.clearRect(0,0,width,height);
  for(let l of lamps){
   let [x,y,d]=project(l.p,l.group);if(d<-.7&&l.p[1]<1.6||d< -2.8)continue;
   radial(ctx,x,y,l.r*scale,l.r*scale,l.color,l.power*(.91+(active?.09*sin(t*2+d):.08)))
  }
  for(let q of labels){
   let a=angle-q.a;if(cos(a)<.32)continue;
   let [x,y]=project(q.p,q.txt==='铁道兵号'?1:0);
   ctx.save();ctx.translate(x,y);ctx.transform(cos(a),sin(a)*sint,0,cost,0,0);
   ctx.fillStyle=q.col;ctx.textBaseline='middle';ctx.textAlign='center';ctx.font=(q.h*scale)+'px '+q.font+',serif';
   let size=q.w*scale/q.txt.length;
   for(let j=0;j<q.txt.length;j++)ctx.fillText(q.txt[j],(j-(q.txt.length-1)/2)*size,0,size);
   ctx.restore()
  }
  points=anchors.map(q=>project(q.p,q.group));return points
 }
 function spin(dx,dy){angle+=dx*.008;tilt=max(.175,min(.89,tilt+dy*.0055));dirty=true}
 function magnify(delta){zoom=max(.73,min(1.51,zoom*delta));dirty=true}
 return {make,render,spin,magnify,resize,get pins(){return points},get gpu(){return !!gl}}
}
