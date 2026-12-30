'use strict';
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
// Dedicated WebGL renderer. Neither user input nor page content is passed in.
// Draws only when the page presents a new angle. No background animation.
(()=>{
 let scene=null,dead=false;
 function fail(reason){
   if(dead)return;dead=true;
   postMessage({type:'fail',reason});
   try{scene?.dispose()}catch{}
 }
 async function start(surface){
   if(typeof createImageBitmap!=='function'||typeof surface?.getContext!=='function')return fail('unsupported');
   const gl=surface.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:false,
       preserveDrawingBuffer:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
   if(!gl)return fail('unsupported');
   surface.addEventListener('webglcontextlost',()=>fail('lost'),{once:true});
   const resource=async(name)=>{
     const response=await fetch(new URL(name,self.location.href),{credentials:'same-origin',priority:'high'});
     if(!response.ok)throw Error('Asset');
     return response;
   };
   const compressed=typeof DecompressionStream==='function';
   const geometry=resource(compressed?'atelier.bin':'atelier-flat.bin').then(r=>r.arrayBuffer()).then(atelier.unpack);
   const texture=resource('leather.webp').then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}));
   const [mesh,light]=await Promise.all([geometry,texture]);
   if(dead){light.close?.();return}
   try{scene=await atelier.make(surface,mesh,light)}finally{light.close?.()}
   if(!dead)postMessage({type:'loaded'});
 }
 let first=true;
 self.onmessage=e=>{
   const d=e.data;
   if(dead)return;
   if(d.surface){start(d.surface).catch(()=>fail('init'));return}
   if(!scene||!Number.isFinite(d.angle))return;
   try{
     scene.draw(d.angle,!!d.force);
     const gl=scene.gl;
     if(first&&gl.getError()!==gl.NO_ERROR)return fail('draw');
     first=false;gl.flush();
     if(gl.isContextLost())return fail('lost');
     postMessage({type:'paint',i:d.i});
   }catch{fail('draw')}
 };
})();
