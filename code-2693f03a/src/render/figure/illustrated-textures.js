import * as T from '../../../vendor/three.module.js';
function canvasTexture(canvas){const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;}
export function facePaint(config,closed=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d'),girl=config.gender==='girl',iris='#'+config.eyes.toString(16).padStart(6,'0');
 c.lineCap='round';c.lineJoin='round';
 for(const [x,side]of [[133,-1],[379,1]]){
  c.save();c.translate(x,206);c.rotate(side*.035);c.scale(1.04,girl?1.30:1.19);
  if(closed){c.strokeStyle='#63412f';c.lineWidth=5;c.beginPath();c.moveTo(-57,4);c.quadraticCurveTo(0,24,57,-1);c.stroke();}
  else{
   c.beginPath();c.moveTo(-62,1);c.bezierCurveTo(-32,-31,34,-33,62,-5);c.bezierCurveTo(34,28,-30,30,-62,1);c.closePath();
   c.fillStyle='#fff9e9';c.fill();c.save();c.clip();
   const g=c.createLinearGradient(0,-30,0,33);g.addColorStop(0,'#183b46');g.addColorStop(.38,iris);g.addColorStop(.8,iris);g.addColorStop(1,'#b9e1b2');c.fillStyle=g;c.beginPath();c.ellipse(1,0,28,35,0,0,Math.PI*2);c.fill();
   c.fillStyle='#20373c';c.beginPath();c.ellipse(1,-2,10,26,0,0,Math.PI*2);c.fill();
   c.fillStyle='#fffef5';c.beginPath();c.ellipse(-10,-13,7,10,-.3,0,Math.PI*2);c.fill();c.beginPath();c.ellipse(14,15,3,4,0,0,Math.PI*2);c.fill();c.restore();
   c.strokeStyle='#5b3d2c';c.lineWidth=girl?6:5;c.beginPath();c.moveTo(-62,1);c.bezierCurveTo(-32,-32,34,-35,63,-5);c.stroke();
   c.lineWidth=2.4;c.strokeStyle='#b28157';c.beginPath();c.moveTo(-47,16);c.quadraticCurveTo(0,29,44,14);c.stroke();
   if(girl){c.strokeStyle='#5b3d2c';c.lineWidth=3;const xx=side*59;c.beginPath();c.moveTo(xx,-3);c.lineTo(xx+side*14,-13);c.moveTo(xx-side*8,-10);c.lineTo(xx+side*3,-20);c.stroke();}
  }
  c.strokeStyle='#987040';c.lineWidth=4;c.beginPath();c.moveTo(-42,-49);c.quadraticCurveTo(1,girl?-62:-55,43,-48);c.stroke();c.restore();
  const blush=c.createRadialGradient(x+side*10,309,2,x+side*10,309,48);blush.addColorStop(0,'#dd8a7350');blush.addColorStop(1,'#dd8a7300');c.fillStyle=blush;c.fillRect(x-60,270,120,90);
 }
 c.strokeStyle='#bd80643a';c.lineWidth=2;c.beginPath();c.moveTo(256,276);c.quadraticCurveTo(248,293,259,293);c.stroke();
 c.strokeStyle='#a66451';c.lineWidth=3;
 if(config.id==='faye'){c.fillStyle='#884c46';c.beginPath();c.moveTo(211,373);c.quadraticCurveTo(257,391,301,370);c.quadraticCurveTo(258,437,211,373);c.fill();c.fillStyle='#f5c1ab';c.beginPath();c.ellipse(257,408,20,7,0,0,Math.PI*2);c.fill();}
 else if(config.id==='aerin'){c.fillStyle='#ad7054';c.beginPath();c.moveTo(216,382);c.quadraticCurveTo(257,395,296,378);c.quadraticCurveTo(258,418,216,382);c.fill();c.fillStyle='#fff0d3';c.beginPath();c.moveTo(224,384);c.quadraticCurveTo(256,394,289,382);c.lineTo(282,392);c.quadraticCurveTo(255,400,230,392);c.fill();}
 else{c.beginPath();c.moveTo(224,385);c.quadraticCurveTo(257,407,291,381);c.stroke();c.strokeStyle='#e9ad8f70';c.lineWidth=2;c.beginPath();c.moveTo(244,406);c.quadraticCurveTo(258,410,273,403);c.stroke();}
 return canvasTexture(canvas);
}
function leaf(c,x,y,angle,scale=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-18,-7,-18,-24,0,-36);c.bezierCurveTo(17,-21,16,-7,0,0);c.stroke();c.beginPath();c.moveTo(0,0);c.lineTo(0,-29);c.stroke();c.restore();
}
function branch(c,x,y,angle,scale=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);c.beginPath();c.moveTo(0,80);c.bezierCurveTo(-17,34,15,-29,0,-86);c.stroke();
 for(let i=0;i<5;i++){const yy=55-i*29;leaf(c,(i%2?1:-1)*5,yy,(i%2?1:-1)*.65,.7);}c.restore();
}
export function fabricPaint(id,color,kind='cape'){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=kind==='cape'?1024:512;const c=canvas.getContext('2d');c.scale(canvas.width/512,canvas.height/512);
 c.fillStyle='#'+color.toString(16).padStart(6,'0');c.fillRect(0,0,512,512);
 const shade=c.createLinearGradient(0,0,512,0);shade.addColorStop(0,'#162b2322');shade.addColorStop(.2,'#fff9dd07');shade.addColorStop(.5,'#fff9dd13');shade.addColorStop(.8,'#fff9dd07');shade.addColorStop(1,'#172d2922');c.fillStyle=shade;c.fillRect(0,0,512,512);
 c.strokeStyle='#fff3ce10';c.lineWidth=.5;for(let i=3;i<512;i+=7){c.beginPath();c.moveTo(i,0);c.lineTo(i,512);c.stroke();}
 c.lineCap='round';c.lineJoin='round';c.strokeStyle=kind==='cape'&&id==='lyra'?'#578f7e':'#d7b774';c.lineWidth=2;
 if(kind==='cape'){
  c.strokeRect(15,9,482,488);c.strokeRect(23,15,466,475);
  c.setLineDash([3,5]);c.lineWidth=.75;c.strokeRect(30,23,452,459);c.setLineDash([]);
  c.lineWidth=1.8;for(const x of [58,454])for(let y=85;y<475;y+=104)branch(c,x,y,x<256?-.12:.12,.5);
  for(let x=92;x<440;x+=68){c.save();c.translate(x,462);c.rotate(Math.PI/4);c.strokeRect(-9,-9,18,18);c.restore();leaf(c,x,457,0,.45);}
  c.lineWidth=1.5;branch(c,256,258,-.15,1.25);branch(c,218,285,-.67,.65);branch(c,295,263,.68,.65);
  c.beginPath();c.moveTo(122,374);c.bezierCurveTo(195,415,324,417,397,374);c.stroke();
 }else{
  c.strokeStyle='#c4a169';c.lineWidth=1.4;
  for(const x of [189,323]){c.beginPath();c.moveTo(x,8);c.lineTo(x,480);c.stroke();}
  for(let y=65;y<455;y+=78){branch(c,199,y,.1,.28);branch(c,313,y,-.1,.28);}
  c.lineWidth=2;c.strokeRect(12,474,488,17);for(let x=30;x<505;x+=39){c.save();c.translate(x,480);c.rotate(Math.PI/4);c.strokeRect(-6,-6,12,12);c.restore();}
 }
 return canvasTexture(canvas);
}
