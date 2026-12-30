/* Стрижман. Все медиа и интерактивные элементы работают без внешних виджетов. */
'use strict';
(()=>{
const $=(q,root=document)=>root.querySelector(q);
const all=(q,root=document)=>[...root.querySelectorAll(q)];
const on=(el,event,handler,opts)=>el.addEventListener(event,handler,opts);
const loop=(x,length)=>((x%length)+length)%length;
const rm=matchMedia('(prefers-reduced-motion: reduce)');
const hover=matchMedia('(hover: hover) and (pointer: fine)');
const bind=(key,callback)=>all('[data-'+key+']').forEach(el=>on(el,'click',()=>callback(Number(el.getAttribute('data-'+key)),el)));
const buttons=(set,idx)=>set.forEach((b,i)=>{const v=String(i===idx);if(b.getAttribute('aria-pressed')!==v)b.setAttribute('aria-pressed',v)});
const cycling=(el,fn)=>{
  on(el,'keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();fn(e.key==='ArrowRight'?1:-1);
    }
  });
  let origin=null,suppress=false;
  on(el,'touchstart',e=>{
    suppress=false;
    const t=e.touches[0];
    origin=e.touches.length===1?[t.clientX,t.clientY]:null;
  },{passive:true});
  on(el,'touchend',e=>{
    if(!origin||e.touches.length)return;
    const t=e.changedTouches[0], dx=t.clientX-origin[0],dy=t.clientY-origin[1];
    origin=null;
    if(Math.abs(dx)>44&&Math.abs(dx)>1.65*Math.abs(dy)){
      suppress=true;fn(dx<0?1:-1);setTimeout(()=>{suppress=false},320);
    }
  },{passive:true});
  on(el,'touchcancel',()=>{origin=null});
  on(el,'click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopPropagation();suppress=false}},true);
};
const fade=el=>{
  if(!rm.matches&&el.animate)el.animate([{opacity:.42,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.15,.83,.3,1)'});
};
const drawer=$('#drawer'),burger=$('#burger'),bio=$('#bio'),viewer=$('#viewer'),quick=$('#quick'),topbar=$('#topbar');
let origin=null;
for(const d of all('dialog')){
 if(d.showModal)continue;
 d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.showModal=()=>{d.open=true;d.setAttribute('open','');d.classList.add('overlay-fallback');document.body.classList.add('uses-overlay')};
 d.close=()=>{d.open=false;d.removeAttribute('open');d.classList.remove('overlay-fallback');document.body.classList.remove('uses-overlay');d.dispatchEvent(new Event('close'))};
 on(document,'keydown',e=>{if(d.open&&e.key==='Escape')d.close()});
}
function open(dialog,button){
  if(dialog.open)return;
  origin=button||document.activeElement;
  dialog.showModal();
  dialog.scrollTop=0;
  $('.closer',dialog).focus({preventScroll:true});
  if(dialog===drawer)burger.setAttribute('aria-expanded','true');
}
for(const dlg of all('dialog')){
  on($('[data-close]',dlg),'click',()=>dlg.close());
  on(dlg,'click',e=>{
    if(e.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(dlg===viewer||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
  });
  on(dlg,'close',()=>{
    if(dlg===drawer)burger.setAttribute('aria-expanded','false');
    if(origin)origin.focus({preventScroll:true});
    origin=null;
  });
}
on(burger,'click',()=>open(drawer,burger));
on($('[data-privacy]'),'click',e=>open($('#privacy'),e.currentTarget));
all('nav a',drawer).forEach(link=>on(link,'click',()=>{
  origin=null;
  drawer.close();
  const section=$(link.hash);
  if(section){
    section.setAttribute('tabindex','-1');
    requestAnimationFrame(()=>section.focus({preventScroll:true}));
  }
}));
/* One geometry snapshot for scrolling, including iOS address-bar changes. */
const pocket=matchMedia('(max-width:1024px), (pointer:coarse)').matches;
const lowerPage=all('#about,#bonus,#sale,#master,#work,#reviews,#contact,footer');
const coldMobile=pocket&&(!location.hash||['#services','#home','#main'].includes(location.hash))&&window.CSS?.supports('content-visibility','auto')&&performance.getEntriesByType?.('navigation')?.[0]?.type!=='back_forward';
const warming=coldMobile?lowerPage.slice():[];
for(const el of warming)el.classList.add('defer36');
const linksBar=[$('.primary-actions'),$('#contact'),$('.s-label .book'),$('.offer .book')];
let sceneHeight=0,sceneTop=0,geometry=null,viewport=null,dirty=true;
let siteRaf=0,seatStep=null,priceStep=null;
function refresh(){dirty=true;queue()}
function queue(){if(!siteRaf)siteRaf=requestAnimationFrame(runFrame)}
function measurePage(y){
  dirty=false;
  const home=$('#home'),view=$('#showcase'),r=home.getBoundingClientRect();
  const live=!view.hidden&&!!view.clientHeight;
  sceneHeight=live?view.clientHeight:window.innerHeight;
  sceneTop=y+r.top;
  const rects=linksBar.map((el,i)=>(i===3&&warming.length&&el.closest('.defer36')?$('#sale'):el).getBoundingClientRect());
  // Untransformed bottom of the sticky action strip at the end of its run.
  const call=linksBar[0];
  const end=live?r.height-sceneHeight+sceneTop+call.offsetTop+call.offsetHeight:y+rects[0].bottom;
  const panel=$('#services'),list=$('.services'),canvas=$('#priceTool');
  if(canvas){
    const sheet=list.getBoundingClientRect(),edge=panel.getBoundingClientRect().top;
    const centers=Array.from(panel.querySelectorAll('[data-service]'),b=>{
      const q=b.getBoundingClientRect();return q.top-sheet.top+q.height*.5
    });
    const objectWidth=canvas.offsetWidth;
    geometry={edge:edge+y,top:sheet.top+y,bottom:sheet.bottom+y,centers,live,H:sceneHeight,width:innerWidth,
       focus:Math.min(sceneHeight*.44,Math.max(145,sheet.top+centers[0]-edge+48)),lane:sheet.left+canvas.offsetLeft+objectWidth/2};
  }
  viewport={width:innerWidth,height:innerHeight,end:live&&innerWidth<=740?sceneTop+r.height-sceneHeight+sceneHeight*.896:end,
    contact:y+rects[1].top,areas:rects.slice(2).map(q=>[y+q.top,y+q.bottom])};
}
function runFrame(now){
  siteRaf=0;
  if(document.hidden)return;
  const y=Math.max(0,scrollY),changed=dirty;
  if(changed)measurePage(y);
  const v=viewport,past=y>45;
  if(topbar.classList.contains('compact')!==past)topbar.classList.toggle('compact',past);
  if(v.width<=740){
    const show=v.end-y<54&&v.contact-y>v.height*.8&&!v.areas.some(q=>q[0]-y<v.height+30&&q[1]-y>68);
    if(quick.classList.contains('shown')!==show)quick.classList.toggle('shown',show);
  }
  if(seatStep)seatStep(now,y,changed);
  if(priceStep&&geometry)priceStep(now,y,geometry);
}
on(window,'scroll',queue,{passive:true});
let screenWidth=innerWidth,screenHeight=innerHeight,resizeTimer=0,listsTick=0;
function askLists(){
 if(warming.length||listsTick||document.hidden)return;
 listsTick=requestAnimationFrame(()=>{listsTick=0;measureLists()});
}
function viewportChange(){
 const w=innerWidth,h=innerHeight;
 if(w===screenWidth&&h===screenHeight)return;
 const widthChanged=w!==screenWidth;screenWidth=w;screenHeight=h;
 if(widthChanged||!pocket||!('ResizeObserver' in window)){
   refresh();askLists();
 }else{
   // Safari collapses the toolbar in steps. The sticky scene uses svh.
   // Observe actual changes to the scene and leave offscreen rails alone.
   if(viewport)viewport.height=h;
   queue();clearTimeout(resizeTimer);
   resizeTimer=setTimeout(refresh,190);
 }
}
on(window,'resize',viewportChange);
on(window,'pageshow',refresh);
on(document,'visibilitychange',()=>{if(!document.hidden)refresh()});
if(document.fonts?.addEventListener)document.fonts.addEventListener('loadingdone',()=>{refresh();askLists()});
if('ResizeObserver' in window){
 const changes=new ResizeObserver(refresh);
 for(const n of [document.body,$('#home'),$('#showcase'),$('.services'),$('#services'),...all('[data-service]')])changes.observe(n);
}
queue();
// On phones, draw the first pose from the document. Switch only to decoded textures.
const directOpen=!!location.hash&&location.hash!=='#home'&&location.hash!=='#main';
const compactArt={idle:'mobile/idle.webp',still:'mobile/stills.webp',
 chair:['mobile/seat0.webp','mobile/seat1.webp','mobile/seat2.webp','mobile/seat3.webp','mobile/seat4.webp','mobile/seat5.webp'],
 tools:['mobile/clipper.webp',null,'mobile/brush.webp','mobile/fold.webp','mobile/bloom.webp']};
// v3.5 used a different tile grid at the same paths. A returning visitor
// must never unpack the old sheets with the new coordinates.
const revision=url=>/^https?:$/.test(location.protocol)&&url&&!url.startsWith('data:')?url+'?v=3.6':url;
compactArt.chair=compactArt.chair.map(revision);
compactArt.tools=compactArt.tools.map(revision);
const lightData=navigator.connection?.saveData===true||/2g/.test(navigator.connection?.effectiveType||'');
function loadImage(url,priority,ready){
 const img=new Image();
 img.decoding='async';img.fetchPriority=priority;
 let done=false;
 const finish=()=>{if(!done){done=true;ready(img.naturalWidth?img:null)}};
 img.onerror=finish;
 img.onload=()=>{if(img.decode)img.decode().then(finish,finish);else finish()};
 img.src=url;
 return img;
}
function afterPaint(fn){
 if(window.requestIdleCallback)requestIdleCallback(fn,{timeout:350});else setTimeout(fn,24);
}

const canDecode=pocket&&typeof createImageBitmap==='function'&&typeof fetch==='function'&&/^https?:$/.test(location.protocol);
function requestArt(url,priority,ready){
 if(!canDecode||url.startsWith('data:'))return loadImage(url,priority,ready);
 // Decode compressed sheets off the scroll path. A live bitmap remains drawable
 // even if the browser discards its HTTP image cache mid-gesture.
 fetch(url,{priority,credentials:'same-origin'}).then(response=>{
   if(!response.ok)throw Error('Image '+response.status);
   return response.blob()
 }).then(blob=>createImageBitmap(blob)).then(ready,()=>loadImage(url,priority,ready));
}

function exposeLower(){
  if(!warming.length)return;
  for(const el of warming)el.classList.remove('defer36');
  warming.length=0;refresh();
  afterPaint(measureLists);
}
function measureLists(){teamAt();measure()}
function warmNext(){
  if(!warming.length||document.hidden)return;
  const section=warming.shift();section.classList.remove('defer36');
  if(warming.length)afterPaint(warmNext);
  else {refresh();afterPaint(measureLists)}
}
if(warming.length){
  on(document,'click',e=>{if(e.target.closest?.('a[href^="#"]'))exposeLower()},{capture:true});
  on(window,'hashchange',exposeLower);
  on(window,'keydown',e=>{if(e.key==='End'||e.key==='Tab')exposeLower()});
  on(document,'visibilitychange',()=>{if(!document.hidden)afterPaint(warmNext)});
}

if('IntersectionObserver' in window){
  const nav=all('.mainnav a');
  const current=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      for(const a of nav){
        if(a.hash==='#'+entry.target.id)a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
    }
  },{rootMargin:'-25% 0px -54%'});
  all('main>section').forEach(el=>current.observe(el));
  if(!rm.matches){
    const reveal=new IntersectionObserver(entries=>{
      for(const item of entries){
        if(!item.isIntersecting)continue;
        item.target.classList.remove('wait');reveal.unobserve(item.target);
      }
    },{rootMargin:'0px 0px 48px'});
    for(const el of all('.catalog,.s-view,.row-title,.room,.perks,.terms,.team-grid,.r-left,.quote-pane,.address,.map').filter(el=>!directOpen&&!el.closest('#services'))){
      el.classList.add('reveal','wait');reveal.observe(el);
    }
  }
}
/* START CHAIR SHADER */
/* Single-draw chair renderer. The same renderer makes the fallback stills. */
const atelier=(()=>{
 const vertex=`
  precision highp float;
  attribute vec3 aCoord,aNor;
  attribute vec2 aFinish;
  uniform mat3 uRot;
  varying vec3 vNormal, vPosition;
  varying vec2 vFinish;
  void main(){
    vec3 loc=aCoord*(1.0/4096.0), p=uRot*loc;
    float lens=1.0-.014*p.z;
    gl_Position=vec4(p.x/2.625,(p.y-2.16)/2.625,-p.z*.14,lens);
    vNormal=aNor*(1.0/2047.0);
    vPosition=loc;
    vFinish=vec2(aFinish.x,aFinish.y*(1.0/138.0));
  }`;
 const fragment=`
  precision highp float;
  uniform mat3 uRot;
  uniform sampler2D uStudio,uGrain;
  varying vec3 vNormal,vPosition;
  varying vec2 vFinish;
  void main(){
    vec3 obj=normalize(vNormal);
    if(!gl_FrontFacing)obj=-obj;
    float m=floor(vFinish.x+.5),ambient=vFinish.y;
    bool cushion=m>11.5;
    bool leather=cushion||abs(m-3.0)<.1;
    float stitch=0.0,noise=0.0,shade=1.0;
    vec2 uv=vec2(0.);
    if(leather){
      vec3 p=vPosition;
      bool pan=m>12.5&&m<13.5;
      float ty=pan?.064954:.970137, tz=pan?-.997888:-.242556;
      vec2 yz=p.yz-(pan?vec2(2.185,.044):vec2(3.174,-.758));
      float ht=dot(yz,vec2(ty,tz));
      float face=dot(obj.yz,vec2(-tz,ty));
      vec2 gUV=vec2(p.x+dot(p.yz,vec2(-tz,ty))*.72,ht)*2.7;
      vec3 grain=texture2D(uGrain,gUV).rgb-.5;
      noise=grain.r*.043;
      obj+=vec3(grain.gb,grain.r)*.026;
      if(cushion&&m<13.5){
        float px=p.x/(1.0-(pan?0.0:.025)*ht);
        float span=pan?.211:.191;
        float ratio=px/span, col=floor(ratio+.5),k=ratio-col;
        float ax=abs(k);
        float activeZone=(1.0-smoothstep(3.33,3.98,abs(ratio)))*smoothstep(.48,.91,face);
        float seam=1.0-smoothstep(.008,.066,ax);
        float crease=1.0-smoothstep(.018,.19,ax);
        float slope=sign(k)*smoothstep(.0,.08,ax)*(1.0-smoothstep(.12,.5,ax));
        obj.x-=activeZone*(slope*.185+sign(k)*crease*.145);
        shade*=1.0-activeZone*(.36*seam+.2*crease+.09*(1.0-smoothstep(.06,.36,ax)));
        float thread=(1.0-smoothstep(.005,.023,abs(ax-.086)))*smoothstep(.22,.38,fract(ht*29.0));
        stitch=activeZone*thread*.136;
        float shoulder=1.0-smoothstep(.0,.027,abs(abs(ratio)-3.72));
        shade*=1.0-.26*shoulder*smoothstep(.52,.92,face);
        stitch+=.21*(1.0-smoothstep(.0,.019,abs(abs(ratio)-3.82)))*smoothstep(.43,.58,fract(ht*27.0))*smoothstep(.52,.88,face);
        ambient*=pan?1.06:1.04;
      }
    }
    vec3 n=normalize(uRot*obj);
    float facing=max(.0,n.z);
    vec2 q=vec2(n.x,-n.y)*inversesqrt(1.+facing);
    if(m<.5)uv=vec2(0.,.5);
    else if(m<1.5)uv=vec2(.5,.0);
    else if(abs(m-4.)<.1)uv=vec2(.5);
    vec3 surface=texture2D(uStudio,uv+.25+.248*q).rgb;
    if(m<.5)surface*=1.28;
    if(abs(m-5.)<.1)surface*=vec3(1.19,1.18,1.12);
    if(abs(m-6.)<.1)surface*=.49;
    vec3 color=surface*ambient*shade;
    if(leather){
      if(m>14.5){
        float backY=dot(vPosition.yz-vec2(3.187,-.938),vec2(.970137,-.242556));
        vec2 tag=vec2(-vPosition.x,-backY-.142);
        if(dot(obj.yz,vec2(.242556,.970137))<-.65&&abs(tag.x)<.769&&abs(tag.y)<.154){
          float gold=clamp(2.*(1.-texture2D(uStudio,.5+tag*.514).a),0.,1.);
          color=mix(color,vec3(.75,.52,.256)*(.84+.18*n.y+.13*n.x),gold);
        }
        float line=abs(abs(vPosition.x/(1.-.038*backY))-.867);
        stitch+=.162*(1.-smoothstep(.0,.006,line))*smoothstep(.29,.42,fract(28.*backY))*
                 (1.-smoothstep(.58,.73,abs(backY)));
      }
      color+=noise*.91+stitch*vec3(1.,.865,.67);
      color*=smoothstep(.18,1.48,vPosition.y)*.18+.82;
      color+=vec3(.08,.063,.045)*pow(1.-facing,3.)*max(.0,n.y+.13);
    }
    gl_FragColor=vec4(max(vec3(.009),color),1.);
  }`;
 async function unpack(bytes){
   if(bytes.byteLength>900000)throw Error('Chair size');
   const src=new Uint8Array(bytes);
   const raw=src[0]===65?src:new Uint8Array(await new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
   const head=new DataView(raw.buffer),n=head.getUint32(4,true),f=head.getUint32(8,true);
   if(head.getUint32(0,false)!==0x41524d31||n>65534||!n||!f||f%3!==0||raw.length!==12+n*14+f*2)throw Error('Chair header');
   let p=12;
   const verts=new Uint16Array(n*7),tri=new Uint16Array(f);
   function pull(to,len,offset,stride){
     let a=0;
     for(let i=0;i<len;i++){
       let v=raw[p+i]+(raw[p+len+i]<<8);a+=(v>>>1)^-(v&1);
       to[offset+i*stride]=a;
     }
     p+=2*len;
   }
   for(let j=0;j<7;j++)pull(verts,n,j,7);
   pull(tri,f,0,1);
   return {verts,tri}
 }
 function grain(){
   let s=197, data=new Uint8Array(64*64*4);
   for(let i=0;i<data.length;i++){s=(s*48271)%2147483647;data[i]=s>>23}
   return data
 }
 async function make(canvas,geometry,light,options={}){
   const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,
      preserveDrawingBuffer:!!options.preserve,powerPreference:'low-power',failIfMajorPerformanceCaveat:!options.preserve});
   if(!gl)throw Error('3D unavailable');
   const track=[],shaders=[];
   const dispose=()=>{
     for(const [type,ob] of track)gl['delete'+type](ob);
     track.length=0;
   };
   const keep=(type,x)=>{if(!x)throw Error('Graphics buffer');track.push([type,x]);return x};
   try{
     const build=(type,source)=>{
       const code=keep('Shader',gl.createShader(type));gl.shaderSource(code,source);
       gl.compileShader(code);shaders.push(code);return code;
     };
     const parallel=gl.getExtension('KHR_parallel_shader_compile');
     const shader=keep('Program',gl.createProgram());
     gl.attachShader(shader,build(gl.VERTEX_SHADER,vertex));gl.attachShader(shader,build(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(shader);
     const deadline=performance.now()+4500;
     if(parallel)while(!gl.getProgramParameter(shader,parallel.COMPLETION_STATUS_KHR)){
       if(gl.isContextLost()||performance.now()>deadline)throw Error('3D wait');
       await new Promise(resolve=>setTimeout(resolve,17));
     }
     if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw Error(shaders.map(x=>gl.getShaderInfoLog(x)).join(' ')+gl.getProgramInfoLog(shader));
     gl.useProgram(shader);
     const buffer=(kind,data)=>{
       gl.bindBuffer(kind,keep('Buffer',gl.createBuffer()));gl.bufferData(kind,data,gl.STATIC_DRAW);
     };
     buffer(gl.ARRAY_BUFFER,geometry.verts);buffer(gl.ELEMENT_ARRAY_BUFFER,geometry.tri);
     for(const [name,size,type,offset] of [['aCoord',3,gl.SHORT,0],['aNor',3,gl.SHORT,6],['aFinish',2,gl.UNSIGNED_BYTE,12]]){
       const index=gl.getAttribLocation(shader,name);
       gl.vertexAttribPointer(index,size,type,false,14,offset);gl.enableVertexAttribArray(index);
     }
     const tex=gl.TEXTURE_2D;
     for(let index=0;index<2;index++){
       gl.activeTexture(gl.TEXTURE0+index);
       gl.bindTexture(tex,keep('Texture',gl.createTexture()));
       if(index===0)gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,light);
       else gl.texImage2D(tex,0,gl.RGBA,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,grain());
       gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
       gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);
       gl.generateMipmap(tex);gl.uniform1i(gl.getUniformLocation(shader,index?'uGrain':'uStudio'),index);
     }
     gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
     const u=gl.getUniformLocation(shader,'uRot'),matrix=new Float32Array(9);
     const pitch=.268,sp=Math.sin(pitch),cp=Math.cos(pitch);
     const count=geometry.tri.length;
     let prev=NaN;
     function draw(angle,force=false){
       if(!force&&Math.abs(angle-prev)<.00015)return;
       if(gl.isContextLost())throw Error('Context lost');
       prev=angle;
       const c=Math.cos(angle),s=Math.sin(angle);
       matrix[0]=c;matrix[1]=sp*s;matrix[2]=-cp*s;
       matrix[3]=0;matrix[4]=cp;matrix[5]=sp;
       matrix[6]=s;matrix[7]=-sp*c;matrix[8]=cp*c;
       gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
       gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix3fv(u,false,matrix);
       gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
     }
     return {draw,dispose,gl};
   }catch(e){dispose();throw e}
 }
 return {make,unpack}
})();
/* END CHAIR SHADER */
/* Хореография главного экрана. У кресла 108 ракурсов с шагом 3⅓°. */
(()=>{
 const home=$('#home'),view=$('#showcase'),seat=$('#chair');
 const floor=$('.platform31'),box=$('.lightbox31'),copy=$('.hero-inside');
 const turn=$('#turn'),dust=$('#air'),ctx=turn.getContext('2d'),air=dust.getContext('2d');
 document.documentElement.classList.remove('opening32');
 if(!ctx||!air)return;
 const src=i=>'reel/'+i+'.webp';
 const frames=new Map(),types=[$('#line1'),$('#ink')];
 const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>Math.min(1,Math.max(0,x));
 const smooth=x=>x*x*(3-2*x),range=(x,a,b)=>clamp((x-a)/(b-a));
 let size,cx,cy,w,h,t0=0,gen=0,motion=[];
 let frame=-1,targetIndex=-1,active=false;
 function draw(i,img){
   if(i===frame||!img.naturalWidth)return;
   ctx.clearRect(0,0,side,side);ctx.drawImage(img,0,0,side,side);frame=i;
   seat.dataset.frame=i;
 }
 function fetchFrame(n){
   const i=loop(n,108);
   if(frames.has(i))return frames.get(i);
   const img=new Image(),rev=gen;img.decoding='async';
   img.onload=()=>{if(rev===gen&&i===targetIndex&&active)draw(i,img)};
   img.onerror=()=>{if(rev===gen&&i===targetIndex)end()};
   img.src=revision(src(i));frames.set(i,img);
   if(frames.size>10)frames.delete(frames.keys().next().value);
   return img;
 }
 // The initial pose is a retina still. An independent WebGL layer takes over
 // only after it has painted the requested angle. No WebGL dependency for HTML.
 const side=pocket?Math.min(1200,Math.max(800,Math.ceil(Math.min(innerWidth*.91,innerHeight*.76)*Math.min(3,devicePixelRatio||1)/16)*16)):1008;
 turn.width=turn.height=side;
 ctx.imageSmoothingEnabled=true;
 if('imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
 const banks=[],pending=new Set(),details=new Map();
 let standby=null,paintAgain=false,firstSent=false,sourceKey='',pendingHi=false;
 let gpu=null,three=null,gpuAngle=NaN,lastFull=-1,restTimer=0,mode='unknown',baseSize=680;
 let stampRotation=false,recover=false;
 function repaint(){paintAgain=true;if(active)queue()}
 function highDetail(){
   if(!pocket||mode!=='flip'||pendingHi||rm.matches||!active||document.hidden)return;
   if(scrollY-sceneTop>sceneHeight*1.16)return;
   const limit=lightData?1:6;
   const id=[0,3,1,4,2,5].slice(0,limit).find(k=>!pending.has(k));
   if(id==null)return;
   pending.add(id);pendingHi=true;
   requestArt(compactArt.chair[id],'low',img=>{
     banks[id]=img;pendingHi=false;
     if(img&&targetIndex>=0)repaint();
     afterPaint(highDetail);
   });
 }
 function sharpen(i){
   if(i===97||!ready||!active||lightData||mode!=='flip'||targetIndex!==i||document.hidden||details.has(i))return;
   if(scrollY-sceneTop>sceneHeight*1.04)return;
   details.set(i,null);
   requestArt(revision(src(i)),'low',img=>{
     if(img)details.set(i,img);else details.delete(i);
     if(details.size>3){
       const first=details.keys().next().value;
       details.get(first)?.close?.();details.delete(first);
     }
     if(img&&targetIndex===i)repaint();
   });
 }
 let swivel=null,still=true;
 function paintTile(i,img,sx,sy,tile,key){
   if(!img||!img.width||sourceKey===key)return;
   if(tile===432&&!swivel){
     const layer=document.createElement('canvas');layer.width=layer.height=432;
     layer.id='swivel';layer.setAttribute('aria-hidden','true');layer.style.opacity='0';
     const small=layer.getContext('2d');
     if(small){swivel=small;seat.append(layer)}
   }
   const small=tile===432&&swivel;
   if(small){
     small.clearRect(0,0,432,432);
     small.drawImage(img,sx*384,sy*432,384,432,24,0,384,432);
   }else{
     ctx.clearRect(0,0,side,side);
     if(tile===432){
       const n=side*384/432;
       ctx.drawImage(img,sx*384,sy*432,384,432,(side-n)*.5,0,n,side);
     }else ctx.drawImage(img,0,0,side,side);
   }
   if(still!==!small){
     still=!small;turn.style.opacity=still?'1':'0';
     if(swivel)swivel.canvas.style.opacity=still?'0':'1';
   }
   frame=i;sourceKey=key;seat.dataset.frame=i;
 }
 function flat(){
   if(mode==='flip')return;
   mode='flip';
   seat.dataset.renderer='frames';
   turn.style.opacity='';
   if(three){three.style.opacity='0';three.remove()}
   if(gpu){gpu.dispose();gpu=null}
   sourceKey='';lastFull=-1;
   highDetail();repaint();
 }
 // A single outstanding draw, plus the latest requested angle. Never queue a
 // train of stale turns behind a busy GPU. A missing worker is not fatal:
 // use the inline renderer, or the pre-rendered bank if a context was lost.
 function threaded(layer){
   if(!canDecode||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||
      typeof layer.transferControlToOffscreen!=='function')return false;
   let worker=null,dead=false,started=false,busy=false,pending=null,timer=0;
   const stop=()=>{
     if(dead)return;
     dead=true;clearTimeout(timer);pending=null;
     worker?.terminate();layer.remove();
   };
   const fail=(reason)=>{
     if(dead)return;
     stop();
     if(mode==='flip')return;
     if(started||reason==='lost'||reason==='timeout'){flat();return}
     startGraphics(false);
   };
   const guard=()=>{
     if(dead)return;
     if(document.hidden){timer=setTimeout(guard,6000);return}
     fail('timeout');
   };
   const send=d=>{
     if(dead)return;
     if(busy){pending=d;return}
     busy=true;
     worker.postMessage(d);
     timer=setTimeout(guard,6000);
   };
   try{
     worker=new Worker('mobile/atelier-draw.js?v=3.6',{name:'strizhman-chair'});
     worker.onerror=e=>{e.preventDefault();fail('unsupported')};
     worker.onmessageerror=()=>fail('protocol');
     worker.onmessage=({data})=>{
       if(dead)return;
       clearTimeout(timer);
       if(data.type==='fail'){fail(data.reason);return}
       if(data.type==='loaded'){
         if(started||mode==='flip')return stop();
         started=true;three=layer;layer.dataset.thread='worker';
         gpu={thread:true,dispose:stop,draw:(angle,force)=>send({angle,force,i:targetIndex})};
         mode='live';recover=true;repaint();return;
       }
       if(data.type!=='paint'||!started||!busy)return fail('protocol');
       busy=false;
       if(seat.dataset.renderer!=='gpu'){
         seat.dataset.renderer='gpu';layer.style.opacity='1';turn.style.opacity='0';
       }
       if(frame!==data.i){frame=data.i;seat.dataset.frame=data.i}
       if(pending){
         const next=pending;pending=null;
         if(active&&!document.hidden)send(next);else recover=true;
       }
     };
     const surface=layer.transferControlToOffscreen();
     on(layer,'webglcontextlost',()=>fail('lost'),{once:true});
     seat.append(layer);
     worker.postMessage({surface},[surface]);
     timer=setTimeout(guard,15000);
     return true;
   }catch{stop();return false}
 }
 async function startGraphics(allowThread=true){
   if(!window.WebGLRenderingContext||!window.fetch)return flat();
   const layer=document.createElement('canvas');
   layer.id='tailored';layer.setAttribute('aria-hidden','true');
   // A single, stable drawing buffer throughout the gesture. Resizing a
   // framebuffer while Safari animates its toolbar would restart the renderer.
   layer.width=layer.height=side;layer.style.opacity='0';
   if(allowThread&&threaded(layer))return;
   let gl=null,light=null;
   try{
     gl=layer.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,
          preserveDrawingBuffer:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
     if(!gl)return flat();
     const meshURL=typeof DecompressionStream==='function'?'mobile/atelier.bin':'mobile/atelier-flat.bin';
     const geometry=fetch(meshURL,{credentials:'same-origin',priority:'high'}).then(resp=>{
        if(!resp.ok)throw Error('Mesh');return resp.arrayBuffer()
     }).then(atelier.unpack);
     const material=new Promise((ok,no)=>loadImage('mobile/leather.webp','high',img=>{
       if(img){light=img;ok(img)}else no(Error('Texture'))
     }));
     const [packed,texture]=await Promise.all([geometry,material]);
     if(document.hidden)await new Promise(ok=>{
       const next=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',next);ok()}};
       document.addEventListener('visibilitychange',next);
     });
     if(mode==='flip')return;
     const inst=await atelier.make(layer,packed,texture);
     inst.draw(-11*Math.PI/54,true);
     if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR){inst.dispose();return flat()}
     gpu=inst;three=layer;seat.append(layer);
     on(layer,'webglcontextlost',flat,{once:true});
     mode='live';recover=true;repaint();
   }catch{flat()}
 }
 function beginMobile(){
   if(firstSent)return;
   firstSent=true;mode='loading';
   bounce();backdrop();
   loadImage(compactArt.idle,'high',im=>{
     if(im){standby=im;repaint()}
     else loadImage(revision(src(97)),'high',replacement=>{standby=replacement;repaint()});
   });
   // The starter still is already queued. Start compilation before the razor
   // opens, with the original chair still visible during GPU start-up.
   requestAnimationFrame(()=>afterPaint(()=>{
     if(!rm.matches)startGraphics();else {mode='unknown';firstSent=false}
   }));
 }
 function point(n,direction=-1){
   const i=loop(Math.round(n),108);
   if(!pocket){
     if(i===targetIndex)return;
     targetIndex=i;
     const hit=fetchFrame(i);if(hit.complete)draw(i,hit);
     for(let j=1;j<=4;j++)fetchFrame(i+j*direction);
     return;
   }
   beginMobile();
   targetIndex=i;
   if(gpu&&mode==='live'){
     // In a race between loading the photo and preparing the worker, keep the
     // high-density pose painted until the worker confirms its first draw.
     if(gpu.thread&&seat.dataset.renderer!=='gpu'&&standby)paintTile(97,standby,0,0,0,'idle');
     try{
       const angle=n*Math.PI/54;
       if(recover||!Number.isFinite(gpuAngle)||Math.abs(gpuAngle-angle)>.00015){
         gpu.draw(angle,recover);gpuAngle=angle;
         if(recover&&!gpu.thread){
           three.style.opacity='1';turn.style.opacity='0';
           seat.dataset.renderer='gpu';
         }
         recover=false;
       }
       if(!gpu.thread&&frame!==i){frame=i;seat.dataset.frame=i}
       return;
     }catch{flat()}
   }
   if(mode==='flip'&&lastFull!==i&&ready){
     clearTimeout(restTimer);lastFull=i;
     // Confirm an idle pose over two paints. A delayed main thread should not
     // start extra still downloads while a flick is already in progress.
     if(i!==97&&!lightData)restTimer=setTimeout(()=>{
       if(i!==targetIndex||document.hidden)return;
       requestAnimationFrame(()=>requestAnimationFrame(()=>sharpen(i)));
     },140);
   }
   if(i===97&&standby){paintTile(97,standby,0,0,0,'idle');return}
   if(details.get(i)){paintTile(i,details.get(i),0,0,0,'hd'+i);return}
   // The first bank covers all directions. Remaining banks interleave its poses.
   const index=loop(i-97,108);
   for(const off of [0,-1,1,-2,2,-3,3]){
     const sample=loop(index+off,108),pack=sample%6,cell=Math.floor(sample/6);
     if(!banks[pack])continue;
     paintTile(loop(sample+97,108),banks[pack],cell%6,Math.floor(cell/6),432,'bank'+sample);
     return;
   }
   if(standby)paintTile(97,standby,0,0,0,'idle');
 }
 on(window,'pageshow',()=>{recover=true;repaint()});
 on(document,'visibilitychange',()=>{if(!document.hidden){recover=true;repaint();if(mode==='flip')afterPaint(highDetail)}});
 // The photo stays in its native aspect ratio. Shade the room and cut the cone
 // once per viewport, instead of re-rasterising two CSS masks on every scroll.
 let roomImage=null,roomLayer=null,requestedRoom=false,roomKey='';
 function backdrop(){
   if(!pocket||!active||!firstSent||!w||!h)return;
   if(!mobile.matches){box.classList.remove('printed');return}
   if(!roomImage){
     if(!requestedRoom){
       requestedRoom=true;
       loadImage('mobile/space-0.webp','auto',img=>{if(img){roomImage=img;afterPaint(backdrop)}});
     }
     return;
   }
   const key=w+'x'+h;
   if(roomLayer&&roomKey===key){box.classList.add('printed');return}
   try{
     const room=roomLayer||document.createElement('canvas'),s=Math.min(1.65,1110/Math.max(w,h));
     const W=room.width=Math.round(w*s),H=room.height=Math.round(h*s);
     room.className='exposure';const g=room.getContext('2d',{alpha:false});
     if(!g)throw Error('Backdrop');
     const shade=(a,v)=>{for(const [x,col] of v)a.addColorStop(x,col);g.fillStyle=a};
     const ratio=Math.max(W/roomImage.naturalWidth,H/roomImage.naturalHeight);
     const iw=roomImage.naturalWidth*ratio,ih=roomImage.naturalHeight*ratio;
     g.drawImage(roomImage,(W-iw)*.5,(H-ih)*.5,iw,ih);
     shade(g.createLinearGradient(0,0,0,H),[[0,'#0b0908'],[.32,'#0b0908e8'],[.56,'#0d0b09bf'],[.85,'#0b0908fd']]);
     g.fillRect(0,0,W,H);
     g.save();g.translate(.5*W,.52*H);g.scale(.29*W,.42*H);
     shade(g.createRadialGradient(0,0,0,0,0,1),[[0,'#ffda914a'],[1,'#ffda9100']]);g.fillRect(-1,-1,2,2);
     g.restore();
     shade(g.createLinearGradient(0,0,0,H),[[.08,'#fff1ce00'],[.29,'#f1ce9310'],[.42,'#edc48229'],[.54,'#f2d89b14'],[.675,'#f8eabd08'],[.80,'#fff5cd00']]);
     g.beginPath();g.moveTo(W*.46,0);g.lineTo(W*.54,0);g.lineTo(W*.98,H*.8);g.lineTo(W*.02,H*.8);g.closePath();g.fill();
     if(!roomLayer){
       room.style.opacity=ready?'1':shaft.style.opacity||'0';
       box.insertBefore(room,box.firstChild);roomLayer=room;
     }
     roomKey=key;box.classList.add('printed');repaint();
   }catch{box.classList.remove('printed')}
 }
 // The ellipse travels with the chair. Its pixels and dimensions never
 // depend on the angle or the height of Safari's expanding address bar.
 function bounce(){
   if(!pocket||floor.querySelector('canvas'))return;
   const pad=document.createElement('canvas');pad.width=576;pad.height=96;
   const g=pad.getContext('2d');if(!g)return;
   function ellipse(w,h,y,stops){
     g.save();g.translate(288,y);g.scale(w*.7071068,h*.7071068);
     const a=g.createRadialGradient(0,0,0,0,0,1);
     for(const [x,col] of stops)a.addColorStop(x,col);
     g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
   }
   ellipse(576,96,48,[[0,'#ffdeadbb'],[.23,'#ffd5956b'],[.48,'#ebae5638'],[.71,'#ebae5600']]);
   ellipse(208.55,49.66,56.94,[[.18,'#060504'],[.35,'#050302d9'],[.69,'#05030200']]);
   floor.append(pad);floor.classList.add('printed');
 }
 function measure(){
   const nextW=view.clientWidth,nextH=view.clientHeight;
   if(nextW===w&&nextH===h)return;
   w=nextW;h=nextH;
   const portrait=mobile.matches;
   size=portrait?Math.min(w*.90,h*.472):Math.min(w*.44,h*.65,795);
   cx=portrait?w*.5:w*.698;cy=portrait?h*.548:h*.504;
   if(pocket){
     baseSize=Math.ceil(Math.max(size,Math.min(w*.88,h*.749)));
     seat.style.width=seat.style.height=floor.style.width=floor.style.height=baseSize+'px';
     if(firstSent)backdrop();
   }
   if(ready&&dust.style.display==='none')return;
   const density=pocket ? .82 : Math.min(1.35,devicePixelRatio||1,1550/w);
   dust.width=Math.round(w*density);dust.height=Math.round(h*density);air.setTransform(density,0,0,density,0,0);
 }
 function pose(x,y,s){
   const move='translate3d('+(x-.5*s)+'px,'+(y-.5*s)+'px,0) scale(';
   seat.style.transform=move+(s/baseSize)+')';floor.style.transform=move+(s/baseSize)+')';
 }
 const razor=$('#razor'),blade=$('#steel-arm');
 let seed=873;const rng=()=>((seed=seed*16807%2147483647)/2147483647);
 const particles=Array.from({length:pocket?218:1250},()=>[rng(),rng(),rng(),rng()]);
 let lastDust=-1;
 function swirl(t){
   if(pocket&&t-lastDust<.035)return;lastDust=t;
   air.clearRect(0,0,w,h);
   if(t>1.68)return;
   const exit=smooth(range(t,.72,1.67));
   for(const [a,b,k,p] of particles){
     const x=((a+t*(.15+.28*k))%1*1.6-.3)*w,y=b*h;
     const ang=-.4+.84*Math.sin(y*.009+x*.004-2*t)+.43*Math.sin(x*.009+y*.017)+p*.32;
     const len=(5+51*k*k)*(1+exit*3),u=Math.cos(ang)*len,v=Math.sin(ang)*len;
     air.strokeStyle=p>.7?'#ffc478':'#fff8e4';air.lineWidth=.57+p*1.14;
     air.globalAlpha=(1-exit)*(.12+.73*k*k)*(.67+.32*Math.sin(a*50+t*8));
     air.beginPath();air.moveTo(x,y);air.quadraticCurveTo(x+.54*u,y+.33*v,x+u,y+v);
     if(k>.36){air.moveTo(x+2,y+2);air.quadraticCurveTo(x+.44*u,y+.31*v+3,x+u*.88,y+v*.93+3)}
     air.stroke();
   }
 }
 const ramp=(t,a,b)=>smooth(range(t,a,b));
 const mobile=matchMedia('(max-aspect-ratio:9/10),(max-width:740px) and (orientation:portrait)');
 const label=$('#overline'),oldText=[label,...types,$('#line2')].map(e=>e.textContent);
 const cue=document.createElement('button');
 cue.type='button';cue.id='rateCue';cue.setAttribute('aria-label','Перейти к услугам и ценам');
 cue.innerHTML='К ценам <i><svg viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.45" fill="none" aria-hidden="true"><path d="M8 1v13m-5-5 5 5 5-5"/></svg></i>';
 const serviceSection=$('#services'),shaft=$('.shaft'),glow=$('.envelope'),strip=$('.hero-strip');
 // Intro time stops after the reveal. Every later pose comes only from native scroll.
 let last=-1,ready=false,finished=false;
 const flare=document.createElement('span');
 flare.className='sun-wash';flare.setAttribute('aria-hidden','true');view.append(flare);
 function jump(){
   serviceSection.scrollIntoView({block:'start',behavior:rm.matches?'instant':'smooth'});
   serviceSection.setAttribute('tabindex','-1');serviceSection.focus({preventScroll:true});
 }
 on(cue,'click',jump);
 function paint(t,p){
   const open=ramp(t,.08,1.08),split=ramp(t,1.15,1.94),lit=ramp(t,1.32,2.34),appear=ramp(t,1.15,2.48);
   const clear=ramp(p,.015,.32),spin=ramp(p,0,.98),light=ramp(p,.68,1.05);
   const x=mix(cx,w/2,clear),y=mix(cy,(.546+.43*Math.max(0,p-.59))*h,clear);
   const s=mix(size,Math.min(w*.88,h*.749),clear);
   if(p<=1.05){
     if(!finished){
     if(t<1.7)swirl(t);else if(dust.style.display!=='none'){
       dust.style.display='none';dust.width=dust.height=1;
     }
     blade.style.transform='rotate('+mix(-63,0,open)+'deg)';
     razor.style.transform='translate3d('+(16*split)+'%,'+(-20*split)+'%,0) scale('+(1-.46*split)+') rotate('+(-30*(1-open)+36*split)+'deg)';
     razor.style.opacity=(1-split)*(.6+.4*open);
     if(ready){finished=true;razor.style.visibility='hidden'}
     }
     if(appear>0||p>0){
       if(!pocket||firstSent){
         if(!pocket)point(26-37*appear+106*spin,p===last||p<last?-1:1);
         else {
           if(appear<.035&&(gpu||banks[0]))stampRotation=true;
           point(-11+106*spin+(stampRotation?37*(1-appear):0));
         }
       }
     }
     if(!ready&&(gpu||banks[0])&&appear===0)stampRotation=true;
     if(pocket&&!pendingHi&&pending.size<6&&firstSent&&p<=1.04&&last>1.04)afterPaint(highDetail);
     pose(x,y,s*(.63+.37*appear));
     seat.style.opacity=appear*(1-light);
     if(!pocket)seat.style.filter='brightness('+(.41+.71*lit)+') drop-shadow(0 1px 5px #ffe5ad40)';
     floor.style.opacity=lit*(1-light);
     if(roomLayer&&mobile.matches){
       roomLayer.style.opacity=lit;
       if(box.classList.contains('exposed')!==(lit===1))box.classList.toggle('exposed',lit===1);
     }else{
       shaft.style.opacity=glow.style.opacity=lit;
       shaft.style.transform=glow.style.transform='translateX('+(x-w/2)+'px)';
     }
   }else{floor.style.opacity=seat.style.opacity='0'}
   box.style.opacity=1-light;
   copy.style.opacity=1-clear;copy.style.visibility=clear>=1?'hidden':'';
   copy.style.transform='translate3d(0,'+(-52*clear)+'px,0)';
   if(copy.inert!==(clear>=1))copy.inert=clear>=1;
   flare.style.opacity=.35*ramp(p,.70,.91)*(1-ramp(p,.91,1.09));
   last=p;
 }
 function tick(stamp,y,resize){
   if(!active)return;
   if(resize){measure();last=-1}
   if(!h)return;
   const p=Math.min(1.051,Math.max(0,(y-sceneTop)/h));
   if(p>.008&&!ready){ready=true;view.classList.remove('rise36');for(const a of motion)a.complete?.()}
   const t=ready?2.54:Math.max(0,(stamp-t0)/(pocket?740:1000));
   if(t>=2.54)ready=true;
   if(p<=1.05&&pocket&&!firstSent&&(!directOpen||performance.now()-t0>200||location.hash==='#home'||!location.hash)){
     beginMobile();paintAgain=true;
   }
   if(last!==p||!ready||(!finished&&p<=1.05)||paintAgain){
     paintAgain=false;paint(t,p);
     if(ready)view.classList.add('lit');
   }
   if(!ready||(directOpen&&pocket&&!firstSent&&p<=1.05))queue();
 }
 seatStep=tick;
 function end(){
   if(!active)return;
   active=false;clearTimeout(restTimer);lastFull=-1;gen++;sourceKey="";refresh();last=targetIndex=frame=-1;
   home.classList.remove('scrolling');view.hidden=true;copy.inert=false;
   copy.style.transform=copy.style.visibility=copy.style.opacity='';
   home.insertBefore(copy,view);cue.remove();frames.clear();
   [label,...types,$('#line2')].forEach((el,i)=>el.textContent=oldText[i]);
   motion.forEach(a=>a.cancel());motion=[];
 }
 function start(){
   if(active||rm.matches||document.hidden)return;
   active=true;ready=directOpen;recover=true;stampRotation=false;
   home.classList.add('scrolling');view.hidden=false;
   view.append(copy);label.textContent='Мужская парикмахерская';
   types[0].textContent='Стрижман';types[1].textContent='Казань';$('#line2').textContent='';
   strip.insertBefore(cue,strip.lastElementChild);
   finished=false;razor.style.visibility='';
   dust.style.display='';lastDust=-1;w=h=0;last=-1;
   view.classList.remove('lit');t0=performance.now();
   if(!ready&&pocket)view.classList.add('rise36');
   else view.classList.remove('rise36');
   if(!pocket&&!ready&&window.ShutterMotion?.animate){
     try{for(const [i,el] of [$('.intro',copy),types[0],types[1],$('.primary-actions',copy),$('.stamp',copy),strip].entries()){
       motion.push(ShutterMotion.animate(el,{opacity:[0,1],translate:['0 18px','0 0px']},{duration:pocket ? .43 : .74,delay:(pocket?[0,.03,.13,.12,.32,.17]:[.07,.15,.4,1.31,1.65,1.78])[i],ease:[.2,.72,.28,1]}));
     }}catch{}
   }
   if(pocket&&!directOpen)beginMobile();
   if(pocket&&mode==='flip')afterPaint(highDetail);refresh();
 }
 if(window.top===window.self||location.protocol==='file:'){
   on(document,'visibilitychange',()=>{if(!document.hidden){start();if(pocket&&mode==='flip')afterPaint(highDetail);refresh()}});
   const preference=()=>rm.matches?end():start();
   if(rm.addEventListener)on(rm,'change',preference);else rm.addListener(preference);
   start();
 }
})();

const services=all('[data-service]'),views=all('.s-photos img');
let service=0;
const servicePrice=i=>$('#selected-title').dataset.cost=$('b',services[i]).textContent;
servicePrice(0);
const selectService=n=>{
  if(n===service)return;
  service=n;buttons(services,n);servicePrice(n);
  views.forEach((im,j)=>im.classList.toggle('active',j===n));
  $('#selected-title').textContent=$('span',services[n]).textContent;
  if(!pocket)fade($('#selected-title'));
};
/* Стоимость и фотография берутся из той же строки, что и инструмент. */
const toolTrack=(()=>{
 const list=$('.services'),paint=document.createElement('canvas'),pen=paint.getContext('2d');
 if(!pen)return selectService;
 const sheetFiles=['tools/clipper.webp','tools/razor.webp','tools/brush.webp','tools/fold.webp','tools/bloom.webp'];
 const kind=[0,1,0,2,2],base=[4,60,4,3,44],tilt=[19,10,-18,-15,18];
 paint.id='priceTool';paint.width=paint.height=pocket?192:256;paint.setAttribute('aria-hidden','true');
 const sheets=[],waiting=new Set(),tile=paint.width;
 let starts=null,loading=0,begun=false,wasVisible=false;
 if(pocket)requestArt(compactArt.still,'high',im=>{starts=im;queue()});
 function request(id,priority='low'){
   if(waiting.has(id)||(!compactArt.tools[id]&&pocket))return;
   waiting.add(id);loading++;
   requestArt(pocket?compactArt.tools[id]:sheetFiles[id],priority,im=>{
     loading--;sheets[id]=im;queue();
     if(!im&&pocket)requestArt(sheetFiles[id],'low',fallback=>{sheets[id]=fallback;queue()});
     if(!rm.matches)afterPaint(next);
   });
 }
 function next(){
   if(!begun||rm.matches||document.hidden)return;
   const order=directOpen?[3,4,2,0]:[0,3,4,2];
   for(const id of order){
     if(loading>=2)break;
     if(!waiting.has(id))request(id,id===3&&directOpen?'high':'low');
   }
 }
 function loadTools(){
   begun=true;
   if(!pocket&&rm.matches){request(kind[service]);return}
   next();
 }
 if(!directOpen||location.hash==='#services'){
    if(!pocket||directOpen)loadTools();else setTimeout(loadTools,220);
 }
 on(document,'visibilitychange',()=>{if(!document.hidden&&begun)next()});
 list.append(paint);list.classList.add('tooled');
 let prevTime=0,from=0,to=0,pos=0,when=0,manual=false,previous=null,lastScroll=0;
 function choose(i){
   if(i!==service)selectService(i);
 }
 function manualPick(i){
   manual=true;from=pos;to=i;when=performance.now();
   choose(i);queue();
 }
 function draw(now,scroll,geo){
   if(previous===null)previous=scroll;
   if(scroll!==previous){previous=scroll;lastScroll=now;manual=false}
   const {live,H,width,lane,centers,focus}=geo;
   const edge=geo.edge-scroll;
   if(edge>H*.77||geo.bottom-scroll < -150){
     if(wasVisible){paint.style.visibility='hidden';wasVisible=false}
     return;
   }
   if(!wasVisible){paint.style.visibility='visible';wasVisible=true;loadTools()}
   const boxTop=geo.top-scroll,y=focus-boxTop;
   let i=0;
   while(i<centers.length-2&&centers[i+1]<y)i++;
   const raw=i+(y-centers[i])/(centers[i+1]-centers[i]);
   const progress=Math.max(0,Math.min(4,raw));
   const dt=now-prevTime;prevTime=now;
   const elapsed=Math.max(0,Math.min(1,(now-when)/430));
   if(rm.matches){pos=service}
   else if(manual){
     pos=from+(to-from)*(1-(1-elapsed)**3);
     if(elapsed<1)queue();
   }else{
     const delta=progress-pos;
     if(pocket||Math.abs(delta)<.002||dt<0)pos=progress;
     else{pos+=delta*(1-Math.exp(-Math.min(68,dt)/40));queue()}
     const n=Math.round(pos);
     choose(n);
   }
   const index=manual?to:service;
   const unit=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x);
   const arriving=live&&!manual?ease(unit((edge/H-.105)/.525)):0;
   const k=Math.min(3,Math.max(0,Math.floor(pos)));
   const top=centers[k]+(pos-k)*(centers[k+1]-centers[k]);
   // A continuous path through physical poses. Row boundaries share a mesh.
   const t=pos-k,u=ease(t),lean=tilt[k]+(tilt[k+1]-tilt[k])*u+Math.sin(Math.PI*t)*[5,-5,9,-7][k];
   const rest=rm.matches||manual?0:unit(raw-4)*32;
   let id=k<2?3:k===2?4:2;
   let sample=k===3?3+t*41+rest:63*(k===1?1-t:t);
   if(arriving>0||rm.matches){
     id=kind[index];sample=base[index]-72*arriving;
   }
   if(!sheets[id]&&!pocket)request(id,'high');
   const flat=!sheets[id];
   const im=flat?starts:sheets[id],frame=flat?kind[index]:loop(Math.floor(sample),64);
   const fraction=flat?0:Math.round((sample-Math.floor(sample))*32)/32;
   let dx=0,dy=0;
   if(arriving>0){
     const mobile=width<=740;
     const waypoint=width*(mobile?.805:.495);
     const mid=waypoint+(width*.5-waypoint)*ease(unit((arriving-.56)/.44));
     const arc=mobile&&width>H ? .62 : .46;
     dx=(mid-lane)*ease(unit(arriving/arc));
     const topY=Math.max(110,edge*.58);
     dy=(topY-(boxTop+top))*ease(unit(arriving/.82));
   }
   const scale=(1.14+.055*Math.sin(t*Math.PI)**2)*(1-.32*ease(unit(arriving/.23))+.09*arriving);
   paint.style.opacity=String(live?unit((.695-edge/H)/.13):1);
   paint.style.transform='translate3d('+dx+'px,'+(top+dy)+'px,0) translateY(-50%) rotate('+(lean-49*arriving)+'deg) scale('+scale+')';
   if(!im)return;
   const name=['clipper','razor','brush'][kind[index]];
   if(paint.dataset.tool!==name)paint.dataset.tool=name;
   const code=(flat?'s':id)+'-'+frame+'-'+fraction;
   if(paint.dataset.pose===code)return;
   const px=flat?192:im.width/8;
   function stamp(f,alpha){
     pen.globalAlpha=alpha;
     pen.drawImage(im,(f%8)*px,(f>>3)*px,px,px,0,0,tile,tile);
   }
   pen.clearRect(0,0,tile,tile);
   stamp(frame,1-fraction);
   if(fraction>0){
     pen.globalCompositeOperation='lighter';stamp((frame+1)%64,fraction);
     pen.globalCompositeOperation='source-over';
   }
   pen.globalAlpha=1;
   paint.dataset.pose=code;
 }
 priceStep=draw;
 if(rm.addEventListener)on(rm,'change',()=>{if(begun)loadTools();refresh()});
 services.forEach((b,i)=>on(b,'pointermove',e=>{
   if(hover.matches&&e.pointerType==='mouse'&&(e.movementX||e.movementY)&&performance.now()-lastScroll>120&&i!==service)manualPick(i);
 }));
 refresh();return manualPick;
})();
bind('service',toolTrack);

services.forEach((b,i)=>{

  on(b,'focus',()=>toolTrack(i));
  on(b,'keydown',e=>{
    const delta={ArrowDown:1,ArrowUp:-1,Home:-i,End:services.length-1-i}[e.key];
    if(delta==null)return;
    e.preventDefault();services[loop(i+delta,services.length)].focus();
  });
});
const profiles=all('.member');
let member=0,eligible=profiles;
const seniorSet=profiles.filter(b=>$('.role',b).textContent.trim()==='Старший мастер');
const supervisor=$('#seniors');
supervisor.hidden=!seniorSet.length;
const profile=(i,trigger)=>{
  if(trigger)eligible=trigger===supervisor?seniorSet:profiles;
  member=profiles.indexOf(eligible[loop(i,eligible.length)]);
  $('#senior-note').hidden=eligible!==seniorSet;
  const ref=profiles[member],name=$('b',ref).textContent,info=ref.dataset;
  $('#profileName').textContent=name;
  $('#profileRole').textContent=$('.role',ref).textContent;
  $('#profileTitle').textContent=info.title;$('#profileDesc').textContent=info.text;
  $('#profileExp').textContent='Стаж — '+info.exp;
  $('#profilePic').src='assets/bio-'+member+'.webp';$('#profilePic').alt=name;
  if(!bio.open)open(bio,trigger);
  else{fade($('#profilePic'));fade($('#profileDesc'))}
};
const stepBio=n=>profile(eligible.indexOf(profiles[member])+n);
bind('member',profile);bind('bio',stepBio);cycling(bio,stepBio);
on(supervisor,'click',()=>profile(0,supervisor));
const team=$('.team-grid'),teamNo=$('#team-number');
const positions=()=>[...new Set(profiles.map(b=>Math.min(team.scrollWidth-team.clientWidth,b.offsetLeft-profiles[0].offsetLeft)))];
function teamAt(){
  const r=team.getBoundingClientRect();
  const shown=profiles.map((el,i)=>{
    const card=el.getBoundingClientRect();
    return card.left>=r.left-1&&card.right<=r.right+1?String(i+1).padStart(2,'0'):'';
  }).filter(Boolean);
  if(shown.length){
    const value=(shown.length>1?shown[0]+'–'+shown[shown.length-1]:shown[0])+' / 05';
    if(value!==teamNo.value)teamNo.value=value;
  }
}
bind('team',dir=>{
  const steps=positions();
  const closest=steps.reduce((a,b)=>Math.abs(a-team.scrollLeft)<Math.abs(b-team.scrollLeft)?a:b);
  team.scrollTo({left:steps[loop(steps.indexOf(closest)+dir,steps.length)],behavior:rm.matches?'instant':'smooth'});
});
let teamFrame=0;
on(team,'scroll',()=>{if(!teamFrame)teamFrame=requestAnimationFrame(()=>{teamFrame=0;teamAt()})},{passive:true});

const spaces=all('[data-space]'),looks=all('[data-look-open]'),room=$('#room-img');
looks.forEach((b,i)=>b.setAttribute('aria-label','Увеличить фото '+(i+1)+' из '+looks.length+' — '+$('img',b).alt));
let space=0,pool=looks,idx=0;
function showSpace(n){
  space=loop(n,spaces.length);buttons(spaces,space);
  const a=spaces[space];room.removeAttribute('srcset');room.src=$('img',a).src;
  room.alt=a.getAttribute('aria-label');
  $('#room-desc').textContent=room.alt;fade(room);
}
bind('space',showSpace);bind('room',n=>showSpace(space+n));cycling($('.room'),n=>showSpace(space+n));
const showPhoto=(set,n,trigger)=>{
  pool=set;idx=loop(n,set.length);
  const small=$('img',pool[idx]), big=$('#fullpic');
  big.src=small.src;big.alt=small.alt||pool[idx].getAttribute('aria-label');
  $('#pictitle').textContent=(idx+1)+' / '+set.length+' · '+big.alt;
  if(!viewer.open)open(viewer,trigger);
  else fade(big);
};
on($('#enlargeRoom'),'click',e=>showPhoto(spaces,space,e.currentTarget));
bind('look-open',(i,trigger)=>showPhoto(looks,i,trigger));
bind('full',n=>showPhoto(pool,idx+n));cycling(viewer,n=>showPhoto(pool,idx+n));
const film=$('#film'),progress=$('#travel'),readout=$('#shotno');
const leftOf=b=>b.offsetLeft-looks[0].offsetLeft;
let slide=0;
function measure(){
  const viewport=film.clientWidth-parseFloat(getComputedStyle(film).paddingLeft)*2;
  const step=Math.max(1,leftOf(looks[1])),vis=Math.max(1,Math.floor(viewport/step+.12));
  slide=Math.min(looks.length-1,Math.round(film.scrollLeft/step));
  const pct=100*vis/looks.length;
  const track=film.scrollLeft/Math.max(1,film.scrollWidth-film.clientWidth);
  if(progress.style.width!==pct+'%')progress.style.width=pct+'%';
  progress.style.transform='translateX('+(100*(looks.length-vis)/vis*track)+'%)';
  const nextLabel=(slide+1)+(vis>1?'–'+Math.min(looks.length,slide+vis):'')+' / '+looks.length;
  if(readout.textContent!==nextLabel)readout.textContent=nextLabel;
}
bind('look',n=>{
  const max=film.scrollWidth-film.clientWidth;
  const target=n>0&&film.scrollLeft>=max-2?0:n<0&&film.scrollLeft<=2?max:leftOf(looks[loop(slide+n,looks.length)]);
  film.scrollTo({left:target,behavior:rm.matches?'instant':'smooth'});
});
let galleryFrame=0;
on(film,'scroll',()=>{if(!galleryFrame)galleryFrame=requestAnimationFrame(()=>{galleryFrame=0;measure()})},{passive:true});requestAnimationFrame(()=>afterPaint(warming.length?warmNext:measureLists));
const quotes=all('#rotator figure');
let review=0;
function showQuote(n){
  review=loop(review+n,quotes.length);
  quotes.forEach((f,i)=>f.hidden=i!==review);
  fade(quotes[review]);
}
bind('quote',showQuote);cycling($('.quote-pane'),showQuote);
/* Схема работает локально. При увеличении остаёмся на том же месте. */
const route=$('#route-dialog'),pan=$('#route-pan'),chart=$('img',pan),scale=$('#route-scale');
let zoom=1,drag=null;
const zoomTo=value=>{
  const midX=(pan.scrollLeft+pan.clientWidth/2)/chart.offsetWidth;
  const midY=(pan.scrollTop+pan.clientHeight/2)/chart.offsetHeight;
  zoom=Math.max(1,Math.min(4,value));chart.style.width=zoom*100+'%';
  pan.scrollLeft=chart.offsetWidth*midX-pan.clientWidth/2;
  pan.scrollTop=chart.offsetHeight*midY-pan.clientHeight/2;
  scale.value=Math.round(100*zoom)+'%';
  $('[data-zoom="-1"]').disabled=zoom===1;$('[data-zoom="1"]').disabled=zoom===4;
  pan.classList.toggle('zoomed',zoom>1);
};
on($('#zoom-map'),'click',e=>{
  open(route,e.currentTarget);zoomTo(1);pan.scrollLeft=0;pan.scrollTop=0;
});
bind('zoom',n=>zoomTo(zoom+n*.5));
on(pan,'pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0||zoom===1)return;
  pan.setPointerCapture(e.pointerId);
  drag={x:e.clientX+pan.scrollLeft,y:e.clientY+pan.scrollTop};
});
on(pan,'pointermove',e=>{if(drag){pan.scrollLeft=drag.x-e.clientX;pan.scrollTop=drag.y-e.clientY}});
on(pan,'lostpointercapture',()=>drag=null);
let copyTimer;
on($('#copy-address'),'click',async()=>{
  const text='Казань, проспект Победы, 30/1', status=$('#copy-status');
  try{
    await navigator.clipboard.writeText(text);
    status.textContent='Адрес скопирован';
  }catch{
    status.textContent=text;
    const sel=getSelection(),range=document.createRange();range.selectNodeContents(status);
    sel.removeAllRanges();sel.addRange(range);
  }
  clearTimeout(copyTimer);copyTimer=setTimeout(()=>status.textContent='',5500);
});

