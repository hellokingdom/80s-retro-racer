#version 300 es
precision highp float;
uniform vec2 res; uniform vec2 tile; uniform float yaw,elev,dist,zoom,roll,pitch; uniform vec2 shift; uniform int mode; uniform sampler2D plate; uniform float wheelSpin;
out vec4 o;
float g(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float smin(float a,float b,float k){return -smax(-a,-b,k);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float box2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float cyl(vec3 p,float r,float h,float k){vec2 d=vec2(length(p.yz)-r+k,abs(p.x)-h+k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float sat(float x){return clamp(x,0.,1.);}
// --- the shape of the car (metres; x across, y up, z forward; the tail is at -z) ---
float deck(float x,float z){
  float y=mix(.815,.735,smoothstep(-1.1,.5,z))-.25*pow(sat((z-.95)/1.25),1.7);
  y+=.085*g(z,-1.38,.6)*g(x,.79,.2)+.10*g(z,1.3,.5)*g(x,.78,.24);
  y+=.055*smoothstep(-1.72,-2.12,z);
  y-=.03*g(x,0.,.45)*smoothstep(-.9,-1.4,z)*smoothstep(-2.1,-1.8,z);
  return y-.035*pow(x/.98,8.);
}
float flank(float y,float z){
  float w=.895+.1*g(z,-1.4,.6)+.085*g(z,1.33,.5)-.15*pow(sat((z-1.6)/.6),2.)-.07*pow(sat((-1.55-z)/.65),2.);
  float h=y-.6;w-=h>0.?.9*h*h:.28*h*h;
  w-=.045*g(y,.43,.1)*smoothstep(-.85,-.55,z)*smoothstep(.95,.5,z);   // scooped doors
  w+=.014*smoothstep(.655,.635,y)*smoothstep(.5,.63,y);                 // crease along the side
  for(int i=0;i<2;i++){float r=length(vec2(y-.34,z-(i==0?1.33:-1.42)));w+=.022*g(r,.43,.05);}
  return w;
}
float tailZ(float x,float y){return -2.2+.2*pow(x/.95,3.)+.10*sat((.5-y)/.3)*0.+.05*sat((y-.55)/.3);}
float noseZ(float x,float y){return 2.24-.26*pow(x/.9,3.)-.2*sat((y-.42)/.3)-.06*sat((.34-y)/.2);}
float roofY(float z){return 1.085-.45*pow(sat((z-.0)/1.05),1.4)-.33*pow(sat((-.25-z)/1.5),1.5);}
float cabW(float y,float z){return .83-.66*(y-.74)-.2*smoothstep(-.55,-1.75,z)-.14*smoothstep(.1,1.,z);}
float body(vec3 q){
  float d=smax(q.y-deck(q.x,q.z),q.x-flank(q.y,q.z),.11);
  d=smax(d,tailZ(q.x,q.y)-q.z,.07);d=smax(d,q.z-noseZ(q.x,q.y),.1);
  d=smax(d,.165+smoothstep(-1.75,-2.1,q.z)*(.155+.07*smoothstep(.5,.85,q.x))-q.y,.05);
  return d;
}
float cabin(vec3 q){float d=max(smax(q.x-cabW(q.y,q.z),q.y-roofY(q.z),.12),.6-q.y);return max(d,max(-1.8-q.z,q.z-1.1));}
// sound-bar side vents behind the doors: 5 slots, each a different height
float vents(vec3 q){float h=q.y-.56;float z=q.z+.60-h*.45;float d=box2(vec2(z,h),vec2(.115-.16*h,.125),.03);
  d=max(d,-(abs(abs(z+.0)-.038)-.011));return max(d,abs(q.x-.93)-.13);}
const float LY=.615;
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 wheel(vec3 q,float z,float w,float R){
  vec3 p=q-vec3((z>0.?.965:.99)-w,R,z);vec2 r=vec2(cyl(p,R,w,.035),3.);
  float rr=length(p.yz);
  r.x=max(r.x,-cyl(p-vec3(w,0,0),R*.7,.055,.005));
  float a=atan(p.z,p.y)+wheelSpin;float s=6.28318/5.;float b=mod(a+s*.5,s)-s*.5;
  float sp=abs(b)*rr-mix(.062,.042,rr/(R*.7));
  // five solid blades in a deep dish
  float face=w-.045+.03*sat(1.-rr/.12)-.02*smoothstep(.1,.24,rr);
  float d=max(max(sp,rr-R*.71),abs(p.x-face+.02)-.02);
  r=U(r,vec2(max(d,-1.)*.9,4.));
  r=U(r,vec2(cyl(p-vec3(face,0,0),.045,.02,.008),4.));
  float lip=max(abs(rr-R*.715)-.013,abs(p.x-w+.018)-.02);r=U(r,vec2(lip,4.));
  r=U(r,vec2(cyl(p-vec3(w-.075,0,0),R*.69,.01,.002),5.));
  return r;
}
vec2 map(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float b=body(q),c=cabin(q);
  float shell=smin(b,c,.05);
  // wheel arches
  float ar=min(length(q.yz-vec2(.335,1.33))-.368,length(q.yz-vec2(.36,-1.42))-.41);
  ar=max(ar,.56-q.x);shell=smax(shell,-ar,.02);
  // tail panel, number plate pocket, air slots low in the bumper
  float tz=tailZ(q.x,q.y);
  float rec=box(vec3(q.x,q.y-LY,q.z-tz),vec3(.835-.0*q.y,.092,.045),.03);
  shell=smax(shell,-rec,.012);
  shell=smax(shell,-box(vec3(q.x,q.y-.425,q.z-tz),vec3(.235,.066,.035),.015),.01);
  shell=smax(shell,-box(vec3(q.x-.67,q.y-.425-.1*(q.x-.67),q.z-tz),vec3(.13,.028,.06),.02),.01);
  shell=smax(shell,-vents(q),.008);
  // engine cover louvres
  float ly=deck(q.x,q.z),zz=q.z;
  float in_=box2(vec2(q.x,q.z+1.5),vec2(.46,.2),.05);
  float ro=max(roofY(q.z),ly);
  float gro=max(in_,abs(q.y-ro+.0)-.022);float sl=abs(mod(q.z,.072)-.036)-.017;
  shell=smax(shell,-max(gro,sl),.004);
  vec2 r=vec2(shell,1.);
  r=U(r,vec2(max(max(rec-.01,body(q)+.036),.0-1.),2.));
  {vec3 w=q-vec3(0.,1.03,-1.98);float d=min(box(w-vec3(0,-.10*w.z,0),vec3(.97,.018,.12),.014),box(w-vec3(.97,-.01,0),vec3(.014,.07,.15),.008));
   d=min(d,box(q-vec3(.62,.93,-1.95+.25*(q.y-.93)),vec3(.022,.12,.07),.01));r=U(r,vec2(d,7.));}
  // diffuser with fins, and a pair of big centre exhausts
  {float d=max(box(q-vec3(0,.28,-1.93),vec3(.86,.095,.2),.03),-(q.z+2.08-.1*sat((q.y-.15)/.2))-.06);
   float f=box(vec3(abs(q.x-.44)-.085,q.y-.255,q.z+2.02),vec3(.009,.08,.12),.005);
   float f2=box(vec3(q.x-.24,q.y-.255,q.z+2.02),vec3(.009,.08,.12),.005);
   d=min(d,min(f,f2));r=U(r,vec2(d,7.));
   vec3 e=vec3(q.z+2.13,q.y-.285,abs(q.x-.62)-.085);float ex=max(cyl(e,.066,.07,.01),-cyl(e+vec3(.05,0,0),.053,.07,.005));r=U(r,vec2(ex,8.));
   r=U(r,vec2(cyl(e-vec3(.03,0,0),.054,.02,.002),9.));}
  // mirrors
  {vec3 m=q-vec3(.97,.875,.5);r=U(r,vec2(smax(length(m*vec3(1.,1.5,1.35))-.098,-m.z-.055,.02)*.65,10.));
   vec3 a=q-vec3(.85,.82,.53);a.y-=.35*a.x;r=U(r,vec2(box(a,vec3(.08,.011,.025),.008),10.));}
  r=U(r,wheel(q,1.33,.11,.322));r=U(r,wheel(q,-1.42,.17,.358));
  // floor and arch liners
  r=U(r,vec2(box(q-vec3(0,.3,0.),vec3(.68,.12,1.9),.05),9.));
  return r;
}
vec3 nrm(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float env(vec3 r){ // dusk studio: bright band over the horizon, dark road, soft light overhead
  float y=r.y;float s=mix(.34,.16,sat(y*1.2));s+=.85*exp(-pow((y-.13)/.11,2.));s+=.55*smoothstep(.80,.9,y);
  s=mix(.05+.10*sat(-y*2.),s,smoothstep(-.03,.015,y));s+=.5*smoothstep(.20,.23,y)*smoothstep(.52,.40,y);return s;}
float line(float d){return 1.-smoothstep(.0045,.0085,abs(d));}
vec3 ramp(float L,vec3 sh,vec3 mi,vec3 hi){L=max(L,0.);vec3 k=sh*.42;return L<.22?mix(k,sh,L/.22):L<.55?mix(sh,mi,(L-.22)/.33):mix(mi,hi,sat((L-.55)/.5));}
uniform vec3 pS,pM,pH;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
  vec2 uv=(gl_FragCoord.xy+tile-.5*res)/res.x;uv-=shift;
  vec3 ro=vec3(0,sin(elev),-cos(elev))*dist,f=-normalize(ro),ri=vec3(1,0,0),up=cross(f,ri);
  vec3 rd=normalize(f*zoom+ri*uv.x+up*uv.y);ro.y+=.5;
  ro.xz=rot(yaw)*ro.xz;rd.xz=rot(yaw)*rd.xz;ro.z-=.55;
  vec3 pv=vec3(0,.55,0);ro-=pv;ro.xy=rot(roll)*ro.xy;rd.xy=rot(roll)*rd.xy;ro.yz=rot(pitch)*ro.yz;rd.yz=rot(pitch)*rd.yz;ro+=pv;
  float t=dist-4.2;vec2 h;bool hit=false;
  for(int i=0;i<260;i++){h=map(ro+rd*t);if(h.x<.0006){hit=true;break;}t+=h.x*.55;if(t>dist+4.)break;}
  o=vec4(0);if(!hit)return;
  vec3 p=ro+rd*t,n=nrm(p),q=vec3(abs(p.x),p.yz);vec3 nq=vec3(n.x*sign(p.x),n.yz);float id=h.y;
  float cab=cabin(q)-body(q);vec3 r=reflect(rd,n);float nv=sat(-dot(n,rd));
  float ao=1.;for(int i=1;i<5;i++){float d=.035*float(i);ao-=(d-map(p+n*d).x)*1.6/float(i);}ao=sat(ao);
  vec3 key=normalize(vec3(-.45,.85,-.45));
  float sh=1.;{float s=.03;for(int i=0;i<30;i++){float d=map(p+key*s).x;sh=min(sh,9.*d/s);s+=max(d*.7,.02);if(s>1.6||sh<.01)break;}sh=sat(sh);}
  float dif=sat(dot(n,key))*sh,fr=.16+.84*pow(1.-nv,4.);
  float L=.15+.36*dif+.10*sat(n.y)+env(r)*fr*1.15+.9*pow(sat(dot(r,key)),60.)*sh;L*=mix(.35,1.,ao);
  if(id==1.&&nq.z<-.6&&q.z<-1.95){L+=.16*smoothstep(.70,.86,q.y)+.10*smoothstep(.34,.50,q.y)*smoothstep(.52,.49,q.y)-.05;}float part=id;float seam=0.;vec3 c;
  // --- what each bit of the bodyshell is made of ---
  if(id==1.){
    float R=roofY(q.z);
    bool onCab=cab<.012&&q.y>.79;
    if(onCab){
      float side=nq.x;
      float wy=.60;
      if(side>.62){ // side windows
        float gl=min(min(R-.062-q.y,q.y-.825),min(q.z+.62,(.70-q.z)));
        float qv=box2(vec2(q.z+.80-(q.y-.9)*.5,q.y-.905),vec2(.085,.055),.02);
        if(gl>0.){part=20.;if(abs(q.z+.2)<.012)part=7.;}else if(gl>-.016)part=7.;
        if(qv<0.)part=21.;
      }else{
        float e=cabW(q.y,q.z)-q.x;
        if(q.z>.14&&q.z<.9&&e>.045)part=e>.062?20.:7.;
        float e2=e-.05;
        if(q.z<-.36&&q.z>-1.27){float m=min(e2,min(-.36-q.z,q.z+1.27));if(m>0.)part=m>.016?22.:7.;}
      }
    }
    if(box2(vec2(q.x,q.z+1.5),vec2(.475,.215),.05)<0.&&nq.y>-.5&&q.y>.72)part=21.;
    if(vents(q)<.006&&q.x>.6&&q.z>-.95&&q.z<-.3)part=9.;
    if(onCab&&part==1.&&(nq.y>.35||q.z>-.3))part=7.;
    if(part==1.){
      if(nq.x>.3&&q.y<.84){seam=max(seam,line(q.z-.68+.10*(q.y-.5))*step(.2,q.y));seam=max(seam,line(q.z+.40-(q.y-.55)*.22)*step(.2,q.y));
        if(q.z<.7&&q.z>-.42)seam=max(seam,line(q.y-.255));
        if(q.z<-1.6)seam=max(seam,line(q.y-.505));if(q.z>1.72)seam=max(seam,line(q.y-.43));
        seam=max(seam,line(box2(vec2(q.z-.0+.28,q.y-.70),vec2(.05,.012),.008)));}
      if(nq.z<-.35&&q.z<-1.9){seam=max(seam,line(q.y-.505));}
      if(nq.y>.5&&!onCab){if(q.z>1.)seam=max(seam,line(box2(vec2(q.x,q.z-1.42),vec2(.56,.5),.12)));
        if(q.z>1.3)seam=max(seam,line(box2(vec2(q.x-.55,q.z-1.78),vec2(.17,.1),.03)));
        if(q.z<-1.)seam=max(seam,line(box2(vec2(q.x,q.z+1.5),vec2(.58,.36),.08)));}
      if(nq.y<-.55&&q.y<.36)part=26.;
      if(q.y<.215&&q.z>-1.7&&part==1.)part=7.;
      if(q.z>1.9&&q.y<.33)part=7.;
    }
  }
  c=ramp(L,pS,pM,pH);
  if(part==7.||part==2.)c=mix(vec3(.045,.03,.085),vec3(.36,.34,.47),sat(L*.95-.18));
  if(part==2.)c=mix(vec3(.035,.02,.06),vec3(.5,.3,.5),sat(env(r)*fr*.9));
  if(part==9.)c=vec3(.03,.018,.05);
  if(part==26.||(id==9.&&nq.y<-.5)){part=26.; // underneath: undertray, twin pipes, gearbox
    c=mix(vec3(.07,.055,.11),vec3(.24,.22,.31),sat(L*1.5));float ln=max(line(q.x-.56),line(abs(fract(q.z*1.6)-.5)*.6));c=mix(c,vec3(.03,.02,.06),ln*.9);
    float px=.13+.10*smoothstep(-.9,-.2,q.z)-.06*smoothstep(.3,1.,q.z);float pd=abs(q.x-px)-.042;
    if(pd<0.&&q.z<1.2&&q.z>-2.)c=mix(vec3(.28,.26,.36),vec3(.78,.76,.86),sat(1.+pd*28.)*.0+sat(-pd*26.));else if(pd<.014&&q.z<1.2)c*=.4;
    float gb=box2(vec2(q.x,q.z+1.42),vec2(.24,.2),.07);if(gb<0.)c=mix(vec3(.16,.14,.22),vec3(.46,.44,.55),sat(-gb*9.)*step(.28,fract(q.z*13.)));else if(gb<.016)c*=.35;
    if(abs(q.z+1.42)<.028&&q.x>.24)c=vec3(.5,.48,.6);if(abs(q.z-1.33)<.028)c=vec3(.42,.4,.52);}
  if(part==21.){c=mix(vec3(.04,.025,.07),vec3(.27,.25,.36),sat(L*1.2-.25));}
  if(part==3.){c=mix(vec3(.035,.028,.055),vec3(.2,.19,.26),sat(L*1.1-.2));vec3 w=q-vec3(0,.345,q.z>0.?1.33:-1.42);w.y=q.y-(q.z>0.?.322:.358);float a=atan(w.z,w.y)+wheelSpin;
    if(nq.x<.5){float gr=abs(fract(q.x*19.)-.5);c*=.72+.5*smoothstep(.08,.16,gr);c*=.84+.25*step(.5,fract(a*11.+floor(q.x*9.5)*.5));}}
  if(part==4.)c=mix(vec3(.24,.23,.34),vec3(1.,.98,1.),sat(L*1.25-.1));
  if(part==5.)c=vec3(.07,.05,.11);
  if(part==8.)c=mix(vec3(.24,.21,.17),vec3(.86,.80,.62),sat(L*1.3-.1));
  if(part==10.){c=ramp(L,pS,pM,pH);if(nq.z<-.75&&q.x>.9)c=mix(vec3(.10,.42,.62),vec3(.62,.95,1.),sat((q.y-.83)*9.+.12*sin(q.x*60.)));part=nq.z<-.75&&q.x>.9?24.:10.;}
  if(part==6.){vec2 u=vec2(q.x-.165,q.y-LY+.072);vec2 k=clamp(floor(u/vec2(.0925,.048)),vec2(0),vec2(6,2));
    float i=k.x;float hgt=i==0.?1.:i==1.?2.:i==2.?1.:i==3.?3.:i==4.?2.:3.;
    vec3 on=i<1.?vec3(1.,.93,.95):i<5.?mix(vec3(1.,.10,.28),vec3(1.,.24,.16),(i-1.)/3.):mix(vec3(1.,.50,.10),vec3(1.,.74,.2),i-5.);
    vec2 f=fract(u/vec2(.0925,.048))-.5;float co=exp(-dot(f,f)*9.);
    c=k.y<hgt?on*(.72+.28*co)+vec3(.55,.4,.4)*co*.8:on*vec3(.46,.28,.34)*(.75+.5*co);part=30.+mod(i+k.y,2.);}
  // slim driving lights and indicators in the nose
  if(id==1.&&part==1.&&q.z>1.7&&nq.z>.25){float d=box2(vec2(q.x-.60,q.y-.40),vec2(.20,.034),.012);
    if(d<0.){part=27.;c=q.x>.70?vec3(1.,.66,.16):mix(vec3(.62,.86,1.),vec3(1.),step(.5,fract(q.x*16.)));}else if(d<.014)c*=.3;}
  // glass: the sky in it, and the cabin behind
  if(part==20.||part==22.){
    vec3 rr=refract(rd,n,.9);if(length(rr)<.1)rr=rd;
    float sky=env(r);vec3 deep=vec3(.03,.10,.20),mid=vec3(.10,.42,.60),lt=vec3(.62,.96,1.);
    float gy=sat((q.y-.82)/.28);c=mix(deep,mid,.25+.65*gy);
    float band=p.x*.8+p.y*1.2+p.z*.55;band=fract(band*1.35+.08);float st=smoothstep(.56,.58,band)*smoothstep(.74,.72,band)+smoothstep(.79,.80,band)*smoothstep(.845,.835,band);
    if(part==22.){ // seats and driver, a little way in
      float tt=(-.28-p.z)/max(rr.z,.05);vec2 w=p.xy+rr.xy*tt;float s=min(box2(w-vec2(-.33,.80),vec2(.17,.14),.07),box2(w-vec2(.33,.80),vec2(.17,.14),.07));
      s=min(s,min(box2(w-vec2(-.33,.955),vec2(.088,.05),.035),box2(w-vec2(.33,.955),vec2(.088,.05),.035)));
      float front=smoothstep(.86,.9,w.y)*.8;c=mix(c,vec3(.25,.72,.86),front*.55*step(0.,s));
      float d2=length((w-vec2(.33,.99))*vec2(1.,.92))-.07; // the driver (UK: on the right)
      if(s<0.)c=vec3(.05,.05,.13);if(d2<0.)c=w.y>.985?vec3(.98,.78,.25):vec3(.85,.62,.42);
      float mr=box2(w-vec2(0.,1.03),vec2(.07,.018),.01);if(mr<0.)c=vec3(.05,.05,.12);}
    c=mix(c,lt,st*.42);c=mix(c,lt,sat(sky*fr*.8)*.75);}
  // number plate
  if(id==1.&&q.z<-1.9&&nq.z<-.5){vec2 pl=vec2(p.x,p.y-.425);float d=box2(pl,vec2(.205,.05),.012);if(d<0.){part=23.;c=texture(plate,vec2(.5+pl.x/.41,.5+pl.y/.10)).rgb*(.72+.5*sat(L));}else if(d<.022)c*=.35;}
  c=mix(c,vec3(.07,.02,.07),seam*.82);
  // the light bar: a glowing C round each lamp, joined along the top
  if(part==2.){vec2 u=vec2(q.x-.60,q.y-LY);float d=box2(u,vec2(.215,.072),.03);
    if(d<0.&&q.x>.40)c=q.x<.52?vec3(.58,.59,.64):vec3(.38,.03,.08);
    c*=fract((q.y-LY)*26.)<.3?.35:1.;
    if((abs(d+.008)<.016&&q.x>.40)||(abs(q.y-LY-.064)<.015&&q.x<.45)){c=vec3(1.,.50,.14);}part=q.x>.38?31.:25.;}
  if(mode==0){o=vec4(pow(clamp(c,0.,1.),vec3(1.)),1.);}
  if(mode==1)o=vec4(n*.5+.5,1.);
  if(mode==2){float d=sat((t-dist+4.)/8.);o=vec4(floor(d*255.)/255.,fract(d*255.),(part+.5)/64.,1.);}
}
