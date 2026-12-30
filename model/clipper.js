/** Стрижман. Progressive enhancement for an already-sized container. */
const instances=new WeakMap();
export function mountClipper(container) {
 if(instances.has(container))return instances.get(container);
 const prior=container.querySelector('img');
 const img=prior||new Image(),css=img.style.cssText,draggable=img.draggable;
 const oldPosition=container.style.position;
 if(getComputedStyle(container).position==='static')container.style.position='relative';
 if(!prior){
  img.alt='Вишнёвая машинка для стрижки «Стрижман» с никелированными ножами';
  img.decoding='async'; img.loading='lazy';
  img.src=new URL('./poster.webp',import.meta.url).href;
  container.append(img);
 }
 img.draggable=false;
 Object.assign(img.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'contain',userSelect:'none',pointerEvents:'none'});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const listeners=new AbortController();
 const on=(el,k,fn,opt={})=>el.addEventListener(k,fn,{...opt,signal:listeners.signal});
 let inView=false,dead=false,started=false,ready=false,frame=0,last=0,clock=0,grab=null;
 let renderer,scene,camera,mesh,atlas,canvas,pose,initial,resize;
 let movement=0,angle=0,drift=0,twist=0,first=true;
 const alive=()=>inView&&!document.hidden&&!dead;
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
 function wake(){if(alive()&&ready&&!frame)frame=requestAnimationFrame(draw)}
 function showPoster(){
  img.style.opacity='1'; img.removeAttribute('aria-hidden');
  if(canvas){canvas.style.opacity='0';canvas.inert=true;canvas.setAttribute('aria-hidden','true');canvas.style.pointerEvents='none'}
  container.dispatchEvent(new Event('clipperfailed'));
 }
 function release(){
  stop();ready=false;
  resize?.disconnect();
  mesh?.geometry.dispose();mesh?.material.dispose();atlas?.dispose();
  canvas?.remove();
  if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null}
 }
 function draw(now){ try{paintFrame(now)}catch{showPoster();release()} }
 // One turn on entry. Direct manipulation takes over at the exact visible angle.
 function revealAngle(){return reduced.matches?0:Math.PI*(1-Math.cos(Math.PI*Math.min(clock/4.6,1)))}
 function manual(){
   if(clock>=4.6)return;
   angle=movement=movement+revealAngle();
   clock=4.6;
 }
 function paintFrame(now){
  frame=0;if(!alive()||!ready)return;
  const dt=last?Math.min(.066,(now-last)/1000):0;
  if(dt>0&&dt<1/36&&!grab){wake();return}
  last=now;
  const idle=!reduced.matches&&!grab&&clock<4.6;
  if(idle)clock+=dt;
  const d=reduced.matches?1:1-Math.exp(-13*dt);
  movement+=(angle-movement)*d;
  drift+=(twist-drift)*d;
  const rocking=reduced.matches?0:Math.sin(Math.PI*Math.min(clock/4.6,1));
  pose(mesh,initial.yaw+movement+revealAngle(),initial.pitch+drift+rocking*.019,initial.roll+rocking*.012);
  mesh.position.y+=rocking*.038;
  renderer.render(scene,camera);
  if(first){first=false;canvas.inert=false;canvas.removeAttribute('aria-hidden');canvas.style.pointerEvents='auto';canvas.style.opacity='1';container.dispatchEvent(new Event('clipperready'));img.style.opacity='0';img.setAttribute('aria-hidden','true')}
  if(idle||Math.abs(movement-angle)>.0005||Math.abs(drift-twist)>.0005)wake();
 }
 function attachInput(){
  let target=canvas;
  on(target,'pointerdown',e=>{
   if(grab||!e.isPrimary||e.button!==0)return;
   manual();grab={x:e.clientX,y:e.clientY,a:angle,b:twist,id:e.pointerId};
   target.setPointerCapture(e.pointerId);target.style.cursor='grabbing';
  });
  on(target,'pointermove',e=>{
   if(!grab||e.pointerId!==grab.id)return;
   if(e.pointerType==='touch'&&!grab.locked){
    const dx=Math.abs(e.clientX-grab.x),dy=Math.abs(e.clientY-grab.y);
    if(dx<8||dx<=dy)return;
    grab.locked=true;
   }
   const w=Math.max(200,target.clientWidth);
   angle=grab.a+(e.clientX-grab.x)*Math.PI*2/w;
   twist=Math.max(-.51,Math.min(.51,grab.b+(e.clientY-grab.y)*1.24/w));
   wake();
  });
  const up=e=>{if(grab&&e.pointerId===grab.id){grab=null;target.style.cursor='grab';wake()}};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(target,name,up);
  on(target,'keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','Escape'].includes(e.key))return;
    manual();
    switch(e.key){
     case 'ArrowRight':angle+=Math.PI/8;break;
     case 'ArrowLeft':angle-=Math.PI/8;break;
     case 'ArrowUp':twist=Math.max(-.51,twist-.11);break;
     case 'ArrowDown':twist=Math.min(.51,twist+.11);break;
     case 'Home':case 'Escape':angle=twist=movement=drift=0;break;
     default:return;
    }
    e.preventDefault();e.stopPropagation();wake();
  });
 }
 function fit(){
  if(!renderer||dead)return;
  const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);
  const a=initial.span*.5/Math.min(w,h);
  renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1,1120/Math.max(w,h)));
  renderer.setSize(w,h,false);
  Object.assign(camera,{left:-w*a,right:w*a,top:h*a,bottom:-h*a});
  camera.updateProjectionMatrix();wake();
 }
 async function start(){
  if(started||dead)return;started=true;
  try{
   const [T,m]=await Promise.all([import('./three.module.min.js'),import('./instrument.js')]);
   if(dead)return;
   if(!alive()){started=false;return}
   canvas=document.createElement('canvas');
   const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
   if(!context){showPoster();return}
   renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
   const map=await new T.TextureLoader().loadAsync(new URL('./studio.webp',import.meta.url).href);
   if(dead){map.dispose();return}
   atlas=map;
   scene=new T.Scene();camera=new T.OrthographicCamera(-1,1,1,-1,.1,24);
   camera.position.z=10;
   initial=m.CAMERA;pose=m.pose;
   mesh=new T.Mesh(m.instrument(),m.paint(atlas));scene.add(mesh);
   canvas.setAttribute('role','img');
   canvas.setAttribute('aria-label','Машинка «Стрижман» в 3D. Вращение — стрелками или перетаскиванием. Home возвращает исходный ракурс.');
   canvas.tabIndex=0;canvas.inert=true;canvas.style.pointerEvents='none';
   Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',touchAction:'pan-y pinch-zoom',cursor:'grab',opacity:'0',display:'block',userSelect:'none',outlineOffset:'-4px'});
   on(canvas,'webglcontextlost',e=>{e.preventDefault();stop();ready=false;showPoster()});
   on(canvas,'webglcontextrestored',()=>{first=true;ready=true;fit()});
   container.append(canvas);attachInput();
   if('ResizeObserver' in window){resize=new ResizeObserver(fit);resize.observe(container)}
   else on(window,'resize',fit);
   ready=true;fit();
  } catch {showPoster();release()}
 }
 const state=()=>{if(!alive()){stop();return} if(!started)start();else wake()};
 on(document,'visibilitychange',state);
 on(reduced,'change',()=>{clock=0;wake()});
 let obs;
 if('IntersectionObserver' in window){
  obs=new IntersectionObserver(entries=>{inView=entries[entries.length-1].isIntersecting;state()});
  obs.observe(container);
 } else {inView=true;state()}
 const api={destroy(){
  if(dead)return;dead=true;listeners.abort();obs?.disconnect();release();
  if(!prior)img.remove();
  else{img.style.cssText=css;img.draggable=draggable;img.removeAttribute('aria-hidden')}
  container.style.position=oldPosition;
  instances.delete(container);
 }};
 instances.set(container,api);return api;
}
