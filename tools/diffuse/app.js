'use strict';
const $ = id => document.getElementById(id);
const PRESETS = [
  {id:'mist',name:'灰蓝薄雾',colors:['#849DAA','#C2C9D3','#E2CDC2'],count:1,contrast:35,brightness:2},
  {id:'garden',name:'绿野微风',colors:['#647D36','#B7D0DF','#DED4B0'],count:2,contrast:68,brightness:0},
  {id:'cobalt',name:'深蓝回声',colors:['#3C50B3','#8AAEC7','#D4BFBD'],count:1,contrast:38,brightness:0},
  {id:'ember',name:'暖橘余晖',colors:['#A2242D','#D97750','#E2C4AD'],count:3,contrast:65,brightness:0},
  {id:'tide',name:'青色潮汐',colors:['#157C85','#86ACB6','#D7DBD5'],count:2,contrast:55,brightness:0},
  {id:'dawn',name:'浅色黎明',colors:['#ADB8D2','#DDB8B2','#E6DCCB'],count:3,contrast:48,brightness:5}
];
const BASE = {preset:'garden',colors:[...PRESETS[1].colors],count:2,seed:42729610,textureSeed:79631,pixelSeed:79631,locked:false,diffusion:74,movement:52,contrast:68,brightness:0,grain:12,grainSize:1,grainDensity:82,pixels:19,pixelSize:2,pixelDensity:62,textureMode:'dither',pixelBlend:'normal',pixelInk:'#808080',pixelDirection:'vertical',pixelLength:8,pixelGaps:7,pixelJoin:1,pixelOrganic:75,pixelSway:45,pixelArcs:5,pixelBandWidth:12,pixelFollow:45,pixelJitter:0,pixelEdgeSoftness:0,flow:22,width:1080,height:1350};
// BASE supplies the historical defaults for fields missing from v1 recipe files.
const ember=PRESETS.find(p=>p.id==='ember');
const DEFAULTS={
  ...BASE,preset:ember.id,colors:[...ember.colors],count:ember.count,contrast:ember.contrast,
  grain:8,pixels:40,pixelDensity:90,textureMode:'streak',pixelDirection:'horizontal',
  pixelLength:12,pixelGaps:22,pixelSway:75,pixelArcs:7,pixelBandWidth:20,
  pixelFollow:55,pixelJitter:15,pixelEdgeSoftness:55,width:800,height:480
};
const SLIDERS = {
  diffusion:{group:'diffuseControls',label:'融合柔和度',min:20,max:100,unit:'%',help:'越高，色彩过渡越宽、越柔和。'},
  movement:{group:'diffuseControls',label:'形态起伏',min:0,max:100,unit:'%',help:'调整色彩形态的不规则程度，保留当前构图种子。'},
  contrast:{group:'diffuseControls',label:'明暗层次',min:0,max:100,unit:'%',help:'调整色彩与明暗的深浅差异。'},
  grain:{group:'grainControls',label:'颗粒强度',min:0,max:60,unit:'%',help:'细微随机颗粒的明暗对比；0 表示关闭。'},
  grainSize:{group:'grainControls',label:'颗粒大小',min:1,max:4,step:.5,unit:' px',help:'以最终输出中的像素计。'},
  pixels:{group:'pixelControls',label:'像素强度',min:0,max:60,unit:'%',help:'微小点阵或方块与底色的对比；0 表示关闭。'},
  pixelSize:{group:'pixelControls',label:'方块大小',min:1,max:10,unit:' px',help:'以最终输出中的像素计。较大的值会形成更明显的方块。'},
  pixelDensity:{group:'pixelControls',label:'像素颗粒密度',min:0,max:100,unit:'%',help:'控制完整像素颗粒的数量。0 隐藏全部像素；100 尽量密排，局部留空仍单独生效。不改变颗粒强度。'},
  pixelLength:{group:'streakControls',label:'最大长度',min:2,max:24,unit:' 倍',help:'长度从 1 到最大倍数变化；基础宽度由方块大小决定。'},
  pixelGaps:{group:'streakControls',label:'局部留空',min:0,max:100,unit:'%',help:'沿像素簇走势减少完整颗粒，保留下来的颗粒强度一致。0 不额外留空；100 移除全部像素，保留底色与细颗粒。'},
  pixelEdgeSoftness:{group:'streakControls',label:'边缘柔和度',min:0,max:100,unit:'%',help:'扩大密集颗粒到稀疏颗粒的过渡范围。0 保留较硬的边界，越高越柔和；颗粒保持完整和同样清晰，不做透明渐淡。'},
  pixelJoin:{group:'streakControls',label:'粘连比例上限',min:0,max:3,unit:'%',help:'按参与边缘连接的颗粒数量计，最多 3%；0 表示全部独立错开。角点接近不计为粘连。'},
  pixelOrganic:{group:'streakControls',label:'柔性起伏',min:0,max:100,unit:'%',help:'越高，附近颗粒的长短变化越连贯，形成柔和、有流动感的纹理；仍保持错位与粘连限制。'},
  pixelSway:{group:'streakControls',label:'流动弯曲',min:0,max:100,unit:'%',help:'控制像素簇沿明暗走势与自然扰动偏转的幅度；0 仍保留随机位置和渐细形状。'},
  pixelArcs:{group:'streakControls',label:'纹理簇数量',min:1,max:14,unit:'',help:'增加随机生长的像素簇，每簇的位置、走向和长度各不相同，不按固定间距排列。'},
  pixelBandWidth:{group:'streakControls',label:'像素簇宽度',min:1,max:32,unit:'',help:'控制像素簇头部的宽度范围，沿走势逐渐收细；不会放大单个颗粒。'},
  pixelFollow:{group:'streakControls',label:'背景关联度',min:0,max:100,unit:'%',help:'从背景实际明暗中借用走势。0 使用独立自然分布；高值更受背景引导，但仍叠加独立扰动。'},
  pixelJitter:{group:'streakControls',label:'排列扰动',min:0,max:100,unit:'%',help:'提高后，邻近几行的长划更容易错开、断成短划。相同纹理种子可复现。'},
  grainDensity:{group:'grainControls',label:'细噪点密度',min:0,max:100,unit:'%',help:'只控制细小随机噪点的覆盖比例；长短像素的疏密使用「像素颗粒密度」。'},
  flow:{group:'pixelControls',label:'流向弯曲',min:0,max:100,unit:'%',help:'仅影响「流向点阵」模式。'},
  brightness:{group:'diffuseControls',label:'整体明度',min:-30,max:30,unit:'',help:'对背景整体提亮或压暗。'}
};
const clone = v => JSON.parse(JSON.stringify(v));
let state = clone(DEFAULTS), showTexture = true, view = 'fit', pending = false, exporting = false, toastTimer;
const STORAGE = 'dpg:diffuse:state';
const blendModes=new Set(Array.from($('pixelBlend').options,o=>o.value));
const colorBlendModes=new Set(['hue','saturation','color','luminosity']);
function validateRecipe(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('参数文件内容无效');
  const s = clone(BASE);
  for (const key of Object.keys(s)) {
    if (!(key in raw)) continue;
    const value = raw[key];
    if (key === 'colors') {
      if (!Array.isArray(value) || value.length < 1 || value.length > 3 || !value.every(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) throw Error('请使用 1–3 个有效的 HEX 颜色');
      s.colors = [...value]; while (s.colors.length < 3) s.colors.push(BASE.colors[s.colors.length]);
    } else if (key === 'preset') { s.preset = PRESETS.some(p => p.id === value) ? value : 'garden';
    } else if (key === 'textureMode') { if (!['dither','scatter','flow','streak'].includes(value)) throw Error('不支持的纹理模式'); s[key] = value;
    } else if (key === 'pixelBlend') { if (!blendModes.has(value)) throw Error('不支持的像素混合模式'); s[key] = value;
    } else if (key === 'pixelInk') { if(typeof value!=='string' || !/^#[0-9a-f]{6}$/i.test(value)) throw Error('纹理颜色无效'); s[key]=value;
    } else if (key === 'pixelDirection') { if (!['vertical','horizontal','mixed'].includes(value)) throw Error('不支持的颗粒方向'); s[key] = value;
    } else if (key === 'locked') { if (typeof value !== 'boolean') throw Error('锁定参数无效'); s[key] = value;
    } else {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw Error('数值参数无效：' + key);
      const limits = SLIDERS[key] || (key === 'count' ? {min:1,max:3} : key === 'width' || key === 'height' ? {min:64,max:4096} : {min:1,max:999999999});
      if (value < limits.min || value > limits.max) throw Error('参数超出范围：' + key);
      if (key !== 'grainSize' && !Number.isInteger(value)) throw Error('参数需要整数：' + key);
      s[key] = value;
    }
  }
  if (raw.colors && raw.colors.length < s.count) throw Error('颜色数量不足');
  if (!('pixelSeed' in raw) && 'textureSeed' in raw) s.pixelSeed=s.textureSeed;
  return s;
}
try { const saved = localStorage.getItem(STORAGE); if (saved) state = validateRecipe(JSON.parse(saved)); } catch (_) {}
function persist() { try {localStorage.setItem(STORAGE,JSON.stringify(state));} catch (_) {} }
function toast(message) { $('toast').textContent=message; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3400); }
function hash(x,y,seed) { let h = Math.imul(x ^ seed,374761393) ^ Math.imul(y,668265263); h = Math.imul(h ^ h >>> 13,1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; }
const smooth = t => t*t*(3-2*t);
function noise(x,y,seed) { const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy); const a=hash(ix,iy,seed),b=hash(ix+1,iy,seed),c=hash(ix,iy+1,seed),d=hash(ix+1,iy+1,seed); return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy; }
function fbm(x,y,seed) { return noise(x,y,seed)*.65+noise(x*2.13+7,y*2.13,seed+91)*.25+noise(x*4.31,y*4.31-9,seed+179)*.1; }
const rgb = hex => [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
function relativeLuminance([r,g,b]) {
  const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  return linear(r)*.2126+linear(g)*.7152+linear(b)*.0722;
}
function colorAtLuminance(hue,saturation,target) {
  const sector=hue/60,mid=1-Math.abs(sector%2-1);
  const channels=[[1,mid,0],[mid,1,0],[0,1,mid],[0,mid,1],[mid,0,1],[1,0,mid]][Math.floor(sector)];
  const atLightness=lightness=>{
    const chroma=(1-Math.abs(2*lightness-1))*saturation;
    return channels.map(channel=>(lightness+chroma*(channel-.5))*255);
  };
  let low=0,high=1;
  for(let i=0;i<20;i++) {
    const lightness=(low+high)/2;
    if(relativeLuminance(atLightness(lightness))<target)low=lightness;
    else high=lightness;
  }
  return '#'+atLightness((low+high)/2).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function randomizePalette() {
  let hue=Math.random()*360;
  const direction=Math.random()<.5?-1:1;
  // Nearby hues retain color as the renderer blends them.
  for(let i=0;i<state.count;i++) {
    const target=relativeLuminance(rgb(state.colors[i]));
    state.colors[i]=colorAtLuminance(hue,.30+Math.random()*.16,target);
    hue=(hue+direction*(24+Math.random()*18)+360)%360;
  }
  clearPresetSelection();renderPalette();schedule();
}
function makeBase(s) {
  const long=210, ratio=s.width/s.height;
  const w=ratio>=1?long:Math.max(16,Math.round(long*ratio));
  const h=ratio>=1?Math.max(16,Math.round(long/ratio)):long;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d'),im=ctx.createImageData(w,h),data=im.data,colors=s.colors.slice(0,s.count).map(rgb);
  const aspectX=Math.sqrt(ratio),aspectY=1/aspectX,warp=s.movement/100*.9,sharp=2.1+(100-s.diffusion)/100*9,con=s.contrast/100;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=x/(w-1),v=y/(h-1),ax=(u-.5)*aspectX,ay=(v-.5)*aspectY;
    const wx=(noise(ax*1.3+4,ay*1.3-1,s.seed+43)-.5)*warp;
    const wy=(noise(ax*1.3-3,ay*1.3+6,s.seed+57)-.5)*warp;
    const px=ax+wx,py=ay+wy;
    const n=fbm(px*1.8+2,py*1.8-3,s.seed);
    let color=[0,0,0];
    if(s.count===1) { const light=(n-.5)*con*.76; color=colors[0].map(c=>light>=0?c+(255-c)*light:c*(1+light)); }
    else {
      const weights=[];let total=0;
      for(let k=0;k<s.count;k++) { const field=fbm(px*1.65+k*7.1+3,py*1.65-k*3.3,s.seed+k*731+101); const weight=Math.exp((field-.5)*sharp*2);weights.push(weight);total+=weight; }
      for(let k=0;k<s.count;k++) for(let ch=0;ch<3;ch++) color[ch]+=colors[k][ch]*weights[k]/total;
      const light=(n-.5)*con*.48;
      color=color.map(c=>light>=0?c+(255-c)*light:c*(1+light));
    }
    const brightness=s.brightness/100;
    const idx=(y*w+x)*4;
    for(let ch=0;ch<3;ch++) data[idx+ch]=brightness>=0?color[ch]+(255-color[ch])*brightness:color[ch]*(1+brightness);
    data[idx+3]=255;
  }
  ctx.putImageData(im,0,0);return c;
}
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function sampleField(field,u,v) {
  const x=clamp(u,0,1)*(field.width-1),y=clamp(v,0,1)*(field.height-1);
  const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,field.width-1),y1=Math.min(y0+1,field.height-1),fx=x-x0,fy=y-y0,a=field.values;
  return (a[y0*field.width+x0]*(1-fx)+a[y0*field.width+x1]*fx)*(1-fy)+(a[y1*field.width+x0]*(1-fx)+a[y1*field.width+x1]*fx)*fy;
}
function makeLuminanceField(base) {
  const {width,height}=base,data=base.getContext('2d').getImageData(0,0,width,height).data;
  const values=new Float32Array(width*height);
  for(let i=0;i<values.length;i++) values[i]=(data[i*4]*.2126+data[i*4+1]*.7152+data[i*4+2]*.0722)/255;
  // Robust local contrast also works with low-saturation, almost flat colors.
  const sorted=Array.from(values).sort((a,b)=>a-b),lo=sorted[Math.floor(sorted.length*.03)],hi=sorted[Math.floor(sorted.length*.97)];
  const range=hi-lo;
  for(let i=0;i<values.length;i++)values[i]=range<.00001?.5:clamp((values[i]-lo)/range,0,1);
  return {width,height,values};
}
function makeTextureStructure(s,base=makeBase(s)) {
  const seed=s.pixelSeed??s.textureSeed,follow=clamp(s.pixelFollow??45,0,100)/100;
  const bend=clamp(s.pixelSway??45,0,100)/100,short=Math.min(s.width,s.height),worldW=s.width/short,worldH=s.height/short;
  const width=Math.max(24,Math.round(180*s.width/Math.max(s.width,s.height))),height=Math.max(24,Math.round(180*s.height/Math.max(s.width,s.height)));
  const luminance=makeLuminanceField(base),flow={width,height,values:new Float32Array(width*height)};
  const envelope={width,height,values:new Float32Array(width*height)};
  const scale=2.2+(s.pixelOrganic??75)/100*.9;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const u=x/(width-1),v=y/(height-1);
    const dx=(noise(u*2.1+4,v*2.1,seed+624)-.5)*(.08+bend*.24);
    const dy=(noise(u*2.1,v*2.1-3,seed+821)-.5)*(.08+bend*.24);
    const independent=fbm((u+dx)*scale*worldW,(v+dy)*scale*worldH,seed+744);
    const light=sampleField(luminance,u+dx,v+dy);
    // Even at 100% follow, keep independent movement instead of tracing a
    // background contour exactly. At 0%, colors cannot affect the geometry.
    const linked=follow*.78,field=independent*(1-linked)+light*linked;
    flow.values[y*width+x]=field;
    envelope.values[y*width+x]=.06+.14*smooth(clamp(field,0,1));
  }
  const count=clamp(s.pixelArcs??5,1,14),strokes=[];
  function direction(x,y,bx,by,stroke) {
    const u=x/worldW,v=y/worldH,eps=.012;
    const gx=(sampleField(flow,u+eps,v)-sampleField(flow,u-eps,v))/(worldW*eps*2);
    const gy=(sampleField(flow,u,v+eps)-sampleField(flow,u,v-eps))/(worldH*eps*2);
    const mag=Math.hypot(gx,gy);
    let tx=mag>.00001?-gy/mag:bx,ty=mag>.00001?gx/mag:by;
    if(tx*bx+ty*by<0){tx=-tx;ty=-ty;}
    const influence=bend*.88;
    const nx=(noise(u*3+stroke,v*3,seed+517)-.5)*bend*.3;
    const ny=(noise(u*3,v*3-stroke,seed+413)-.5)*bend*.3;
    const vx=bx*(1-influence)+tx*influence+nx,vy=by*(1-influence)+ty*influence+ny;
    const length=Math.hypot(vx,vy)||1;return [vx/length,vy/length];
  }
  function stamp(x,y,radius,strength) {
    const cx=x/worldW*(width-1),cy=y/worldH*(height-1),rx=radius/worldW*(width-1),ry=radius/worldH*(height-1);
    for(let py=Math.max(0,Math.floor(cy-ry));py<=Math.min(height-1,Math.ceil(cy+ry));py++)for(let px=Math.max(0,Math.floor(cx-rx));px<=Math.min(width-1,Math.ceil(cx+rx));px++) {
      const distance=Math.hypot((px-cx)/Math.max(rx,.3),(py-cy)/Math.max(ry,.3));
      if(distance>=1)continue;
      const value=smooth(1-distance)*strength,i=py*width+px;
      envelope.values[i]=Math.max(envelope.values[i],value);
    }
  }
  for(let k=0;k<count;k++) {
    // Best-of-random candidates spread the heads without rows or a lattice.
    let headX=0,headY=0,best=-Infinity;
    for(let n=0;n<18;n++) {
      const x=(.07+hash(k,n,seed+1103)*.86)*worldW,y=(.07+hash(k,n,seed+1201)*.86)*worldH;
      let distance=.7;for(const head of strokes)distance=Math.min(distance,Math.hypot(x-head.x,y-head.y));
      const score=distance*(.65+sampleField(flow,x/worldW,y/worldH)*.5)+hash(k,n,seed+1399)*.025;
      if(score>best){best=score;headX=x;headY=y;}
    }
    const angle=s.pixelDirection==='horizontal'?0:s.pixelDirection==='vertical'?Math.PI/2:hash(k,2,seed+1423)*Math.PI*2;
    const drift=angle+(hash(k,3,seed+1523)-.5)*.95;
    const sign=hash(k,5,seed+1601)<.5?-1:1,bx=Math.cos(drift)*sign,by=Math.sin(drift)*sign;
    const length=.28+hash(k,7,seed+1709)*.8;
    const radius=Math.max(1.4/short,(s.pixelBandWidth??12)*s.pixelSize/short*(1.3+hash(k,8,seed+1801)*1.4));
    const steps=Math.ceil(length/.006),stroke={x:headX,y:headY,length,radius,points:[]};
    let x=headX,y=headY,vx=bx,vy=by;
    for(let j=0;j<=steps;j++) {
      const t=j/steps;
      // Each plume starts broad, changes shape locally, then thins to a tail.
      const local=.82+noise(x*7+k,y*7,seed+1907)*.36;
      const r=radius*(.08+.92*Math.pow(1-t,.85))*local;
      stamp(x,y,r,.5+.5*(1-t*.65));
      stroke.points.push({x,y,radius:r});
      const d=direction(x,y,bx,by,k);vx=vx*.65+d[0]*.35;vy=vy*.65+d[1]*.35;
      const norm=Math.hypot(vx,vy)||1;x+=vx/norm*length/steps;y+=vy/norm*length/steps;
      if(x<-.08||x>worldW+.08||y<-.08||y>worldH+.08)break;
    }
    strokes.push(stroke);
  }
  return {flow,envelope,luminance,strokes};
}
function makeGapProfile(structure,s) {
  const {width,height}=structure.flow,short=Math.min(s.width,s.height),worldW=s.width/short,worldH=s.height/short;
  const seed=s.pixelSeed??s.textureSeed,segments=[];
  // Offset channels reuse the exact plume paths and their tapered widths.
  // No separate blob/noise field is used to decide where an empty region is.
  for(let k=0;k<structure.strokes.length;k++) {
    const stroke=structure.strokes[k],points=stroke.points,side=hash(k,11,seed+2111)<.5?-1:1;
    const channel=[];
    for(let j=0;j<points.length;j+=4) {
      const p=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)];
      const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
      channel.push({x:p.x-dy/length*p.radius*.9*side,y:p.y+dx/length*p.radius*.9*side,radius:Math.max(1.5/short,p.radius*.6)});
    }
    for(let j=1;j<channel.length;j++)segments.push({a:channel[j-1],b:channel[j]});
  }
  const values=new Float32Array(width*height),order=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const px=x/(width-1)*worldW,py=y/(height-1)*worldH;let nearest=Infinity;
    for(const {a,b} of segments) {
      const dx=b.x-a.x,dy=b.y-a.y,denom=dx*dx+dy*dy;
      const t=denom>0?clamp(((px-a.x)*dx+(py-a.y)*dy)/denom,0,1):0;
      const radius=a.radius+(b.radius-a.radius)*t;
      const distance=((px-a.x-dx*t)**2+(py-a.y-dy*t)**2)/(radius*radius);
      nearest=Math.min(nearest,distance);
    }
    const index=y*width+x;order.push({index,distance:nearest});
  }
  order.sort((a,b)=>a.distance-b.distance||a.index-b.index);
  for(let rank=0;rank<order.length;rank++)values[order[rank].index]=(rank+.5)/order.length;
  return {width,height,values};
}
const textureGeometryCache=new Map();
function streakDensity(s,structuralDensity) {
  const amount=clamp(s.pixelDensity??62,0,100)/100;
  // Keep existing recipes at the former default (62%) visually stable, while
  // opening both ends: zero particles at 0%, full eligible packing at 100%.
  return amount<=.62?structuralDensity*amount/.62:structuralDensity+(1-structuralDensity)*(amount-.62)/.38;
}
function softenDensityField(field,radius) {
  if(radius<=0)return field;
  const {width,height}=field,tmp={width,height,values:new Float32Array(width*height)},result={width,height,values:new Float32Array(width*height)};
  const dx=radius/Math.max(1,width-1),dy=radius/Math.max(1,height-1);
  // Smooth only the placement-probability field, never the rendered pixels.
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const u=x/(width-1),v=y/(height-1);
    tmp.values[y*width+x]=(sampleField(field,u-dx,v)+field.values[y*width+x]*2+sampleField(field,u+dx,v))/4;
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const u=x/(width-1),v=y/(height-1);
    result.values[y*width+x]=(sampleField(tmp,u,v-dy)+tmp.values[y*width+x]*2+sampleField(tmp,u,v+dy))/4;
  }
  return result;
}
function getTextureGeometry(s,base) {
  const keys=['width','height','colors','count','seed','diffusion','movement','contrast','brightness','textureSeed','pixelSeed','pixelFollow','pixelSway','pixelArcs','pixelOrganic','pixelBandWidth','pixelSize','pixelDirection'];
  const key=JSON.stringify(keys.map(k=>s[k]));
  if(textureGeometryCache.has(key))return textureGeometryCache.get(key);
  const structure=makeTextureStructure(s,base),gapProfile=makeGapProfile(structure,s),value={structure,gapProfile};
  if(textureGeometryCache.size>=3)textureGeometryCache.delete(textureGeometryCache.keys().next().value);
  textureGeometryCache.set(key,value);return value;
}
// Diffuse across the rods. Adjacent scanlines share quantization error, so
// a gradual change in tone becomes staggered runs, staircases and single dots.
function markDitherRuns(mask,tones,cols,rows,horizontal,directions,tileAt) {
  const across=horizontal?rows:cols,along=horizontal?cols:rows;
  const step=horizontal?cols:1,flag=horizontal?2:1;
  let current=new Float32Array(across+2),next=new Float32Array(across+2);
  for(let lane=0;lane<along;lane++) {
    let index=horizontal?lane:lane*cols;
    for(let pos=0;pos<across;pos++,index+=step) {
      const i=pos+1,value=tones[index]+current[i],ink=value>=.5;
      if(ink && (!directions || directions[tileAt(horizontal?lane:pos,horizontal?pos:lane)]===Number(horizontal)))mask[index]=flag;
      const error=value-Number(ink);
      current[i+1]+=error*9/16;
      next[i-1]+=error*3/16;
      next[i]+=error*3/16;
      next[i+1]+=error/16;
    }
    [current,next]=[next,current];
    next.fill(0);
  }
}
function makeStreakField(s,base=makeBase(s)) {
  const cols=Math.ceil(s.width/s.pixelSize),rows=Math.ceil(s.height/s.pixelSize);
  const seed=s.pixelSeed??s.textureSeed,organic=(s.pixelOrganic??75)/100,jitter=clamp(s.pixelJitter??0,0,100)/100;
  const {structure,gapProfile}=getTextureGeometry(s,base);
  const gapAmount=clamp(s.pixelGaps,0,100)/100;
  const edgeSoftness=clamp(s.pixelEdgeSoftness??0,0,100)/100;
  const spread=edgeSoftness*Math.min(18,2+(s.pixelBandWidth??12)*s.pixelSize/Math.min(s.width,s.height)*Math.min(structure.envelope.width,structure.envelope.height));
  const softEnvelope=softenDensityField(structure.envelope,spread);
  const gapFeather=.045+edgeSoftness*.62;
  // Only placement probabilities change; surviving particles keep one global
  // contrast. A small residue retains occasional whole rods in sparse areas.
  const residueRate=.09*(1-gapAmount);
  const tile=Math.max(1,Math.ceil(Math.max(s.width,s.height)/80));
  const gapCols=Math.ceil(s.width/tile),gapRows=Math.ceil(s.height/tile);
  const gapStrength=new Uint8Array(cols*rows),directions=new Uint8Array(gapCols*gapRows);
  const mixed=s.pixelDirection==='mixed';
  if(mixed)for(let y=0;y<gapRows;y++) for(let x=0;x<gapCols;x++) {
    const index=y*gapCols+x;
    directions[index]=noise(x/gapCols*4,y/gapRows*4,seed+516)>.5?1:0;
  }
  let gapArea=0;
  const particles=new Int32Array(cols*rows);
  const tileAt=(x,y)=>Math.floor(y*s.pixelSize/tile)*gapCols+Math.floor(x*s.pixelSize/tile);
  const bandStrength=new Float32Array(cols*rows),densityStrength=edgeSoftness>0?new Float32Array(cols*rows):bandStrength;
  const tones=new Float32Array(cols*rows),mask=new Uint8Array(cols*rows);
  const patchScale=1/(10+2*s.pixelLength);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) {
    const u=x/Math.max(1,cols-1),v=y/Math.max(1,rows-1),index=y*cols+x;
    bandStrength[index]=sampleField(structure.envelope,u,v);
    const flow=sampleField(structure.flow,u,v);
    const patch=noise(x*patchScale,y*patchScale,seed+603);
    const rhythm=clamp((.52*flow+.3*patch+.18*bandStrength[index]-.23)/.34,0,1);
    const variation=(hash(x,y,seed+2411)-.5)*(.14*(1-organic)+.12*jitter);
    tones[index]=clamp(.19+.307*smooth(rhythm)+variation,.08,.499);
    if(edgeSoftness>0)densityStrength[index]=sampleField(softEnvelope,u,v);
    const rank=sampleField(gapProfile,u,v);
    const amount=gapAmount===0?0:gapAmount===1?1:smooth(clamp((gapAmount-rank)/gapFeather+.5,0,1));
    gapStrength[index]=Math.round(amount*255);
    const area=Math.min(s.pixelSize,s.width-x*s.pixelSize)*Math.min(s.pixelSize,s.height-y*s.pixelSize);
    gapArea+=area*gapStrength[index]/255;
  }
  if(s.pixelDirection!=='vertical')markDitherRuns(mask,tones,cols,rows,true,mixed?directions:null,tileAt);
  if(s.pixelDirection!=='horizontal')markDitherRuns(mask,tones,cols,rows,false,mixed?directions:null,tileAt);
  function available(x,y) {
    const i=y*cols+x;
    return particles[i]===0 && (x===0 || particles[i-1]===0) && (x===cols-1 || particles[i+1]===0)
      && (y===0 || particles[i-cols]===0) && (y===rows-1 || particles[i+cols]===0);
  }
  let candidateCount=0,keptCount=0;
  const keepParticle=new Uint8Array(Math.ceil(cols*rows/2)+1);
  function place(x,y) {
    const mark=mask[y*cols+x];
    if(!mark || !available(x,y))return;
    const horizontal=mark===2;
    // Break abnormally long runs at slightly different lengths on each lane.
    const desired=Math.max(2,Math.round(s.pixelLength*(1-.26*hash(x,y,seed+881))));
    let length=1;
    while(length<desired) {
      const nx=x+(horizontal?length:0),ny=y+(horizontal?0:length);
      if(nx>=cols || ny>=rows || mask[ny*cols+nx]!==mark || !available(nx,ny))break;
      length++;
    }
    const id=++candidateCount;let clusterSum=0,gapSum=0;
    for(let j=0;j<length;j++) {
      const i=(y+(horizontal?0:j))*cols+x+(horizontal?j:0);
      particles[i]=id;clusterSum+=densityStrength[i];gapSum+=gapStrength[i]/255;
    }
    const density=streakDensity(s,.74+.26*clusterSum/length),sparse=gapSum/length;
    // At a clearing edge, drop long runs sooner, leaving whole short dashes
    // and dots. Keep the same draw per rod as the clearing slider moves.
    const residue=residueRate/Math.sqrt(length);
    const retention=sparse===0?1:residue+(1-residue)*(1-sparse)**(1+.18*(length-1));
    const probability=density*retention;
    if(hash(id,0,seed+734)<probability){keepParticle[id]=1;keptCount++;}
  }
  // Pack whole rectangles with a one-cell edge guard. Diagonal staggering is
  // allowed; particles cannot accidentally fuse, including at mixed seams.
  const vertical=s.pixelDirection==='vertical',lanes=vertical?cols:rows,along=vertical?rows:cols;
  for(let lane=0;lane<lanes;lane++) {
    for(let position=0;position<along;position++)place(vertical?lane:position,vertical?position:lane);
  }
  // First pack a stable set of intact rods, then remove whole particles.
  // Cleared cells stay empty; later rods cannot refill them or fragment them.
  for(let i=0;i<particles.length;i++)if(particles[i] && !keepParticle[particles[i]])particles[i]=0;
  const isolatedCount=keptCount,maxOriginalId=candidateCount,joined=new Uint8Array(maxOriginalId+1);
  // A join involves two existing rods AND one new connecting square. Budget
  // all three as joined particles, using a conservative original denominator.
  const joinBudget=Math.floor(isolatedCount*clamp(s.pixelJoin??1,0,3)/300);
  let joinCount=0,nextId=maxOriginalId;
  for(let y=0;y<rows && joinCount<joinBudget;y++) for(let x=0;x<cols && joinCount<joinBudget;x++) {
    const i=y*cols+x;
    const sparse=gapStrength[i]/255,probability=streakDensity(s,.74+.26*densityStrength[i])*((1-sparse)+sparse*residueRate);
    if(particles[i] || hash(x,y,seed+997)>=.12*probability) continue;
    let a=0,b=0,invalid=false;
    for(const id of [x>0?particles[i-1]:0,x+1<cols?particles[i+1]:0,y>0?particles[i-cols]:0,y+1<rows?particles[i+cols]:0]) {
      if(!id) continue;
      if(id>maxOriginalId || joined[id]) {invalid=true;break;}
      if(!a) a=id;else if(id!==a && !b) b=id;else if(id!==a && id!==b) {invalid=true;break;}
    }
    if(invalid || !a || !b) continue;
    particles[i]=++nextId;joined[a]=1;joined[b]=1;joinCount++;
  }
  const joinedParticles=joinCount*3,particleCount=keptCount+joinCount;
  return {cols,rows,particles,bandStrength,densityStrength,gapStrength,residueRate,gapArea,
    particleCount,joinedParticles,joinRatio:particleCount?joinedParticles/particleCount:0};
}
function overlayChannel(backdrop,pixelDelta) {
  // Overlay with a grayscale source centered on neutral gray (0.5).
  // pixelDelta is the signed distance from neutral, in 8-bit channel units.
  return backdrop+2*Math.min(backdrop,255-backdrop)*pixelDelta/255;
}
function makeRenderer(s,w,h,textured) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const base=makeBase(s),ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(base,0,0,w,h);
  const im=ctx.getImageData(0,0,w,h),d=im.data,scaleX=s.width/w,scaleY=s.height/h,ts=s.pixelSeed??s.textureSeed,gs=s.textureSeed;
  const streak=textured && s.textureMode==='streak' && s.pixels>0 ? makeStreakField(s,base) : null;
  const mode=s.pixelBlend??'normal',opacity=s.pixels/100;
  const linear=mode==='linear-burn' || mode==='linear-dodge';
  // Canvas implements the separable and non-separable color blend operators.
  // Process the source in strips so a 4K export needs only one small extra layer.
  const nativeBlend=textured && opacity>0 && mode!=='normal' && mode!=='overlay' && !linear;
  const ink=colorBlendModes.has(mode)?rgb(s.pixelInk??'#808080'):[127.5,127.5,127.5];
  let layer,layerCtx,strip;
  if(nativeBlend) {
    layer=document.createElement('canvas');layer.width=w;layer.height=Math.min(h,96);
    layerCtx=layer.getContext('2d');strip=layerCtx.createImageData(w,layer.height);
  }
  function rows(start,end) {
    if(!textured || (s.grain===0 && s.pixels===0)) return;
    for(let top=start;top<end;top+=96) {
      const bottom=Math.min(top+96,end);
      if(nativeBlend)strip.data.fill(0);
      paintStrip(top,bottom);
      if(nativeBlend) {
        ctx.putImageData(im,0,0,0,top,w,bottom-top);
        layerCtx.putImageData(strip,0,0);
        ctx.globalCompositeOperation=mode;ctx.globalAlpha=opacity;
        ctx.drawImage(layer,0,0,w,bottom-top,0,top,w,bottom-top);
        ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      }
    }
  }
  function paintStrip(top,bottom) {
    for(let y=top;y<bottom;y++) {
      const ty=y*scaleY,gy=Math.floor(ty/s.grainSize),py=Math.floor(ty/s.pixelSize);
      const bend=s.textureMode==='flow'?Math.sin(ty/s.height*6.28+ts%17)*s.flow*.12:0;
      for(let x=0;x<w;x++) {
        const tx=x*scaleX,gx=Math.floor(tx/s.grainSize),px=Math.floor(tx/s.pixelSize),idx=(y*w+x)*4;
        let grainDelta=0,pixelDelta=0;
        if(s.grain>0 && hash(gx,gy,gs+911)<s.grainDensity/100) grainDelta=(hash(gx,gy,gs+123)-.5)*s.grain*.85;
        if(s.pixels>0 && (streak || s.pixelDensity>0)) {
          const cell=hash(px,py,ts+734);
          if(streak) {
            const index=py*streak.cols+px;
            // Empty cells leave base+grain untouched. Every surviving rod
            // uses the same contrast; no spatial opacity mask is applied.
            if(streak.particles[index]>0)pixelDelta=-s.pixels*.75;
          } else if(cell<s.pixelDensity/100) {
            if(s.textureMode==='scatter') pixelDelta=(hash(px,py,ts+216)-.5)*s.pixels*.9;
            else {
              const bx=s.textureMode==='flow'?Math.floor((tx+bend)/s.pixelSize):px;
              const by=s.textureMode==='flow'?Math.floor((ty+Math.sin(tx/s.width*5)*s.flow*.08)/s.pixelSize):py;
              const threshold=(BAYER[((by%4+4)%4)*4+((bx%4+4)%4)]+.5)/16;
              const luma=(d[idx]*.2126+d[idx+1]*.7152+d[idx+2]*.0722)/255;
              const pattern=threshold<luma ? -(1-luma) : luma;
              pixelDelta=pattern*s.pixels*.70+(hash(px,py,ts+661)-.5)*s.pixels*.12;
            }
          }
        }
        if(nativeBlend) {
          d[idx]+=grainDelta;d[idx+1]+=grainDelta;d[idx+2]+=grainDelta;
          if(pixelDelta!==0) {
            const offset=idx-top*w*4,shade=pixelDelta/opacity;
            for(let ch=0;ch<3;ch++)strip.data[offset+ch]=ink[ch]+shade;
            strip.data[offset+3]=255;
          }
        } else if(linear && pixelDelta!==0) {
          const source=127.5+pixelDelta/opacity;
          for(let ch=idx;ch<idx+3;ch++) {
            const b=clamp(d[ch]+grainDelta,0,255);
            const result=clamp(b+source-(mode==='linear-burn'?255:0),0,255);
            d[ch]=b+opacity*(result-b);
          }
        } else if(mode==='overlay' && pixelDelta!==0) {
          for(let ch=idx;ch<idx+3;ch++)d[ch]=overlayChannel(clamp(d[ch]+grainDelta,0,255),pixelDelta);
        } else {
          const delta=grainDelta+pixelDelta;
          d[idx]+=delta;d[idx+1]+=delta;d[idx+2]+=delta;
        }
      }
    }
  }
  return {canvas:c,rows,streakStats:streak?{count:streak.particleCount,joined:streak.joinedParticles,ratio:streak.joinRatio}:null,finish(){if(!nativeBlend)ctx.putImageData(im,0,0);return c;}};
}
function fitCanvas() {
  const canvas=$('canvas');
  if(view==='actual') {canvas.style.width=canvas.width+'px';canvas.style.height=canvas.height+'px';return;}
  // 舞台是尺寸容器，自身大小不随画布变化；减去四周各 22px 的留白后等比放入。
  const area=$('canvasArea'),aw=area.clientWidth-44,ah=area.clientHeight-44;
  if(aw<=0 || ah<=0)return;
  const ratio=state.width/state.height;
  let w=aw,h=w/ratio;if(h>ah){h=ah;w=h*ratio;}
  canvas.style.width=Math.max(1,Math.floor(w))+'px';canvas.style.height=Math.max(1,Math.floor(h))+'px';
}
function updateMeta() {
  const c=$('canvas'),scaled=view==='actual' && Math.max(state.width,state.height)>1600;
  $('canvasMeta').textContent=state.width+' × '+state.height+(scaled?' · 预览 '+c.width+' × '+c.height:'');
}
function render() {
  pending=false;
  const w=state.width,h=state.height,scale=Math.min(1,1600/Math.max(w,h));
  const pw=Math.max(1,Math.round(w*scale)),ph=Math.max(1,Math.round(h*scale));
  const r=makeRenderer(state,pw,ph,showTexture);r.rows(0,ph);r.finish();
  const c=$('canvas');c.width=pw;c.height=ph;c.getContext('2d').drawImage(r.canvas,0,0);
  fitCanvas();updateMeta();
  c.dataset.rendered=String(Number(c.dataset.rendered||0)+1);
  $('streakStats').textContent=r.streakStats?'错位排列，实际粘连 '+(r.streakStats.ratio*100).toFixed(2)+'%':'';
  $('pixelSeedValue').textContent='纹理种子 '+state.pixelSeed;
  persist();
}
function schedule() { if(!pending){pending=true;requestAnimationFrame(render);} }
function renderPalette() {
  $('palette').replaceChildren();
  for(let i=0;i<state.count;i++) {
    const wrap=document.createElement('div');wrap.className='color-row';
    const color=document.createElement('input');color.type='color';color.className='swatch';color.value=state.colors[i];color.setAttribute('aria-label','主色 '+(i+1));
    const hex=document.createElement('input');hex.className='text-field hex';hex.value=state.colors[i].toUpperCase();hex.maxLength=7;hex.setAttribute('aria-label','主色 '+(i+1)+' HEX');hex.spellcheck=false;
    color.addEventListener('input',()=>{state.colors[i]=color.value;hex.value=color.value.toUpperCase();clearPresetSelection();schedule();});
    hex.addEventListener('change',()=>{const val=hex.value.startsWith('#')?hex.value:'#'+hex.value;if(/^#[0-9a-f]{6}$/i.test(val)){state.colors[i]=val;color.value=val;hex.value=val.toUpperCase();clearPresetSelection();schedule();}else{hex.value=state.colors[i].toUpperCase();toast('请输入六位 HEX 色值，例如 #849DAA');}});
    wrap.append(color,hex);$('palette').append(wrap);
  }
  document.querySelectorAll('[data-count]').forEach(b=>{const on=+b.dataset.count===state.count;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
  $('paletteHint').textContent=state.count===1?'同一色相中，保留柔和的明暗起伏。':'只使用这 '+state.count+' 个主色，自然融合产生中间色。';
}
function clearPresetSelection() { document.querySelectorAll('.preset').forEach(b=>b.setAttribute('aria-pressed','false')); }
function sync() {
  renderPalette();
  for(const [key,cfg] of Object.entries(SLIDERS)) { $(key).value=state[key];$(key+'Value').textContent=state[key]+cfg.unit; }
  ['width','height','seed','textureMode','pixelBlend','pixelInk','pixelDirection'].forEach(key=>$(key).value=state[key]);
  syncTextureOptions();
  const value=state.width+'x'+state.height;$('sizePreset').value=[...$('sizePreset').options].some(o=>o.value===value)?value:'custom';
  $('seedLock').setAttribute('aria-pressed',String(state.locked));$('seedLock').setAttribute('aria-label',state.locked?'解除构图锁定':'锁定构图');
  $('randomize').textContent=state.locked?'换组纹理':'换个构图';
  document.querySelectorAll('.preset').forEach(b=>{
    const p=PRESETS.find(p=>p.id===b.dataset.preset),expected={...DEFAULTS,...p};
    const matches=p.id===state.preset && state.count===p.count && state.colors.every((c,i)=>c.toLowerCase()===p.colors[i].toLowerCase()) && Object.keys(SLIDERS).every(k=>state[k]===expected[k]) && state.textureMode===expected.textureMode && state.pixelBlend===expected.pixelBlend;
    b.setAttribute('aria-pressed',String(matches));
  });
}
function applyPreset(id) {
  const p=PRESETS.find(p=>p.id===id);if(!p)return;
  const retained={width:state.width,height:state.height,seed:state.seed,textureSeed:state.textureSeed,pixelSeed:state.pixelSeed,locked:state.locked};
  state={...clone(DEFAULTS),...retained,...p,preset:id,colors:[...p.colors]};delete state.id;delete state.name;
  sync();schedule();
}
for(const [key,cfg] of Object.entries(SLIDERS)) {
  const row=document.createElement('div');row.className='row';
  const label=document.createElement('label');label.htmlFor=key;label.title=cfg.help;
  const text=document.createElement('span');text.className='label-text';text.textContent=cfg.label;
  const output=document.createElement('output');output.className='val';output.id=key+'Value';output.htmlFor=key;
  const input=document.createElement('input');input.type='range';input.id=key;input.min=cfg.min;input.max=cfg.max;input.step=cfg.step||1;
  input.addEventListener('input',()=>{state[key]=+input.value;output.textContent=state[key]+cfg.unit;clearPresetSelection();schedule();});
  label.append(text,output);row.append(label,input);$(cfg.group).append(row);
}
for(const p of PRESETS) {
  const b=document.createElement('button');b.type='button';b.className='preset';b.dataset.preset=p.id;b.setAttribute('aria-pressed',String(p.id===state.preset));
  const c=document.createElement('canvas');c.width=180;c.height=96;c.setAttribute('aria-hidden','true');
  const thumbState={...clone(DEFAULTS),...p,width:180,height:96,grain:10,pixelSize:1};
  const r=makeRenderer(thumbState,180,96,true);r.rows(0,96);r.finish();c.getContext('2d').drawImage(r.canvas,0,0);
  const name=document.createElement('span');name.className='name';name.textContent=p.name;
  b.append(c,name);b.addEventListener('click',()=>applyPreset(p.id));$('presetList').append(b);
}
$('colorCount').addEventListener('click',e=>{const b=e.target.closest('[data-count]');if(!b)return;state.count=+b.dataset.count;renderPalette();clearPresetSelection();schedule();});
function syncTextureOptions() {
  $('pixelInkControl').hidden=!colorBlendModes.has(state.pixelBlend);
  const streak=state.textureMode==='streak';
  $('streakOptions').hidden=!streak;
  $('flow').closest('.row').hidden=state.textureMode!=='flow';
  document.querySelector('label[for="pixelSize"] .label-text').textContent=streak?'基础宽度':'方块大小';
}
$('textureMode').addEventListener('change',e=>{state.textureMode=e.target.value;syncTextureOptions();clearPresetSelection();schedule();});
$('randomizePalette').addEventListener('click',randomizePalette);
$('pixelBlend').addEventListener('change',e=>{state.pixelBlend=e.target.value;syncTextureOptions();clearPresetSelection();schedule();});
$('pixelInk').addEventListener('input',e=>{state.pixelInk=e.target.value;clearPresetSelection();schedule();});
$('pixelDirection').addEventListener('change',e=>{state.pixelDirection=e.target.value;clearPresetSelection();schedule();});
$('seed').addEventListener('change',e=>{const n=Number(e.target.value);if(!Number.isInteger(n)||n<1||n>999999999){e.target.value=state.seed;toast('种子需要是 1–999999999 的整数');return;}state.seed=n;schedule();});
$('seedLock').addEventListener('click',()=>{state.locked=!state.locked;sync();persist();toast(state.locked?'已锁定底层构图；随机按钮只更新纹理':'已解除构图锁定');});
function randomSeed(previous) {let value;do{value=1+crypto.getRandomValues(new Uint32Array(1))[0]%999999998;}while(value===previous);return value;}
$('randomize').addEventListener('click',()=>{if(!state.locked)state.seed=randomSeed(state.seed);state.textureSeed=randomSeed(state.textureSeed);state.pixelSeed=randomSeed(state.pixelSeed);$('seed').value=state.seed;schedule();});
$('randomizeTexture').addEventListener('click',()=>{state.pixelSeed=randomSeed(state.pixelSeed);schedule();});
$('restoreDefaults').addEventListener('click',()=>{state=clone(DEFAULTS);showTexture=true;syncTexture();sync();schedule();toast('已恢复全部默认参数');});
$('reset').addEventListener('click',()=>{applyPreset(state.preset);showTexture=true;syncTexture();toast('已恢复当前配色预设，保留尺寸和构图种子');});
function updateSize() {
  const w=Number($('width').value),h=Number($('height').value);
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w>4096||h>4096){$('width').value=state.width;$('height').value=state.height;toast('宽高需为 64–4096 的整数');return;}
  state.width=w;state.height=h;sync();schedule();
}
$('width').addEventListener('change',updateSize);$('height').addEventListener('change',updateSize);
$('sizePreset').addEventListener('change',e=>{if(e.target.value==='custom'){$('width').focus();return;}const [w,h]=e.target.value.split('x').map(Number);state.width=w;state.height=h;sync();schedule();});
$('swapSize').addEventListener('click',()=>{[state.width,state.height]=[state.height,state.width];sync();schedule();});
function setView(v) {
  view=v;$('canvasArea').classList.toggle('actual',v==='actual');
  for(const [id,name] of [['fitView','fit'],['actualView','actual']]) {$(id).classList.toggle('active',v===name);$(id).setAttribute('aria-pressed',String(v===name));}
  fitCanvas();updateMeta();
}
$('fitView').addEventListener('click',()=>setView('fit'));$('actualView').addEventListener('click',()=>setView('actual'));
function syncTexture() {$('textureToggle').setAttribute('aria-checked',String(showTexture));}
$('textureToggle').addEventListener('click',()=>{showTexture=!showTexture;syncTexture();schedule();});
document.querySelectorAll('.collapse-head').forEach(head=>head.addEventListener('click',()=>{const open=head.parentElement.classList.toggle('open');head.setAttribute('aria-expanded',String(open));}));
function download(blob,name) {const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function saveRecipe() {const recipe={type:'diffuse-background',version:1,...clone(state)};download(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'}),'diffuse-'+state.seed+'-parameters.json');toast('参数已保存，可随时导入继续调整');}
$('saveRecipe').addEventListener('click',saveRecipe);
$('importRecipe').addEventListener('click',()=>$('recipeFile').click());
$('recipeFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>100000)throw Error('参数文件过大');const raw=JSON.parse(await f.text());if(raw.type!=='diffuse-background'||raw.version!==1)throw Error('请选择本工具保存的参数文件');const next=validateRecipe(raw);state=next;showTexture=true;sync();syncTexture();schedule();toast('参数已导入');}catch(err){toast('导入失败：'+err.message);}finally{e.target.value='';}});
$('export').addEventListener('click',async()=>{
  if(exporting)return;exporting=true;$('export').disabled=true;
  const s=clone(state),texture=showTexture;
  $('exportStatus').textContent='准备导出…';
  try {
    await new Promise(r=>setTimeout(r,30));
    const renderer=makeRenderer(s,s.width,s.height,texture);
    for(let y=0;y<s.height;y+=96) {renderer.rows(y,Math.min(y+96,s.height));$('exportStatus').textContent='导出中 '+Math.round(Math.min(y+96,s.height)/s.height*95)+'%';await new Promise(r=>setTimeout(r,0));}
    const c=renderer.finish();
    const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('图片编码失败')),'image/png'));
    download(blob,'diffuse-'+s.width+'x'+s.height+'-'+s.seed+(texture?'':'-clean')+'.png');
    $('exportStatus').textContent='';toast('已导出 '+s.width+' × '+s.height+' PNG'+(texture?'':'（纯渐变）'));c.width=1;c.height=1;
  } catch(err) {$('exportStatus').textContent='';toast('导出失败：'+err.message);}
  finally {exporting=false;$('export').disabled=false;}
});
new ResizeObserver(fitCanvas).observe($('canvasArea'));
sync();schedule();
