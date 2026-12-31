'use strict';
/* The five scenes share a moving perspective camera and an orthographic view. Local axes are
   x across the platform, y up, z towards the viewer. All models are in code. */
(typeof window==='undefined'?self:window).makeWorld=function(canvas,overlay,softOnly=false){
 const {sin,cos,sqrt,PI,hypot,round,min,max,abs}=Math,T=2*PI;
 let gl=softOnly?null:canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'default',failIfMajorPerformanceCaveat:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
 // On computers with software WebGL, each shader pass also runs on the CPU.
 // Use our small software renderer straight away, before allocating the VBO.
 if(gl&&canvas?.parentNode&&typeof gl.getExtension==='function'){
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  if(info&&/SwiftShader|llvmpipe|softpipe|software rasterizer|Microsoft Basic Render Driver/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))){
   const original=canvas;
   canvas=original.cloneNode(false);original.replaceWith(canvas);gl=null
  }
 }
 let paper=gl?null:canvas?.getContext('2d',{alpha:true,willReadFrequently:true});
 let ctx=overlay?.getContext('2d',{alpha:true,willReadFrequently:!gl});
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
   uniform vec4 dims,camera;
   uniform mat3 basis;
   uniform vec3 offset,focus;
   uniform float lens;
   uniform vec2 depth;
   uniform mediump vec3 air;
   varying mediump vec3 color,wp;
   varying mediump float fog;
   void main(){
    vec3 v=basis*p+offset;
    wp=v;v-=focus;float z=dot(v.xz,camera.yx);
    float d=z*camera.z+v.y*camera.w,w=1.0-lens*d;
    gl_Position=vec4(dims.z*w+dims.x*(camera.x*v.x-camera.y*v.z),dims.w*w+dims.y*(camera.z*v.y-camera.w*z),depth.x*d+depth.y,w);
    color=rgb;fog=1.-exp(-max(0.,-d+.45)*air.x*air.y);
   }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
   #ifdef GL_FRAGMENT_PRECISION_HIGH
   precision highp float;
   #else
   precision mediump float;
   #endif
   varying mediump vec3 color,wp;
   varying mediump float fog;
   uniform mediump vec3 air,mist;
   uniform float river,mode,readingLamp;
   void main(){
    vec3 c=color;
    if(river<-.5){
     // A pool of light on each of the two writing pads, moving window light on oak.
     vec3 q=wp-vec3(-1.235,1.597,-1.827);
     float warm=readingLamp*.39/(1.+dot(q,q)*2.);
     vec3 pendant=wp-vec3(0.,3.1,-3.1);
     float light=.235/(1.+dot(pendant,pendant)*.87);
     float edge=clamp(.98-.008*wp.x*wp.x,.62,1.);
     c=c*edge+(c+.14)*vec3(1.41,.89,.45)*(warm+light);
     float beam=clamp(.85-.72*abs(wp.x+1.69-.51*wp.y+.18*wp.z+.18*sin(air.z*.72)),0.,1.);
     c+=vec3(.119,.064,.023)*beam;
     if(wp.y<.12){
      float stripe=smoothstep(.34,.45,fract((wp.x+.4*wp.z+.096*sin(air.z*.42))/1.58));
      c+=vec3(.175,.073,.034)*stripe*exp(-.079*(wp.z+3.)*(wp.z+3.));
     }
    }
    if(river< -1.5 && wp.z< -5.58 && wp.z> -5.79 && abs(wp.x)>1.25 && abs(wp.x)<3.92){
     c*=vec3(1.,.99,.88)+vec3(.06,.12,.16)*sin(air.z*.52+wp.x*.48);
    }
    if(river>.5&&abs(wp.y)<.021){
     float t=air.z,x=wp.x,z=wp.z;
     float wave=sin(27.*z+t*2.3+1.4*sin(x*5.-t))+sin(x*3.6+17.*z-t)+.57*sin(78.*z+2.3*x+1.51*t);
     float n=smoothstep(1.15,2.4,wave);
     c+=vec3(.71,.91,.969)*(.034*wave+.19*n);
     if(river<1.5){
      float band=smoothstep(.2,.83,.5+.5*sin(2.95*x+.4*wave+sin(z*7.8-t*.6)));
      c+=vec3(.55,.71,.39)*band*(.074+.18*n);
     }
     if(river>1.5){
      float ref=1.-smoothstep(0.,.56,abs(abs(x+.11*wave)-1.68));
      ref*=.54+.32*cos(3.5*z+.62*wave)+.14*wave;
      ref+=.68*exp(-4.9*abs(x-.52+.14*wave)-.93*abs(z-4.46));
      c+=vec3(1.,.457,.149)*max(0.,ref)*(.25+1.11*n);
     }
    }
    if(river==0. && wp.y<.09 && wp.y>-.01 && readingLamp>1.){
     float k=wp.z-4.808-.115*wp.x;
     float along=wp.x-(readingLamp-2.);
     c+=vec3(.7,.43,.16)*max(0.,1.-abs(k)*.8)*max(0.,1.-abs(along-1.)*.43);
    }
    gl_FragColor=vec4(mix(c,mist,min(.97,fog))*mode,mode);
   }`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const key=name=>gl.getUniformLocation(program,name);
  lightU=key('readingLamp');lensU=key('lens');depthU=key('depth');focusU=key('focus');pivotU=key('basis');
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
   let p=vertex[j];if(!p)continue;for(let i=0;i<p.length;i+=6){
    let x=p[i],y=p[i+1],z=p[i+2],r=p[i+3],g=p[i+4],bl=p[i+5];
    if(y<-.045||r>.975&&g>.978&&bl>.991||(r>.981&&g<.968&&bl<.72))continue;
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
 // White acetate, rounded-square rims with flat sides and a continuous bevel.
 // Local origin is the bridge. Both rigs carry these parts on the head.
 function miaoGlasses(y,z,scale){
  at(0,y,z,0,scale,()=>{
   for(const side of [-1,1]){
    const path=(inset,depth)=>{
     const arr=[],r=.0335-inset;
     for(let j=0;j<4;j++)for(let m=0;m<=5;m++){
      const t=(j+m/5)*PI*.5,dx=(j===0||j===3?.063:-.063)+r*cos(t);
      const dy=(j<2?.045:-.045)+r*sin(t);
      arr.push([side*(.115+dx),dy,depth-.214*dx])
     }
     return arr
    };
    const rim=path(0,-.008),top=path(.002,.007),inside=path(.018,.007),back=path(.020,-.008);
    for(let j=0;j<rim.length;j++){
     const n=(j+1)%rim.length;
     face([rim[j],rim[n],top[n],top[j]],j<12?'!eef6ff':'!bfcbdb');
     face([top[j],top[n],inside[n],inside[j]],'!ffffff');
     face([inside[j],inside[n],back[n],back[j]],'!d2dbe6');
     face([back[j],back[n],rim[n],rim[j]],'!edf1fa')
    }
    beam([side*.026,.011,.021],[side*.011,.019,.024],.0094,'!f9fbff',7);
    beam([side*.011,.019,.024],[0,.020,.024],.0094,'!ffffff',7);
    const hinge=[side*.222,.035,-.024],ear=[side*.31,.027,-.293];
    beam([side*.203,.035,-.019],hinge,.012,'!ffffff',7);
    beam(hinge,[side*.252,.037,-.085],.011,'!f5f9ff',6);
    beam([side*.252,.037,-.085],ear,.0104,'!ebf1fb',6);
    beam(ear,[side*.305,-.011,-.347],.01,'!d9e2ee',5);
    ball(...hinge,.0117,'!ffdfae',1,.96,6);
    beam([side*.115-.056,.023,.014],[side*.115-.036,.044,.014],.0036,'!ffffff',4)
   }
  })
 }
 function couple(x,z,s=1,a=0,y=0){
  at(x,y,z,a,s,()=>{
   for(let i of [-1,1])at(i*.247,0,0,-i*.182,i>0?.928:1,()=>{
    const coat=index===1?(i>0?'#f27162':'#36566d'):i>0?'#ee554c':'#364e76',hat=i>0?ivory:'#c53c39',scarf=i<0?'#ffab3b':ivory;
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
part('look'+i,()=>{
     hinge([0,.76,0]);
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
    if(i>0)miaoGlasses(.863,.225,.691);
    if(index===1){
     ball(0,.995,-.016,.211,hair,.61,1,11);
     if(i>0){
      ball(.081,1.111,-.122,.1,hair);
      for(let j=0;j<5;j++)ball(.165+.028*cos(T*j/5),.979+.028*sin(T*j/5),.113,.022,'!fff7ac');
      ball(.165,.979,.13,.016,bronze)
     }
     drum(0,.663,0,.181,.176,.044,ivory,12);return
    }
    drum(0,.945,0,.229,.183,.118,hat,16);
    ball(0,1.052,0,.18,hat,.619,1,9);
    drum(0,.919,0,.241,.235,.07,hat,16);
    drum(0,.923,0,.243,.241,.014,i>0?'#ffd39e':'#ffb36a',16);
    ball(0,1.177,0,.065,ivory);
    if(index===0)for(let j=0;j<7;j++){
     let a=j*2.4;
     ball(sin(a)*.127,1.139,cos(a)*.127,.014+j*.0015,'!fffbff',.75,1,6)
    }
   });
    if(index===1)return;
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
    part('minute'+i,()=>beam([0,0,z+.083],[0,.454,z+.083],.033,iron));
    part('hour'+i,()=>beam([0,0,z+.085],[0,.32,z+.085],.042,iron));
    ball(0,0,z+.1,.057,'#be522f',1,.865,7);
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
       ball(3.888,.67,i*.429,.076,bright);glow(3.9,.69,i*.429,.51)
      }
      ball(3.87,1.75,0,.129,bright);glow(3.93,1.79,0,.75);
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
 // A walk past winter jasmine along the lakeside.
 function jasmine(x,z,scale){
  at(x,.28,z,rng()*T,scale,()=>{
   ball(0,.18,0,.45,'#77a54d',.68,1,6);
   for(let j=0;j<10;j++){
    let a=2.4*j,r=.41+rng()*.29,h=.55+rng()*.3;
    const start=[0,.15,0],mid=[r*.56*sin(a),h,r*.56*cos(a)],end=[r*sin(a),h*.24,r*cos(a)];
    beam(start,mid,.012,'#57732e',3);beam(mid,end,.012,'#7f8241',3);
    for(let i=0;i<4;i++){
     let t=i*.28,xx=mid[0]*(1-t)+end[0]*t,zz=mid[2]*(1-t)+end[2]*t,yy=mid[1]*(1-t)+end[1]*t;
     const col=i%2?'!ffcc28':'!ffe752';
     for(let u=0;u<5;u++){
      let v=T*u/5,s=.076;
      const p=(b,k)=>[xx+cos(a)*cos(b)*k+sin(a)*.024,yy+sin(b)*k,zz-sin(a)*cos(b)*k+cos(a)*.024];
      face([[xx,yy,zz],p(v-.56,s*.64),p(v,s),p(v+.56,s*.66)],col)
     }
     if(i%2===0)ball(xx,yy,zz,.031,'!ff9021',1,1,4);
     if(i===1){
      const u=[xx+.12*cos(a),yy+.08,zz+.12*sin(a)];
      face([[xx,yy,zz],[xx-.111,yy+.103,zz+.124],u],'#78b732')
     }
    }
   }
  })
 }
 // A low lakeside gallery with painted lintels, stone steps and ceramic roll tiles.
 function stoneRail(x,y,z,n,step){
  const stone='#f2eee1';
  box(x+n*step*.5,y,z,n*step+.08,.079,.123,'#dbd8c9');
  for(let j=0;j<=n;j++){
   let u=x+step*j;
   box(u,y,z,.115,.441,.113,stone);box(u,y+.404,z,.138,.052,.136,'#fff7e4');
   drum(u,y+.456,z,.069,.046,.059,'#f7f3e6',4,1,.785);
   if(j===n)break;
   box(u+step*.5,y+.295,z,step,.055,.073,stone);
   box(u+step*.5,y+.108,z,step,.039,.068,'#ebe4d2');
   for(let i of [-1,1]){
    box(u+step*(.5+i*.331),y+.137,z,.031,.166,.05,stone);
    for(let s of [-1,1])beam([u+.5*step,y+.217+.089*s,z],[u+step*(.5+i*.173),y+.217,z],.023,stone,5)
   }
  }
 }
 function waterside(){
  at(3.067,.013,-3.505,-.412,1,()=>{
   box(0,-.05,0,5.74,.47,2.55,'#9f9982');
   box(0,.383,0,5.872,.129,2.68,'#d9d4bb');
   for(let i=-6;i<6;i++)box(i*.484+.242,.509,0,.476,.032,2.657,i%2?'#d5d1c7':'#e2dfcf');
   for(let s of [-1,1]){
    const z=s*.494-.377;
    for(let j=-2;j<=2;j++){
     const x=j*1.284;
     drum(x,.539,z,.126,.114,.156,'#c0bca9',9);
     drum(x,.688,z,.083,.083,1.436,'#c7402b',10);
     drum(x,1.966,z,.089,.138,.179,'#873022',8);
     for(let m of [-1,1])beam([x,1.866,z],[x+.248*m,2.119,z],.054,'#ac452a');
     box(x,2.04,z,.372,.085,.236,'#306562');
     box(x,2.111,z,.534,.063,.265,'#d3a44b')
    }
    box(0,2.148,z,5.69,.158,.151,'#275467');
    for(let m of [2.143,2.298])box(0,m,z,5.79,.028,.182,'#c3492a');
    for(let j=-2;j<2;j++){
     const x=(j+.5)*1.284;
     for(let d of [-1,1]){
      box(x+d*.318,2.217,z+s*.087,.419,.033,.019,'#8cc4a1');
      ball(x+d*.119,2.219,z+s*.087,.04,'#ebc074',1,.4,6)
     }
     ball(x,2.225,z+s*.084,.069,'#d5ac4e',.84,.45,7);
     if(s<0||j===1){
      box(x,.794,z,1.268,.079,.263,'#aa4a2f');
      for(let u of [-.396,.396])box(x+u,.532,z,.096,.286,.21,wood);
      box(x,1.122,z,1.26,.071,.069,'#b13a25');
      for(let m=-3;m<=3;m++)box(x+m*.155,.823,z,.024,.297,.04,'#a93622')
     }
    }
    for(let j=0;j<=50;j++){
     const x=(j-25)*.114;
     beam([x,2.326,-.377+.91*s],[x,2.811,-.377],.039,j%2?'#587679':'#576b73',6);
     ball(x,2.325,-.377+.915*s,.047,'#456067',1,1,6)
    }
   }
   roof(0,2.301,-.377,5.843,1.81,.492,'#405768');
   box(0,2.773,-.377,5.896,.102,.135,'#476470');
   for(let i of [-1,1])box(i*2.908,2.781,-.377,.117,.157,.147,'#566e74');
   for(let i=0;i<3;i++)box(-3.183+i*.147,.163+i*.116,.286,.187,.113,1.792,'#d3cebe');
   stoneRail(-2.756,.539,1.291,7,.79);
   // A parked bicycle and a basket of little yellow flowers.
   at(.48,.554,.671,-.073,.816,()=>{
    for(let x of [-.481,.478]){
     for(let j=0;j<15;j++){
      const rim=a=>[x+.323*cos(a),.326+.323*sin(a),0];
      beam(rim(T*j/15),rim(T*(j+1)/15),.028,coal,5);
      if(j%3===0)beam([x,.326,0],rim(T*j/15),.009,'#bdc9ca',4)
     }
    }
    let p=[-.08,.33,0],a=[-.248,.821,0],b=[.301,.816,0];
    for(let [i,j] of [[p,a],[p,b],[a,b],[a,[-.481,.326,0]],[p,[-.481,.326,0]],[b,[.478,.326,0]]])beam(i,j,.027,'#329e9b');
    beam(b,[.246,.998,0],.023,iron);box(.241,.973,0,.056,.056,.413,wood);
    box(-.263,.818,0,.216,.068,.15,coal);box(.521,.727,0,.312,.194,.258,'#d79858');
    for(let j=0;j<10;j++)ball(.53+.11*sin(7*j),.912+.069*cos(4*j),.096*cos(2*j),.065,j%3?'#ffce36':'#568e46',1,1,6)
   });

  })
 }
 function crossing(){
  at(-1.87,.008,-1.22,0,1,()=>{
   for(let j=-3;j<=3;j++){
    let x=j*1.116;
    for(let s of [-1,1]){
     box(x,.001,s*.465,.216,.351,.266,'#b2afa4');
     box(x,.247,s*.465,.313,.128,.324,'#ccc7b9')
    }
   }
   box(0,.312,0,7.66,.135,1.397,'#e1d9c5');
   for(let j=-16;j<16;j++)box(.237*(j+.5),.447,0,.231,.038,1.376,j%2?'#cbc6ba':'#d2cfc5');
   for(let s of [-1,1])stoneRail(-3.774,.478,.658*s,10,.755);
   couple(.016,.015,1.178,.247,.492)
  })
 }
 function scholar(x,z,s){
  at(x,.266,z,rng()*T,s,()=>{
   const trunk='#635347';
   drum(0,.01,0,.178,.119,2.56,trunk,8);
   const colors=['#6f9c46','#9ec755','#88bd5d','#629456','#b3cb61'];
   for(let j=0;j<12;j++){
    const a=j*2.4,v=.74+(j%3)*.293,X=v*cos(a),Z=v*sin(a),Y=3.582-.62*(j%3)+rng()*.42;
    beam([0,1.4+.31*(j%2),0],[X*.69,Y-.512,Z*.69],.064,trunk,5);
    beam([X*.69,Y-.512,Z*.69],[X,Y,Z],.04,trunk,4);
    ball(X,Y,Z,.713+.26*rng(),colors[j%5],.666,1,7);
    for(let i of [-1,1])ball(X+i*.357,Y+.29,Z-.233,.495,colors[(j+4)%5],.828,.948,6)
   }
  })
 }
 function kite(){
  at(1.693,3.828,-2.022,-.461,.694,()=>{
   for(let s of [-1,1]){
    const wing=[[0,.468,0],[.588*s,.827,.05],[1.123*s,.906,.09],[1.29*s,.679,.08],[.376*s,.13,0],[.704*s,-.939,.122],[0,-.323,0]];
    for(let j=0;j<6;j++)face([[0,.093,.062],wing[j],wing[j+1]],j===4?'!bf3d27':'!253545');
    face([[.287*s,.297,.075],[1.099*s,.799,.13],[.83*s,.47,.121]],'!d74625');
    face([[.232*s,.37,.079],[.6*s,.753,.099],[1.099*s,.799,.139]],'!f6cd49');
    face([[.164*s,.04,.072],[.596*s,-.771,.144],[.353*s,-.193,.09]],'!fbb947');
    ball(.116*s,.504,.127,.062,'!fceecf',1,.61,7);
    ball(.116*s,.504,.162,.035,coal,1,.52,7);
    let prev=[.704*s,-.916,.122];
    for(let m=0;m<11;m++){
     let p=[s*(.71+.084*sin(.94*m))-.023*m,-.934-m*.119,.116-.078*m];
     beam(prev,p,.028,m%2?'!e9a336':'!d75029',4);prev=p
    }
   }
   ball(0,.44,.043,.208,'!263646',1,.43,8);
   ball(0,.173,.089,.147,'!fff3cd',1.461,.46,8);
   ball(0,.363,.177,.059,'!e54823',.824,.74,6);
   beam([0,.051,.073],[1.28,-4.65,-2.16],.0053,'!fff8d0',3)
  })
 }
 function family(){
  for(let j=0;j<3;j++){
   moving(j===0?1:j+2,()=>at(1.04+.619*j,0,.851+.197*sin(j*4),-1.71,j?.63:1,()=>{
    const down=j?'#ffdb74':'#fff9df';
    ball(0,.125,0,.233,down,.685,1.29,11);
    for(let i of [-1,1]){
     ball(.149*i,.133,-.051,.121,j?'#ffa536':'#f3c07e',.817,1.64,7);
     ball(.102*i,.335,.239,.02,coal,1,1,7)
    }
    ball(0,.31,.207,.127,down,1,1.106,10);
    ball(0,.286,.336,.086,'#ff7625',.45,1.28,8);
    drum(0,.067,-.251,.089,.025,.159,down,6);
    for(let m=0;m<2;m++)for(let k=0;k<11;k++){
     const p=a=>[cos(a)*(.299+.122*m),.025,sin(a)*(.39+.12*m)];
     beam(p(.13+k*.529),p(.13+(k+1)*.529),.008,'!a8e3ce',3)
    }
   }))
  }
  group=1;anchor(1.51,.77,.862);group=0
 }
 function park(){
  base('#449f9d');
  // A tapered promenade across the near shore follows the edge of the lake.
  for(let i=-22;i<22;i++){
   const step=.0514,a=i*step,b=a+step;
   const rim=(a,t,y)=>[7.96*sin(a),y,7.96*cos(a)*t+(1-t)*(2.66+.61*cos(3*a))];
   for(let [u,v,col] of [[0,.245,'#a4c069'],[.245,.675,i%2?'#e1c698':'#e6cda4'],[.675,1,'#92ba64']]){
    face([rim(a,u,.282),rim(a,v,.282),rim(b,v,.282),rim(b,u,.282)],col)
   }
   for(let t of [0,1])face([rim(a,t,.001),rim(b,t,.001),rim(b,t,.282),rim(a,t,.282)],i%2?'#9a9977':'#b1a084');
   beam(rim(a,0,.29),rim(b,0,.29),.051,ivory);
  }
  for(let [x,z,r] of [[-5.62,.9,2.04],[-4.65,-3.52,1.86],[-1.75,-5.36,2.11],[2.27,-4.43,2.41],[5.58,-.75,2.11],[5.17,1.11,1.63]]){
   drum(x,-.052,z,r,r-.14,.312,'#7d9564',22);drum(x,.256,z,r-.18,r-.22,.057,'#99b960',22)
  }
  for(let p of [[-5.08,-3.93,.933],[-2.67,-5.42,.96],[5.612,-.684,.767],[-4.79,4.16,.876],[4.61,4.808,.896]])scholar(...p);
  for(let p of [[-5.176,1.192,1.14],[-.36,-5.086,.97],[4.689,-4.356,1.134],[5.94,2.336,.881],[-3.564,5.827,.731]])willow(...p);
  waterside();crossing();moving(2,()=>{kite();anchor(1.693,4.47,-2.022)});family();
  // Reeds and scattered rocks along the waterline.
  for(let j=0;j<39;j++){
   const a=.266+j*.168,x=3.34+2.43*sin(a),z=-3.721+1.714*cos(a);
   ball(x,.078,z,.126+rng()*.173,j%3?'#a6987e':'#c1bda9',.631,1,5)
  }
  for(let j=0;j<68;j++){
   const x=1.779+rng()*3.13,z=-1.193+1.211*rng();
   box(x,.014,z,.023+.339*rng(),.012,.031,j%4?'#79c4a5':'#f2c091',.028)
  }
  for(let i=0;i<110;i++){
   const x=rng()*12-6,z=rng()*10-5;
   if(abs(z+1.22)<.82||x*x+z*z>48||z>2.76)continue;
   box(x,.019,z,rng()*.31+.069,.011,rng()*.026+.018,i%5?'#83c7b9':'!ffefd1',.051)
  }
  for(let i=0;i<68;i++){
   let x=(i%2?1:-1)*(3.46+rng()*1.89),z=-.128+rng()*2.354;
   drum(x,.019,z,.121,.124,.018,i%3?'#8cb952':'#5b975b',8);
   if(i%5===0)beam([x,.02,z],[x+.176,.331+rng()*.27,z],.012,'#85963f',4)
  }
  for(let i of [-1,1]){
   for(let j=0;j<6;j++){
    jasmine(i*(1.441+.752*j),3.58-.051*j*j,(j===0?.712:.907)+.146*rng());
    if(!(j%2))jasmine(i*(1.69+.758*j),6.74-.111*j*j,i<0&&j===0?.478:.836)
   }
   for(let j=0;j<3;j++)jasmine(i*5+rng(),-2.26+1.77*j,.849);
  }
  // A shaded walking path, wooden seats and a thermos.
  at(2.297,.302,5.79,-.51,1,()=>{
   for(let i of [-1,1]){
    box(i*.737,0,0,.078,.319,.431,'#365556');
    box(i*.737,0,.232,.066,.811,.067,'#365556')
   }
   for(let i=-1;i<=1;i++){
    box(0,.302,i*.169,1.964,.064,.142,'#bd7947');
    box(0,.61+.144*i,.226,1.959,.123,.058,'#b06b39')
   }
   drum(.471,.36,-.039,.068,.077,.236,'#226766',8);
   drum(.471,.588,-.039,.07,.072,.052,'#dedac3',8);
   box(-.5,.35,-.036,.37,.059,.268,'#b94a35',.29);
   box(-.5,.384,-.036,.342,.035,.249,'#fff1c5',.29)
  });
  // Hand-cut granite with the park's name painted in red.
  at(-1.876,.273,5.54,.346,1,()=>{
   const edge=[[-1.521,.074],[-1.265,.736],[-1.047,.918],[-.227,1.102],[.611,.986],[1.076,1.005],[1.372,.842],[1.453,.327],[1.344,.064]];
   const stone=edge.map(([x,y])=>[x,y,.302]);
   for(let i=0;i<stone.length;i++){
    let j=(i+1)%stone.length,a=stone[i],b=stone[j],u=[a[0]*.919,a[1]*1.103,-.348],v=[b[0]*.919,b[1]*1.103,-.348];
    face([[0,.512,.302],b,a],'!edcd9d');
    face([a,b,v,u],i%2?'#c3a57c':'#cfaf8b')
   }
   face(edge.map(([x,y])=>[x*.919,y*1.103,-.348]),'#cbad8c');
   for(let i=0;i<193;i++){
    let x=2.341*(rng()-.5),y=.097+.703*rng();
    face([[x,y,.31],[x+.023,y+.016,.31],[x-.022,y+.021,.31]],i%2?'!d1af8a':'!f9dfb3')
   }
   label(.054,.563,.332,2.145,.466,'长安公园','#982a1a');
   for(let j=0;j<30;j++){
    let x=1.611*sin(j*2.41),z=.37+.201*rng();
    ball(x,.082,z,.154+rng()*.09,j%2?'#81ae47':'#6b9843',.89,1,5);
    for(let k=0;k<3;k++)ball(x+.157*sin(k*2),.237+.084*rng(),z+.102*cos(k*2),.045,j%4?'!ffcf34':'!ffecba',1,1,5)
   }
  });
  for(let j=0;j<73;j++){
   const x=sin(j*2.41)*4.6,z=3.8+rng()*2.9-.069*x*x;
   ball(x,.298,z,.053,rng()>.5?'#bfc770':'#ffe478',.083,.467,4)
  }
  part('jasmine',()=>{for(let j=0;j<5;j++)jasmine(-4+j*.79,4.01,.876)},3);
  for(let n=0;n<2;n++)for(let side of [-1,1])part('wing'+n+'/'+side,()=>{
   hinge([0,0,0],[0,0,1]);
   for(let k=0;k<2;k++){
    const p=[0,0,.021*k],a=[.095*side,0,-.067+.082*k],
          b=[.169*side,.013,-.068+.119*k],d=[.122*side,.012,.005+.086*k],e=[.069*side,0,.006+.058*k];
    face([p,a,b,d,e],n?'!ffaf45':'!fff1a5');
    face([b,d,[.118*side,.018,-.023+.09*k]],n?'#872d3d':'#815336');
    face([a,b,[.123*side,.018,-.032+.082*k]],'!ffdf5b')
   }
   beam([0,0,-.04],[0,0,.056],.009,'#4f382b',4)
  });
  anchor(-2.8,1.16,3.73)
 }
 // A cut-away of the bookshop. Shelving and booth face into the central aisle.
 const walnut='#643729',brass='#e8b16b',bottle='#185347',leather='#ae443a';
 function bookshelf(x,z,a,w,rows){
  const t=.64*rows+.21;
  at(x,.108,z,a,1,()=>{
   box(0,0,-.176,w,t,.115,walnut);
   box(0,0,0,w+.065,.135,.62,bottle);
   box(0,t,0,w+.145,.114,.599,bottle);box(0,t+.115,0,w+.08,.039,.576,bronze);
   for(let i of [-1,1])box(i*w*.488,.09,0,.088,t-.09,.541,walnut);
   for(let l=0;l<rows;l++){
    const y=.147+l*.64;
    box(0,y,0,w,.046,.548,'#a85d34');
    box(0,y+.024,.281,w,.023,.021,brass);
    let X=-w*.5+.138;
    while(X<w*.5-.175){
     let b=.071+.104*rng(),h=.326+.229*rng(),d=.26+.086*rng();
     const col=['#db7447','#4b7461','#dfa96e','#ad4241','#578582','#3b4762','#e9cf99','#654051','#61773f'][Math.floor(rng()*9)];
     box(X,y+.046,.252-d/2,b-.004,h,d,col);
     let style=rng();
     if(style<.495)box(X,y+.088,.253,b*.853,.023,.009,brass);
     if(style>.36)box(X,y+h*.73,.253,b*.71,.047,.01,style>.61?ivory:bronze);
     X+=b+.009
    }
   }
  })
 }
 function windowLight(x){
  at(x,.68,-5.737,0,1,()=>{
   const frames=['#fdac6b','#fe9270','#da7670','#b15563','#824960','#473754','#35344d','#2d3346'];
   for(let j=0;j<8;j++)box(0,j*.381,0,2.64,.383,.076,'!'+frames[j].slice(1));
   for(let j=0;j<13;j++){
    let h=.31+rng()*.795;
    const x=-1.2+j*.2;box(x,0,.078,.2,h,.021,'#293548');
    for(let l=.127;l<h-.07;l+=.126)if(rng()>.42)box(x,l,.098,.078,.049,.01,lamp)
   }
   part('metro'+Math.sign(x),()=>{
    for(let j=0;j<3;j++){
     const px=j*.292;box(px,.924,.105,.287,.071,.016,'#4b3f50');
     for(let n=0;n<5;n++)box(px-.113+n*.054,.948,.115,.045,.032,.011,'!ffd793');
    }
    box(.707,.929,.11,.021,.04,.022,'!fff4c1')
   });
   if(x>0)ball(-.65,1.34,.079,.32,'!ffdd9e',1,.037,16);
   for(let j of [-1,1])box(j*1.36,0,0,.147,3.17,.342,bottle);
   for(let j=-1;j<=1;j++)box(j*.672,0,.151,.075,3.13,.101,bottle);
   for(let j=0;j<4;j++)box(0,j*1.01,.156,2.79,.084,.116,bottle);
   box(0,-.116,.07,2.94,.171,.644,walnut)
  })
 }
 function potted(x,y,z,s){
  at(x,y,z,rng(),s,()=>{
   drum(0,.005,0,.233,.328,.529,'#de8552',9);drum(0,.448,0,.34,.34,.102,'#f6bc75',9);
   drum(0,.542,0,.306,.306,.02,walnut,9);
   for(let j=0;j<15;j++){
    const a=j*2.4,h=.796+rng()*.88,u=.19+rng()*.353;
    const mid=[sin(a)*.55*u,h*.94,cos(a)*.55*u],end=[sin(a)*u,h-.134,cos(a)*u];
    beam([0,.48,0],mid,.016,leaf);
    for(let o of [-1,1])face([[0,.58,0],[mid[0]+o*.144*cos(a),mid[1]-.12,mid[2]-o*.144*sin(a)],end,mid],o>0?'#69874d':'#398168')
   }
  })
 }
 function tableLamp(x,y,z,s,lit){
  at(x,y,z,0,s,()=>{
   drum(0,0,0,.151,.113,.055,brass,14);drum(0,.05,0,.041,.023,.454,bronze);
   ball(0,.43,0,.058,brass);
   drum(0,.432,0,.22,.129,.225,lit?'!ffdd88':'#b65743',14);
   drum(0,.43,0,.23,.23,.022,brass,14);drum(0,.652,0,.138,.138,.018,brass);
   ball(0,.697,0,.024,brass);
   if(lit)glow(0,.521,0,.69,'#ffa847',.501)
  })
 }
 function cup(x,z,sign){
  at(x,.902,z,.03,1,()=>{
   drum(0,0,0,.177,.21,.023,ivory,16);
   drum(0,.028,0,.112,.142,.213,sign>0?'#f0d693':'#fff3dd',16);
   drum(0,.24,0,.145,.143,.014,'#f7ebc9',16);
   drum(0,.255,0,.124,.124,.004,'#a45424',16);
   for(let j=0;j<10;j++){
    const pt=a=>[sign*(.133+.066*sin(a)),.137+.066*cos(a),0];
    beam(pt(j*PI/10),pt((j+1)*PI/10),.016,ivory,5)
   }
   for(let j of [-1,1]){
    ball(j*.031,.261,0,.045,'!ffe6b6',.055,1);
    face([[0,.263,.088],[j*.072,.262,.021],[0,.264,-.01]],'!ffebc4')
   }
  })
 }
 function workbook(x,z,a,colour){
  at(x,.896,z,a,1,()=>{
   box(0,0,0,.776,.031,.541,colour);
   for(let j of [-1,1]){
    box(.187*j,.022,0,.364,.034,.512,'#f5dfb3');
    for(let l=0;l<9;l++){
     if(l===5&&j>0)continue;
     let k=l===0?.144:.19+.099*rng();
     box((.336-.5*k)*j,.057,.192-.045*l,k,.003,l===0?.017:.007,l===0?red:'#86695f')
    }
   }
   box(.17,.058,.035,.147,.003,.033,'#f9bf51');
   box(-.106,.06,.003,.033,.004,.548,red);
   box(-.106,.049,.288,.033,.012,.13,red);
   for(let lit of [0,1])part('page'+lit,()=>box(-.261,.059,-.052,.128,.004,.103,lit?'#fa8b91':'#f2cf59'),lit?2:-2)
  })
 }
 function studyPair(){
  for(let j of [-1,1]){
   const a=j*.574,knit=j<0?'#41557b':'#ce5442',hair=j<0?'#402729':'#653929',skin='#ffd1aa';
   at(a,.093,-2.299,-j*.073,1,()=>{
    for(let side of [-1,1]){
     box(side*.104,.495,.176,.177,.157,.461,iron);
     box(side*.104,.094,.327,.142,.425,.169,iron);
     box(side*.104,.045,.398,.171,.124,.274,ivory);
    }
    drum(0,.502,0,.262,.211,.602,knit,12,.815);
    ball(0,1.038,.037,.238,knit,.54,.825,10);
    drum(0,1.103,.055,.164,.155,.065,ivory,10);
    for(let side of [-1,1]){
     const start=[side*.176,1.05,.041],elbow=[side*.286,.91,.303],wrist=[side*.16,.94,.551];
     beam(start,elbow,.105,knit,8);ball(...elbow,.104,knit,1,1,7);
     beam(elbow,wrist,.091,knit,7);beam([side*.194,.929,.483],wrist,.096,ivory);
     if(side<0)ball(side*.143,.931,.6,.079,skin,1,1.17,10);
     if(side>0){
part('pen'+j,()=>{
       hinge([.161,.94,.542]);ball(.143,.931,.6,.079,skin,1,1.17,10);
      beam([.07,.863,.761],[.22,1.15,.433],.014,iron,6);
      beam([.066,.859,.774],[.081,.886,.73],.011,brass,6)
   });
     }
    }
    for(let i=0;i<3;i++)box(-.009,.808+i*.113,.201,.024,.032,.017,brass)
   });
   moving(j<0?2:3,()=>at(a,1.483,-2.231,-j*.143,1,()=>{
    ball(0,0,.044,.316,skin,1,.974,14);ball(0,.068,-.087,.34,hair,1.036,.901,13);
    for(let side of [-1,1]){
     ball(.284*side,0,.035,.064,skin,1.24,.895);
     ball(.271*side,.083,.146,.065,hair,1.719,1.18,9);
     if(j>0)ball(.256*side,-.107,-.109,.118,hair,2.03,1.3,10);
     ball(.103*side,-.018,.339,.032,'#301627',1.31,.68,9);
     ball(.103*side-.009,-.008,.354,.009,'!ffffe6',1,.835,6);
     ball(.17*side,-.084,.281,.047,'#f49780',.51,.39);
     beam([0,-.12,.333],[side*.043,-.11,.329],.008,'#913c35');
    }
    if(j>0)miaoGlasses(-.016,.376,1);
    for(let l=-2;l<=2;l++)ball(l*.092,.206+.034*sin(j*3.8+l*1.79),.241-.024*abs(l),.111,hair,1.19,1.056,10);
    if(j>0){
     ball(.179,.285,-.176,.157,hair,1,1,10);
     for(let l=0;l<5;l++)ball(.251+.038*cos(l*T/5),.174+.035*sin(l*T/5),.266,.027,ivory);
     ball(.251,.174,.283,.021,bronze)
    }
   }))
  }
 }
 function cafe(){
  base('#75442c');
  // Oak parquet, interrupted by a patterned rug down the approach.
  for(let j=-19;j<20;j++){
   const z=j*.39,l=sqrt(7.76**2-z*z);
   box(0,.008,z,2*l,.086,.382,['#ae643b','#b97148','#a96742','#c27e51'][(j+20)%4]);
   for(let x=-l+.4+.75*(j%3);x<l;x+=2.53)if(x>-l)box(x,.093,z,.013,.004,.38,walnut)
  }
  box(0,.094,3.513,2.096,.012,5.77,'#943937');
  for(let sg of [-1,1])for(let j=0;j<2;j++)box(sg*(.944-.07*j),.108,3.513,.034,.008,5.77,brass);
  for(let j=0;j<8;j++)box(0,.107,1.052+j*.695,.178,.009,.178,'#e59254',.785);
  box(0,.099,-5.923,10.54,4.42,.157,'#792b2a');
  windowLight(-2.609);windowLight(2.609);
  for(let i of [-1,1]){
   box(i*5.205,.046,-2.326,.167,4.36,6.85,bottle);
   bookshelf(i*4.873,-3.866,-i*PI/2,3.24,6);
   bookshelf(i*4.873,-.421,-i*PI/2,3.32,6);
   bookshelf(i*3.373,3.284,-i*PI/2,3.59,4);
   bookshelf(i*2.365,4.876,0,2.057,3);
   for(let j=0;j<6;j++){
    let x=i*(.881+j*.647);
    box(x,.108,-5.299,.598,.49,.81,leather);
    box(x,.429,-5.568,.595,.731,.188,leather);
    ball(x,.904,-5.466,.032,bronze)
   }
   potted(i*4.14,.116,1.24,1.27);potted(i*2.392,.11,5.811,.83);
   potted(i*3.877,.11,-3.72,.925);
   for(let j=0;j<2;j++){
    let x=i*3.449,z=-.033-j*2.612;
    drum(x,.099,z,.337,.082,.072,walnut);
    drum(x,.171,z,.067,.067,.602,brass);
    drum(x,.771,z,.681,.681,.096,'#ae6336',16);
    tableLamp(x,.874,z,.894,true);
    for(let l of [-1,1]){
     box(x-.21,.104,z+l*.824,.752,.441,.559,bottle);
     box(x-.21,.489,z+l*1.063,.749,.642,.166,'#344b62')
    }
   }
  }
  bookshelf(0,-5.438,0,2.26,5);
  for(let j of [-1,1]){
   box(0,4.314,j>0?1.055:-5.804,10.78,.236,.34,walnut);
   box(0,4.286,j>0?1.055:-5.804,10.78,.033,.369,brass);
   box(5.194*j,4.311,-2.377,.327,.241,6.96,walnut);
  }
  for(let i=-2;i<=2;i++){
   let x=i*1.94,z=i%2?-.26:-3.155,h=i===0?3.18:2.731;
   box(x,4.44,-2.36,.129,.093,6.884,walnut);
part('pendant'+i,()=>{
    hinge([x,4.47,z],[0,0,1]);
   drum(x,h,z,.02,.02,4.47-h,coal,7);
   drum(x,h,z,.332,.124,.268,bottle,16);drum(x,h-.018,z,.341,.347,.041,bronze,16);
   ball(x,h-.054,z,.218,bright,.43,1,12);glow(x,h-.097,z,.611,'#ffbb50',.652)
   });
  }
  // Entry sign. The second smaller plaque is above the reading booth.
  for(let side of [-1,1]){
   box(side*1.281,.084,4.295,.129,2.958,.181,bottle);
   for(let y of [.182,2.112,2.51])box(side*1.281,y,4.295,.17,.046,.192,brass);
  }
  box(0,2.471,4.301,3.573,.71,.189,brass);
  box(0,2.509,4.326,3.473,.631,.212,bottle);
  label(0,2.823,4.438,2.637,.434,'西西弗书店','#ffe4ae','Song');
  box(0,2.579,-4.917,2.883,.765,.138,brass);
  box(0,2.618,-4.877,2.794,.689,.167,'#63262a');
  label(0,2.95,-4.767,2.04,.433,'矢量咖啡','#ffdfac','Song');
  at(-2.015,.097,1.018,.231,1,()=>{
   for(let x of [-.464,.464])box(x,0,.05,.062,1.066,.092,walnut);
   box(0,.28,.098,1.218,.815,.089,brass);
   box(0,.334,.116,1.119,.703,.099,bottle);
   label(0,.676,.198,.913,.237,'消费区','#fff3be','Song')
  });
  // Seats for two.
  for(let j of [-1,1]){
   let x=j*.574;
   box(x,.11,-2.331,1.085,.331,.697,walnut);
   box(x,.419,-2.331,1.066,.177,.706,leather);
   box(x,.438,-2.636,1.089,.837,.164,leather);
   box(x,1.253,-2.635,1.075,.057,.184,'#d87e43');
   for(let m=-2;m<=2;m++)ball(x+.173*m,.888,-2.547,.027,brass);
   for(let l of [-1,1])box(j*1.146,.092,-1.425+l*.429,.104,.764,.11,walnut);
  }
  box(0,.766,-1.421,2.818,.112,1.184,walnut);
  box(0,.878,-1.421,2.812,.018,1.178,'#df9e64');
  box(0,.839,-.823,2.786,.013,.018,bronze);
  for(let i of [-1,1]){
   cup(i*1.066,-1.205,i);
   workbook(i*.59,-1.579,-i*.091,i>0?red:bottle)
  }
  for(let lit of [0,1])part('reading'+lit,()=>tableLamp(-1.235,.9,-1.827,1.366,!lit),lit?1:-1);
  potted(1.236,.897,-1.852,.334);
  for(let j=0;j<3;j++){
   let w=j%2?.61:.56;
   box(.603,.899+j*.083,-1.058,w,.071,.321,j%2?bottle:'#92352e',j*.065);
   box(.597,.911+j*.083,-1.052,w*.979,.044,.322,ivory,j*.065)
  }
  // A folded note glides into view between the open books.
  moving(1,()=>at(-.103,.914,-1.301,.126,.846,()=>{
   box(0,0,0,.438,.013,.284,'#ffeed2');
   for(let i of [-1,1]){
    beam([.218*i,.018,-.14],[0,.02,.043],.006,'#bb6f4b',4);
    ball(.022*i,.024,.003,.034,'#d13832',.26,1);
    face([[0,.03,.078],[i*.056,.03,.006],[0,.03,.002]],red)
   }
  }));
  // Curved brass bookmarks on the two volumes and a pair of shoulder bags.
  for(let side of [-1,1]){
    at(1.66*side,.109,-2.24,-.314*side,1,()=>{
     const color=side<0?'#3e504a':'#9a532e';
     box(0,0,0,.51,.57,.28,color);box(0,.08,.161,.394,.296,.102,color);
     box(0,.31,.211,.398,.022,.021,brass);
     for(let i=0;i<9;i++){
      const p=t=>[.14*cos(t*PI/9),.548+.174*sin(t*PI/9),0];
      beam(p(i),p(i+1),.026,'#523532',5)
     }
     for(let t of [-1,1])box(.14*t,.29,.223,.027,.079,.019,brass)
    })
  }
  studyPair();
  anchor(-1.231,1.87,-1.827);anchor(.83,1.096,-1.565);anchor(0,3.32,-4.727);
 }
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
 // Triangulated Ma Shan Zheng brush lettering. See Fonts.txt.
 const signs={"一":"FcqW05nolfWK94P2dPJw6269d4B3S3MxbChnImcXbAl5CXwQgzCKdpG+lBQTEhIREBAPDg4NDAgHBgYFBAQDAgIBABQSEBAODAgGBAQCABAMCwkIBAQAFBQQCwoJBBQLCgoEFA==","两":"bIjXitmQ15fQmcuZv7q61bLpqO+h75XpfOZb3jjRI8MTrAl7OH46lTKiNKw6uUvCZ8Z/x6LCqLOsma+UpY6Rj4qfiamGt363er5zvmq1XLBcpmGVcYiBfG1rXmJZYF5jZlhwVHhPfDhkMWEpYTJzNnY9gkqoSKpCqCmdJpojjCN5KFMvNCsqJisfMRo9FIQRlBKhJq42tEy4UMNQyVbRZcppxm29gr+CyX+of7FrsGauX6FYi2SDcn56jZz2p/at87DvsuKr3KDbiN9r3kvYPdM01i/eNeRD6DhZWFpZODc2NTU0MzEwLy8uLS0sKyopKCgnJiYlJCMiISEgHxMSEREQDw8ODQ0MCwsKCQkIBwcGBQUEAwMCAQEAU1FQT09OTUtKSUlIR0ZFRERDQkJBQDk4WFtaODc1My8tKyooJiYkIyMhHxMRDw8NCwsJBwUDAQFTUlFPTUtJR0ZEQkJAPzo5WDg3MzEvKyomIxQTDw8LBwUBUlFNTEdGQjpYVzgzMjIxKyojHxUUDwcFUlFMS0dCPzpXVls4MiofHhYVDwdSUVFLR0c/PlsyKysqHhcWD0c+PVxbKyseHRgXD0c9PFRcKxkYD1FHPFQrHRkPB1E8O1VUHRoZB1E7OlUdHBsaB1E6VhwbB1FWVVUcBwdRVV5da2tqaWloZ2RjYmJhYGBfXl5raWlnZmRiYGBeaWlmZWVkYGBpZQ==","人":"GnLPdtF5z4LFhb1plHePgYm3YPVE9z31O9411S/JMqhGf21wfl+HTW41VRY7CTgdTj98acMBABkXFhUVFBMREA8PDg0MCwoKCQgIBwYFBAMDAgEBGRgYFxUVExIRDw0MCggIBgUFAwEBGBURDQwMCAUFARURDAUFFRISEQU=","共":"WZBDpUK6NsMsxCTAFrYRsRGoFos6i0KDxYHShe2I84z1kvCV8J/jn8O6wL27vbS3q56umYqReM530n3xdPds9F/tWeZZyWKpZXBkYGFYWVVZVVdiRGQ8YzlcOC8XGwsWCyAaLyo/QkZQTFdSWk9ePFkYSBFLCVMLWRRgLmlLcE6JTqk+ojqjM6ozrjqzTrpO01LZWNdd0WPOZMthxWK+gsGCqIKva69grF2TX3V1eHh8fYkBAAoKCQgIBwYGBQQEAwICAQoKCAYGBAICCgY/VFNVVD8+PTw8Ozo6OTg1NDMxMC8vLi0sKyoqKSgnJiUiISAgHx4eHRwaGRgYFxYWFRQTEhEQDw4ODQxNTEtKSUhIR0ZGRUREQ0JCQUBAP1NVPz4+PDo6ODc1MzIxLy0sKigiIB4eHBsYFhQTERAQDgxNS0pKSEZGREJAU1JWVT4+Ojc1MjExLSwjIh4eGxoYFBMTEAxOTUpGQkBWPjc1MSwkIx4aGBMTDAtOSkZGQFJWNzY1LCgkHhoaEwtPTkZGUlFWNjU1KCclJBoaC09PRlFWNScaT1FWJyUaUVBWJRoaUFhXVhoaWFc=","同":"VVCUWplrnIedlZuilKOOmnSXcJhklFtxW1xVUWdGh0eQfZBijliKYWpva3lwgYqBjoLJj8yUy5nEm7yXtYu0h7Z8tmSvXa9Tsk22T7ljwjXXN9o82EDNQcM+cjtANzQzMS4xIzkkSipoL8Iy03P3k/e08sjs1uPc3NzS2MjWLs8bxRC2CagJpQubI3w6hTmhLq0wsTazR7OWruCk5o7rgOxo60fjReVF6UztDhIRExIODg0MCwoJCAcGBgUEBAMCAgEAAA8OEw4MCwkICAYEBAIAAA4RFBMMDAsIBAARFRQMBBEQFQwIBBAXFhUICAQXFxYIGCYlJSQjIyIhHx4dHRwbGxoZGRglJSMhHx0bGxklJSEgIB8bGyUgJzU0MzIxMTAvLy4tLSwrKyopKSgnJzQzMzEvLy0rKyknJzMvLysnNzZUVFNSUlFQR0ZFRENCQkFAQD8+PTw7Ozo5OTg3N1RSR0VEREJAQD49PTs5N1JQSEdEQD05N1BPSERAOTdPSUhAOU9OSklAOU5NS0pAOU1MTEtAQDlM","听":"SHe+e79/vISsiaefrKCxpreqt7GyubDfs+Oy5a/npOSf4J3YmrmatCmvE6YJogugFJ2WiJGEintmc1tlTlVFTkRgW2pwcZZztzbNWM1pxmq+Y6pcnV2TWIlUhTODLoAteSp4JHsghhmwGb4dxE7BPcIqvSmqLJU8l0WfT72k9az3uuy33rLaptiFx3jEd8mO3QEAIyAfHh4dHBwbGhgXFhYVFBQTEhIREBAPDg4NDAwLCgkIBwcGBQMCAQEjIiAeHBgWFBIQDg4MCgkHBQMBIiEgHBgUEhIOCgoJBQQDIiIhHBgSCgoFBAQiHBkYCgQcGhkKBAQaGTM5ODo5MzMyMTEwLy0sKysqKSkoJycmJSUkNTU0MzozMTEvLi0rKSknJTUzODs6MTEuLSU1ODw7MTEtKSU4NzwxKSU3Nj08KSklNjY9KT8+R0dGRUVEQ0NCQUFAPz9HRUNBPz9FQw==","守":"XVJyXnNtbHFlblljV01pTG6AoYC1g7iGuJSvlp+loKqjrqO+m8CUu422iquOlY+TfJQmjBN/CngJcQxvFGsZWidQNU47Zyx2KXssfzl/jFuFUYFIeT9+O4M+iEeNYJWAnGX2bfd88IHogt202tTV48jmvOK327PWssm2o6u4vr3Fusmkz4TQf8l1w3LDas5Xyz/DOL41uzWyLpooliCWHZgbnhquHLUivCvPL9AyzTjNV9do2mflYvFi9AEABwcGBQUEAwMCAQEHBQUDAS8uLS0sKysqKSIhICAfHh0cGxsaGRkYFxUUExMSEREQDw0MCwsKCS8tKyspKCIgHh4dGxsZFxUTEREPDg0LCS8rKCMiHhsXFhYVEREODQ0JCC8oJyQjHhYRDQ0ILy8nJiQeGxsWDQ0vJiUkGw0mJSUbDTEwXFxbWllYV1ZVVFNSUVFQT09OTU1MS0ZFRERDQj49PDw7Ojo5ODg3NjY1NDQzMjIxXFZUU1NRT09NS0ZEQj8+PDw6ODg2NDQyXFdWU1NPS0A/PDRcWllXU1NLSkA8ODg0WlNKSUA4WlNJSEFAWllTSEJBWllIR0ZCWllHRkZaWQ==","安":"XnCscq11q3mlfJl8lHR+hH6Ki5CHlH/Zft584Xjjb+Fp3GXVZb1rqWybbJZojUeuLrsfuxWwCaYJnw2SIH8wdCpcF0kNQAtGE1gjaDpiPVI/UUFPSlpqSGgqXh9kHWshbjV0YHxrpn5ofmxsamZZbVR2UnlWZPBl93T2geiC2arSu9HNyNPB07rPs8mutq+cqai9qMGlw5DJgMt4xW/LVcdEvz6pP5s6lTKUK5ooqzLCNcc6yk3RaNdp2WXjKTY1NzYpKSgnJCMiIiEgHRwbGxoZGRgXEhEQEA8ODg0MDAsKCgkIBgUEBAMCAgEAADIxMTAvLy4tLSwrKik1ODcpKScmJCIgHRsZGRcWEhAODgwKCggHBgQCAgAxMS8tLSsqKjU0OCkmJSQgHh0ZExIODgoHBgIxMS0qOCYlJSAfHhkWFBMODgcGBjEqOTglJR8eHhYVFA4GBio0OSUeFRQGMzkeFQY0NDMeHhU0OzpdW1pZWVhXV1ZVVVRTU1JRTk1MSEdGRkVERENCQkFAPj08PDtdW1lXV1VTSUhGRkRCQkA/PjxdV1NRSUZCQj8+Pl1cV1FQSklCQj5cW1dQS0pCQlxbW1BPTEtCW09OTEJbW05M","岁":"UoyIooetgKx7p3WcXpVVk0yXPpY5jjGGMXw2XB07CTsLZDduRm1Ja0lgVV9YYV9tYHldf16Mdop5g3yCf4SFeaJ6pH2kiZmJk4aOW2VIV0FUQVdLZWeFdfV293r2h/GK7ovoh8KowqfLrdW50cLLxrvHqryctZyxn6muorGNsoGveap2rWyuXqlJnUWVQpI/kjyYOatDvEjVTNZQ1FTNULNvvXHvAQAeHh0cGBcWFhUUFBMSEA8ODg0MDAsKCgkIBgUEBAMCAgEeHhwbGBYUEA4MDAoIBgQCAh4bGRgUERAMDAgHAhsaGRQSEhEMDAcGBgIaGRIMDAYaGhkMKikoKCcmJiUkJCMiIiEgKigmJiQiIiAfKiYiIh8qK1FQT05NTUxLSklISEdGRkVEQUA/PDs6Ojk4ODc2NjU0NDMyMTAvLy4tLSwrT01LS0pISEZEQkE/PDo4ODY0MS8tLStQT0tISERDQj8+PTw4ODQyMS1QUE9IPTgyMjFQUEhDPj0yUENCQj4yMlBC","平":"R0S3SrdPsleyW6JYmFOTS5dEpEGyatht2XPXfc9/y4GohaqPuJnIms+c0KHRq8qxv7G8rLWjsYWdgJiBlNGY0prfnu6T843uheaC0oidiICEeiN3EXEJbQ1pJ2dAZ4BggT56KnMdbBJxDXcOejaHZ5B48YbzjPeW9KDsnuKZ4JHjh+N34WbcWNtR3UjmYe4BAAkJCAcHBgUFBAMCAQkJBwUFAwICCQULCjc3NjU1NDMzMjEuLSwsKyoqKSglJCMjIiEhIB8aGRgYFxYWFRQUExIPDg0NDAs3NTMzMTAuLCoqKCclIyEhHx4bGhgYFhQPDQs3MzAuKicmJSEhHh0YFBIPCzc3MC8vLicmIR0bGBIQDzc3LycnJh0cGxI3Jx0cEhE3HRwcERAQNxw4RkVFRENDQkE/Pj09PDs7Ojk5OEVFQ0E/PTs7OUVFQUBAPzs7RUA=","春":"f2jlbPRz93ztfeK04rfgudi20HzTeMx3xJDDkr+Qto2wdrJwpXmleqiBq4ikqKOqoauZqJKYlpKVoYCsdsdj7lT2S/ZG8kPnQ9c90j2/R6BknWCaS5wzmBuUE4sJhgx/FXseeCB6I4UnhyyJQYhzc3Rocl1rXFloXXVed114V3dPc0xcR1szXTJ2OXszey11Jl0hXRxZE1cTUxhPJVI0UmhPa09uSmw3WSlPDUAKQApCE0seUz94R4RLjUGKPI48lESZV6BaplusVatRqEiqRaxEtFG8YL9ixmPRXdFCyzfENMQryivUMdg52mXgaOKFin+Ue5dtllp7Y392g4qAfn18e1pZWVhXV1ZVVVRTUVBPTk1MTEtKSklISEdGRkVEQUA/Pz49PTw7MzIxMC8uLi0sLCsqJyYlJSQjIyIhISAfGhkYGBcWFRQTEA8ODg0MCQgHBwYFBAMCAgEAdXRzc3JxcXBvamloaGdmZmVkYWBfX15dW1p7fnx7e1lXV1VTT05MTEpISEZEQT89PTs6MzEwMC4sLCopJyUjIyEfGhgWFRMSEA4MCQcFBAIAdXNxcW9uamhmZmRjYV9dXFt7V1NST0xISERDQT06MzAsJyMfGxoWFRIREAwLCQUEBAB2dXFuamZjYV1cXHt6e1dSSENCQkE6NDMsJx8eGxYVERALCgkEBHZ1dW5ta2pjYVx6e1JRT0hCNTQsJx4dGxUREQsKCgR1dW1sa2NiYmF6fntRT0I6NjUsKCcdHBsREQp1dWxra2J6UU86NiwpKB0cEXVrUTo5NikoEWt6UTk4NigcEXp5flE4NzYcHBF5fjg3HHl4fjccHHh3d34c","楼":"jcGJrZmroK+kuKTSl9aJ1YDQfsx/mPGc8qLvp+emzrjjvePF3MbYwtGwxLDCz7/Xutm1166wtKazo5Skd59npmatarBntWbvZfZg9lPwT9FWuVi0U6k60yDTE88Pww+pJqIpmieUIX8WbhRtGIsziTZ6OXlBflJmTlpIVEpQUVJWWFqIZZF6koyQk2NvW2VRYkhoRWhDYEIWNw80DzAWMCo0ZjJnL2UpXwlJM4I4jzmdOKA1oCqaIpgXnRegG6YkqziyPdU/2ETaStpP1VDRUMdNulC3XbNgsGCtV6VMolGVSYRJfFp4fJmOsI6yjLJ5rXCnZ61nsW64g796ynjXetqN2JXQlu6TwJPCkb+bSqFWnViVV45JkkWXRAAJCAgHBgYFBAQDAgIBAAAIBgYEAgIABoV8e3t6eXl4d3Bvbm5tbGxramhnZmZlZGRjYmJhYGBfXl5dXFxbWlVUU1BPTk5NTExLSkhHRkFAPz8+PT08Ozo5iouKOTk4NzY1NDQzMi8uLS0sKycmJSUkIyEgHx4dHBoZGBgXFhQTEhIREBAPDg4NDAwLCgqCgYGAf39+fYV7eXl3dm5samhmZGRiYGBeXFxaWVZVU1BOTEhGRUE/PTqKiYyLOTY0Mi8tKygnJSUjIiIhHxoYFhQSEA4MCoF/fYV5dm5qaWhkYGBcWVZTUlBMSklIRUE9Ozs6iYw5NzYyMTAvKyglIhsaFhQQDg4KgYF9fHyFhIOFdm5paGhgWVZSUVFQSklFREE7iYw3NjYxMDArKikoIhsWFRUUDg6BfIN2dXBuaGhZWFZRSkJBiYw2MCopIhsVDg58hIN1dHBoWFdWSkNCiYaMMDAqIhwbDg6Eg3FwWFdKSUOJiIeGMDAiHx4cDg6DdHFYV0OIh4cwHx4OdHFXSYcfHnJxSUOHHnJJRERDHnNyREQedHRzRA==","犬":"RpPVldqb3Kjbsta1x7G8qrmivpLRbPVv93P0eO175Hunhaadq6eqr6ayorCWp5GhkZqUfpR5kXeKeIWEaZNUqT/XJeIc5RbjEs8QwQmxEqIdhTl4TG5gY1BgRlg9UzxSNUwxTC9GLDohHRUbFhwZJB5AOFJZXHlfj1GNNYIwhS2VL5g5nGKiYapksWnpAQAJCQgHBwYFBQQDAwIBAQkHBwUDAwEHCwpFRENCQkFAQD8+Pj08NzY1NTQzMjEwMC8uLi0sKikoKCcmJiUkJCMiIiEgGBcWFhUUFBMSEhEQDw4NDQwLC0VEQkA+NzUzMjAuLiwrKigmJiQiIiAfGBYUFBIQDw0LC0RCQj48ODczMzIuLisqKiYiGRgUDwtCQjw7OTgzMy4qKiIfGRQQEA9CQjs6OTMqKh8eGhkQEEI6OjkqKh4dGhA6OiodGxo6Oh0cHBs6","福":"lFLAWcVcxWPBablnsGOsVpRmjWmKa31peWR2U31RdlFBTy1IH0IePSM6LjpAQG0/cR9MEEINQg1IEE8scjuLTK1IrjqnI5gemRmfGaY1tb/RxNPNzdfK28HXtcutw6TIm8mUxI+ikJKOkoGgg8mC5nvzcO054ybZGcMJsxqwIq0jjCODIn8edyJyL2lna29vc3d4jYCCj3imc7l1v33Emc22vrXApsCRvYe5hbeFsoyhk6SuqLOuznLEdal3rWmxZrhmvGS/X8BbvVW0VLBQrDi6Nr8pxi7QQdNwl2uXcpR1fm91Z3dOfTmFL5U1lE2DSn5NfFGBWIZbl2BE8kr0WO1k42PWXs1UykrTSNs+7bH2w/bJ88zny+HI3sDds9+T14jdguOB6ITrACYlJSQjIyIhHRwbGxoZGRgXFhUUFBMSEhEQEA8ODQwLCwoJCQgHBgUEBAMCAgEAACUjHRsZFhQSEhAODQsJBwYEBAIAACMhHh0ZFhIODQkHBwQAACEgHhkXFxYODg0HACAfHx4XFw4HBwAfHxcHaWhnZWRjY2JhYWBfR0ZFRXFwfHt6enl4eHd2cnFFRURDQ0JBPj08PDs6Ojk4ODc2NjU0MjEwMC8uLSwrKyopKSgnJ09OTk1MTFZVWVhXV1ZMTEtKSUhHZWNhR0VwfHp4c3JFRUNBPjw6ODY0MjAuLi0rKyknJ05MTFVUV0xKSUddZmVhR3BvfHh2c0VBPz46MzIuLisnJ0xUWVdKSV1cZmFfXUdvfHZ1dHNBQD86J1RTZ2ZfXl1vdXRBJ1NSZ19eXm9udUFAJ1JRZ15uJ1FQZ25tLidQZ218LlBaZ3x1LlpZaWd1My5ZaXVAM1lKaUA6NDNKamk6NEpJa2o6ODRJbGs6OElcbDo4OFxbW2w4fn2GhYSDg4KBgYB/f36GhoWDg4F/f4aDiIeTk5KRkZCPjo2MjIuKiomIiJORkY+OjoyKioiRkY6K","茶":"a5VCoEOyPLgzuiS1H6wfpiOeMJI+SkpNSU9DUUNgTWFLVDNPH0gcQhw6KjkwQENxg3WEeoCBboVuh3CWb51roWSdYJlfiWCAXnwZdg12CWwNaBhhIGIjaihrWVpSVVJIWUtdbGpufUrpT+lW5VvdY7tirmCsWq5Tt0iyP7Y9uT3AP8NOy0nhk/aZ95z1pOqf06fUqda71MHJwMCfvZjDlMOPvHuue6uEprGB02/uZvJi8V/fWs5SwVefb4uEc6JVeERnIU4SRg5HRIFjrGm8cLx1tHi3juEBAAkIBwYGBQQEAwICAQkIBgQEAgkJCAQLChYWFRQUExISERAQDw4MCxYWFBISEA4MFhISDg0NDBIYFzIxMC8vLi0rKikoJyYlJCMiISAgHx4eHRwaGRgYMjExLy0rKSgoJiUiIB4eHBsaGDExLSwrKCUjIh4eGxoaMSwsKyUjHhoaLCUlIxo0M0JBQD8/Pj09PDs7Ojk5ODc3NjU1NEJBPz07OTc3NUJBPTs7N0JCQTtEQ2poZ2ZkY2JiYWBgX15eXVxcW1pZWFdXVlVUU1JRUE9OTUxMS0pKSUhHRkVFRGpoZmVkYmBeXFpZV1VOTEpKSEdHRWpoZWRkYF5eWllZVVRPTkpHamlpaGReWVRPSkdHaWReVFJRT0dkXlJRR2RkUlE=","迎":"ZSfUPdVFzUjDRLQ5tDK5Jswl0YHvg/CQ4ZDahNOC0H/QcsRjvG+OfZiOqZOwk7aVuMO8zrjZr9yqz4HLecFuuWaxY61mq22ncKc/ojDQL+cx8DD2Lfcq4x7TELASjRhlJE0uPzE1MCgpHRkaFxcYESAQJRQsIzkyQjVIKmgociiEFXYQeAmBLp85mzyXO4g2cD5cRVFIUFJEWUB/NZQykjuTpI+idHBnX2NgWW1ad1+EV65XuWjLvrKssqWupYKmfqp7sXu8j8GrwbABAAgIBwYGBQQEAwICAQgIBgQEAghPXl1fXk9LSklHRkVFRENDQkFBQD8/Pj07Ojk5ODc3NjU1NDMwLy4uLSwrKikpKCclJCMiISAgHx4eHRwcGxoaGRgYFxYREA8PDg0NDAsLCglaWVhXVlVVVFNTUlFQT11gX09HRUNDQT8/PTw7OTc3NTMwLiwrKSciIB4eHBoYFhUPDQsLCVpXVVNRUF1gT05HQz87NzMwLCsrJyYjIh4eGhgYFRQRDwtYV1NRXVxIRz88OzMxMCsrJiURC1pIPzw8MzIxKyURWlhJSDw8MjESEVhLSTwSWFNMSzwTElNNTDwUE1NNPDEUU1FOTTEUUVxOMSUYFFxOJSMYXFtgTiMYW2RhYCMYZGNhIx4eGGNiYR4eY2I=","雨":"ele4ZLpo2Wvdb958zXy8k7qZwZrFpbfUruWk7I3nROM12ifaI9ch0BXIDrkJrA2mHowqhy+HM4k1jza0NrY3vkrBVsV/xJXAn7WkpaehprOQqYKdfZd2qmiuWqdRmE2WUJdXh3GIeJKKko6MmYqoiap5q3qVdUdtO2c3ZTdgPV9DY5liqV6qTqdVo1eeW5tbkFSIUYdLh0eKRYk7eTx1Sm1NZ1FkUldHTkFQOVs0ZTJvNHs+jj+jPKQ2oiWaH5MfhSo3LTIkKCEoHCsVNBRAFkQXXRSeGqMurJn2ofe58b3ms92K4mLhTdtE0kDSLtwx6TfsYfQBAGtramlnZmVlZGNjYmFZWFdXVlVVVFNTUlFQT05LSklJSEdHRkVFRENAPz4+PTw8Ozo6OTg2NTQzMjEwLy4uLSwsKyopKCcdHBsbGhkZGBcXFhUVFBMSERAQDw4ODQwMCwoKCQgGBQQEAwIBa2lnZWNjYWBXVVNTUVBLSUdHRUNAPjw8OjgzMTAwLiwpJyYdGxkXFRMTEhAQDgwKCAcGBAJoZ2NjYF9XU1BLR0NAPDg0MzAwLCoqKSYdGRcXExAMCgcGAgFpaGNXUE5MS0NBQDg0MCoeHRcMBwYGAWlpY19XTk1NTENCQTg0KiYeFxBpX15ZV002NCYfHhBpXl1ZTUM3NiYgHxBpXVxaWUM3JiUhIBAGaVxbWkMiIRAGXFtbQ0IiEAwGW0IjIgwGQjgkIwwGODclJAwMBjc3JQxseXh4d3Z2dXRxcG9vbm1seHZ2dHNycW9vbWxsdnNyb2xsc3I="};
 function inscription(words,x,y,z,scale,vertical,col){
  let n=0;
  for(const ch of words){
   const data=atob(signs[ch]),u=j=>data.charCodeAt(j),pts=[];
   for(let i=0;i<u(0);i++){
    const dx=(u(1+2*i)-128)*scale/238,dy=(u(2+2*i)-128)*scale/238;
    const offset=(n-(words.length-1)/2)*scale*1.208;
    pts.push([x+dx+(vertical?0:offset),y+dy-(vertical?offset:0),z])
   }
   for(let j=u(0)*2+1;j<data.length;j+=3)face([pts[u(j)],pts[u(j+1)],pts[u(j+2)]],col);
   n++
  }
 }
 function reunion(){
  // Across the lintel and down the two paper strips beside the door.
  const cinnabar='#d52e22',gold='!ffdc83';
  for(let j of [-1,1]){
   const x=.02+j*.759;
   box(x,.554,.683,.289,1.881,.031,cinnabar);
   box(x,.604,.701,.263,1.781,.012,'#ec3928');
   inscription(j>0?'两人同守岁':'一犬共迎春',x,1.493,.723,.222,true,gold);
   for(let m of [-1,1]){
    box(x,1.493+m*.791,.716,.124,.014,.014,bronze);
    box(x,1.493+m*.758,.716,.092,.013,.014,bronze)
   }
   const px=.02+j*2.666;
part('lamp'+j,()=>{
    hinge([px,2.903,1.221],[0,0,1]);
   beam([px,2.903,1.221],[px,2.499,1.221],.018,bronze,4);
   at(px,2.275,1.221,0,1,()=>{
    ball(0,0,0,.26,'!ce2619',.854,1,14);
    for(let m of [-1,1])drum(0,.199*m-.027,0,.121,.121,.055,'!efa73d',10);
    for(let i=0;i<10;i++){
     const a=T*i/10,p=v=>[sin(a)*cos(v)*.266,sin(v)*.224,cos(a)*cos(v)*.266];
     for(let k=-3;k<3;k++)beam(p(k*.358),p((k+1)*.358),.0075,'!ff8d23',3)
    }
    for(let i=-3;i<=3;i++)beam([i*.003,-.215,0],[i*.011,-.43,.02],.008,i%2?'!e6501b':'!fcad46',4);
    glow(0,0,.185,.725,'#ff6c26',.49)
   })
   });
  }
  box(.02,2.655,.711,1.475,.212,.062,cinnabar);
  inscription('平安',.02,2.764,.762,.158,false,gold);
  const x=.02,y=1.734,z=.935;
  face([[x-.336,y,z],[x,y-.336,z],[x+.336,y,z],[x,y+.336,z]],'!cd2719');
  for(let s of [-1,1])for(let t of [-1,1])beam([x+.298*s,y,z+.008],[x,y+.298*t,z+.008],.007,gold,4);
  inscription('福',x,y,z+.016,.327,false,gold)
 }
 function teaSign(){
  // The terrace projects over the canal on timber piers.
  box(0,.255,-4.536,3.904,.094,1.315,'#4b4540');
  for(let m=-4;m<=4;m++)box(0,.341,-4.552+m*.147,3.956,.048,.143,m%2?'#976b4b':'#a67a52');
  for(let s of [-1,1]){
   for(let j of [-1,1])drum(s*(1.246+.45*j),-.014,-3.974,.102,.104,.349,'#534539',8);
   for(let z of [-4.872,-4.399,-3.965]){
    box(s*1.832,.373,z,.074,.554,.072,wood);
    box(s*1.832,.891,z,.092,.066,.089,'#b78752')
   }
   for(let y of [.563,.828])box(s*1.832,y,-4.457,.079,.06,1.047,'#926145');
   box(s*1.633,.394,-4.346,.218,.276,.239,'#4c6b72');
   for(let j=0;j<9;j++){
    let x=s*1.633+.167*sin(j*7),z=-4.346+.144*cos(j*7),y=.839+.11*cos(8*j);
    beam([s*1.633,.627,-4.346],[x,y,z],.014,'#3d684b');
    ball(x,y,z,.081,j%3?'#639763':'#f4bc7b',1.13,1.06,6)
   }
  }

  at(.1,.37,-6.12,.026,1.21,()=>{
   box(0,1.261,1.57,1.272,.418,.071,'#d6ad60');
   box(0,1.281,1.619,1.235,.378,.054,'#253c3a');
   inscription('听雨茶楼',0,1.474,1.656,.216,false,'!ffe3a6');
   for(let j of [-1,1]){
    box(j*.57,1.326,1.664,.014,.277,.012,bronze);
    for(let m of [-1,1])box(j*.527,1.457+.144*m,1.66,.093,.016,.011,bronze)
   }
  });
  // White horse-head gables with slate coping and tiny ventilation tiles.
  for(let s of [-1,1])at(.075+s*1.686,.36,-6.15,.026,1,()=>{
   for(let m=-2;m<=2;m++){
    const h=4.855-.32*abs(m);
    box(0,2.489,.521*m,.212,h-2.489,.536,'#f3f3de');
    box(0,h,.521*m,.298,.136,.609,'#384956');
    box(0,h-.126,.521*m,.247,.085,.556,'#758083')
   }
   for(let m=0;m<3;m++)box(0,3.381+.211*m,1.311,.132,.086,.034,'#364752');
   box(0,4.226,1.323,.3,.12,.211,'#3d5160')
  })
 }
 function eaves(w,d,top,rise){
  const tile='#334552',ridge='#566876';
  function p(t,s,j){return [t*(w*.5-.28*(1-s)),top+rise*(1-s)**1.58+.068*s*s*(abs(t)**4),j*d*.5*s]}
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
  for(let i of [-1,1])beam(p(i,0,1),[i*w*.487,top+rise+.071,0],.058,tile)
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
    let x=i*.775;
    box(x,.23,.997,.694,1.25,.08,trim);
    if(i===0&&v){
     for(let lit of [0,1])part('tea'+lit,()=>{
      if(lit)glow(0,1,1.24,1.58,'#ffbb55',.67);
      box(x,.353,1.042,.555,1.024,.036,lit?'!ffe5ae':'#343840')
     },lit?3:-3)
    }else box(x,.353,1.042,.555,1.024,.036,i===-1?'!ffc377':'!ffe5ae');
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
part('willow'+(i%2),()=>{
     beam(top,mid,.026,col,4);
     let end=[u*sin(b)+.16,h-v,u*cos(b)+.062];beam(mid,end,.018,col,4);
     for(let l=1;l<7;l++){let t=l/7,o=l%2?.08:-.08,X=mid[0]+t*.16,Y=mid[1]*(1-t)+end[1]*t,Z=mid[2]+t*.062;face([[X,Y+.019,Z],[X+o,Y-.04,Z+.04],[X+o*.56,Y-.184,Z+.1]],col)}
   });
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
part('umbrella',()=>{
   hinge([cx,2.98,z+.2],[0,0,1]);
  beam([cx,2.98,z+.2],[cx,3.97,z],.026,oak);
  for(let i=0;i<16;i++){
   const p=(j,f)=>[cx+sin(T*j/16)*.96*f,3.99-.337*f-.079*f*f+.096*f*sin(j*T/16),z+.96*f*cos(T*j/16)];
   face([[cx,3.99,z],p(i,1),p(i+1,1)],i%2?'#da3e31':'#ed6240');
   beam(p(i,0),p(i,1),.012,'#ffc281',4)
  }
  ball(cx,4.02,z,.064,bronze);anchor(.11,5.01,z)
   });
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
part('oar',()=>{
    hinge([-.19,.56,-.6],[.70710678,0,-.70710678]);
   beam([-.19,.56,-.6],[-1.11,.015,-1.72],.035,oak);
   beam([-.981,.087,-1.55],[-1.211,-.05,-1.826],.066,'#864630',6)
   });anchor(.07,2.285,.4);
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
   const water=index===3;
   const grounds=['#bdcce0','#91af65','#764124','#578688','#6c945d'];
   box(0,-.197,0,66,.183,66,grounds[index]);
   if(index===1){
    // A leafy urban park seen from the footpath.
    for(let i=0;i<46;i++){
     const a=T*i/46,r=10.1+rng()*3.97,x=r*sin(a),z=r*cos(a),h=1.74+1.61*rng();
     if(z>7&&abs(x)<5.6)continue;
     drum(x,.004,z,.141,.104,h,'#675c53',5);
     ball(x,h,z,1.42+rng()*.966,i%2?'#779550':'#66926c',.71,1,6);
     ball(x+.35,h+.68,z+.21,1.203,i%3?'#85a860':'#a8ba5d',.724,1,5)
    }
    for(let n=0;n<42;n++){
     const a=T*(n+.31)/42,r=18.2+3*rng(),h=3.7+5.49*rng(),w=1.56+1.36*rng();
     at(sin(a)*r,0,cos(a)*r,PI+a,1,()=>{
      const glass=n%3===0;
      box(0,0,0,w,h,1.96,glass?'#7492a0':n%2?'#c0b9a7':'#abc0c4');
      box(0,h,0,w*1.02,.143,2.01,'#b5c4cc');
      box(.174,h,0,w*.581,.46,1.28,'#9facb0');
      for(let u=1.28;u<h-.124;u+=.545)box(0,u,.989,w*.921,.209,.03,glass?'#9cbecd':'#71838c');
      for(let u of [-1,0,1])box(w*.337*u,.01,1.019,.079,h,.043,glass?'#a6c7ca':'#c7c5b0')
     })
    }
    return
   }

   if(index===2){
    for(let j=0;j<4;j++){
     at(0,0,0,T*j/4,1,()=>{
      box(0,0,-10.57,21,7.37,.146,'#313e34');
      box(0,0,-10.434,21,2.63,.16,'#633528');
      for(let n=-6;n<=6;n++){
       box(n*1.569,.246,-10.272,1.294,3.871,.116,n%2?'#663629':'#674330');
       for(let m=0;m<7;m++)box(n*1.568,.717+.48*m,-10.173,1.43,.074,.291,brass)
      }
     })
    }
    box(0,4.699,-1.64,21.1,.28,24,'#513728');
    for(let j=-4;j<=4;j++)box(j*2.47,4.528,-1.64,.25,.16,24,walnut);
    return
   }
   if(water){
    for(let j=0;j<364;j++){
     let x=rng()*50-25,z=rng()*50-25;
     if(x*x+z*z<64)continue;
     box(x,-.011,z,.13+rng()*1.57,.012,.039+rng()*.067,j%4?'#76acbd':'#bad6cd')
    }
    {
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
   const lit='!ffbf60';
   box(0,0,0,6.56,.35,4.46,wood);box(0,.34,0,6,2.64,3.7,'#ffdcaf');
   for(let j=0;j<8;j++)box(0,.42+.32*j,0,6.064,.037,3.73,'#e4a372');
   roof(0,3,0,6.72,4.52,1.9,'#b13b40');
   for(let i=-3.15;i<3.16;i+=.22)beam([i,3.01,2.26],[i*.81,4.91,0],.042,'#d55847');
   box(2.02,3,-.39,.56,2.34,.58,wood);box(2.02,5.21,-.39,.72,.216,.69,coal);
   for(let i of [-1,1]){
    box(i*1.77,.81,1.9,1.37,1.59,.178,wood);
    for(let q of [0,1])part('home'+q,()=>{
     for(let j=0;j<2;j++)for(let t=0;t<2;t++)box(i*1.77-.294+t*.59,1+j*.631,2.018,.538,.566,.114,q?bright:lit);
     glow(i*1.77,1.64,2.1,1.79,'#ffac41',q?.88:.46)
    },q?1:-1);
    box(i*1.77,.77,2.1,1.52,.155,.33,iron);
    for(let q of [0,1])part('home'+q,()=>{for(let j of [-1,1])box(i*3.02,.88,j*.85,.086,1.23,.97,q?bright:lit)},q?1:-1);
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

 function canal(){
  teaSign();
  // Petalled lotus lights on the canal, seen nearly at eye level.
  for(let [x,z,r] of [[-.17,4.273,.85],[-1.454,2.239,.77],[-1.19,-2.555,1],[1.061,-3.7,.73],[1.319,-2.14,1.12]]){
part('lotus'+x,()=>{
    hinge([x,.026,z]);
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
   });
  }
  // Two tea bowls and a low table on the illuminated terrace.
  at(-.18,.385,-4.37,.03,.79,()=>{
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
  // A small envelope in the mailbox and paper couplets by the door.
  at(1.51,0,5.65,.24,1,()=>loveLetter(0,1.473,.475,0,1.16));
  reunion();
  for(let j of [-1,1]){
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

  part('chime',()=>{
   hinge([1.108,2.903,1.409],[0,0,1]);
   at(1.108,2.903,1.409,0,1,()=>{
    beam([0,0,0],[0,-.225,0],.009,bronze);
    drum(0,-.387,0,.133,.04,.159,'#70b8b0',12);drum(0,-.391,0,.139,.139,.028,'!ffcf62',12);
    ball(0,-.405,0,.041,bronze);
    beam([0,-.41,0],[0,-.52,0],.006,bronze);box(0,-.777,0,.086,.267,.009,'#de4b41');
    box(0,-.704,.007,.042,.042,.007,'!ffe389')
   })
  });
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
 const smooth=(a,b,q)=>{const d=limit((q-a)/(b-a),0,1);return d*d*(3-2*d)};
 function choreography(t,v){
  const get=name=>obj[parts[name]],q=framing;
  const pose=(a,b)=>blend*smooth(a,b,q),beat=t>0?1:0;
  if(index!==2)for(let j of [-1,1]){
   const head=get('look'+j);
   const look=index===0?pose(.033,.133):index===1?pose(.872,.985):index===3?pose(.795,.94):0;
   const pup=(index===4?pose(.064,.388)*(1-smooth(.566,.824,q)):0);
   head.twist=-j*(.036*sin(t*1.36+1.65*j)*beat+.318*look)-pup*(j<0?.423:.351);
   head.offset[1]=beat*.006*sin(t*2.237+j)
  }
  if(index===0){
   const h=flags[1]?1:pose(.813,.905);
   for(let j=0;j<4;j++){
    const a=.04+j*PI*.5,l=(j%2?.695:.625)+.084;
    for(const name of ['minute','hour']){
     const g=get(name+j);
     g.pivot=[2.38+sin(a)*l,4.41,-.9+cos(a)*l];g.axis=[sin(a),0,cos(a)];
     g.twist=(1-h)*(name==='minute'?.536:.046)
    }
   }
  }else if(index===1){
   for(let n=0;n<2;n++){
    const p=.84*t+n*.93;
    const x=-.31+.76*sin(1.23*p)+.27*cos(p*3.1)-n*.83;
    const y=1.03+.29*sin(2*p)+.13*cos(5*p)+n*.24;
    const z=3.301+.715*cos(1.603*p+n)+.14*sin(1.239*p);
    for(let j of [-1,1]){
     const g=get('wing'+n+'/'+j);
     g.twist=j*(.354+.834*sin(p*29));
     g.offset[0]=x;g.offset[1]=y;g.offset[2]=z
    }
   }
  }else if(index===2){
   const rest=1-pose(.622,.74);
   for(const j of [-1,1]){
    const pen=get('pen'+j),p=5.21*t+j*1.56;
    pen.twist=beat*rest*(.096*sin(p)*cos(.32*p)+.039*cos(p*2.07));
    pen.offset[0]=beat*rest*.016*sin(p*1.3);
    pen.offset[2]=beat*rest*.013*cos(p*.77);
    pen.offset[1]=(1-rest)*.01;
    get('metro'+j).offset[0]=-.258+.817*sin(.39*t+.72*j);
   }
   for(let j=-2;j<3;j++)get('pendant'+j).twist=.037*sin(1.42*t+j*.65)*beat
  }else if(index===3){
   const b=obj[1].offset,oar=get('oar');
   oar.twist=.112*sin(t*1.74)*beat;
   oar.offset[0]=b[0];oar.offset[1]=b[1];oar.offset[2]=b[2];
   // From the far bank the girl is on negative world x.
   get('umbrella').twist=.017*sin(t*1.28)*beat+.186*(flags[0]?1:pose(.792,.939));
   let j=0;
   for(const x of [-.17,-1.454,-1.19,1.061,1.319]){
    const l=get('lotus'+x);j++;
    l.offset[0]=.086*sin(.611*t+j);l.offset[2]=.117*sin(.472*t-j);
    l.offset[1]=.015*sin(t*2.4+j);l.twist=.391*sin(j+.633*t)
   }
  }else{
   for(const j of [-1,1]){
    const g=get('lamp'+j);g.twist=beat*.112*sin(t*1.61+j*.484)
   }
   get('chime').twist=beat*(.133*sin(t*2.88)+.063*cos(t*4.23))
  }
  if(index===1||index===3)for(let j=0;j<2;j++){
   const o=get('willow'+j).offset;
   o[0]=beat*(.055*sin(1.51*t+j)+.041*sin(.71*t));o[2]=beat*.032*sin(t*1.67-.31*j)
  }
 }
 function animatedDetails(t,v){
  const q=v?v.q:0,b=v?v.amount:0;
  const rise=(from,to)=>{let x=limit((q-from)/(to-from),0,1);return b*x*x*(3-2*x)};
  const o=obj[1].offset;
  if(index===0){
   let slide=rise(.01,.37);
   o[0]=mix(o[0],2.098*slide,b);o[2]=o[0]*.115;
  }else if(index===1){
   o[0]=.54-.186*transit-.747*rise(.14,.461)-.81*rise(.451,.62)+.15*sin(t*.522);
   o[1]=.009*sin(2.19*t);o[2]=.053*cos(t*.715)+.336*transit;
   for(let j=1;j<=2;j++){
    const delay=j===2?.749*(1-rise(.233,.422))*(1-transit):.004;
    const tail=obj[j+2],a=1.04+.619*j;
    tail.offset=[o[0]+delay+.053*sin(1.77*t+j),.017*sin(3.11*t+j*2),o[2]+.092*sin(t*1.71+j*2)];
    tail.pivot=[a,0,.851+.197*sin(j*4)];tail.twist=.16*sin(t*2.066+j)
   }
   const swallow=obj[2];swallow.pivot=[1.69,3.8,-2.022];
   swallow.twist=.22*sin(t*.92);swallow.offset=[.491*sin(.75*t)+.911*rise(.419,.558),.18*sin(t*1.86)+(flags[0]?.598:0),.049*cos(1.17*t)];
  }else if(index===2){
   const raised=rise(.717,.866),note=flags[2]?1:rise(.48,.68);
   o[2]=.249*note;o[0]=.032*note;o[1]=.003*note;
   for(let i=2;i<=3;i++){
    const s=i===2?-1:1,m=obj[i],v=rise(.652+(i-2)*.067,.881);
    m.pivot=[s*.574,1.485,-2.231];m.twist=-s*(v*.546+.049*sin(t*.669+i));
    m.offset=[0,.011*cos(t*1.7+i)-.05*(1-raised),.075*(1-raised)]
   }
  }else if(index===3){
   o[2]=mix(o[2],-.71*rise(.054,.71)+.11*sin(t*.81),b);
   o[0]=.11*sin(t*.633)*b;
  }
 }
 // The position of every trailing arc follows the swimmer or the oar.
 function wakes(t){
  if(blend>.65&&framing>(rainy?.427:.642))return;
  ctx.save();
  const count=rainy?1:3;
  for(let j=0;j<count;j++){
   const group=j===0?1:j+2;
   const pos=rainy?project([-.28,.018,1.72],parts.oar):project([1.04+.619*j,.032,.851+.197*sin(j*4)],group);
   const [u,v,d,s,w]=pos;
   if(w<.18||d>=near||u< -60||u>width+60||v<0||v>height+35)continue;
   const angle=rainy?0:Math.atan2(sina*sint,cosa);
   ctx.save();ctx.translate(u,v);ctx.rotate(angle);
   const yx=limit((sint*scale+(v-cy)*lens)/scale,.095,.86);
   ctx.lineWidth=limit(s*.005,.58,1.53);
   for(let k=0;k<3;k++){
    const f=(t*(rainy?.61:.81)+.23*j+k/3)%1;
    const r=s*(rainy?.02+f*.391:(j?.221:.313)+.194*f);
    ctx.globalAlpha=.67*sin(PI*f);
    ctx.strokeStyle=rainy?'#fcd49a':'#dffef3';
    ctx.beginPath();ctx.ellipse(rainy?0:s*.204*f,0,r,r*yx,0,rainy?0:-1.19,rainy?T:1.19);ctx.stroke();
   }
   ctx.restore()
  }
  ctx.restore()
 }
 function atmosphericDetails(t){
  ctx.save();
  if(index!==1){
   const steam=index===0?[[-1.5,.754,6.511],[-1.14,.754,6.444]]:index===2?[[-1.066,1.159,-1.205],[1.066,1.159,-1.205]]:index===4?[[2.04,5.48,-1.63]]:[[-.388,.897,-4.34],[.028,.897,-4.34]];
   for(let [x,y,z] of steam){
    const hearth=index===4;
    let [u,v,d,s,w]=project([x,y,z]);
    if(w<.21||d>=near||u< -75||u>width+75||v<0||v>height*1.36||blend>.51&&w>(hearth?4:2.44)||index===3&&(framing<.525||framing>.76))continue;
    let h=hearth?1.47:.378;
    for(let j=0;j<11;j++){
     const p=(t*(hearth?.413:.527)+x+12+j/11)%1;
     const dx=h*(.117*sin(t*2.1-p*6.9+x)*p+(hearth?.57*p*p:.12*p*p)),r=s*h*(.037+.141*p);
     if(r>0&&r<min(width,height)*.13)radial(ctx,u+s*dx,v-h*p*s,r,r*1.57,'#fff8e5',sin(PI*p)*(hearth?.17:.31))
    }
   }
  }

  ctx.restore()
 }

 // The worker hands over one continuous GPU-ready buffer and the small lists
 // of labels/lights. Only the current stop and one upcoming stop are retained.
 const meshSeed=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const firstFree=[2,5,4,2,8];let parts={},layout={},buffer=null;
 function part(name,fn,gate=0){
  const parent=group;
  if(!parts[name]){
   const id=firstFree[index]+Object.keys(parts).length;
   parts[name]=id;layout[id]={name,gate};vertex[id]=[]
  }
  group=parts[name];fn();group=parent
 }
 function hinge(p,axis=[0,1,0]){
  layout[group].pivot=toWorld(...p);
  const [x,y,z]=axis;
  layout[group].axis=[cos(turn)*x+sin(turn)*z,y,cos(turn)*z-sin(turn)*x]
 }
 function on(g){return !g.gate||!!flags[abs(g.gate)-1]===(g.gate>0)}
 // Partition large meshes into neighbouring cells once, off the animation
 // thread. Bounds include the entire triangle, even across a cell boundary.
 function pack(v,offset,all){
  if(v.length<72000){all.set(v,offset);return null}
  const cells=new Map();
  for(let i=0;i<v.length;i+=18){
   let x=Math.floor((v[i]+v[i+6]+v[i+12])/6.6),z=Math.floor((v[i+2]+v[i+8]+v[i+14])/6.6);
   const key=z*512+(z&1?-x:x);
   let indices=cells.get(key);if(!indices)cells.set(key,indices=[]);indices.push(i)
  }
  let cellList=[];
  for(const key of [...cells.keys()].sort((a,b)=>a-b)){
   let x0=100,y0=100,z0=100,x1=-100,y1=-100,z1=-100,start=offset/6;
   for(let loc of cells.get(key))for(let i=loc;i<loc+18;i+=6){
    const x=v[i],y=v[i+1],z=v[i+2];
    x0=min(x,x0);x1=max(x,x1);y0=min(y,y0);y1=max(y,y1);z0=min(z,z0);z1=max(z,z1);
    all[offset++]=x;all[offset++]=y;all[offset++]=z;
    all[offset++]=v[i+3];all[offset++]=v[i+4];all[offset++]=v[i+5]
   }
   cellList.push({start,end:offset/6,x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,rx:(x1-x0)*.5+.006,ry:(y1-y0)*.5+.006,rz:(z1-z0)*.5+.006})
  }
  return cellList
 }
 function compile(n){
  index=n;flags=[false,false,false];parts={};layout={};lamps=[];labels=[];anchors=[];groundLight=[];vertex=[[]];
  rng=meshSeed(n+428);px=py=pz=turn=group=0;k=1;
  [campus,park,cafe,jiangnan,home][n]();
  [frost,null,null,canal,garden][n]?.();
  shadeModel();horizon();
  const all=new Float32Array(vertex.reduce((total,v)=>total+v.length,0));
  let pos=0;
  const groups=vertex.map((v,j)=>{
   const start=pos/6,count=v.length/6,cells=pack(v,pos,all);
   pos+=v.length;
   return {start,count,cells,...layout[j]}
  });
  if(groups.some(item=>!item))throw Error('Incomplete scene');
  vertex=null;groundLight=[];
  return {n,all,groups,lamps,labels,anchors,parts}
 }
 function upload(){if(gl&&buffer)gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW)}
 function make(n,bits,reset=true,mesh=null){
  if(reset){transit=prevT=0;angle=[.244,-.26,.393,.245,-.302][n];tilt=[.422,.46,.52,.477,.398][n];zoom=1}
  if(index!==n||!buffer){
   const data=mesh&&mesh.n===n?mesh:compile(n);
   index=n;parts=data.parts;lamps=data.lamps;labels=data.labels;anchors=data.anchors;buffer=data.all;
   obj=data.groups.map(g=>({...g,offset:[0,0,0],move:new Float32Array(3),basis:new Float32Array(9),ranges:[],v:buffer.subarray(g.start*6,(g.start+g.count)*6)}));
   upload()
  }
  flags=bits;dirty=true;return anchors.length
 }
 // Cull in camera coordinates. Adjacent visible ranges can share a draw.
 function visible(g){
  const a=g.ranges;a.length=0;
  if(!on(g))return;
  if(!g.cells||g.name||blend<.5){a.push(g.start,g.start+g.count);return}
  const gap=gl?450:0;
  for(let b of g.cells){
   const x=b.x-focus[0],y=b.y-focus[1],z=b.z-focus[2],q=sina*x+cosa*z,
    h=cosa*x-sina*z,v=cost*y-sint*q,d=cost*q+sint*y,
    rz=abs(sina)*b.rx+abs(cosa)*b.rz,rh=abs(cosa)*b.rx+abs(sina)*b.rz,
    rv=abs(cost)*b.ry+abs(sint)*rz,rd=abs(sint)*b.ry+abs(cost)*rz;
   if(d-rd>=near||d+rd< -55)continue;
   const w=(1-lens*(d-rd))/scale;
   if(h+rh< -cx*w||h-rh>(width-cx)*w||v+rv<(cy-height)*w||v-rv>cy*w)continue;
   if(a.length&&b.start-a[a.length-1]<=gap)a[a.length-1]=b.end;
   else a.push(b.start,b.end)
  }
 }
 // Rotation about a hinge in world space, shared by the WebGL and CPU paths.
 function transform(g){
  const [x,y,z]=g.axis||up,angle=g.twist||0,c=cos(angle),s=sin(angle),k=1-c,m=g.basis,b=g.move,
        [a,h,d]=g.pivot||zero,o=g.offset;
  m[0]=c+x*x*k;m[1]=y*x*k+z*s;m[2]=z*x*k-y*s;
  m[3]=x*y*k-z*s;m[4]=c+y*y*k;m[5]=z*y*k+x*s;
  m[6]=x*z*k+y*s;m[7]=y*z*k-x*s;m[8]=c+z*z*k;
  b[0]=o[0]+a-m[0]*a-m[3]*h-m[6]*d;
  b[1]=o[1]+h-m[1]*a-m[4]*h-m[7]*d;
  b[2]=o[2]+d-m[2]*a-m[5]*h-m[8]*d;
  visible(g)
 }
 const zero=[0,0,0],up=[0,1,0];
 let density=1,quality=1,simple=false,parked=null;
 function adjustBuffer(){
  const budget=gl?2110000:304000;
  pixel=min(density,gl?2.2:1.2,4096/max(width,height),sqrt(budget/(width*height)))*quality;
  const w=max(1,round(width*pixel)),h=max(1,round(height*pixel));
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
  if(gl)gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
  // Labels stay legible even when 3D detail is scaled back.
  const d=min(density,4096/max(width,height),sqrt((gl?1650000:650000)/(width*height)),gl?1.9:1.35);
  if(overlay.width!==round(width*d)||overlay.height!==round(height*d)){
   overlay.width=max(1,round(width*d));overlay.height=max(1,round(height*d))
  }
  ctx.setTransform(overlay.width/width,0,0,overlay.height/height,0,0);
  dirty=true
 }
 function tune(q){
  const next=limit(q,gl?.58:.54,1);
  if(abs(quality-next)<.03)return;
  quality=next;adjustBuffer()
 }
 function resize(w,h,ratio,flat){
  width=max(1,w);height=max(1,h);wide=flat;density=ratio;adjustBuffer();
  if(ctx?.reset)ctx.reset();else if(overlay)overlay.width=overlay.width;
  ctx?.setTransform(overlay.width/width,0,0,overlay.height/height,0,0)
 }
 let cosa,sina,cost,sint;
 // Perspective-correct depth and near-plane clipping on phones without WebGL.
 let bit=null,depth=null,data=null;
 // A scanline rasterizer for browsers without WebGL. Interpolate inverse
 // distance across each span. Clip only the triangles that cross the lens.
 // Fast path for systems with no hardware acceleration. The vertex payload,
 // active poses and visibility lists are the same as the WebGL renderer.
 let backing=null,sw=null,basePtr=0,srcPtr=0,outPtr=0,lookup=null,image=null,sourceData=null;
 function loadRaster(){
  if(typeof WebAssembly==='undefined'||typeof fetch==='undefined'||!canvas)return;
  fetch('raster.wasm?v=2027h').then(r=>r.arrayBuffer()).then(b=>WebAssembly.instantiate(b)).then(({instance})=>{
   sw=instance.exports;dirty=true
  }).catch(()=>{sw=null})
 }
 function useCPU(temporary=false){
  if(!gl)return;
  const prev=canvas,newCanvas=prev.cloneNode(false);
  const c=newCanvas.getContext('2d',{alpha:true,willReadFrequently:true});
  if(!c)return;
  canvas=newCanvas;paper=c;prev.replaceWith(canvas);
  if(temporary&&!gl.isContextLost())parked={gl,canvas:prev};
  else{gl.deleteBuffer(vbo);gl.deleteProgram(program)}
  gl=null;quality=.8;adjustBuffer();dirty=true;if(!sw)loadRaster()
 }
 function simplify(on){
  simple=on;
  if(on&&gl)useCPU(true);
  if(!on&&parked){
   const prior=parked;parked=null;
   if(!prior.gl.isContextLost()){
    canvas.replaceWith(prior.canvas);canvas=prior.canvas;gl=prior.gl;
    paper=null;quality=.84;gl.bindBuffer(gl.ARRAY_BUFFER,vbo);upload()
   }
  }
  // A fresh backing store also recovers from a lost 2D texture tile.
  if(overlay?.parentNode){
   const light=overlay.cloneNode(false);
   const next=light.getContext('2d',{alpha:true,willReadFrequently:simple||!gl});
   if(next){overlay.replaceWith(light);overlay=light;ctx=next}
  }
  adjustBuffer()
 }
 function accelerated(){
  const w=canvas.width,h=canvas.height;
  if(!image||sourceData!==buffer||image.width!==w||image.height!==h){
   basePtr=sw.store();srcPtr=basePtr+64;outPtr=srcPtr+buffer.byteLength;
   const required=outPtr+8*w*h-sw.memory.buffer.byteLength;
   if(required>0)sw.memory.grow(Math.ceil(required/65536));
   lookup=new Float32Array(sw.memory.buffer,basePtr,12);
   if(sourceData!==buffer)new Float32Array(sw.memory.buffer,srcPtr,buffer.length).set(buffer);
   sourceData=buffer;
   const pixels=new Uint8ClampedArray(sw.memory.buffer,outPtr,4*w*h);
   image=new ImageData(pixels,w,h);backing=image.data.buffer===pixels.buffer?null:pixels
  }
  sw.init(w,h,outPtr,scale*pixel,lens,cx*pixel,cy*pixel,near,blend*(rainy?.074:.036),haze[0],haze[1],haze[2]);
  for(let i=0;i<obj.length;i++){
   const g=obj[i],outer=i===obj.length-1;if(outer&&blend<.56||!g.ranges.length)continue;
   const m=g.basis,b=g.move;
   for(let k=0;k<4;k++){
    const j=k*3,x=k===3?b[0]-focus[0]:m[j],y=k===3?b[1]-focus[1]:m[j+1],z=k===3?b[2]-focus[2]:m[j+2];
    const d=sina*x+cosa*z;
    lookup[k]=x*cosa-z*sina;
    lookup[4+k]=y*cost-d*sint;
    lookup[8+k]=d*cost+y*sint
   }
   const opacity=outer?limit((blend-.56)*4.1,0,1):1,lighting=index===2&&!flags[0]?1:0;
   for(let j=0;j<g.ranges.length;j+=2){
    const start=g.ranges[j],count=g.ranges[j+1]-start;
    sw.render(srcPtr+start*24,count*6,basePtr,opacity,lighting)
   }
  }
  if(backing)image.data.set(backing);
  paper.putImageData(image,0,0)
 }
 function paintFallback(){
  if(sw){
   try{accelerated();return}
   catch{sw=null;image=sourceData=lookup=null}
  }
  paintSoft()
 }
 function paintSoft(){
  const w=canvas.width,h=canvas.height;
  if(!bit||bit.width!==w||bit.height!==h){
   bit=paper.createImageData(w,h);depth=new Float32Array(w*h);data=new Uint32Array(bit.data.buffer)
  }
  data.fill(0);depth.fill(-100);
  const mx=pixel*cx-.5,my=pixel*cy-.5,s=pixel*scale,rate=(rainy?.074:.036)*blend;
  const fx=focus[0],fy=focus[1],fz=focus[2];
  let color=0;
  function tri(x0,y0,d0,x1,y1,d1,x2,y2,d2){
   const k0=1/(1-lens*d0),k1=1/(1-lens*d1),k2=1/(1-lens*d2);
   x0=mx+s*x0*k0;x1=mx+s*x1*k1;x2=mx+s*x2*k2;
   if(x0<0&&x1<0&&x2<0||x0>=w&&x1>=w&&x2>=w)return;
   y0=my-s*y0*k0;y1=my-s*y1*k1;y2=my-s*y2*k2;
   if(y0<0&&y1<0&&y2<0||y0>=h&&y1>=h&&y2>=h)return;
   d0*=k0;d1*=k1;d2*=k2;
   let f;
   if(y0>y1){f=y0;y0=y1;y1=f;f=x0;x0=x1;x1=f;f=d0;d0=d1;d1=f}
   if(y1>y2){f=y1;y1=y2;y2=f;f=x1;x1=x2;x2=f;f=d1;d1=d2;d2=f}
   if(y0>y1){f=y0;y0=y1;y1=f;f=x0;x0=x1;x1=f;f=d0;d0=d1;d1=f}
   const start=Math.max(0,Math.ceil(y0)),end=Math.min(h,Math.ceil(y2));
   if(end<=start)return;
   const ay=y1-y0,by=y2-y0,ax=x1-x0,bx=x2-x0,ar=ax*by-ay*bx;
   if(abs(ar)<.001)return;
   const long=bx/by,top=ay?ax/ay:0,bot=y2===y1?0:(x2-x1)/(y2-y1);
   const dx=((d1-d0)*by-(d2-d0)*ay)/ar,dy=(d2-d0)/by;
   for(let y=start;y<end;y++){
    const u=y-y0,L=x0+u*long,R=y<y1?x0+u*top:x1+(y-y1)*bot;
    const left=max(0,Math.ceil(min(L,R))),right=min(w,Math.ceil(max(L,R)));
    let z=d0+dy*u+(left-L)*dx;
    const last=y*w+right;
    for(let j=y*w+left;j<last;j++){
     if(z>=depth[j]){depth[j]=z;data[j]=color}z+=dx
    }
   }
  }
  function clip(a,b,c,x,y,z,u,v,t){
   const p=[[a,b,c],[x,y,z],[u,v,t]],out=[];let last=p[2];
   for(const cur of p){
    if((last[2]<near)!==(cur[2]<near)){
     const f=(near-last[2])/(cur[2]-last[2]);
     out.push([mix(last[0],cur[0],f),mix(last[1],cur[1],f),near])
    }
    if(cur[2]<near)out.push(cur);last=cur
   }
   for(let j=2;j<out.length;j++)tri(...out[0],...out[j-1],...out[j])
  }
  const v=buffer;
  for(let j=0;j<obj.length;j++){
   const g=obj[j],outer=j===obj.length-1;if(outer&&blend<.56)continue;
   const h=outer?limit((blend-.56)*4,0,1):1,m=g.basis,b=g.move;
   const x0=b[0]-fx,y0=b[1]-fy,z0=b[2]-fz,p0=sina*x0+cosa*z0;
   const xoff=x0*cosa-z0*sina,yoff=y0*cost-p0*sint,zoff=p0*cost+y0*sint;
   const p=sina*m[0]+cosa*m[2],q=sina*m[3]+cosa*m[5],r=sina*m[6]+cosa*m[8];
   const m00=cosa*m[0]-sina*m[2],m01=cosa*m[3]-sina*m[5],m02=cosa*m[6]-sina*m[8],
    m10=cost*m[1]-sint*p,m11=cost*m[4]-sint*q,m12=cost*m[7]-sint*r,
    m20=cost*p+sint*m[1],m21=cost*q+sint*m[4],m22=cost*r+sint*m[7];
   for(let t=0;t<g.ranges.length;t+=2){
    const end=6*g.ranges[t+1];
    for(let i=6*g.ranges[t];i<end;i+=18){
     const a=v[i],b=v[i+1],c=v[i+2],u=v[i+6],v1=v[i+7],w=v[i+8],x=v[i+12],y=v[i+13],z=v[i+14];
     const d0=a*m20+b*m21+c*m22+zoff,d1=u*m20+v1*m21+w*m22+zoff,d2=x*m20+y*m21+z*m22+zoff;
     if(d0>=near&&d1>=near&&d2>=near||d0< -55&&d1< -55&&d2< -55)continue;
     const ax=a*m00+b*m01+c*m02+xoff,bx=u*m00+v1*m01+w*m02+xoff,cx=x*m00+y*m01+z*m02+xoff,
          ay=a*m10+b*m11+c*m12+yoff,by=u*m10+v1*m11+w*m12+yoff,cy=x*m10+y*m11+z*m12+yoff;
     const f=blend?1-h*Math.exp(-max(0,.45-(d0+d1+d2)/3)*rate):0;
     let red=v[i+3],green=v[i+4],blue=v[i+5];
     if(index===2&&z> -2.9&&z< -.7&&b>.8&&b<2.2){
      const t=flags[0]?0:.26/(1+2*((a+1.235)**2+(b-1.597)**2+(c+1.827)**2));
      red=min(1,red*(1+t));green=min(1,green*(1+.72*t));blue=min(1,blue*(1+.37*t))
     }
     color=0xff000000|round(mix(blue,haze[2],f)*255)<<16|round(mix(green,haze[1],f)*255)<<8|round(mix(red,haze[0],f)*255);
     if(d0<near&&d1<near&&d2<near)tri(ax,ay,d0,bx,by,d1,cx,cy,d2);
     else clip(ax,ay,d0,bx,by,d1,cx,cy,d2)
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
  const snow=index===0,petals=index===1,dust=index===2;
  const n=round((snow?684:petals?185:dust?153:376)*quality*(gl?1:.67));
  const range=dust?6:8;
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
    y=(dust?.42:.98+sin(t*.73+phase)*.475)+seed*(dust?2.81:.8);

    x+=.38*cos(phase+t*.914);z+=.31*sin(t*.61+phase)
   }
   const [u,v,d,k,w]=project([x,y,z]);
   if(w<.038||d>=near||u< -16||u>width+16||v<0||v>height)continue;
   const distance=w/lens;
   if(distance>5.2||distance<.16||dust&&v>height*.89)continue;
   const opacity=blend*min(1,(5.2-distance)*.31,(distance-.16)*2.9);
   let r=limit(k*(.0045+seed*.009)*(petals?.952:1),.53,13);
   if(petals||snow){
    ctx.globalAlpha=opacity*(snow?.74:.92);
    ctx.fillStyle=snow?'#fff7ee':i%4?'#fffce6':'#fff3af';
    ctx.beginPath();ctx.ellipse(u,v,r,r*(petals?.25+.38*abs(sin(t*1.9+phase)):1),phase+t*.94,0,T);ctx.fill()
   }else{
    const a=.52+.48*sin(t*1.63+phase);
    ctx.globalAlpha=opacity*a;
    if(dust){ctx.globalAlpha*=.45;star(ctx,u,v,min(r*.69,2.35),'#ffe2ac',false)}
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
  [[.22,2.36,9.982, -1.553,1.311,5.02],[-.173,1.554,8.802, -1.625,1.097,5.57],
   [-.063,1.381,7.14, -.312,1.106,3.016],[.062,1.327,5.23, 1.725,.679,1.264],
   [.231,1.041,3.612, 1.851,.311,.882],[.583,.758,2.903, 1.736,.264,.891],
   [.431,1.01,2.572, 1.931,.817,-1.364],[.396,1.401,1.563, 3.114,2.041,-2.988],
   [.093,1.652,1.366, 2.588,2.79,-2.792],[-.416,1.739,1.873,.069,2.077,-1.867],
   [-.838,1.456,1.427,-1.722,1.179,-1.169],[-1.274,1.296,.913,-1.842,1.31,-1.197],
   [-1.564,1.566,.529,-1.844,1.288,-1.215],[-2.008,2.072,1.103,-1.812,1.228,-1.163]],
  [[.361,2.68,9.466, .03,1.975,4.19],[.073,1.86,8.018, 0,2.146,4.31],
   [-.112,1.345,6.642,.073,1.59,2.214],[-.121,1.457,4.418, .568,1.789,.031],
   [.198,1.587,3.146, .291,1.976,-2.52],[.426,1.637,1.753, -.019,1.734,-2.393],
   [.623,1.528,.903, -.391,1.278,-1.748],[.447,1.479,.16,-.173,1.225,-1.735],
   [.072,1.577,-.139, -.08,1.09,-1.405],[-.468,1.689,-.354, -.064,1.002,-1.233],
   [-.574,1.481,-.197, .158,1.244,-1.813],[-.329,1.344,.068,.049,1.357,-2.201],
   [.096,1.407,.515,0,1.366,-2.046],[.298,1.596,1.021,-.041,1.407,-2.142]],
  [[4.28,4.09,8.87, .42,2.06,.21],[3.23,2.67,9.18, .48,1.82,.48],[1.098,1.16,7.771, .32,1.41,1.52],[-.41,.772,5.539,.424,1.014,2.464],[-.844,.68,3.916,.703,.83,1.724],[-.87,.64,2.449,.12,1.01,-1.17],[-.621,.69,.92, -.04,.885,-2.798],[-.45,.666,-.644,-.17,.902,-4.38],[-.26,.846,-2.026,.146,1.576,-4.369],[.46,1.217,-2.872,.04,1.918,-4.53],[1.248,1.785,-3.386,-.912,2.044,-2.687],[.536,2.896,-3.94,.06,3.205,-.81],[-.298,3.327,-3.245,.097,3.166,-.778],[-.814,3.44,-2.988,.14,3.33,-.77]],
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
 let lightU,lensU,depthU,focusU,pivotU,mistU,airU,riverU,modeU;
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
   const focal=min(width*(index===2?.869:.964),height*(index===4?.752:.878))*v.focal*(1-widen);
   const distance=mix(focal/base,l,blend);
   lens=blend/distance;scale=focal/distance;
   cx=mix(cx,width*.5,blend);cy=mix(cy,height*.493,blend)
  }
  near=lens?min(39,1/lens-.085):39;
  depthA=(-2+lens*(near-55))/(55+near);depthB=-1+lens*near-depthA*near;
  azimuth=a;cosa=cos(a);sina=sin(a);cost=cos(elev);sint=sin(elev);
  rainy=index===3;
  haze=[[.42,.47,.68],[.741,.844,.873],[.724,.451,.278],[.709,.824,.796],[.643,.366,.435]][index]
 }
 function local(x,y,z,g=0){
  const v=obj[g];
  if(g){
   const m=v.basis,b=v.move,X=x,Y=y;
   x=m[0]*X+m[3]*Y+m[6]*z+b[0];y=m[1]*X+m[4]*Y+m[7]*z+b[1];z=m[2]*X+m[5]*Y+m[8]*z+b[2]
  }
  x-=focus[0];y-=focus[1];z-=focus[2];
  const d=sina*x+cosa*z;
  return [x*cosa-z*sina,y*cost-d*sint,d*cost+y*sint]
 }
 function screen(v){
  let w=1-lens*v[2],k=scale/max(.001,w);
  return [cx+k*v[0],cy-k*v[1],v[2],k,w]
 }
 function project(p,g=0){return screen(local(p[0],p[1],p[2],g))}
 function paintGpu(t){
  // Some browsers lower the actual framebuffer size under memory pressure.
  // A scissored clear or a retained viewport produces rectangular blind areas.
  if(!gl.drawingBufferWidth||!gl.drawingBufferHeight){
   useCPU();if(!gl)paintFallback();return
  }
  gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
  gl.colorMask(true,true,true,true);gl.depthMask(true);
  gl.clearColor(0,0,0,0);gl.clearDepth(1);
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform4f(camera,cosa,sina,cost,sint);
  gl.uniform4f(dims,scale*2/width,scale*2/height,cx*2/width-1,1-cy*2/height);
  gl.uniform3fv(focusU,focus);gl.uniform1f(lensU,lens);gl.uniform2f(depthU,depthA,depthB);
  gl.uniform3fv(mistU,haze);gl.uniform3f(airU,blend,rainy?.074:.036,t%120);
  gl.uniform1f(riverU,rainy?2:index===1?1:index===2?-2:0);gl.uniform1f(lightU,index===0?5.35+obj[1].offset[0]:flags[0]?0:1);
  for(let i=0;i<obj.length;i++){
   let item=obj[i],outer=i===obj.length-1;
   if(!item.ranges.length)continue;
   if(outer&&blend<.56)continue;
   if(outer&&blend<.805){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
   gl.uniform1f(modeU,outer?min(1,(blend-.56)*4.1):1);
   gl.uniform3fv(offset,item.move);
   gl.uniformMatrix3fv(pivotU,false,item.basis);
   const ranges=item.ranges;
   for(let j=0;j<ranges.length;j+=2)
    gl.drawArrays(gl.TRIANGLES,ranges[j],ranges[j+1]-ranges[j]);
   if(outer)gl.disable(gl.BLEND)
  }
 }
 // Paint a perspective silhouette and detailed ripples where rain hits the canal.
 function alongWater(t){
  let count=rainy?(gl?65:33):(gl?27:19);ctx.save();
  for(let j=0;j<count;j++){
   let q=(t*(.677+j%7*.044)+j*.772)%1;
   let x=rainy?sin(j*2.317)*1.83:sin(j*3.62)*3.1;
   let z=rainy?sin(j*8.33)*6.9:1.275+cos(j*3.03)*1.48;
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


   if(index===3){o[2]=-transit*1.39+(active?.18*sin(t*.536):0);o[1]=active?.026*sin(t*1.74):0}
  }
  animatedDetails(active?t:0,view);
  const a=angle+(active?.05*sin(t*.66)+.36*Math.exp(-2.52*t):0);
  const oldBlend=blend;aim(a,view);if(!view&&oldBlend>0)dirty=true;
  choreography(active?t:0,view);
  for(const g of obj)transform(g);
  if(gl)paintGpu(active?t:0);else if(dirty||view||active)paintFallback();
  dirty=false;
  if(ctx.reset&&ctx.globalCompositeOperation!=='source-over')ctx.reset();
  else{
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
   ctx.clearRect(0,0,overlay.width,overlay.height);ctx.beginPath()
  }
  ctx.setTransform(overlay.width/width,0,0,overlay.height/height,0,0);
  if(!simple&&(index===1||rainy)){alongWater(active?t:0);wakes(active?t:0)}
  if(active&&!simple)atmosphericDetails(t);
  if(!simple&&active&&blend>.02)airborne(t);
  // Project into the current viewport and soften sources that actually pass
  // the eye. In particular, the train's boost is applied *before* the cap.
  const short=min(width,height);
  if(!simple)for(const l of lamps){
   if(!on(obj[l.group]))continue;
   const [x,y,d,k,w]=project(l.p,l.group);
   if(!Number.isFinite(x+y+k+d+w)||w<.15||d>=near||d< -55)continue;
   if((d<-.7&&l.p[1]<1.6||d< -2.8)&&blend<.8||l.p[1]<0&&blend>.19)continue;
   const train=index===0&&l.group===1&&flags[0],radius=l.r*k*(train?1.8:1);
   const cap=short*(train?.189:.148),r=cap*Math.tanh(radius/cap);
   if(r<.55||x< -r||x>width+r||y< -r||y>height+r)continue;
   const strength=l.power*(.91+(active?.09*sin(t*2+d):.08));
   const distance=1-blend+blend*.65*min(1,1.6/w)*smooth(.16,.43,w);
   const alpha=limit(strength*distance*min(1,cap*1.45/radius),0,.5);
   if(alpha>.006)radial(ctx,x,y,r,r,l.color,alpha)
  }
  for(let q of labels){
   const a=azimuth-q.a;
   if(cos(a)<.31)continue;
   let [x,y,d,k,w]=project(q.p,q.txt==='铁道兵号'?1:0);
   if(!Number.isFinite(x+y+w+k)||k*q.h>min(width,height)*.14||w<.2||d>=near||abs(x-cx)>width||abs(y-cy)>height||blend>.45&&w>(index===2?4.86:index===1?2.94:1.52))continue;
   if(blend>.69&&((q.txt==='长安公园'&&framing>.143)||(q.txt==='矢量咖啡'&&framing<.105)||(q.txt==='西西弗书店'&&framing>.181)))continue;
   if(blend>.815&&q.txt==='石家庄铁道大学'&&framing<.225)continue;
   // Keep the school name on the lintel as its outer characters leave the frame.
   const fade=q.txt==='铁道兵号'?limit((width*1.66-q.w*k)/(width*.29),0,1):limit((w-.245)/.21,0,1);
   if(fade<.01)continue;
   const faceOn=blend>.11&&index!==0&&index<3;
   if(faceOn&&w>1.25&&q.txt==='消费区')continue;
   ctx.save();ctx.globalAlpha=fade;ctx.translate(x,y);
   if(faceOn){
    // Local tangent frame, including the off-axis change in magnification.
    let u=project([q.p[0]+.001*cos(q.a),q.p[1],q.p[2]-.001*sin(q.a)]);
    let v=project([q.p[0],q.p[1]-.001,q.p[2]]);
    ctx.transform((u[0]-x)*1000/k,(u[1]-y)*1000/k,(v[0]-x)*1000/k,(v[1]-y)*1000/k,0,0)
   }else ctx.transform(cos(a),sin(a)*sint,0,cost,0,0);
   ctx.fillStyle=q.col;ctx.textBaseline='middle';ctx.textAlign='center';ctx.font=(q.h*k)+'px '+q.font+',serif';
   let size=q.w*k/q.txt.length;
   for(let j=0;j<q.txt.length;j++)ctx.fillText(q.txt[j],(j-(q.txt.length-1)/2)*size,0,size);
   ctx.restore()
  }
  points=anchors.map(q=>project(q.p,q.group));return points
 }
 function spin(dx,dy){angle+=dx*.008;tilt=max(.175,min(.89,tilt+dy*.0055));dirty=true}
 function magnify(delta){zoom=max(.73,min(1.51,zoom*delta));dirty=true}
 if(!canvas)return {compile};
 if(!gl)loadRaster();
 setup();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(gl&&e.target===canvas)useCPU()});
 
 return {make,render,spin,magnify,resize,tune,useCPU,simplify,get simple(){return simple},get accelerated(){return !!sw},get quality(){return quality},get pins(){return points},get gpu(){return !!gl}}
}

// Reuse this exact same origin script in a classic worker. A local copy,
// a sandbox or a browser with workers disabled can still build synchronously.
if(typeof window==='undefined'){
 const builder=self.makeWorld(null,null,true);
 self.onmessage=({data:n})=>{
  const scene=builder.compile(n);
  self.postMessage(scene,[scene.all.buffer])
 }
}else{
 const source=typeof document==='undefined'?null:document.currentScript?.src;
 let worker=null,target=-1,waiting=null,disabled=false,running=-1;
 function stop(){
  worker?.terminate();worker=null;running=-1
 }
 function pump(){
  if(!source||disabled||target<0||running!==-1||waiting?.n===target||!window.Worker)return;
  try{
   if(!worker){
    worker=new Worker(source);
    worker.onmessage=({data})=>{
     running=-1;
     if(data.n===target)waiting=data;
     pump()
    };
    worker.onerror=()=>{disabled=true;stop()}
   }
   running=target;worker.postMessage(target)
  }catch{disabled=true;stop()}
 }
 window.nextStop={
  prepare(n){
   target=n>=0&&n<5?n:-1;
   if(target!==waiting?.n)waiting=null;
   if(target<0)stop();else pump()
  },
  take(n){
   const result=waiting?.n===n?waiting:null;
   if(result){waiting=null;target=-1}
   return result
  }
 }
}
