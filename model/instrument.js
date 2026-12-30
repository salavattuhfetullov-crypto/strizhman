/** Стрижман. Authored parametric model, dimensions in studio units. */
import * as T from './three.module.min.js';

const PI=Math.PI, sin=Math.sin, cos=Math.cos, pow=Math.pow;
const [WINE,CHROME,GOLD,BLACK,STEEL,GUN,SEAL,INK,BRASS,IVORY,ENAMEL,COPPER]=Array.from({length:12},(_,i)=>i);
const pt=(x,y,z)=>new T.Vector3(x,y,z);
const TAU=2*PI;
const sq=x=>x*x;
const blend=(a,b,t)=>a+(b-a)*t;
const round=(t,e=0.76)=>Math.sign(t)*pow(Math.abs(t),e);
const lim=x=>Math.max(0,Math.min(x,1));
const profile=[
 // y, half width, crown, underside
 [-2.96,.52,.396,.384],[-2.90,.615,.455,.433],[-2.80,.703,.511,.495],
 [-2.61,.76,.557,.537],[-2.31,.768,.568,.546],[-1.88,.734,.561,.534],
 [-1.34,.699,.557,.515],[-.89,.710,.577,.53],[-.28,.762,.628,.574],
 [.365,.877,.705,.651],[.92,.963,.769,.727],[1.35,1.005,.777,.764],
 [1.71,.989,.728,.735],[2.01,.935,.604,.642],[2.21,.873,.457,.521],
 [2.35,.829,.335,.411],[2.445,.781,.264,.321]
];
function dim(y,k=1) {
 let j=0;
 while(j<profile.length-2 && profile[j+1][0]<y) j++;
 const a=profile[j], b=profile[j+1], p=profile[Math.max(0,j-1)], q=profile[Math.min(j+2,profile.length-1)];
 const h=b[0]-a[0],t=lim((y-a[0])/h);
 return blend(a[k],b[k],t*t*(3-2*t))+t*(1-t)*h*((1-t)*(b[k]-p[k])/(b[0]-p[0])-t*(q[k]-a[k])/(q[0]-a[0]));
}
function surface(x,y,front=true) {
 const z=dim(y,front?2:3)*pow(lim(1-sq(x/dim(y))),.385);
 return front ? .035 + z : -.035 - z;
}

