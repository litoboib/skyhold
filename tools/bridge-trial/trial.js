
const L=require('/home/user/skyhold/tests/lib'),{SCENES}=require('/home/user/skyhold/tests/scenes');
const SP={
 south:{x:0,z:37.5,b:90,l:2.65,r:2.35,under:2.4,kind:'bridge',at:[0,40.4]},
 forge:{x:-33.1,z:-9.6,b:90,l:2.05,r:2.45,under:2.4,kind:'bridge',at:[-33.1,-6.7]},
 church:{x:15.0,z:-16.65,b:132,l:2.23,r:2.53,under:2.4,kind:'arch',at:[13.6,-14.6]},
 apoth:{x:27.3,z:5.6,b:90,l:3.18,r:2.06,under:2.4,kind:'bridge',at:[26.4,8.4]},
 north:{x:-.6,z:-37.2,b:90,l:2.77,r:2.88,under:2.4,kind:'bridge',at:[-.6,-34.2]}};
const MODEL='b',CUT=.33,TALL=3.3,DEEP=2.6,OVER=.3;
const setup=()=>{};
const build=async([s,how,MODEL,CUT,TALL,DEEP,OVER])=>{const g=heightAt(s.x,s.z),len=s.l+s.r+.3,mid=(s.r-s.l)/2,a=s.b*Math.PI/180,ax=[Math.sin(a),-Math.cos(a)];let mesh;
 if(how==='grey'){const parts=[],D=s.kind==='arch'?1.2:2.2,add=q=>parts.push(q.index?q.toNonIndexed():q);
  if(s.kind==='bridge'){add(new THREE.BoxGeometry(len,1.5,D).translate(0,s.under+.75,0));
   const roof=new THREE.CylinderGeometry(1,1,len,3).rotateZ(Math.PI/2).rotateX(-Math.PI/2);roof.computeBoundingBox();const b=roof.boundingBox;roof.translate(0,-b.min.y,0).scale(1,.95/(b.max.y-b.min.y),(D+.5)/(b.max.z-b.min.z)).translate(0,s.under+1.5,0);add(roof);}
  else{add(new THREE.BoxGeometry(len,.9,D).translate(0,s.under+.6,0));add(new THREE.BoxGeometry(len,.25,D+.2).translate(0,s.under+1.15,0));
   for(const e of [-1,1]){add(new THREE.BoxGeometry(.55,s.under+.2,D).translate(e*(len/2-.275),(s.under+.2)/2,0));add(new THREE.BoxGeometry(.6,.6,D-.05).rotateZ(Math.PI/4).translate(e*(len/2-.6),s.under+.1,0));}}
  for(const p of parts)for(const n of Object.keys(p.attributes))if(n!=='position'&&n!=='normal')p.deleteAttribute(n);
  mesh=new THREE.Mesh(THREE.mergeGeometries(parts),new THREE.MeshLambertMaterial({color:0x9fa6ad}));mesh.castShadow=mesh.receiveShadow=true;

 }else{
  const loader=new THREE.GLTFLoader();loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  const G=await loader.loadAsync('assets/packs/town-house-'+MODEL+'.glb');G.scene.updateMatrixWorld(true);let src;G.scene.traverse(o=>{if(o.isMesh)src=o});
  const P=src.geometry.attributes.position,U=src.geometry.attributes.uv,I=src.geometry.index,V=[];const v=new THREE.Vector3();
  for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(src.matrixWorld);V.push([v.x,v.y,v.z,U.getX(i),U.getY(i)])}
  const lo=Math.min(...V.map(q=>q[1])),hi=Math.max(...V.map(q=>q[1])),X=Math.max(...V.map(q=>Math.abs(q[0]))),Z=Math.max(...V.map(q=>Math.abs(q[2])));
  const cut=lo+(hi-lo)*CUT,pos=[],uv=[];
  for(let i=0;i<I.count;i+=3){const t=[0,1,2].map(k=>V[I.getX(i+k)]),poly=[];for(let k=0;k<3;k++){const p=t[k],q=t[(k+1)%3];if(p[1]>=cut)poly.push(p);if((p[1]>=cut)!==(q[1]>=cut)){const f=(cut-p[1])/(q[1]-p[1]);poly.push(p.map((c,j)=>c+(q[j]-c)*f))}}
   for(let k=1;k+1<poly.length;k++)for(const p of [poly[0],poly[k],poly[k+1]]){pos.push(p[0]*(len+OVER)/2/X,(p[1]-cut)*TALL/(hi-cut)+s.under,p[2]*DEEP/2/Z);uv.push(p[3],p[4])}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:src.material.map}));mesh.castShadow=mesh.receiveShadow=true;
  const cap=new THREE.Mesh(new THREE.BoxGeometry(len,.12,DEEP*.8).translate(0,s.under,0),new THREE.MeshLambertMaterial({color:0x33261c}));mesh.add(cap);window.__tris=pos.length/9;

 }
 const m=mesh;m.rotation.y=Math.PI/2-a;m.position.set(s.x+ax[0]*mid,g,s.z+ax[1]*mid);SQ.scene.add(m);m.updateMatrixWorld();
 const box=new THREE.Box3().setFromObject(m);box.min.y=g+s.under;const mats=[m.material,...m.children.map(c=>c.material)];const ob={box,mats,hidden:false,root:m};obstacles.push(ob);(window.__obs||=[]).push(ob);return window.__tris};
