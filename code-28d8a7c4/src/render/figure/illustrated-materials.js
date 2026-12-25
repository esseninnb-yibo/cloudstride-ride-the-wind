import * as T from '../../../vendor/three.module.js';
const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);white.colorSpace=T.SRGBColorSpace;white.needsUpdate=true;
const shared=new Set(),palette=new Map();
export const illustratedVertexShader=[
 'attribute vec3 aTint;',
 'varying vec2 vUv;varying vec3 vTint;varying vec3 vNormal;varying vec3 vView;',
 'void main(){vUv=uv;vTint=aTint;vNormal=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.0);vView=-p.xyz;gl_Position=projectionMatrix*p;}'
].join('\n');
export const illustratedFragmentShader=[
 'uniform vec3 uColor;uniform sampler2D uMap;uniform sampler2D uClosed;uniform float uBlink;uniform float uFace;',
 'varying vec2 vUv;varying vec3 vTint;varying vec3 vNormal;varying vec3 vView;',
 'void main(){vec4 paint=texture2D(uMap,vUv);if(uFace>0.5){paint=mix(paint,texture2D(uClosed,vUv),uBlink);}if(paint.a<0.015)discard;',
 'vec3 base=uColor*vTint*paint.rgb;vec3 n=normalize(vNormal);float halfLight=dot(n,normalize(vec3(-0.45,0.7,0.65)))*0.5+0.5;',
 'float shade=mix(0.68,0.94,smoothstep(0.40,0.54,halfLight))+0.06*smoothstep(0.85,1.0,halfLight);',
 'float rim=pow(1.0-max(0.0,dot(n,normalize(vView))),3.0);vec3 color=base*mix(vec3(0.91,0.88,0.90),vec3(1.0),shade)*shade+base*rim*0.045;',
 'if(uFace>0.5)color=base;gl_FragColor=vec4(color,paint.a);',
 '#include <colorspace_fragment>',
 '}'
].join('\n');
function make(color,map=white,closed=map,face=false){
 const m=new T.ShaderMaterial({uniforms:{uColor:{value:new T.Color(color)},uMap:{value:map},uClosed:{value:closed},uBlink:{value:0},uFace:{value:face?1:0}},vertexShader:illustratedVertexShader,fragmentShader:illustratedFragmentShader,side:face?T.FrontSide:T.DoubleSide,transparent:face,depthWrite:!face,toneMapped:false});
 m.userData={illustrated:true,ink:!face};return m;
}
export function colorMaterial(color,ink=true){const key=color+':'+ink;if(!palette.has(key)){const m=make(color);m.userData.shared=true;m.userData.ink=ink;palette.set(key,m);shared.add(m);}return palette.get(key);}
export function paintedMaterial(map,{face=false,closed=map,ink=true}={}){const m=make(0xffffff,map,closed,face);m.userData.ink=ink&&!face;return m;}
const ink=new T.ShaderMaterial({uniforms:{uWidth:{value:.0014},uInk:{value:new T.Color(0x594a38)}},vertexShader:'uniform float uWidth;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*uWidth,1.0);}',fragmentShader:'uniform vec3 uInk;void main(){gl_FragColor=vec4(uInk,1.0);\n#include <colorspace_fragment>\n}',side:T.BackSide,depthWrite:false,toneMapped:false});shared.add(ink);
export function attributes(g){
 const count=g.attributes.position.count;
 if(!g.attributes.normal)g.computeVertexNormals();
 if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(count*2),2));
 if(!g.attributes.aTint)g.setAttribute('aTint',new T.Float32BufferAttribute(new Float32Array(count*3).fill(1),3));
 return g;
}
export function part(parent,g,color,x=0,y=0,z=0){const m=new T.Mesh(attributes(g),typeof color==='number'?colorMaterial(color):color);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
export function oval(parent,color,x,y,z,rx,ry,rz,segments=18){
 const sphere=new T.SphereGeometry(1,segments,14).scale(rx,ry,rz);
 // A parametric SphereGeometry serializes its original radius, not baked scaling.
 const geometry=new T.BufferGeometry().copy(sphere);sphere.dispose();
 return part(parent,geometry,color,x,y,z);
}
export function curve(parent,color,points,r=.005,segments=12){return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),segments,r,5,false),color);}
export function rings(parent,rows,color,segments=24){
 const p=[],uv=[],idx=[];
 rows.forEach(([y,rx,rz],j)=>{for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2;p.push(Math.sin(a)*rx,y,Math.cos(a)*rz);uv.push(i/segments,j/(rows.length-1));}});
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;idx.push(a,a+1,b,a+1,b+1,b);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return part(parent,g,color);
}
export function ribbon(parent,color,points,width=.04,depth=.004){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),p=[],idx=[];
 for(let j=0;j<=16;j++){const t=j/16,at=path.getPoint(t),tan=path.getTangent(t),side=new T.Vector3().crossVectors(tan,new T.Vector3(0,0,1)).normalize();if(side.lengthSq()<.1)side.set(1,0,0);const normal=new T.Vector3().crossVectors(tan,side).normalize();
  for(let k=0;k<=6;k++){const a=k/6*Math.PI*2,v=at.clone().addScaledVector(side,Math.cos(a)*width*.5).addScaledVector(normal,Math.sin(a)*depth);p.push(v.x,v.y,v.z);}}
 for(let j=0;j<16;j++)for(let k=0;k<6;k++){const a=j*7+k;idx.push(a,a+1,a+7,a+1,a+8,a+7);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return part(parent,g,color);
}
export function hairBlade(parent,points,width,colors){
 const path=new T.CubicBezierCurve3(...points.map(p=>new T.Vector3(...p))),p=[],tint=[],uv=[],idx=[];
 const mid=new T.Color(colors[0]),dark=new T.Color(colors[1]),light=new T.Color(colors[2]);
 for(let j=0;j<=12;j++){const t=j/12,at=path.getPoint(t),tan=path.getTangent(t),side=new T.Vector3().crossVectors(tan,new T.Vector3(0,0,1)).normalize();if(side.lengthSq()<.1)side.set(1,0,0);const normal=new T.Vector3().crossVectors(tan,side).normalize(),w=width*(.8+Math.sin(t*Math.PI)*.24)*Math.pow(1-t,.62)+.0002;
  for(let k=0;k<=8;k++){const a=k/8*Math.PI*2,v=at.clone().addScaledVector(side,Math.cos(a)*w).addScaledVector(normal,Math.sin(a)*w*.32);p.push(v.x,v.y,v.z);uv.push(k/8,t);const shine=Math.pow(Math.max(0,Math.sin(a)),3)*Math.sin(t*Math.PI);const c=mid.clone().lerp(dark,Math.max(0,-Math.sin(a))*.55).lerp(light,shine*.62);tint.push(c.r,c.g,c.b);}}
 for(let j=0;j<12;j++)for(let k=0;k<8;k++){const a=j*9+k;idx.push(a,a+1,a+9,a+1,a+10,a+9);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aTint',new T.Float32BufferAttribute(tint,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return part(parent,g,colorMaterial(0xffffff));
}
export function batchStatic(group){
 for(const c of [...group.children])if(c.isGroup)batchStatic(c);
 // Colours move into the vertices, so that everything on one bone is a single drawing.
 const buckets=new Map();for(const c of group.children)if(c.isMesh&&!c.name&&shared.has(c.material)&&c.material!==ink){const key=!!c.material.userData.ink,list=buckets.get(key)||[];list.push(c);buckets.set(key,list);}
 for(const [inked,list]of buckets){if(list.length<2)continue;const arrays={position:[],normal:[],uv:[],aTint:[]};
  for(const m of list){m.updateMatrix();const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()).applyMatrix4(m.matrix);for(const key of Object.keys(arrays)){const a=g.attributes[key].array;if(key==='aTint'){const {r,g:green,b}=m.material.uniforms.uColor.value;for(let i=0;i<a.length;i+=3)arrays.aTint.push(a[i]*r,a[i+1]*green,a[i+2]*b);}else for(const n of a)arrays[key].push(n);}g.dispose();m.geometry.dispose();group.remove(m);}
  const g=new T.BufferGeometry();for(const [key,value]of Object.entries(arrays))g.setAttribute(key,new T.Float32BufferAttribute(value,key==='uv'?2:3));const m=new T.Mesh(g,colorMaterial(0xffffff,inked));m.castShadow=true;group.add(m);
 }
}
export function outline(root){
 const meshes=[];root.traverse(o=>{if(o.isMesh&&o.material.userData.ink)meshes.push(o);});
 for(const m of meshes){const shell=new T.Mesh(m.geometry,ink);shell.name='ink';shell.renderOrder=1;shell.userData.outline=true;m.add(shell);}
}
export function disposeIllustrated(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);if(!shared.has(o.material)){materials.add(o.material);for(const u of Object.values(o.material.uniforms||{}))if(u.value?.isTexture&&u.value!==white)textures.add(u.value);if(o.material.map)textures.add(o.material.map);}});
 geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());
}