export function instrument(){
 const positions=[], normals=[], finish=[], faces=[];
 const matrix=new T.Matrix4(), normalMatrix=new T.Matrix3(), euler=new T.Euler(), quat=new T.Quaternion(), temp=pt(), unit=pt(1,1,1);
 function add(g,metal,c=[0,0,0],rot=[],ao=1,scale=unit){
  const n=positions.length/3, p=g.getAttribute('position'), nv=g.getAttribute('normal'),i=g.index;
  matrix.compose(pt(...c),quat.setFromEuler(euler.set(rot[0]||0,rot[1]||0,rot[2]||0,'ZXY')),scale);
  normalMatrix.getNormalMatrix(matrix);
  for(let k=0;k<p.count;k++){
   temp.fromBufferAttribute(p,k).applyMatrix4(matrix);
   positions.push(temp.x,temp.y,temp.z);
   finish.push(metal,typeof ao==='function'?ao(temp,k):ao);
   temp.fromBufferAttribute(nv,k).applyMatrix3(normalMatrix).normalize();
   normals.push(temp.x,temp.y,temp.z);
  }
  if(i)for(let k=0;k<i.count;k++)faces.push(n+i.getX(k));
  else for(let k=0;k<p.count;k++)faces.push(n+k);
  g.dispose();
 }
 function grid(steps,layers,fn,mat,ao=1,flip=false,closed=false){
  const v=[],idx=[];
  for(let j=0;j<=layers;j++)for(let i=0;i<=steps;i++){
   v.push(...fn(i/steps,j/layers,i,j));
   if(i<steps&&j<layers){
    const a=j*(steps+1)+i,b=a+1,d=a+steps+1,c=d+1;
    if(flip)idx.push(a,d,b,b,d,c);
    else idx.push(a,b,d,b,c,d);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  if(closed){
   const q=geo.getAttribute('normal');
   for(let j=0;j<=layers;j++){
    const a=j*(steps+1),b=a+steps;
    temp.fromBufferAttribute(q,a).add(pt().fromBufferAttribute(q,b)).normalize();
    q.setXYZ(a,temp.x,temp.y,temp.z);q.setXYZ(b,temp.x,temp.y,temp.z);
   }
  }
  add(geo,mat,undefined,undefined,ao);
 }
 function tube(data,r,mat,steps=12,seg=8,closed=false,ao=1) {
  const curve=data.length===2?new T.LineCurve3(pt(...data[0]),pt(...data[1])):new T.CatmullRomCurve3(data.map(p=>pt(...p)),closed);
  add(new T.TubeGeometry(curve,steps,r,seg,closed),mat,undefined,undefined,ao);
 }
 function cyl(r,len,mat,c,rot=[PI/2],ao=1,steps=32,q=r) {
  add(new T.CylinderGeometry(r,q,len,steps),mat,c,rot,ao);
 }
 function tor(r,d,mat,c,rot=[],ao=1,steps=36){
  add(new T.TorusGeometry(r,d,8,steps),mat,c,rot,ao);
 }
 function rect(w,h,r) {
  const x=w/2,y=h/2,a=Math.min(x,y,r),b=new T.Shape();
  b.moveTo(-x+a,-y);b.lineTo(x-a,-y);b.quadraticCurveTo(x,-y,x,-y+a);
  b.lineTo(x,y-a);b.quadraticCurveTo(x,y,x-a,y);b.lineTo(-x+a,y);
  b.quadraticCurveTo(-x,y,-x,y-a);b.lineTo(-x,-y+a);b.quadraticCurveTo(-x,-y,-x+a,-y);return b;
 }
 function extrude(shape,d,edge,mat,c,rot=[],ao=1,curve=4) {
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:edge>0,bevelThickness:edge,bevelSize:edge,bevelSegments:2,steps:1,curveSegments:curve});
  geo.translate(0,0,-d/2);add(geo,mat,c,rot,ao);
 }
 function box(w,h,d,r,edge,mat,c,rot=[],ao=1) {
  extrude(rect(w,h,r),d,edge,mat,c,rot,ao);
 }
 function sideDisc(r,len,mat,c,sign,ao=1) {cyl(r,len,mat,c,[0,0,-sign*PI/2],ao)}
 function screw(x,y,z,r,slot=0,metal=CHROME){
  const at=n=>[x,y,z+n*r];
  cyl(r*1.14,r*.15,INK,at(.012));tor(r*1.015,r*.08,GUN,at(.075));
  cyl(r*.955,r*.086,metal,at(.127));cyl(r*.84,r*.153,metal,at(.24),[PI/2],1,32,r*.957);
  tor(.83*r,.026*r,STEEL,at(.31));cyl(.802*r,.022*r,STEEL,at(.308));
  box(1.43*r,.205*r,.009*r,.04*r,.008*r,INK,at(.326),[0,0,slot]);
  box(1.29*r,.04*r,.006*r,.012*r,0,GUN,[x-.077*r*sin(slot),y+.077*r*cos(slot),z+.337*r],[0,0,slot]);
 }
 function field(y,h,w,rad,x0,z,mat,front=true,slope=0,ao=1) {
  const sy=front?1:-1;
  const ry=Math.min(rad,h/2),rx=Math.min(rad,w/2),steps=Math.max(6,Math.ceil(h/.065)), cols=Math.max(6,Math.ceil(w/.044));
  grid(cols,steps,(u,v)=>{
   const a=(v-.5)*h,b=Math.max(0,Math.abs(a)-h/2+ry)/Math.max(.0000001,ry);
   const spread=w/2-rx+rx*Math.sqrt(Math.max(.00000001,1-b*b));
   const x=x0+(u*2-1)*spread,yy=y+a+slope*(x-x0);
   return [x,yy,surface(x,yy,front)+sy*z];
  },mat,ao,!front);
 }
 // Blown upper lacquer shell and underside, separated by the plated waist seam.
 for(const front of [true,false]){
  const dir=front?1:-1;
  grid(66,74,(u,v)=>{
   const th=(u-.5)*PI,y=blend(-2.885,2.38,v),w=dim(y),x=w*sin(th);
   const fluting=front?0:.008*cos(82*th)*pow(sin(v*PI),.9)*lim((Math.abs(th)-.5)*3.3);
   return [x,y,dir*(.035+(dim(y,front?2:3)+fluting)*pow(Math.max(0,cos(th)),.77))];
  },front?WINE:GUN,(p,i)=>{
    const y=p.y,u=i%67/66;
    return (front?1:.87)*(.69+.31*lim(Math.min(u,1-u)*18))*(.45+.55*lim((2.29-y)/.32))*(.58+.42*lim((y+2.86)/.27));
  },!front);
 }
 // Long polished side rails, with fine gaskets on both edges.
 for(const side of [-1,1]){
  const section=[[-.125,-.002],[-.108,.008],[-.081,.017],[-.063,.028],[-.049,.030],[.049,.030],[.063,.028],[.081,.017],[.108,.008],[.125,-.002]];
  grid(section.length-1,70,(u,v,i)=>{
   const y=blend(-2.883,2.40,v), [z,d]=section[i];
   return [side*(dim(y)+d),y,z];
  },CHROME,(p,i)=>[.29,.53,.78,.96,1,.97,.94,.85,.66,.28][i%section.length],side>0);
  for(const z of [-.132,.132]){
   tube(Array.from({length:20},(_,i)=>{const y=blend(-2.813,2.295,i/19);return [side*(dim(y)-.009),y,z]}),.014,SEAL,40,6);
  }
  tube(Array.from({length:23},(_,i)=>{const y=blend(-2.83,2.28,i/22);return [side*(dim(y)+.029),y,-.005]}),.009,BRASS,40,6);
 }
 // The curved lacquer is pinstriped near either side.
 for(const side of [-1,1]) {
  const line=Array.from({length:24},(_,i)=>{
   const t=i/23,y=blend(-2.705,2.08,t), x=side*dim(y)*(.834-.08*pow(2*t-1,6));
   return [x,y,surface(x,y)+.002];
  });
  tube(line,.013,BRASS,52,7);
  const dark=line.map(([x,y])=>[x*1.056,y,surface(x*1.056,y)]);
  tube(dark,.009,SEAL,52,5,false,.62);
 }
 // Two-part tail cap and metal hanging bail.
 function cap(rows,mat,ao=1){
  grid(54,rows.length-1,(u,v,i,j)=>{
   const [y,w,h]=rows[j],t=u*TAU;
   return [w*sin(t),y,h*round(cos(t),.82)];
  },mat,ao,false,true);
 }
 cap([[-3.018,.07,.07],[-3.018,.468,.377],[-2.994,.549,.424],[-2.943,.63,.477],[-2.874,.685,.509],[-2.805,.714,.542],[-2.786,.709,.534]],CHROME);
 cap([[-2.848,.706,.541],[-2.826,.734,.561],[-2.754,.754,.585],[-2.742,.728,.547]],SEAL);
 cap([[-2.764,.747,.58],[-2.753,.766,.594],[-2.72,.777,.601],[-2.701,.728,.55]],GOLD);
 cap([[-2.703,.739,.562],[-2.694,.751,.571],[-2.681,.75,.572]],COPPER);
 tube([[-.193,-3.04,0],[-.253,-3.255,0],[-.242,-3.373,0],[-.161,-3.48,0],[0,-3.519,0],[.161,-3.48,0],[.242,-3.373,0],[.253,-3.255,0],[.193,-3.04,0]],.057,CHROME,34,10);
 box(.512,.125,.195,.041,.046,GUN,[0,-3.036,0]);
 box(.504,.044,.213,.015,.037,CHROME,[0,-3.087,0]);
 for(const x of [-.184,.184])cyl(.061,.049,GOLD,[x,-3.038,.144]);
 // Engine vents, with a bright lip on the bottom and dark sloping inner walls.
 for(let i=0;i<5;i++){
  const y=.86+i*.163,w=1.16+.24*sin(i*PI/4);
  field(y-.018,.131,w+.034,.05,0,.009,COPPER,true,0,.70);
  field(y,.123,w+.035,.052,0,.015,SEAL);
  field(y+.011,.072,w-.012,.032,0,.021,INK);
  field(y-.037,.014,w-.062,.006,0,.023,BRASS,true,0,.75);
  field(y+.003,.125,.089,.009,0,.024,WINE);
 }
 // Curved front nameplate. Its lettering is cut from vector contours, no device font.
 const nameY=-.921;
 field(nameY,3.126,.683,.30,0,.008,SEAL);
 field(nameY,3.087,.662,.298,0,.018,COPPER);
 field(nameY,3.044,.639,.289,0,.028,GOLD);
 field(nameY,2.984,.579,.254,0,.037,BRASS);
 field(nameY,2.940,.539,.244,0,.044,ENAMEL);
 field(nameY,2.818,.464,.207,0,.048,GOLD);
 field(nameY,2.790,.434,.194,0,.051,ENAMEL);
 for(const dir of [-1,1]){
  const y=nameY+1.273*dir;
  cyl(.049,.021,GOLD,[0,y,surface(0,y)+.054]);
  cyl(.032,.01,BRASS,[0,y,surface(0,y)+.067]);
  field(y-dir*.121,.014,.235,.005,0,.057,BRASS);
 }
 const glyphs={
  С:[[.88,.26,.88,.12,.74,0,.16,0,0,.13,0,.87,.16,1,.74,1,.88,.88,.88,.74]],
  Т:[[0,1,.88,1],[.44,1,.44,0]],
  Р:[[0,0,0,1,.67,1,.86,.89,.86,.599,.69,.476,0,.476]],
  И:[[0,1,0,0,.89,1,.89,0]],
  Ж:[[.55,0,.55,1],[0,1,.47,.512,0,0],[1.1,1,.63,.512,1.1,0],[.421,.51,.685,.51]],
  М:[[0,0,0,1,.484,.378,.948,1,.948,0]],
  А:[[-.019,0,.407,1,.526,1,.951,0],[.13,.31,.78,.31]],
  Н:[[0,0,0,1],[.88,0,.88,1],[0,.51,.88,.51]]
 };
 function mark(x0,y0,x1,y1,r,z,mat=IVORY,front=true){
  const d=Math.hypot(x1-x0,y1-y0),dx=-(y1-y0)*r/d,dy=(x1-x0)*r/d;
  const s=front?1:-1;
  grid(1,Math.ceil(d/.079),(u,v)=>{
   const x=blend(x0,x1,v)+(u-.5)*2*dx,y=blend(y0,y1,v)+(u-.5)*2*dy;
   return [x,y,surface(x,y,front)+s*z];
  },mat,1,front);
 }
 [...'СТРИЖМАН'].forEach((letter,j)=>{
  for (const stroke of glyphs[letter])for(let i=2;i<stroke.length;i+=2){
    let x0=(.5-stroke[i-1])*.267,x1=(.5-stroke[i+1])*.267;
    let y0=nameY+(j-3.5)*.274+(stroke[i-2]-.46)*.193,y1=nameY+(j-3.5)*.274+(stroke[i]-.46)*.193;
    const d=Math.hypot(x1-x0,y1-y0),dx=.010*(x1-x0)/d,dy=.010*(y1-y0)/d;
    mark(x0-dx,y0-dy,x1+dx,y1+dy,.019,.058,IVORY);
  }
 });

 // Vented grip channels in the underside surround a screwed service hatch.
 for(const side of [-1,1]) {
  for(let i=0;i<16;i++){
   const y=-2.445+i*.134,x=side*(dim(y)*.761);
   field(y,.081,.235,.034,x,.009,BLACK,false,side*.16);
   field(y+.028,.016,.206,.006,x,.013,GUN,false,side*.16);
  }
 }
 field(.088,4.794,.835,.409,0,.009,SEAL,false);
 field(.088,4.731,.787,.378,0,.016,GUN,false);
 field(.088,4.686,.742,.353,0,.022,BLACK,false);
 for(let i=0;i<7;i++){
  const y=.42+i*.151;
  field(y,.093,.552,.038,0,.028,GUN,false);
  field(y+.01,.074,.539,.032,0,.031,INK,false);
 }
 for(const y of [-1.996,1.77]) {
  const z=surface(0,y,false);
  cyl(.127,.055,SEAL,[0,y,z-.033]);
  cyl(.101,.044,GUN,[0,y,z-.06]);
  tor(.087,.009,STEEL,[0,y,z-.083]);
  box(.157,.019,.009,.009,.002,SEAL,[0,y,z-.084],[0,0,.517]);
 }
 field(-.945,1.296,.563,.219,0,.033,SEAL,false);
 field(-.945,1.266,.532,.194,0,.036,ENAMEL,false);
 for(const dir of [-1,1]) {
  mark(.154*dir,-.57,.154*dir,-1.301,.012,.042,GOLD,false);
  mark(.091*dir,-.711,-.091*dir,-1.066,.014,.044,IVORY,false);
  tor(.054,.012,IVORY,[.076*dir,-1.116,surface(.076*dir,-1.116,false)-.049]);
 }
 // The motor nose is built from cast metal and the undercut blade carrier.
 cap([[2.194,.855,.444],[2.219,.884,.483],[2.27,.87,.455],[2.389,.827,.388],[2.442,.794,.345],[2.482,.7,.307],[2.482,.014,.014]],GUN);
 box(1.59,.649,.438,.166,.06,SEAL,[0,2.4,-.067],[-.066]);
 box(1.632,.622,.369,.167,.037,CHROME,[0,2.436,-.096],[-.066]);
 box(1.39,.796,.17,.148,.051,GUN,[0,2.638,-.151],[-.15]);
 box(1.15,.452,.066,.097,.022,SEAL,[0,2.715,-.302],[-.15]);
 for(const x of [-.375,.375]){
  cyl(.103,.057,STEEL,[x,2.698,-.377],[PI/2-.157,0]);
  box(.142,.017,.007,.006,0,INK,[x,2.698,-.409],[-.158,0,x]);
 }
 for(const side of [-1,1]) {
  for(let j=0;j<3;j++)
   box(.142,.237,.023,.032,.009,INK,[side*(.624+j*.138),2.864,.003],[-.06]);
 }
 // The fixed comb, sliding blade and two cutting bevels.
 box(1.919,.476,.135,.091,.029,GUN,[0,2.919,.061],[-.055]);
 box(2.044,.389,.072,.054,.017,CHROME,[0,2.973,.142]);
 box(2.013,.753,.125,.095,.028,SEAL,[0,2.73,.218]);
 box(2.077,.854,.135,.114,.044,CHROME,[0,2.688,.300]);
 box(2.068,.764,.032,.095,.012,STEEL,[0,2.711,.409],[-.027]);
 box(2.023,.024,.021,.01,.004,CHROME,[0,3.015,.427]);
 box(1.979,.019,.014,.008,.003,GUN,[0,2.989,.425]);
 for(let j=0;j<3;j++){
   const w=2.052-j*.033;
   box(w,.028,.018,.009,.006,CHROME,[0,3.061+j*.048,.421-j*.011],[-.18]);
 }
 function tooth(x,back=false){
  const pitch=back?.118:.07633;
  const h=back?.362:.428,w=pitch*(back?.688:.747), b=w*(back?.51:.43);
  const a=new T.Shape();
  a.moveTo(-w/2,0);a.lineTo(w/2,0);a.lineTo(w/2,h*.331);
  a.lineTo(b/2,h);a.lineTo(-b/2,h);a.lineTo(-w/2,h*.331);a.closePath();
  const y=back?3.045:3.102,z=back?.177:.343;
  extrude(a,back?.088:.079,.0065,back?GUN:CHROME,[x,y,z],[back?-.062:-.207],(p)=>.64+.36*lim((p.y-y)*6),1);
  if(!back){
   const shine=new T.Shape();
   shine.moveTo(-w*.386,.036);shine.lineTo(w*.386,.036);
   shine.lineTo(b*.421,h-.018);shine.lineTo(-b*.421,h-.018);shine.closePath();
   extrude(shine,.0037,0,STEEL,[x,y,z+.0505],[-.206],1,1);
  }
 }
 for(let j=-13;j<=13;j++)tooth(j*.0772);
 for(let j=-8;j<=8;j++)tooth(j*.118,true);
 for(const dir of [-1,1]){
  const x=dir*.601;
  cyl(.218,.02,GUN,[x,2.664,.433]);cyl(.194,.019,BRASS,[x,2.664,.445]);
  screw(x,2.664,.461,.153,.46+dir*.24);
 }
 // Fine graduated ticks and a jewelled boss between the fasteners.
 for(let i=-5;i<=5;i++){
  const l=i===0?.111:i%2===0?.072:.049;
  box(.016,l,.002,.003,.001,GUN,[i*.053,2.927-l/2,.424],[-.025]);
 }
 cyl(.185,.026,GUN,[0,2.609,.44]);tor(.176,.017,CHROME,[0,2.609,.461]);
 cyl(.153,.014,ENAMEL,[0,2.609,.459]);tor(.142,.008,BRASS,[0,2.609,.47]);
 for(const s of [-1,1]){
  box(.018,.166,.009,.006,.003,GOLD,[s*.013,2.628,.477],[0,0,s*.551]);
  tor(.032,.009,GOLD,[s*.045,2.54,.48],[],1,15);
 }
 // Sliding guide plate engraved with an understated diamond.
 box(1.721,.19,.076,.064,.019,SEAL,[0,2.171,.489],[.52]);
 box(1.612,.136,.045,.055,.021,CHROME,[0,2.171,.545],[.52]);
 box(1.572,.048,.045,.015,.013,GOLD,[0,2.171,.591],[.52]);
 for(const side of [-1,1]){
  const x=side*.937;
  sideDisc(.306,.14,SEAL,[x,1.762,.074],side);
  sideDisc(.27,.162,CHROME,[x*1.065,1.762,.074],side);
  tor(.242,.018,GOLD,[x*1.15,1.762,.074],[0,PI/2]);
  sideDisc(.18,.062,GUN,[x*1.177,1.762,.074],side);
  sideDisc(.123,.038,CHROME,[x*1.21,1.762,.074],side);
 }
 // Pivoting cast-metal taper lever and thumb-rest knurling.
 const lever=new T.Shape();
 lever.moveTo(-.08,.22);lever.bezierCurveTo(-.48,.13,-.31,-.278,-.245,-.54);
 lever.lineTo(-.31,-.978);lever.quadraticCurveTo(-.28,-1.103,.026,-1.042);
 lever.lineTo(.141,-.45);lever.quadraticCurveTo(.256,-.11,.204,.062);
 lever.quadraticCurveTo(.174,.236,-.08,.22);lever.closePath();
 extrude(lever,.077,.034,CHROME,[-1.164,1.763,.071],[.082,-PI/2]);
 sideDisc(.178,.058,GUN,[-1.247,1.763,.07],-1);
 tor(.161,.021,BRASS,[-1.284,1.763,.07],[0,-PI/2]);
 sideDisc(.115,.029,STEEL,[-1.288,1.763,.07],-1);
 box(.167,.024,.008,.006,.004,SEAL,[-1.305,1.763,.07],[0,-PI/2,.38]);
 box(.402,.494,.12,.099,.046,SEAL,[-1.224,.821,-.185],[.15,-PI/2,.096]);
 box(.371,.447,.066,.063,.029,GUN,[-1.299,.821,-.185],[.15,-PI/2,.096]);
 for(let j=0;j<7;j++){
  const y=.647+j*.057;
  box(.333,.022,.017,.009,.007,CHROME,[-1.333,y,-.185+(y-.821)*.15],[.15,-PI/2,.096],.91);
 }
 // Carved power rocker in its surround on the opposite side.
 box(.411,.974,.104,.148,.055,SEAL,[.743,-.752,-.073],[.013,PI/2,.012]);
 box(.376,.920,.103,.124,.038,CHROME,[.784,-.749,-.073],[.013,PI/2,.012]);
 box(.324,.837,.105,.122,.031,SEAL,[.812,-.749,-.073],[.013,PI/2,.012]);
 box(.246,.452,.122,.083,.045,COPPER,[.858,-.633,-.073],[.013,PI/2,.012]);
 for(let j=0;j<6;j++){
  box(.239,.025,.02,.012,.005,GOLD,[.965,-.765+j*.052,-.073],[0,PI/2]);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('finish',new T.Float32BufferAttribute(finish,2));
 geo.setIndex(faces); geo.computeBoundingSphere();
 return geo;
}

export const CAMERA={yaw:.437, pitch:-.201,roll:-.655,span:7.13};
export function pose(target,yaw=CAMERA.yaw,pitch=CAMERA.pitch,roll=CAMERA.roll){
 target.rotation.set(pitch,yaw,roll,'ZXY');
 target.position.set(-.271,-.205,0);
}

export function paint(atlas){
 atlas.colorSpace=T.NoColorSpace;
 atlas.generateMipmaps=true;
 atlas.minFilter=T.LinearMipmapLinearFilter;
 atlas.magFilter=T.LinearFilter;
 return new T.ShaderMaterial({
  uniforms:{studio:{value:atlas}},side:T.DoubleSide,
  vertexShader:`
    attribute vec2 finish;
    varying vec3 vNormal;
    varying vec2 vFinish;
    void main() {
      vFinish=finish;
      vNormal=normalMatrix * normal;
      gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform sampler2D studio;
    varying vec3 vNormal;
    varying vec2 vFinish;
    void main(){
      vec3 n=normalize(vNormal);
      if(!gl_FrontFacing) n=-n;
      float m=floor(vFinish.x+.5);
      vec2 tile=vec2(mod(m,4.),2.-floor(m*.25));
      vec2 uv=(tile+vec2(.5)+n.xy*.482) / vec2(4.,3.);
      vec3 c=texture2D(studio,uv).rgb;
      gl_FragColor=vec4(c*vFinish.y,1.);
    }
  `
 });
}