(async()=>{const job=process.argv[2];
 const page=await L.open({seed:'perf',calm:true,scale:job==='cost'?1:2,viewport:{width:844,height:390},init:()=>{const P=WebGL2RenderingContext.prototype;const G=window.__gl={calls:0,tris:0,stub:false};for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=P[n];P[n]=function(...a){G.calls++;if(!G.stub)return f.apply(this,a)}}}});
 await SCENES['town in 3D'](page);await L.inStreets(page);
 const args=(s,h)=>[s,h,MODEL,CUT,TALL,DEEP,OVER];
 if(job==='cost'){const run=()=>page.evaluate(sp=>{SET.gfx='medium';gfxApply();__gl.stub=true;const o={};for(const d of [1.62,2.5]){lens.distance=d;for(const [k,s] of Object.entries(sp)){let c=0,t=0,a=0;for(let x=-6;x<=6;x+=2)for(let z=-8;z<=8;z+=2){if(blocked(s.x+x,s.z+z))continue;sqStand(s.x+x,s.z+z);sqFrame(.2);const i=T3.ren.info.render;__gl.calls=0;sqFrame(.2);c=Math.max(c,i.calls);t=Math.max(t,i.triangles);a=Math.max(a,__gl.calls)}o[k+' '+d]=[c,t,a]}}__gl.stub=false;return o},SP);
  const before=await run();let tr;for(const s of Object.values(SP))tr=await page.evaluate(build,args(s,'cut'));const after=await run();
  console.log('piece triangles',tr);for(const k in before)console.log(k,'before',before[k].join('/'),'after',after[k].join('/'));
 }else for(const k of process.argv.slice(3)){const s=SP[k];
  await page.addStyleTag({content:'body *{visibility:hidden}canvas{visibility:visible!important}'});
  for(const how of ['grey','cut']){await page.evaluate(()=>{for(const o of window.__obs||[]){SQ.scene.remove(o.root);obstacles.splice(obstacles.indexOf(o),1)}window.__obs=[]});await page.evaluate(build,args(s,how));
   for(const [nm,p,d] of [['far',s.at,2.5],['behind',[s.x,s.z-2],1.62]]){await page.evaluate(([p,d])=>{SET.gfx='high';gfxApply();lens.distance=d;sqStand(...p);SQ.yaw=2.6;for(let i=0;i<4;i++)sqFrame(.2)},[p,d]);await page.waitForTimeout(400);
   const r=await page.evaluate(()=>{const r=SQ.host.getBoundingClientRect();return{x:r.x+120,y:r.y,width:r.width-240,height:320}});
   await page.screenshot({path:`${__dirname}/shots/${how}-${k}-${nm}.png`,clip:r})}}}
 console.log(page.errors);await page.done();await L.closeBrowser()})().catch(e=>{console.error(e);process.exit(1)});
