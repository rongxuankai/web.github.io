'use strict';
/* The five scenes share a moving perspective camera and an orthographic view. Local axes are
   x across the platform, y up, z towards the viewer. All models are in code. */
window.makeWorld=function(canvas,overlay,softOnly=false){
 const {sin,cos,sqrt,PI,hypot,round,min,max,abs}=Math,T=2*PI;
 const gl=softOnly?null:canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:true,preserveDrawingBuffer:true});
 const paper=gl?null:canvas.getContext('2d',{alpha:true}),ctx=overlay.getContext('2d');
 let width=1,height=1,scale,cx,cy,wide,pixel,angle=.26,tilt=.435,zoom=1,index,flags=[];
 let groundLight=[],vertex=[],lamps=[],labels=[],points=[],anchors=[],obj=[],rng;
 let px=0,py=0,pz=0,turn=0,k=1,group=0,dirty=true,program,vbo,dims,camera,offset,position,tint;
 const snow='#e7e8ff',ivory='#fff1d3',red='#cf3743',iron='#334055',wood='#94503d',oak='#d59055',coal='#212139',bronze='#d4a35c',leaf='#387767',pineGreen='#215367',lamp='!ffdb89',bright='!fff1ae',coral='!ff6956',shade='#888eaf';
 function setup(){
  if(!gl)return;
  function shader(kind,src){const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
  program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`
   attribute vec3 p,rgb;
   uniform vec4 dims,camera,pivot;
   uniform vec3 offset,focus;
   uniform float lens;
   uniform vec2 depth;
   uniform mediump vec3 air;
   varying mediump vec3 color,wp;
   varying mediump float fog;
   void main(){
    vec2 b=p.xz-pivot.xy;
    vec3 v=vec3(b.x*pivot.z+b.y*pivot.w+pivot.x,p.y,-b.x*pivot.w+b.y*pivot.z+pivot.y)+offset;
    wp=v;v-=focus;float z=dot(v.xz,camera.yx);
    float d=z*camera.z+v.y*camera.w,w=1.0-lens*d;
    gl_Position=vec4(dims.z*w+dims.x*(camera.x*v.x-camera.y*v.z),dims.w*w+dims.y*(camera.z*v.y-camera.w*z),depth.x*d+depth.y,w);
    color=rgb;fog=1.-exp(-max(0.,-d+.45)*air.x*air.y);
   }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
   precision mediump float;
   varying vec3 color,wp;
   varying float fog;
   uniform vec3 air,mist;
   uniform float river,mode;
   void main(){
    vec3 c=color;
    if(river>.5&&abs(wp.y)<.021){
     float t=air.z,x=wp.x,z=wp.z;
     float wave=sin(27.*z+t*2.3+1.4*sin(x*5.-t))+sin(x*3.6+17.*z-t)+.57*sin(78.*z+2.3*x+1.51*t);
     float n=smoothstep(1.15,2.4,wave);
     c+=vec3(.71,.91,.969)*(.034*wave+.19*n);
     if(river>1.5){
      float ref=1.-smoothstep(0.,.56,abs(abs(x+.11*wave)-1.68));
      ref*=.54+.32*cos(3.5*z+.62*wave)+.14*wave;
      ref+=.68*exp(-4.9*abs(x-.52+.14*wave)-.93*abs(z-4.46));
      c+=vec3(1.,.457,.149)*max(0.,ref)*(.25+1.11*n);
     }
    }
    gl_FragColor=vec4(mix(c,mist,min(.97,fog))*mode,mode);
   }`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const key=name=>gl.getUniformLocation(program,name);
  lensU=key('lens');depthU=key('depth');focusU=key('focus');pivotU=key('pivot');
  mistU=key('mist');airU=key('air');riverU=key('river');modeU=key('mode');
  
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);position=gl.getAttribLocation(program,'p');tint=gl.getAttribLocation(program,'rgb');gl.enableVertexAttribArray(position);gl.enableVertexAttribArray(tint);gl.vertexAttribPointer(position,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(tint,3,gl.FLOAT,false,24,12);
  dims=gl.getUniformLocation(program,'dims');camera=gl.getUniformLocation(program,'camera');offset=gl.getUniformLocation(program,'offset')
 }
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
    const t=index===0?.88:index===4?.95:.995;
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
  drum(0,-.58,0,7.91,7.93,.05,'!ffd484',64);drum(0,-.53,0,7.9,8,.45,['#8ba5c8','#698a4a','#297a96','#476d72','#436354'][index],64);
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
   for(let i of [-1,1])at(i*.247,0,0,-i*.182,i>0?.928:1,()=>{
    const coat=i>0?'#ee554c':'#364e76',hat=i>0?ivory:'#c53c39',scarf=i<0?'#ffab3b':ivory;
    const hair=i<0?'#422e30':'#683e33',mitt=i>0?'#fff6d4':'#cc7148',ink='#29182a';
    for(let j of [-1,1]){
     box(j*.079,.009,.002,.121,.361,.126,iron);
     box(j*.079,.002,.034,.137,.112,.181,wood);box(j*.079,0,.04,.14,.035,.195,coal);
     box(j*.079,.111,.016,.135,.037,.15,scarf);
     const inner=j===-i,b=[j*(inner?.226:.23),inner?.462:.397,inner?.129:.05];
     beam([j*.14,.623,0],[j*.21,.522,.022],.075,coat,7);
     beam([j*.21,.522,.022],b,.065,coat,7);
     ball(...b,.066,mitt,1.12,1,7)
    }
    drum(0,.255,0,.226,.151,.446,coat,12,.807);
    drum(0,.257,0,.228,.225,.022,i>0?'#b33939':'#243559',12,.82);
    for(let j=0;j<3;j++)ball(-.014,.349+j*.107,.178-.013*j,.0147,'#ffe1a3',1,.68,6);
    ball(0,.87,0,.213,'#ffc79b',1,1,12);
    ball(0,.86,-.058,.207,hair,.867,.886,11);
    for(let j of [-1,1]){
     if(i>0){ball(.151*j,.786,-.1,.089,hair,1.65,1);ball(.16*j,.708,-.116,.081,hair,1.076,1)}
     ball(.185*j,.862,0,.047,'#ef976f',1.27,.84);
     ball(.172*j,.904,.083,.04,hair,1.45,.84);
     ball(.076*j,.865,.194,.023,ink,1.37,.68,8);
     ball(.076*j-.004,.874,.209,.0063,'!fff9d8',1,.93,5);
     ball(.111*j,.817,.159,.028,'#fa8980',.56,.54,8);
     beam([0,.791,.197],[.028*j,.800,.195],.0052,'#993937',5)
    }
    for(let j=-1;j<=1;j++)ball(j*.066,.923,.145,.052,hair,.775,.898);
    drum(0,.945,0,.229,.183,.118,hat,16);
    ball(0,1.052,0,.18,hat,.619,1,9);
    drum(0,.919,0,.241,.235,.07,hat,16);
    drum(0,.923,0,.243,.241,.014,i>0?'#ffd39e':'#ffb36a',16);
    ball(0,1.177,0,.065,ivory);
    drum(0,.648,0,.202,.202,.079,scarf,12);
    box(.091,.483,.163,.079,.192,.058,scarf);
    for(let l=0;l<3;l++)box(.062+l*.029,.458,.163,.018,.045,.041,scarf);
    for(let j=0;j<2;j++)box(.09,.503+j*.032,.194,.079,.012,.008,i>0?red:wood)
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

 }
 // One canal runs north-south. The covered boat glides on the right;
 // the open water to its left is also the camera's path through the arch.
 function wick(x,y,z,size=.21){
  at(x,y,z,0,size,()=>{
   ball(0,0,0,1,'!f76936',1.32,1,10);
   for(let j of [-1,1])drum(0,j*1.12-.095,0,.57,.58,.19,bronze,9);
   drum(0,-1.93,0,.072,.087,.76,'!fcab57',5);
   for(let i=0;i<8;i++){
    let a=i*PI/4;beam([sin(a)*.77,-.84,cos(a)*.77],[sin(a)*1.01,0,cos(a)*1.01],.037,'!ffb057',4);
    beam([sin(a)*1.01,0,cos(a)*1.01],[sin(a)*.77,.84,cos(a)*.77],.037,'!ffb057',4)
   }
   glow(0,0,0,3.85,'#ff6926',.61)
  })
 }
 function eaves(w,d,top,rise){
  const tile='#334552',ridge='#566876';
  function p(t,s,j){return [t*(w*.5-.28*(1-s)),top+rise*(1-s)**1.58+.25*s*s*(abs(t)**4),j*d*.5*s]}
  for(let j of [-1,1]){
   for(let i=0;i<18;i++){
    const a=i/9-1,b=(i+1)/9-1;
    for(let l=0;l<4;l++){
     const u=l*.25,v=(l+1)*.25;
     let row=[p(a,u,j),p(a,v,j),p(b,v,j),p(b,u,j)];
     face(j===1?row:row.reverse(),i%3?tile:'#384c5c');
     beam(p(a,u,j),p(a,v,j),.026,ridge,4)
    }
    beam(p(a,1,j),p(b,1,j),.061,'#27333f',5)
   }
   for(let x of [-1,1])for(let l=0;l<4;l++)beam(p(x,l/4,j),p(x,(l+1)/4,j),.063,ridge)
  }
  beam(p(-1,0,1),p(1,0,1),.075,ridge);
  for(let i of [-1,1])beam(p(i,0,1),[i*w*.52,top+rise+.2,0],.058,tile)
 }
 function watersideHouse(x,z,a,s,upper,v){
  at(x,.37,z,a,s,()=>{
   let w=2.64,h=upper?2.89:1.94,wall=v?'#f4ead5':'#e3e4da',trim='#784434';
   box(0,.12,0,w,h-.12,1.95,wall);box(0,0,0,w+.12,.27,2.07,'#6a7982');
   for(let q of [-1,1]){
    box(q*1.297,.15,.973,.102,h-.12,.095,trim);
    for(let step=0;step<4;step++)box(q*(1.32-.15*step),h-.1+step*.182,0,.16,.24,2.03,wall);
    for(let y of [.92,h-.23])box(q*1.327,y,0,.057,.12,2.04,trim);
    for(let j of [-1,1])box(q*1.338,.55,j*.4,.04,.72,.54,'#5e3c36')
   }
   for(let i=-1;i<=1;i++){
    let x=i*.775,dark=(i===0&&v&&!flags[2]); if(i===0&&v&&flags[2])glow(0,1,1.24,1.58,"#ffbb55",.67);
    box(x,.23,.997,.694,1.25,.08,trim);
    box(x,.353,1.042,.555,1.024,.036,dark?'#343840':i===-1?'!ffc377':'!ffe5ae');
    for(let j of [-1,0,1])box(x+j*.143,.35,1.079,.024,1.03,.026,trim);
    for(let j of [.52,1,1.29])box(x,j,1.083,.608,.033,.033,trim);
    if(upper){
     box(x,1.899,1,.663,.741,.08,trim);box(x,1.948,1.041,.546,.62,.028,i===1?'#484854':lamp);
     for(let j of [-.15,0,.15])box(x+j,1.94,1.08,.034,.63,.032,trim)
    }
   }
   box(0,1.51,1.18,w+.22,.095,.71,trim);
   if(upper){
    eaves(w+.49,2.69,h,.77);
    box(0,1.69,1.14,w+.24,.11,.77,'#374654');
    for(let i=-5;i<=5;i++)box(i*.256,1.78,1.49,.052,.39,.047,trim);
    box(0,2.126,1.49,2.89,.06,.068,trim);
   }else eaves(w+.57,2.83,h,.916);
   for(let i of [-1,1]){box(i*1.24,0,1.425,.074,1.54,.08,trim);if(i===1||upper)wick(i*.982,1.205,1.544,.184)}
   for(let i of [-1,1]){box(i*1.3,h-.64,0,.183,.85,2.02,wall);box(i*1.3,h+.2,0,.24,.12,2.13,iron)}
  })
 }
 function willow(x,z,s){
  at(x,.3,z,0,s,()=>{
   const trunk='#554239';
   beam([0,0,0],[.18,1.19,-.067],.155,trunk);beam([.18,1.17,-.067],[-.19,2.38,0],.095,trunk);
   for(let j=0;j<8;j++){
    let a=j*T/8,h=2.51+rng()*.72,x=1.02*sin(a),z=.98*cos(a);
    beam([-.07,1.77,0],[x,h,z],.066,trunk);
    ball(x*.77,h,z*.8,.674,j%2?'#6f926a':'#759761',.61,1,7);
    for(let i=0;i<6;i++){
     let b=a+rng()*.65-.34,u=1.08+rng()*.57,v=.62+rng()*1.59;
     let col=['#80a16a','#9cb369','#537968'][i%3],top=[x*.71,h+.17,z*.75],mid=[u*sin(b),h-.34,u*cos(b)];
     beam(top,mid,.026,col,4);
     let end=[u*sin(b)+.16,h-v,u*cos(b)+.062];beam(mid,end,.018,col,4);
     for(let l=1;l<7;l++){let t=l/7,o=l%2?.08:-.08,X=mid[0]+t*.16,Y=mid[1]*(1-t)+end[1]*t,Z=mid[2]+t*.062;face([[X,Y+.019,Z],[X+o,Y-.04,Z+.04],[X+o*.56,Y-.184,Z+.1]],col)}
    }
   }
  })
 }
 function archBridge(z){
  const len=3.55,W=.664;
  // The inner edge follows a semicircle, leaving the passage open.
  function under(x){return Math.sqrt(max(0,2.1**2-x*x))*.894}
  function deck(x){return .49+1.83*cos(PI*.5*x/len)}
  for(let j=0;j<36;j++){
   const a=(j-18)*len/18,b=(j-17)*len/18,u=under(a),v=under(b),h=deck(a),g=deck(b);
   const c=['#9eaaa8','#849599','#a2acaa','#9fa7a2'][j%4];
   face([[a,h,z-W],[a,h,z+W],[b,g,z+W],[b,g,z-W]],c);
   face([[a,u,z+W],[a,u,z-W],[b,v,z-W],[b,v,z+W]],'#475760');
   for(let s of [-1,1]){
    let f=z+s*W,side=[[a,u,f],[b,v,f],[b,g,f],[a,h,f]];
    face(s>0?side:side.reverse(),c);
    if(u||v)beam([a,u,f],[b,v,f],.085,j%2?'#c3c7bd':'#a3b0af',5);
    beam([a,h+.04,f],[b,g+.04,f],.055,'#c5c2ae',5);
    beam([a,h+.479,f],[b,g+.479,f],.054,'#cdcabc',5);
    if(j%2===0){box(a,h,f,.108,.54,.119,'#b8beb6');ball(a,h+.568,f,.086,'#c9cabd',1,1,5)}
   }
  }
  for(let x of [-1.98,1.98]){
   let h=deck(x);box(x,h,z+.684,.09,1,.091,'#563b2f');beam([x-.32,h+1,z+.69],[x+.32,h+1,z+.69],.04,wood);
   wick(x-Math.sign(x)*.246,h+.706,z+.706,.18)
  }
  couple(.14,z,.866,PI+.025,2.34);
  // Vermilion oiled-paper umbrella with sixteen ribs
  let cx=.156;
  beam([cx,2.98,z+.2],[cx,3.97,z],.026,oak);
  for(let i=0;i<16;i++){
   const p=(j,f)=>[cx+sin(T*j/16)*.96*f,3.99-.337*f-.079*f*f+.096*f*sin(j*T/16),z+.96*f*cos(T*j/16)];
   face([[cx,3.99,z],p(i,1),p(i+1,1)],i%2?'#da3e31':'#ed6240');
   beam(p(i,0),p(i,1),.012,'#ffc281',4)
  }
  ball(cx,4.02,z,.064,bronze);anchor(.11,5.01,z)
 }
 function sampan(){
  moving(1,()=>at(.83,.08,3.21,-.193,1,()=>{
   for(let i=0;i<18;i++){
    const P=(t,s,b)=>[sin(PI*t)**.55*s*b,.068+.35*abs(2*t-1)**3+(b-.354)*1.37,3.62*(t-.5)];
    let a=i/18,b=(i+1)/18;
    for(let s of [-1,1]){
     let side=[P(a,s,.354),P(b,s,.354),P(b,s,.599),P(a,s,.599)];
     face(s>0?side.reverse():side,'#623b29');
     beam(P(a,s,.599),P(b,s,.599),.043,oak,5)
    }
    let u=P(a,1,.41),v=P(b,1,.41);u[1]+=.126;v[1]+=.126;face([[-u[0],u[1],u[2]],[-v[0],v[1],v[2]],v,u],i%2?oak:wood);
   }
   for(let i=0;i<12;i++){
    let p=(j,z)=>[.543*cos(j*PI/12),.415+.726*sin(j*PI/12),z];
    face([p(i,-1),p(i+1,-1),p(i+1,.57),p(i,.57)],i%2?'#334653':'#273645');
    for(let j of [-1,-.51,.025,.58])beam(p(i,j),p(i+1,j),.029,'#b3834f',4)
   }
   beam([0,.58,1.19],[0,1.1,1.19],.027,wood);wick(0,1.045,1.19,.14);
   beam([-.19,.56,-.6],[-1.11,.015,-1.72],.035,oak);
   anchor(.07,2.285,.4)
  }))
 }
 function jiangnan(){
  base('#498183');
  for(let s of [-1,1]){
   for(let j=0;j<17;j++){
     let z=-5.6+j*.684,far=sqrt(59-z*z)-.17;
     let bank=2.22+.21*cos(z*1.6);
     box(s*(far+bank)/2,0,z,far-bank,.373,.698,j%2?'#808c8f':'#95a3a1');
     box(s*(bank+.159),.29,z,.398,.138,.668,'#bcc5ba');
     for(let a=0;a<2;a++)box(s*bank,.016+a*.128,z,.112,.098,.642,'#687779');
     if(!(j%4))drum(s*(bank-.08),.01,z,.093,.085,.619,wood,8)
   }
   for(let j=0;j<3;j++)watersideHouse(s*(4.6+.16*j),-3.79+j*2.986,-s*PI/2,j===2?.925:1,j!==(s>0?2:1),j===2);
   willow(s*3.69,4.37,s===1?.91:1.16);willow(s*3.11,-4.8,.86);
   for(let j=0;j<4;j++)box(s*2.21,.07+j*.092,1.99,.98-j*.185,.094,1.29,'#9da6a5');
   for(let j=0;j<23;j++){
    let a=rng()*T,x=s*(1.89+rng()*.37),z=(rng()>.5?-1:1)*(3.1+rng()*2.46);
    drum(x,.008,z,.09+.08*rng(),.121,.027,'#74a584',8,.74,a);
    if(j%5===0)ball(x,.108,z,.088,'#f89aa5',1.17)
   }
  }
  archBridge(-.77);sampan();
  for(let i=0;i<13;i++){
   let x=(rng()-.5)*3.35,z=(rng()-.5)*12;
   if(abs(z)<1||x>.04&&z>0)continue;
   drum(x,.015,z,.12,.15,.08,'#df8052',7);ball(x,.14,z,.072,lamp,1.32);glow(x,.14,z,.37,'#ffa551',.68)
  }
  for(let i=0;i<135;i++){
   let x=(rng()-.5)*4.33,z=(rng()-.5)*14.36;
   box(x,.004,z,rng()*.27+.03,.004,.013,i%5?'#7faaaa':'#ffcf8c')
  }
  // Teahouse on the bend in the waterway
  watersideHouse(.1,-6.12,.026,1.21,true,false);box(0,.01,-6.25,4,.38,2.8,'#637475');
  for(let j of [-1,1]){box(j*2.13,.34,-5.82,.086,2.97,.086,wood);wick(j*2.13,3.15,-5.88,.244)}
  anchor(3.96,3.51,1.6)
 }
 // The taller figure at home measures 1.478 units. Keep the top of
 // the pup's head ~0.45 units above the paving, including its forehead.
 const pup={x:-2.015,z:3.44,size:.313,facing:1.30};
 function puppy(){
  // A floppy-eared pup in a red collar. Its tail and feet move
  // independently, keeping the paws close to the garden path.
  const biscuit='#e7a04b',toffee='#b76632',cream='#fff2cf',eye='#291e2b';
  at(pup.x,.01,pup.z,pup.facing,pup.size,()=>{
   moving(1,()=>{
    ball(0,.53,-.05,.367,biscuit,.97,1.53,11);
    ball(0,.52,.179,.317,cream,1.12,1.03,9);
    drum(0,.682,.241,.34,.356,.116,red,14);
    ball(0,.666,.586,.069,'!ffd669',1.2,.7,8);
    ball(0,1.01,.302,.429,biscuit,.95,.94,13);
    for(let i of [-1,1]){
     ball(i*.377,.956,.239,.208,toffee,1.41,.932,10);
     ball(i*.146,1.081,.658,.061,eye,1.14,.72,9);
     ball(i*.146-.009,1.097,.702,.017,'!ffffff',1,1,5);
     ball(i*.069,.913,.645,.142,cream,.83,1,9)
    }
    ball(0,.981,.763,.085,eye,.692,.63,10);
    ball(0,.804,.696,.078,'#ff8081',1,.71,8);ball(0,1.228,.587,.088,cream,1.7,.61,7);
    anchor(0,4.675,.195);
   });
   moving(2,()=>{
    beam([0,.535,-.444],[0,.74,-.71],.089,biscuit);
    beam([0,.74,-.71],[0,1.035,-.79],.092,biscuit);
    ball(0,1.052,-.79,.1,cream,1.23,1,7)
   });
   for(let i=0;i<4;i++)moving(i+3,()=>{
    let x=i%2?.197:-.197,z=i<2?.236:-.328;
    drum(x,.063,z,.109,.135,.395,biscuit,8);
    ball(x,.092,z+.055,.135,cream,.78,1.166,8)
   })
   moving(7,()=>{
    drum(0,-.016,-.067,.52,.49,.016,'#4d5740',12,1.34)
   })
  });
  at(-3.81,.03,1.28,.49,.584,()=>{
   box(0,0,0,1.57,1.02,1.38,'#d57a4a');box(0,0,.697,.73,.586,.053,'#372327');
   ball(0,.57,.708,.375,'#382427',.893,.095);
   roof(0,1.07,0,1.91,1.78,.573,'#445c72');drum(.39,.012,1.14,.256,.194,.167,red,12);drum(.39,.179,1.14,.178,.178,.01,'#9fdbea',12)
  })
 }
 function puppyMotion(t,active){
  const s=active?t:0,phase=.5-.5*cos(PI*transit),run=4*phase*(1-phase);
  const step=sin(15*s),hop=run*.027*abs(step),y=.003+hop+.004*sin(3.6*s);
  const x=phase*1.41,z=phase*.166;
  const yFloor=.01+.061*limit((phase-.86)/.14,0,1);
  // Round the path and turn to look at the arrivals. Rotate each
  // connected part around a common origin, then wag about the tail root.
  const yaw=-1.1*phase+.08*sin(2*s)*(1-run),az=pup.facing+yaw;
  const base=[pup.x,0,pup.z],tailLength=-.444*pup.size;
  const tx=sin(pup.facing)*tailLength,tz=cos(pup.facing)*tailLength;
  for(let i=1;i<=7;i++){
   const part=obj[i],o=part.offset;
   o[0]=x;o[1]=yFloor-.01+(i===7?0:y);o[2]=z;
   part.pivot=base;part.twist=yaw;
   if(i===2){
    part.pivot=[pup.x+tx,0,pup.z+tz];
    part.twist+=sin(s*11)*(.73+.29*phase);
    o[0]+=sin(az)*tailLength-tx;o[2]+=cos(az)*tailLength-tz
   }else if(i>=3&&i<=6){
    const a=(i===3||i===6?1:-1)*step;
    o[0]+=.076*a*run*sin(az);o[2]+=.076*a*run*cos(az);
    o[1]=yFloor-.01+max(0,a)*.067*run
   }
  }
 }
 // The land beyond each miniature is visible from the travelling camera.
 function horizon(){
  moving(objCount(),()=>{
   const water=index===2||index===3;
   const grounds=['#bdcce0','#91af65','#4991ad','#578688','#6c945d'];
   box(0,-.197,0,66,.183,66,grounds[index]);
   if(water){
    for(let j=0;j<364;j++){
     let x=rng()*50-25,z=rng()*50-25;
     if(x*x+z*z<64)continue;
     box(x,-.011,z,.13+rng()*1.57,.012,.039+rng()*.067,j%4?'#76acbd':'#bad6cd')
    }
    if(index===2){
     for(let j=0;j<19;j++){
      let a=j*T/19;
      ball(21*sin(a),-.52,21*cos(a),2.06+rng()*1.97,'#556779',.4+rng()*.63,1,7)
     }
     boat(10.5,-6.7,.275,.82);boat(11,6,-.42,1.37);boat(-13,-3,1,1.09)
    }else{
     for(let j=0;j<15;j++){
      let a=T*j/15;ball(17.1*sin(a),-1.85,17*cos(a),3.92,'#678681',.899+rng()*1.37,1,7)
     }
     for(let j=0;j<10;j++){
      let a=j*T/10,x=15.22*sin(a),z=15.22*cos(a);
      at(x,0,z,a+PI,1,()=>{
       box(0,0,0,3.5,2.8,2.36,'#cbdbce');roof(0,2.89,0,3.97,2.9,.97,iron);
       for(let i=-2;i<=2;i++)box(i*.59,1.255,1.189,.28,.807,.04,i%3?wood:lamp)
      })
     }
    }
   }else{
    for(let i=0;i<132;i++){
     let a=T*i/132,r=8.51+rng()*6.843,x=sin(a)*r,z=cos(a)*r;
     if(z>0&&abs(x)<3)continue;
     if(index===0){
      if(i%6===0){
       drum(x,0,z,.53,.044,.942,snow,6)
      }else ball(x,-.085,z,.122+rng()*.413,snow,.55,1,5)
     }else{
      if(i%2===0)drum(x,-.02,z,.158,.021,.352,pineGreen,5);
      ball(x,.14,z,.096,i%4?'#ffc77e':'#ff7d69',.84,1,5)
     }
    }
    for(let i=0;i<50;i++){
     let a=T*i/50,r=15.64+rng()*5.65,h=1.85+rng()*4.38,x=sin(a)*r,z=cos(a)*r;
     if(index===0&&i%2===0){
      at(x,0,z,PI+a,1,()=>{
       box(0,0,0,2.56,h,1.64,'#435371');
       for(let j=0;j<5;j++)for(let l=.6;l<h-.37;l+=.66)box((j-2)*.46,l,.83,.25,.37,.04,rng()>.52?lamp:'#253655')
      })
     }else{
      drum(x,0,z,.147,.09,h*.68,wood,5);drum(x,h*.17,z,h*.35,0,h*.86,index===1?'#658765':'#284459',7);
      if(index===0)drum(x,h*.426,z,h*.26,0,h*.67,snow,7)
     }
    }
   }
  })
 }
 function objCount(){return vertex.length}

 function home(){
  base('#88a869');sakura(-4.41,-2.34,1.09,1);
  for(let [x,z,s] of [[3.91,-4.29,3.64],[4.92,-2.88,4.37],[5.69,-1.31,3.21],[-2.16,-5.4,3.26],[1.03,-5.54,4.09],[-5.99,-1.01,2.41]])pine(x,z,s);
  for(let i=0;i<8;i++)box(0,.023,1.79+i*.788,1.46,.047,.689,i%2?'#e0a36d':'#eabd88');
  at(.02,.08,-1.24,0,1,()=>{
   let lit=flags[0]?bright:'!ffc461';
   box(0,0,0,6.56,.35,4.46,wood);box(0,.34,0,6,2.64,3.7,'#ffdcaf');
   for(let j=0;j<8;j++)box(0,.42+.32*j,0,6.064,.037,3.73,'#e4a372');
   roof(0,3,0,6.72,4.52,1.9,'#b13b40');
   for(let i=-3.15;i<3.16;i+=.22)beam([i,3.01,2.26],[i*.81,4.91,0],.042,'#d55847');
   box(2.02,3,-.39,.56,2.34,.58,wood);box(2.02,5.21,-.39,.72,.216,.69,coal);
   for(let i of [-1,1]){
    box(i*1.77,.81,1.9,1.37,1.59,.178,wood);
    for(let j=0;j<2;j++)for(let t=0;t<2;t++)box(i*1.77-.294+t*.59,1+j*.631,2.018,.538,.566,.114,lit);
    box(i*1.77,.77,2.1,1.52,.155,.33,iron);glow(i*1.77,1.64,2.1,1.79,'#ffac41',flags[0]?.8:.49);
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
  flowers(312,(x,z)=>abs(x)<1.4||abs(x)<3.45&&z<2.23||x> -2.63&&x<0&&z>2.81&&z<4.24);
  couple(0,3.04,1.19,0,.07);
  // The letter box and a puppy near the fence.
  at(1.51,0,5.65,.24,1,()=>{box(0,0,0,.17,1.16,.18,wood);box(0,1,0,.78,.67,.85,red);box(0,1.46,.444,.51,.08,.04,coal);box(0,1.68,0,.921,.094,.976,wood);box(0,1.06,.438,.33,.19,.04,ivory);anchor(0,2.29,0)});
  puppy();
  streetlight(-3.49,5.11,2.29);streetlight(4.41,2.8,2.43)
 }
 // Small keepsakes recur at several scales. Their coordinates are local to
 // each miniature, so highlights and moving parts stay fixed in perspective.
 function loveLetter(x,y,z,a,s){
  at(x,y,z,a,s,()=>{
   box(0,0,0,.37,.232,.035,'#fff5cf');
   for(let j of [-1,1])beam([j*.182,.225,.023],[0,.106,.023],.005,'#d79d69',4);
   ball(0,.107,.024,.036,red,1,.35,7);
   ball(-.006,.112,.036,.014,'#ffb067',1,.35,5)
  })
 }
 function porcelain(x,y,z,side){
  at(x,y,z,0,1,()=>{
   for(let i of [0,1,2,3,4,5,6]){
    const p=j=>[side*(.172+.095*sin(PI*j/7)),.211+.103*cos(PI*j/7),0];
    beam(p(i),p(i+1),.019,ivory)
   }
   drum(0,.29,0,.196,.196,.016,'#e4ae56');
   drum(0,.077,0,.184,.186,.018,'#ee9383');
   for(let sign of [-1,1]){
    ball(.026*sign,.206,.191,.029,red,1,.4);
    face([[0,.146,.193],[sign*.05,.196,.193],[0,.206,.204]],red)
   }
  })
 }
 function frost(){
  at(-2.94,.012,5.846,.47,.91,()=>{
   shadow(0,0,.54,.4);
   ball(0,.362,0,.409,snow,1.02,1,11);
   ball(0,.9,.03,.308,'#fffafa',.98,1,11);
   drum(0,.622,.014,.31,.288,.118,red);
   box(-.133,.392,.32,.103,.34,.055,red);
   for(let q of [.434,.477])box(-.133,q,.351,.103,.018,.01,'#fff8c2');
   for(let q of [.241,.38,.508])ball(.08,q,.393,.034,coal);
   beam([0,.891,.295],[.057,.909,.529],.043,'#ff9544');
   for(let s of [-1,1]){
    ball(s*.103,.955,.303,.036,coal);
    beam([s*.293,.464,0],[s*.633,.744,.082],.028,wood);
    beam([s*.477,.612,.048],[s*.493,.762,.021],.017,wood)
   }
   drum(0,1.094,.024,.354,.36,.045,iron,10);
   drum(0,1.134,.024,.22,.245,.229,iron,10);
   drum(0,1.161,.024,.23,.237,.061,red,10);
   drum(0,1.353,.024,.247,.247,.039,snow,9)
  });
  for(let i=0;i<2;i++)for(let j=0;j<7;j++){
   let x=-1.55+i*.44+sin(j*.66)*.09+(j%2?.086:-.086);
   let z=3.10-j*.438-.104*i;
   drum(x,1.57>z&&z>.477?.092:.0587,z,.063,.061,.003,'#8997b7',8,1.59)
  }
  for(let j of [-1,1]){
   const x=-1.48+j*2.21;
   beam([x,1.738,1.54],[x,1.427,1.54],.012,bronze);
   wick(x,1.29,1.54,.165)
  }
  at(-1.32,.454,6.47,.17,.68,()=>{
   for(let j of [-1,1]){
    let x=j*.265;
    drum(x,.01,0,.149,.186,.378,j>0?red:pineGreen,9);
    drum(x,.384,0,.195,.189,.056,ivory,9);
    drum(x,.154,0,.17,.189,.13,'#e1af77',9)
   }
  })
 }
 function picnic(){
  at(.46,.041,.44,-.19,1,()=>{
   for(let j of [-1,1])porcelain(j<0?.06:.89,0,.93,j);
   for(let j=0;j<12;j++){
    let angle=j*T/12;
    ball(-.49+.376*sin(angle),.47,.08+.376*cos(angle),.073,ivory,1.09,1);
    if(!(j%2))ball(-.49+.321*sin(angle),.68,.08+.321*cos(angle),.047,leaf,.47,.94,5)
   }
   drum(-.49,.291,.08,.425,.425,.045,'#ffeac3',12);
   for(let j of [-1,1]){
    let x=-.49+j*.087;
    drum(x,.52,.08,.022,.022,.185,j<0?'#f36e6a':'#6893b7',6);
    ball(x,.743,.08,.034,'!ffdb6e',1.72,1,6);glow(x,.742,.08,.193,'#ffad50',.83)
   }
   at(1.55,.041,.365,-.47,.865,()=>{
    box(0,.013,0,.721,.098,.527,'#975d36');
    box(.012,.05,.005,.691,.056,.54,ivory);
    box(0,.111,0,.723,.027,.543,'#225454');
    box(0,.14,0,.423,.005,.202,'#f9ca83');
    box(0,.145,0,.397,.004,.17,'#337668');
    box(.132,.05,.286,.069,.013,.139,red)
   })
  });
  // A hand-folded paper pinwheel on each side of the path.
  for(let [x,z,s] of [[3.11,2.465,.91],[-2.04,3.714,.86]]){
   drum(x,.019,z,.023,.021,s,wood,5);
   for(let i=0;i<4;i++){
    const p=(a,r,h)=>[x+r*sin(a),s+r*cos(a),z+h],u=i*PI/2;
    face([p(0,0,.079),p(u,.329,.011),p(u+.89,.31,.097)],i%2?'#f55168':'#ffca5f');
    face([p(0,0,.08),p(u+.89,.31,.098),p(u+1.03,.157,.14)],ivory)
   }
   ball(x,s,z+.081,.049,bronze)
  }
 }
 function shore(){
  // Soft, striped lifebuoys hung on the pier and a rope between its posts.
  for(let side of [-1,1]){
   let x=.28+side*.97;
   for(let j=0;j<5;j++){
    let p=q=>[x,.84-.163*sin(PI*q),1.04+1.014*(j+q)];
    for(let k=0;k<5;k++)beam(p(k/5),p((k+1)/5),.019,ivory,4)
   }
   for(let i=0;i<20;i++){
    const p=j=>[x+.049*side,.682+.287*sin(T*j/20),4.12+.287*cos(T*j/20)];
    beam(p(i),p(i+1),.059,i%5>1?red:ivory,7)
   }
  }
  for(let j=0;j<4;j++){
   const x=1.87+j*.79,y=3.69+sin(j*.92),z=-3.52;
   moving(2+j,()=>{
    for(let d of [-1,1]){
     face([[x,y,z],[x+.28*d,y+.21,z],[x+.22*d,y+.067,z+.045]],'!fff4dd');
     face([[x+.22*d,y+.067,z+.045],[x+.28*d,y+.21,z],[x+.52*d,y+.093,z]],'!fff4dd');
     beam([x+.28*d,y+.21,z],[x+.52*d,y+.093,z],.011,'!fff4dd',4)
    }
    ball(x,y,z,.046,ivory,.65,2,5)
   })
  }
  for(let j=0;j<7;j++){
   const x=-1.68+.522*j,z=1.128+.27*sin(j*2.13);
   for(let i=0;i<5;i++){
    let a=i*T/5+.18*j;
    const p=(a,r)=>[x+sin(a)*r,.366,z+cos(a)*r];
    face([[x,.42,z],p(a-.56,.047),p(a,.156),p(a+.56,.047)],j%2?'#fb744f':'#e68442')
   }
  }
 }
 function canal(){
  // Petalled lotus lights on the canal, seen nearly at eye level.
  for(let [x,z,r] of [[-.17,4.273,.85],[-1.454,2.239,.77],[-1.19,-2.555,1],[1.061,-3.7,.73],[1.319,-2.14,1.12]]){
   at(x,.026,z,x+z,r,()=>{
    drum(0,0,0,.17,.2,.034,'#508475',10);
    for(let i=0;i<9;i++){
     const pt=(u,r,h)=>[r*sin(T*u/9),h,r*cos(T*u/9)];
     const a=pt(i,0,.013),b=pt(i-.57,.159,.093),d=pt(i+.57,.159,.093),tip=pt(i,.207,.174);
     face([a,b,tip],i%2?'#f58476':'#f6aa90');
     face([tip,d,a],i%2?'#ffbba7':'#fb928a')
    }
    ball(0,.131,0,.065,bright,1.57,1);
    glow(0,.146,0,.467,'#ffa247',.74)
   })
  }
  // Two tea bowls and a low table on the illuminated terrace.
  at(-.18,.385,-4.822,.03,.79,()=>{
   for(let i of [-1,1]){
    drum(i*.688,.012,0,.143,.159,.295,wood,8);
    drum(i*.688,.305,0,.231,.231,.067,oak,10)
   }
   drum(0,.02,0,.138,.11,.39,wood,9);drum(0,.41,0,.52,.52,.081,oak,16);
   for(let j of [-1,1]){drum(j*.265,.51,.082,.057,.104,.131,ivory,11);drum(j*.265,.642,.082,.086,.087,.009,wood)}
   ball(-.056,.645,-.196,.148,'#9bb4a6',.864,1,10);
   drum(-.056,.766,-.196,.087,.042,.045,ivory,8);
   beam([.012,.664,-.17],[.15,.75,-.17],.046,'#86ab9e');
  })
 }
 function garden(){
  // A small envelope in the mailbox and a wreath just above the door.
  at(1.51,0,5.65,.24,1,()=>loveLetter(0,1.473,.475,0,1.16));
  for(let i=0;i<14;i++){
   let a=T*i/14;
   let x=.02+.257*sin(a),y=1.4+.257*cos(a);
   ball(x,y,.91,.068,i%2?pineGreen:leaf,1,1,6);
   if(i%3===1)ball(x,y,.969,.033,red)
  }
  for(let j of [-1,1]){
   ball(.02+j*.072,1.136,1,.085,red,.72,.38,6);
   beam([.02,1.151,1],[.02+j*.048,1.004,1],.023,red);
   let x=.02+j*1.77;
   for(let i of [-1,1]){
    // Draped linen curtains framing the warm panes.
    const side=x+i*.603;
    face([[side,2.308,.876],[side-i*.339,2.308,.876],[side-i*.092,1.611,.881],[side,1.605,.88]],'#ffb88b');
    face([[side,1.65,.877],[side-i*.09,1.67,.88],[side-i*.24,1.09,.88],[side,1.09,.878]],'#ce6f58');
    ball(side-i*.05,1.628,.908,.052,bronze,.87,.7,6)
   }
   box(x,.817,1.119,1.364,.188,.282,wood);
   for(let i=-3;i<=3;i++){
    const x1=x+i*.18,h=1.087+.041*cos(i*3);
    ball(x1,h,1.118,.092,leaf,1.26,1,6);
    ball(x1,h+.08,1.145,.071,i%2?'#ff9267':'#fff7cc',1,1,6)
   }
  }
  ball(.02,1.149,1.022,.052,bronze);
  // A ball on the grass and a pair of wellies by the steps.
  ball(-1.321,.116,3.197,.115,'#fe724b',1,1,10);
  drum(-1.321,.093,3.197,.116,.116,.05,'#ffd881',11);
  for(let j of [-1,1]){
   let x=1.21+j*.107;
   drum(x,.06,1.349,.095,.101,.31,'#e9a733',9);
   drum(x,.366,1.349,.104,.104,.026,ivory,9);
   drum(x,.388,1.349,.086,.086,.006,wood,9);
   ball(x,.096,1.438,.101,'#efa943',.774,1.65);
   drum(x,.016,1.421,.104,.104,.042,wood,10,1.65)
  }
 }
 // Tie one-way motion to the distance travelled. Ambient motion uses scene time.
 function animatedDetails(t,v){
  const q=v?v.q:0,b=v?v.amount:0;
  const rise=(from,to)=>{let x=limit((q-from)/(to-from),0,1);return b*x*x*(3-2*x)};
  const o=obj[1].offset;
  if(index===0){
   let slide=rise(.01,.37);
   o[0]=mix(o[0],2.098*slide,b);o[2]=o[0]*.115;
  }else if(index===1){
   o[1]+=rise(.29,.86)*.62;o[0]=.175*sin(t*.61)*b;
  }else if(index===2){
   o[2]=mix(o[2],-.94*rise(.158,.88),b);
   for(let j=0;j<4;j++){
    let wing=obj[2+j];
    wing.offset=[1.82*sin(t*.38+j*.43),.29*cos(t*1.34-j)+.44*sin(t*.67+j*.43),1.42*cos(t*.38+j*.43)]
   }
  }else if(index===3){
   o[2]=mix(o[2],-.71*rise(.054,.71)+.11*sin(t*.81),b);
   o[0]=.11*sin(t*.633)*b;
  }
 }
 function atmosphericDetails(t){
  ctx.save();
  if(index===0||index===1||index===4||index===3){
   const steam=index===0?[[-1.5,.754,6.511],[-1.14,.754,6.444]]:index===1?[[.339,.41,1.362],[1.161,.41,1.523]]:index===4?[[2.04,5.48,-1.63]]:[[-.388,.897,-4.82],[.028,.897,-4.82]];
   for(let [x,y,z] of steam){
    const hearth=index===4;
    let [u,v,d,s,w]=project([x,y,z]);
    if(w<.21||d>=near||u< -75||u>width+75||v<0||v>height*1.36||blend>.51&&w>(hearth?4:2.44)||index===3&&(framing<.525||framing>.76))continue;
    let h=hearth?1.47:.378;
    for(let j=0;j<11;j++){
     const p=(t*(hearth?.413:.527)+x+12+j/11)%1;
     const dx=h*(.117*sin(t*2.1-p*6.9+x)*p+(hearth?.57*p*p:.12*p*p)),r=s*h*(.037+.141*p);
     if(r>0)radial(ctx,u+s*dx,v-h*p*s,r,r*1.57,'#fff8e5',sin(PI*p)*(hearth?.17:.31))
    }
   }
  }
  if(index===2){
   const [u,v,d,k,w]=project([-2.07,5.59,-1.65]);
   if(w>.04&&d<near&&u> -width*.24&&u<1.24*width&&v> -height*.14&&v<height*.85){
    // A revolving light sweeps along the horizon, with a glint when it looks our way.
    const phase=t*.944-azimuth+.55,reach=k*min(4.6,width*1.5/k)*sin(phase);
    if(abs(reach)>1){
     let g=ctx.createLinearGradient(u,v,u+reach,v);
     g.addColorStop(0,'#fff48eb3');g.addColorStop(.38,'#ffdf8442');g.addColorStop(1,'#ffd88a00');
     ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.globalAlpha=.68;
     ctx.beginPath();ctx.moveTo(u,v-.102*k);ctx.lineTo(u+reach,v-abs(reach)*.076);ctx.lineTo(u+reach,v+abs(reach)*.222);ctx.lineTo(u,v+.1*k);ctx.fill();
    }
    let r=min(width*.25,k*.92);
    radial(ctx,u,v,r,r,'#ffe087',.35+.49*max(0,cos(phase))**6)
   }
  }
  ctx.restore()
 }

 function upload(){
  if(!gl)return;let all=new Float32Array(obj.reduce((sum,g)=>sum+g.v.length,0));let n=0;
  for(let section of obj){section.start=n/6;all.set(section.v,n);n+=section.v.length}
  gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW)
 }
 function make(n,bits,reset=true){
  index=n;flags=bits;
  if(reset){transit=prevT=0;angle=[.244,-.24,.315,.245,-.302][n];tilt=[.422,.442,.395,.477,.398][n];zoom=1}
  groundLight=[];vertex=[[]];lamps=[];labels=[];anchors=[];points=[];rng=seed(n+428);group=0;
  [campus,spring,coast,jiangnan,home][n]();
  [frost,picnic,shore,canal,garden][n]();
  shadeModel();horizon();obj=vertex.map(v=>({v:new Float32Array(v),offset:[0,0,0]}));
  vertex=null;upload();dirty=true;return anchors.length
 }
 function resize(w,h,ratio,flat){
  width=w;height=h;wide=flat;pixel=gl?ratio:min(ratio,sqrt(460000/(w*h)));
  canvas.width=overlay.width=round(width*pixel);canvas.height=overlay.height=round(height*pixel);ctx.setTransform(pixel,0,0,pixel,0,0);
  if(gl)gl.viewport(0,0,canvas.width,canvas.height);
  dirty=true
 }
 let cosa,sina,cost,sint;
 // Perspective-correct depth and near-plane clipping on phones without WebGL.
 let bit=null,depth=null,data=null;
 function paintSoft(){
  const w=canvas.width,h=canvas.height;
  if(!bit||bit.width!==w||bit.height!==h){bit=paper.createImageData(w,h);depth=new Float32Array(w*h);data=new Uint32Array(bit.data.buffer)}
  data.fill(0);depth.fill(-100);
  let color;
  function tri(A,B,C){
   const f0=1/(1-lens*A[2]),f1=1/(1-lens*B[2]),f2=1/(1-lens*C[2]);
   const x0=pixel*(cx+scale*A[0]*f0),p=pixel*(cx+scale*B[0]*f1),q=pixel*(cx+scale*C[0]*f2);
   const x1=max(0,Math.floor(min(x0,p,q))),x2=min(w-1,Math.ceil(max(x0,p,q)));if(x2<x1)return;
   const y0=pixel*(cy-scale*A[1]*f0),r=pixel*(cy-scale*B[1]*f1),s=pixel*(cy-scale*C[1]*f2);
   const y1=max(0,Math.floor(min(y0,r,s))),y2=min(h-1,Math.ceil(max(y0,r,s)));if(y2<y1)return;
   let dx1=p-x0,dx2=q-x0,dy1=r-y0,dy2=s-y0;
   const area=dx1*dy2-dx2*dy1;if(abs(area)<.004)return;
   const d0=A[2]*f0,d1=B[2]*f1-d0,d2=C[2]*f2-d0;
   dx1/=area;dx2/=area;dy1/=area;dy2/=area;
   for(let yy=y1;yy<=y2;yy++)for(let xx=x1;xx<=x2;xx++){
    let fx=xx+.5-x0,fy=yy+.5-y0,u=fx*dy2-fy*dx2,t=fy*dx1-fx*dy1;
    if(u<-.00002||t<-.00002||u+t>1.00002)continue;
    let at=yy*w+xx,d=d0+u*d1+t*d2;
    if(d>=depth[at]){depth[at]=d;data[at]=color}
   }
  }
  for(let j=0;j<obj.length;j++){
   const v=obj[j].v,outer=j===obj.length-1;if(outer&&blend<.56)continue;
   for(let i=0;i<v.length;i+=18){
    let a=local(v[i],v[i+1],v[i+2],j),b=local(v[i+6],v[i+7],v[i+8],j),c=local(v[i+12],v[i+13],v[i+14],j);
    let low=min(a[2],b[2],c[2]),high=max(a[2],b[2],c[2]);if(low>=near||high< -55)continue;
    let f=blend?1-(outer?limit((blend-.56)*4,0,1):1)*Math.exp(-max(0,.45-(a[2]+b[2]+c[2])/3)*blend*(rainy?.074:.036)):0;
    color=0xff000000|round(mix(v[i+5],haze[2],f)*255)<<16|round(mix(v[i+4],haze[1],f)*255)<<8|round(mix(v[i+3],haze[0],f)*255);
    if(high<near)tri(a,b,c);
    else{
     let points=[],p=c;for(let q of [a,b,c]){
      if((q[2]<near)!==(p[2]<near)){
       let f=(near-p[2])/(q[2]-p[2]);
       points.push([mix(p[0],q[0],f),mix(p[1],q[1],f),near])
      }
      if(q[2]<near)points.push(q);p=q
     }
     for(let k=2;k<points.length;k++)tri(points[0],points[k-1],points[k])
    }
   }
  }
  paper.putImageData(bit,0,0)
 }

 let transit=0,prevT=0;
 // Particles occupy fixed world-space regions. Passing close to them changes
 // their projection and apparent speed. Only the front layer covers scenery.
 function airborne(t){
  if(index===3)return;
  const snow=index===0,petals=index===1,sea=index===2;
  const n=snow?740:petals?434:sea?338:376;
  const range=sea?9:8;
  ctx.save();
  for(let i=1;i<=n;i++){
   const phase=i*15.293;
   let x=sin(i*41.33)*range,z=cos(i*122.716)*range;
   const seed=(i*.75487766)%1;
   let y=0;
   if(snow||petals){
    y=6*((seed+4000-t*(.056+(i%8)*.003))%1);
    x+=sin(phase+t*.61)*.47;z+=.39*cos(t*.97+phase)
   }else{
    y=(sea?.084:.98+sin(t*.73+phase)*.475)+seed*(sea?.063:.8);
    if(sea&&(x<1.88&&z<2.29||abs(x-.26)<1.29&&z>0))continue;
    x+=.38*cos(phase+t*.914);z+=.31*sin(t*.61+phase)
   }
   const [u,v,d,k,w]=project([x,y,z]);
   if(w<.038||d>=near||u< -16||u>width+16||v<0||v>height)continue;
   const distance=w/lens;
   if(distance>5.2||distance<.16||sea&&v<height*.5)continue;
   const opacity=blend*min(1,(5.2-distance)*.31,(distance-.16)*2.9);
   let r=limit(k*(.0045+seed*.009)*(petals?1.61:1),.53,13);
   if(petals||snow){
    ctx.globalAlpha=opacity*(snow?.74:.92);
    ctx.fillStyle=snow?'#fff7ee':i%2?'#ffbbce':'#ffe2e5';
    ctx.beginPath();ctx.ellipse(u,v,r,r*(petals?.25+.38*abs(sin(t*1.9+phase)):1),phase+t*.94,0,T);ctx.fill()
   }else{
    const a=.52+.48*sin(t*1.63+phase);
    ctx.globalAlpha=opacity*a;
    if(sea)star(ctx,u,v,r*.87,'#fff1be',false);
    else{
     r*=.77;radial(ctx,u,v,r*5,r*5,'#ffbd4b',.4);
     ctx.fillStyle='#ffffaf';ctx.beginPath();ctx.arc(u,v,r*.74,0,T);ctx.fill()
    }
   }
  }
  ctx.restore()
 }
 // A path is a list of eye and look-at positions. The view interpolates
 // continuously from an orthographic diorama into a moving pinhole camera.
 const tours=[
  [[5.27,3.64,8.96, 1.32,1.63,4.45],[4.06,1.84,8.87, 1.28,1.09,6.09],[1.22,1.84,8.15, -.57,1.63,4.25],[-1.686,3.26,6.07, -1.48,1.84,1.67],[-1.49,3.502,3.963, -1.48,1.69,1.337],[-1.48,1.452,2.908, -1.48,1.265,.666],[-1.476,.926,1.549, -1.4,1.143,-1.69],[-1.45,.99,.245, -1.44,1.42,-2.14],[-1.25,1.43,-.16, -.144,2.05,-1.93],[.2,2.45,.051, 1.69,3.59,-1.28],[.53,3.95,1.09, 2.2,4.41,-1.048],[.31,5.51,3.079, 1.05,3.93,-.39]],
  [[5.84,3.8,8.1, .59,1.36,-.24],[4.38,1.4,5.978, .92,1.12,-.52],[2.99,1.116,4.11, .51,1.16,-.5],[.86,.865,3.15, .13,.729,.19],[-1.62,.93,2.77, .14,.813,.115],[-2.18,1.39,1.31, .61,1.26,-.53],[-1.442,1.471,1.102, .82,1.281,-.544],[-.986,1.729,1.52, .973,1.53,-.464],[-.57,2.389,2.211, 3.048,3.28,-.758],[.688,3.43,2.744, 4.185,4.997,-1.322],[2.173,4.45,3.377, 4.49,5.27,-1.06]],
  [[1.11,3.1,9.98,.26,1.91,3.11],[.24,1.8,8.5,.34,1.51,4.46],[-1.33,1.51,6.88,.31,1.48,4.54],[-2.78,1.132,4.51,-.001,1.354,2.49],[-3.557,1.505,2.595,-1.81,2.48,-1.48],[-2.785,2.03,1.57,-2.06,4.733,-1.6],[-.82,3.12,1.18,-2.17,4.927,-1.62],[.97,3.711,1.2,2.149,2.11,-1.57],[3,2.81,3.11,4.56,1.86,.46],[4.82,1.21,4.5,4.62,1.31,.03],[6.7,1,5.27,4.62,1.7,1.12]],
  [[4.28,4.09,8.87, .42,2.06,.21],[3.23,2.67,9.18, .48,1.82,.48],[1.098,1.16,7.771, .32,1.41,1.52],[-.41,.772,5.539,.424,1.014,2.464],[-.844,.68,3.916,.703,.83,1.724],[-.87,.64,2.449,.12,1.01,-1.17],[-.621,.69,.92, -.04,.885,-2.798],[-.45,.666,-.644,-.17,.902,-4.38],[-.26,.798,-2.026,.128,1.239,-4.361],[.599,1.135,-3.142,-.62,1.281,-4.95],[1.102,1.735,-3.667,-.836,1.89,-2.494],[.536,2.896,-3.94,.06,3.205,-.81],[-.298,3.327,-3.245,.097,3.166,-.778],[-.814,3.44,-2.988,.14,3.33,-.77]],
  // Walk through the open gate, turn towards the puppy, then take a few
  // steps to the right. The dog stops beside the couple on the path.
  [[-3.04,2.48,9.87, -.56,1.52,2.19],[-1.73,1.67,8.58,-.49,1.22,2.723],[-.573,1.32,7.416,-.664,1.123,2.891],
   [-.115,1.186,6.585,-.882,.859,3.287],[-.228,1.082,6.07,-.514,.795,3.27],[-.615,.943,5.553,-.278,.773,3.22],
   [-.768,.885,5.322,-.168,.762,3.199],[-.39,1.101,5.31,-.12,.833,3.147],[.178,1.286,5.24,-.12,.91,3.024],
   [.861,1.439,5.03,-.221,1.023,3.119],[1.642,1.532,4.251,-.272,1.105,2.776],[2.293,1.65,3.62,.11,1.379,2.119],
   [2.764,1.77,3.998,.365,1.628,1.67],[1.983,1.877,4.777,.005,1.481,2.32],[.827,1.695,5.971,-.091,1.218,2.559],[.014,1.361,6.588,-.15,1.004,2.887]]
 ];
 const mix=(a,b,v)=>a+(b-a)*v,limit=(a,l,h)=>min(h,max(l,a));
 function rail(q){
  let arr=tours[index],n=arr.length-1,t=limit(q,0,1)*n,i=min(n-1,Math.floor(t)),s=t-i;
  let A=arr[max(0,i-1)],B=arr[i],C=arr[i+1],D=arr[min(i+2,n)];
  return B.map((v,j)=>.5*(2*v+(C[j]-A[j])*s+(2*A[j]-5*v+4*C[j]-D[j])*s*s+(-A[j]+3*v-3*C[j]+D[j])*s*s*s))
 }
 let focus=[0,0,0],lens=0,near=39,depthA=-.025,depthB=0,blend=0,framing=0,azimuth=0;
 let lensU,depthU,focusU,pivotU,mistU,airU,riverU,modeU;
 let haze=[.64,.71,.79],rainy=false;
 function aim(a,v){
  blend=v?.amount||0;framing=v?.q||0;
  let elev=tilt,base=(wide?min(width*.032,height*.059):min(width*.0572,height*.03745))*zoom;
  cx=width*(wide?.276:.5);cy=height*(wide?.598:.525)+.18*base;
  scale=base;lens=0;focus=[0,0,0];
  if(blend>0){
   let [x,y,z,tx,ty,tz]=rail(framing);
   if(index===4&&width>height)ty-=.096*sin(framing*PI);
   // A hint of motion from walking or floating, tied to distance travelled.
   // Stopping the camera freezes it, without freezing snow or water.
   if(!v.steady){
    const rhythm=framing*PI*[22,19,9,8,18][index],w=sin(PI*framing);
    const lateral=.034*w*sin(rhythm),bob=(index===3?.022:.016)*w*sin(rhythm*2);
    x+=lateral;y+=bob;tx+=lateral*.45;ty+=bob*.41
   }
   const l=hypot(x-tx,y-ty,z-tz)||.001;
   const yaw=Math.atan2(x-tx,z-tz),pitch=Math.asin(limit((y-ty)/l,-1,1));
   const heading=yaw+(v.yaw||0),look=limit(pitch+(v.pitch||0),-1.22,1.32);
   const turn=Math.atan2(sin(heading-a),cos(heading-a));
   if(blend===1||v.entering)v.exitTurn=null;
   else if(v.exitTurn==null)v.exitTurn=turn;
   a+=blend*(v.exitTurn??turn);
   elev=mix(tilt,look,blend);
   // Turn around the eye instead of orbiting a distant target. The camera
   // stays on its rail, even if the viewer looks behind them under the arch.
   focus=[(x-l*sin(heading)*cos(look))*blend,(y-l*sin(look))*blend,(z-l*cos(heading)*cos(look))*blend];
   const widen=index===0?.205*Math.exp(-((framing-.407)**2)/.005):0;
   const focal=min(width*.964,height*(index===4?.752:.878))*v.focal*(1-widen);
   const distance=mix(focal/base,l,blend);
   lens=blend/distance;scale=focal/distance;
   cx=mix(cx,width*.5,blend);cy=mix(cy,height*.493,blend)
  }
  near=lens?min(39,1/lens-.085):39;
  depthA=(-2+lens*(near-55))/(55+near);depthB=-1+lens*near-depthA*near;
  azimuth=a;cosa=cos(a);sina=sin(a);cost=cos(elev);sint=sin(elev);
  rainy=index===3;
  haze=[[.42,.47,.68],[.91,.646,.684],[.935,.753,.658],[.709,.824,.796],[.643,.366,.435]][index]
 }
 function local(x,y,z,g=0){
  const o=obj[g].offset,v=obj[g];
  if(v.twist){
   let [i,,j]=v.pivot,q=x-i,b=z-j;
   x=i+cos(v.twist)*q+sin(v.twist)*b;z=j-sin(v.twist)*q+cos(v.twist)*b
  }
  x+=o[0]-focus[0];y+=o[1]-focus[1];z+=o[2]-focus[2];
  const d=sina*x+cosa*z;
  return [x*cosa-z*sina,y*cost-d*sint,d*cost+y*sint]
 }
 function screen(v){
  let w=1-lens*v[2],k=scale/max(.001,w);
  return [cx+k*v[0],cy-k*v[1],v[2],k,w]
 }
 function project(p,g=0){return screen(local(p[0],p[1],p[2],g))}
 function paintGpu(t){
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4f(camera,cosa,sina,cost,sint);
  gl.uniform4f(dims,scale*2/width,scale*2/height,cx*2/width-1,1-cy*2/height);
  gl.uniform3fv(focusU,focus);gl.uniform1f(lensU,lens);gl.uniform2f(depthU,depthA,depthB);
  gl.uniform3fv(mistU,haze);gl.uniform3f(airU,blend,rainy?.074:.036,t%120);
  gl.uniform1f(riverU,rainy?2:index===2?1:0);
  for(let i=0;i<obj.length;i++){
   let item=obj[i],outer=i===obj.length-1;
   if(outer&&blend<.56)continue;
   if(outer&&blend<.805){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
   gl.uniform1f(modeU,outer?min(1,(blend-.56)*4.1):1);
   gl.uniform3fv(offset,item.offset);
   let p=item.pivot||[0,0,0];
   gl.uniform4f(pivotU,p[0],p[2],cos(item.twist||0),sin(item.twist||0));
   gl.drawArrays(gl.TRIANGLES,item.start,item.v.length/6);if(outer)gl.disable(gl.BLEND)
  }
 }
 // Paint a perspective silhouette and detailed ripples where rain hits the canal.
 function alongWater(t){
  let count=rainy?65:27;ctx.save();
  for(let j=0;j<count;j++){
   let q=(t*(.677+j%7*.044)+j*.772)%1;
   let x=rainy?sin(j*2.317)*1.83:4.58+sin(j*3.62)*2;
   let z=rainy?sin(j*8.33)*6.9:cos(j*3.03)*3.12;
   if(rainy&&(abs(z+.77)<.96||z< -4.79||abs(x-.87)<.69&&abs(z-3.19-obj[1].offset[2])<1.8))continue;
   let [u,v,d,k,w]=project([x,.04,z]);
   if(w<.155||d>=near||u<0||v<0||u>width||v>height||blend>.2&&v<height*.57)continue;
   let size=k*(.02+.166*q);
   ctx.beginPath();ctx.ellipse(u,v,size,size*max(.13,sint*.77),0,0,T);
   ctx.globalAlpha=.44*sin(q*PI);ctx.strokeStyle='#c4ede0';ctx.lineWidth=rainy?1:.86;ctx.stroke()
  }
  ctx.restore()
 }
 function render(t,active,view=null){
  if(!obj.length)return [];
  let dt=limit(t-prevT,0,.17);if(t<prevT)transit=0;prevT=t;
  const welcome=index===4&&view?limit((view.q-.12)*5.6,0,1)*view.amount:0;
  const state=flags[[0,1,2,1,2][index]]?1:welcome;
  transit=index===4&&view&&view.amount===1?state:active?transit+(state-transit)*(1-Math.exp(-dt*(index===4?2.61:1.33))):state;
  if(index===4)puppyMotion(t,active);
  else{
   let o=obj[1].offset;
   if(index===0){o[0]=transit*(1.57+(active?.93*sin(t*.96):0));o[2]=o[0]*.115}
   if(index===1)o[1]=transit*.88+(active?.21*sin(t*1.2):0);
   if(index===2){o[2]=-transit*2.32;o[1]=active?.067*sin(t*1.56):0;o[0]=active?.448*cos(t*.74):0}
   if(index===3){o[2]=-transit*1.39+(active?.18*sin(t*.536):0);o[1]=active?.026*sin(t*1.74):0}
  }
  animatedDetails(active?t:0,view);
  const a=angle+(active?.05*sin(t*.66)+.36*Math.exp(-2.52*t):0);
  const oldBlend=blend;aim(a,view);if(!view&&oldBlend>0)dirty=true;
  if(gl)paintGpu(active?t:0);else if(dirty||view||active)paintSoft();
  dirty=false;ctx.clearRect(0,0,width,height);
  if(index===2||rainy)alongWater(active?t:0);
  if(active)atmosphericDetails(t);
  if(active&&blend>.02)airborne(t);
  for(let l of lamps){
   let [x,y,d,k,w]=project(l.p,l.group);
   if(w<.15||d>near||x<0||x>width||y<0||y>height)continue;
   if((d<-.7&&l.p[1]<1.6||d< -2.8)&&blend<.8||l.p[1]<0&&blend>.19)continue;
   const r=min(l.r*k,min(width,height)*.26);
   let alpha=l.power*(.91+(active?.09*sin(t*2+d):.08));
   if(blend>.25)alpha*=.65*min(1,1.6/w);
   radial(ctx,x,y,r,r,l.color,alpha)
  }
  for(let q of labels){
   const a=azimuth-q.a;
   if(cos(a)<.31)continue;
   let [x,y,d,k,w]=project(q.p,q.txt==='铁道兵号'?1:0);
   if(w<.2||d>=near||abs(x-cx)>width||abs(y-cy)>height||blend>.45&&w>1.52)continue;
   if(blend>.815&&q.txt==='石家庄铁道大学'&&framing<.225)continue;
   // Keep the school name on the lintel as its outer characters leave the frame.
   const fade=q.txt==='铁道兵号'?limit((width*1.66-q.w*k)/(width*.29),0,1):limit((w-.245)/.21,0,1);
   if(fade<.01)continue;
   ctx.save();ctx.globalAlpha=fade;ctx.translate(x,y);ctx.transform(cos(a),sin(a)*sint,0,cost,0,0);
   ctx.fillStyle=q.col;ctx.textBaseline='middle';ctx.textAlign='center';ctx.font=(q.h*k)+'px '+q.font+',serif';
   let size=q.w*k/q.txt.length;
   for(let j=0;j<q.txt.length;j++)ctx.fillText(q.txt[j],(j-(q.txt.length-1)/2)*size,0,size);
   ctx.restore()
  }
  points=anchors.map(q=>project(q.p,q.group));return points
 }
 function spin(dx,dy){angle+=dx*.008;tilt=max(.175,min(.89,tilt+dy*.0055));dirty=true}
 function magnify(delta){zoom=max(.73,min(1.51,zoom*delta));dirty=true}
 setup();canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
 canvas.addEventListener('webglcontextrestored',()=>{setup();upload();dirty=true});
 return {make,render,spin,magnify,resize,get pins(){return points},get gpu(){return !!gl}}
}
