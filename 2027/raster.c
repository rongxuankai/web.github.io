/* Small offline 3-D fallback for old phones or software-only browsers.
   Compile with zig cc -O3 -nostdlib -target wasm32-freestanding -Wl,--no-entry
   -Wl,--export=init -Wl,--export=render -Wl,--export=store -o raster.wasm raster.c */
typedef unsigned int u32;
typedef struct { float x,y,d; } Pt;
static int W,H;
static float S,L,X,Y,Near,Rate,rr,gg,bb,fade;
static u32 *out;
static float *dep;
static u32 col;
extern unsigned char __heap_base;
u32 store(void){return (u32)&__heap_base;}
void init(int w,int h,u32 *img,float s,float lens,float x,float y,float near,float rate,float r,float g,float b){
 W=w;H=h;out=img;dep=(float*)(img+w*h);S=s;L=lens;X=x-.5f;Y=y-.5f;Near=near;Rate=rate;rr=r;gg=g;bb=b;
 for(int i=0;i<w*h;i++){out[i]=0;dep[i]=-100;}
}
static inline int low(int x,int y){return x<y?x:y;}
static inline int high(int x,int y){return x>y?x:y;}
static inline float mn(float x,float y){return x<y?x:y;}
static inline float mx(float x,float y){return x>y?x:y;}
static inline int up(float x){return (int)__builtin_ceilf(x);}
static inline Pt project(Pt a){
 float inv=1.f/(1.f-L*a.d);
 return (Pt){X+S*a.x*inv,Y-S*a.y*inv,a.d*inv};
}
static inline void span(int y,float x0,float x1,float z,float dx){
 int a=high(0,up(mn(x0,x1))),b=low(W,up(mx(x0,x1)));
 int p=y*W+a,end=y*W+b;z+=(a-x0)*dx;
 while(p<end){
  if(z>=dep[p]){dep[p]=z;out[p]=col;}
  z+=dx;p++;
 }
}
static void triangle(Pt a,Pt b,Pt c){
 a=project(a);b=project(b);c=project(c);
 if(mx(mx(a.x,b.x),c.x)<0||mn(mn(a.x,b.x),c.x)>=W)return;
 Pt t;
 if(a.y>b.y){t=b;b=a;a=t;}
 if(b.y>c.y){t=c;c=b;b=t;}
 if(a.y>b.y){t=b;b=a;a=t;}
 const int start=high(0,up(a.y)),end=low(H,up(c.y));
 if(end<=start)return;
 const float hu=b.y-a.y,hv=c.y-a.y,wu=b.x-a.x,wv=c.x-a.x,area=wu*hv-hu*wv;
 if(__builtin_fabsf(area)<.0008f)return;
 const float dx=((b.d-a.d)*hv-(c.d-a.d)*hu)/area;
 const float dz=(c.d-a.d)/hv;
 const float tangent=wv/hv;
 int j=start;
 if(hu>0){
  float k=wu/hu;
  int m=low(up(b.y),end);
  for(;j<m;j++){
   float u=j-a.y;
   span(j,a.x+u*tangent,a.x+u*k,a.d+dz*u,dx);
  }
 }
 if(j<end){
  float k=(c.x-b.x)/(c.y-b.y);
  for(;j<end;j++){
   float u=j-a.y;
   span(j,a.x+u*tangent,b.x+(j-b.y)*k,a.d+dz*u,dx);
  }
 }
}
static void clip(Pt a,Pt b,Pt c){
 Pt p[3]={a,b,c},last=c,d[4];int count=0;
 for(int j=0;j<3;j++){
  Pt cur=p[j];
  if((cur.d<Near)!=(last.d<Near)){
   float k=(Near-last.d)/(cur.d-last.d);
   d[count++]=(Pt){last.x+(cur.x-last.x)*k,last.y+(cur.y-last.y)*k,Near};
  }
  if(cur.d<Near)d[count++]=cur;
  last=cur;
 }
 if(count>=3)triangle(d[0],d[1],d[2]);
 if(count==4)triangle(d[0],d[2],d[3]);
}
static inline Pt xf(float *p,float *m){
 float x=p[0],y=p[1],z=p[2];
 return (Pt){x*m[0]+y*m[1]+z*m[2]+m[3],x*m[4]+y*m[5]+z*m[6]+m[7],x*m[8]+y*m[9]+z*m[10]+m[11]};
}
static inline int color(float x,float tint,float f){return (int)(mx(0,mn(255,(x+(tint-x)*f)*255+.5f)));}
void render(float *v,int size,float *m,float amount,float light){
 for(int i=0;i<size;i+=18,v+=18){
  Pt a=xf(v,m),b=xf(v+6,m),c=xf(v+12,m);
  if(mn(mn(a.d,b.d),c.d)>=Near||mx(mx(a.d,b.d),c.d)< -55.f)continue;
  // Homogeneous viewport tests reject entire faces before shading and clipping.
  float wa=1.f-L*a.d,wb=1.f-L*b.d,wc=1.f-L*c.d;
  if((S*a.x < -X*wa && S*b.x < -X*wb && S*c.x < -X*wc)||
     (S*a.x > (W-X)*wa && S*b.x > (W-X)*wb && S*c.x > (W-X)*wc)||
     (S*a.y > Y*wa && S*b.y > Y*wb && S*c.y > Y*wc)||
     (S*a.y < (Y-H)*wa && S*b.y < (Y-H)*wb && S*c.y < (Y-H)*wc))continue;
  float r=v[3],g=v[4],bl=v[5];
  if(light>0 && v[2]>-3 && v[2]<-.7f&&v[1]>.8f&&v[1]<2.2f){
   float x=v[0]+1.235f,y=v[1]-1.597f,z=v[2]+1.827f;
   float val=.32f/(1+2*(x*x+y*y+z*z));r+=val*(r+.12f);g+=val*(g+.11f)*.61f;bl+=val*bl*.41f;
  }
  float k=Rate*mx(0,.45f-(a.d+b.d+c.d)*.333333f);
  float f=1-amount/(1+k*(1+k*(.48f+.224f*k)));
  col=0xff000000u|color(r,rr,f)|color(g,gg,f)<<8|color(bl,bb,f)<<16;
  if(mx(mx(a.d,b.d),c.d)<Near)triangle(a,b,c);else clip(a,b,c);
 }
}