{
/* Модель включается в зоне видимости. На сенсорных экранах только по запросу. */
const mount=$('#clipper'),start=$('#startModel'),hint=$('#model-hint');
let loading=false,manually=false,api;
const rawFile=location.protocol==='file:' && !!document.currentScript?.hasAttribute('data-studio-main');
const offline=()=>{
  start.hidden=true;
  hint.textContent=rawFile?'Откройте strizhman.html или сайт через HTTP':'Машинка «Стрижман» · статичный вид';
};
on(mount,'clipperready',()=>{
  start.hidden=true;
  hint.textContent=hover.matches?'Вращайте мышью или стрелками клавиатуры':'Проведите в сторону, чтобы повернуть';
  if(manually&&document.activeElement===document.body)$('canvas',mount)?.focus({preventScroll:true});
});
on(mount,'clipperfailed',offline);
async function activate(manual){
  if(loading)return;
  loading=true;manually=manual;
  if(location.protocol==='file:'){offline();return}
  start.disabled=true;$('span',start).textContent='Загружаем 3D…';
  try{
    const module=await import('./model/clipper.js');
    api=module.mountClipper(mount);
  }catch{offline()}
}
on(start,'click',()=>activate(true));
if(window!==window.top && location.href==='about:srcdoc'){
  start.hidden=true;
  hint.textContent='Для вращения откройте новый сайт';
}else if('IntersectionObserver' in window&&hover.matches&&!rm.matches&&!navigator.connection?.saveData&&(navigator.deviceMemory??8)>2&&innerWidth>840){
  const detect=new IntersectionObserver(entries=>{
    if(entries.some(en=>en.isIntersecting)){detect.disconnect();activate(false)}
  });
  detect.observe(mount);
}
on(window,'pagehide',event=>{if(!event.persisted)api?.destroy()});
}
})();
