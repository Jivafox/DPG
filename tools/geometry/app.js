"use strict";
/* ============================================================
   种子随机数
============================================================ */
function mulberry32(a){
  return function(){
    a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return((t^t>>>14)>>>0)/4294967296;
  };
}
let seed=(Math.random()*1e9)|0;
let R=mulberry32(seed);
// 手绘抖动用独立的随机序列：抖动强弱、线条粗细只影响笔触，不会改变构图
let JR=mulberry32((seed^0x9E3779B9)>>>0);
function reseed(s){ seed=s>>>0; R=mulberry32(seed); JR=mulberry32((seed^0x9E3779B9)>>>0); }
function jrnd(a,b){ return a+JR()*(b-a); }
function rnd(a=1,b){ if(b===undefined){b=a;a=0;} return a+R()*(b-a); }
function rndi(a,b){ return Math.floor(rnd(a,b+0.9999)); }
function pick(arr){ return arr[Math.floor(R()*arr.length)]; }
function chance(p){ return R()<p; }
function gcd(a,b){ return b?gcd(b,a%b):a; }
const PHI=(1+Math.sqrt(5))/2;
const G1=1/PHI, G2=G1/PHI, G3=G2/PHI;   // 0.618 / 0.382 / 0.236
const TAU=Math.PI*2;

/* ============================================================
   美学约束：和谐比例集 + 分割点吸附
============================================================ */
// 半径/长度只允许取自这个比例数列（相对基准单位）
const RATIOS=[1, 1/PHI, 1/2, 1/(PHI*PHI), 1/3, 2/3, 1/4];
function pickRatio(){ return pick(RATIOS); }

/* ============================================================
   参数定义
============================================================ */
const MODES=[
  {id:"mix",        label:"随机混合"},
  {id:"grid",       label:"网格构图"},
  {id:"golden",     label:"黄金圆阵"},
  {id:"fibonacci",  label:"黄金螺旋"},
  {id:"tangent",    label:"相切圆链"},
  {id:"field",      label:"场线"},
  {id:"projection", label:"投影几何"},
];
const PARAMS=[
  {key:"complexity",  label:"几何复杂度",   min:1, max:12, step:1,    val:5,   group:"结构"},
  {key:"density",     label:"疏密",         min:1, max:12, step:1,    val:6,   group:"结构"},
  {key:"gridSize",    label:"网格规模",     min:2, max:8,  step:1,    val:3,   group:"结构"},
  {key:"circleCount", label:"圆数量",       min:3, max:40, step:1,    val:10,  group:"结构"},
  {key:"symmetry",    label:"对称 0无 1镜像 2旋×4 3旋×6 4旋×8", min:0, max:4, step:1, val:0, group:"结构"},
  {key:"lineWidth",   label:"线条粗细",     min:0.3,max:6, step:0.1,  val:1.2, group:"笔触"},
  {key:"curvature",   label:"曲率(直↔弧)",  min:0, max:1,  step:0.05, val:0.5, group:"笔触"},
  {key:"jitter",      label:"手绘抖动",     min:0, max:1,  step:0.05, val:0.1, group:"笔触"},
  {key:"rotation",    label:"整体旋转",     min:-90,max:90,step:1,    val:0,   group:"构图"},
  {key:"margin",      label:"边距",         min:0, max:0.25,step:0.01,val:0.06,group:"构图"},
];
const state={ mode:"mix", dark:true, aspect:"1:1", arrows:true, labels:true, construction:true };
PARAMS.forEach(p=>state[p.key]=p.val);

/* ============================================================
   每个模式的专属参数面板：只列真实生效的参数，量程按实际效果定制
   show:  参数 key 白名单；hide: 开关黑名单；range: 覆盖量程
============================================================ */
const MODE_CONFIG={
  mix:{
    show:["complexity","density","symmetry","lineWidth","curvature","jitter","rotation","margin"],
    hide:[],
    range:{}
  },
  grid:{
    show:["gridSize","complexity","density","symmetry","lineWidth","curvature","jitter","rotation","margin"],
    hide:[],
    range:{
      gridSize:{min:2,max:6},                    // 8 格会过密
      complexity:{min:1,max:9},
      symmetry:{max:2},                          // 网格自身已规整，高对称易糊
      jitter:{max:0.5},
    }
  },
  golden:{
    show:["complexity","density","circleCount","symmetry","lineWidth","curvature","jitter","rotation","margin"],
    hide:[],
    range:{
      circleCount:{min:3,max:20},                // 20+ 会糊
      symmetry:{max:2},
      jitter:{max:0.5},
    }
  },
  fibonacci:{
    show:["complexity","density","lineWidth","curvature","jitter","rotation","margin"],
    hide:["arrows"],
    range:{
      complexity:{min:1,max:10},
      jitter:{max:0.35},
    }
  },
  tangent:{
    show:["circleCount","density","symmetry","lineWidth","curvature","jitter","rotation","margin"],
    hide:[],
    range:{
      circleCount:{min:3,max:24},
      symmetry:{max:2},
      jitter:{max:0.4},
    }
  },
  field:{
    show:["complexity","density","circleCount","symmetry","lineWidth","jitter","rotation","margin"],
    hide:["curvature"],                          // 场线曲率由物理决定
    range:{
      complexity:{min:1,max:8},
      circleCount:{min:2,max:16},
      symmetry:{max:2},
      jitter:{max:0.3},
    }
  },
  projection:{
    show:["complexity","density","circleCount","symmetry","lineWidth","curvature","jitter","rotation","margin"],
    hide:[],
    range:{
      complexity:{min:1,max:8},
      circleCount:{min:2,max:14},
      symmetry:{max:1},                          // 投影几何只适合镜像
      jitter:{max:0.4},
    }
  },
};

/* ============================================================
   画布：主画布 + 工作画布（对称合成用）
============================================================ */
const cv=document.getElementById("cv");
const ctx=cv.getContext("2d");
let T=ctx;                 // 当前绘制目标（canvas 或 SVG 记录器）
let W=1600,H=1600;
let suppressLabels=false;  // 对称复制时抑制文字（避免镜像字）

function setAspect(a){
  state.aspect=a;
  const long=1800;
  const map={"1:1":[1,1],"4:3":[4,3],"3:4":[3,4],"16:9":[16,9],"9:16":[9,16]};
  const[r1,r2]=map[a];
  if(r1>=r2){W=long;H=Math.round(long*r2/r1);}else{H=long;W=Math.round(long*r1/r2);}
  cv.width=W; cv.height=H;
}
function fg(){ return state.dark?"#f2eee2":"#181818"; }
function bg(){ return state.dark?"#101010":"#f6f3ea"; }

/* ---- 基础绘图（作用于 T） ---- */
function jw(){ return state.jitter*6; }
function jline(x1,y1,x2,y2){
  const j=jw();
  if(j<0.3){ T.beginPath(); T.moveTo(x1,y1); T.lineTo(x2,y2); T.stroke(); return; }
  const len=Math.hypot(x2-x1,y2-y1);
  const n=Math.max(2,Math.round(len/40));
  T.beginPath(); T.moveTo(x1+jrnd(-j,j)*.3,y1+jrnd(-j,j)*.3);
  for(let i=1;i<=n;i++){
    const t=i/n;
    T.lineTo(x1+(x2-x1)*t+jrnd(-j,j)*.3, y1+(y2-y1)*t+jrnd(-j,j)*.3);
  }
  T.stroke();
}
function jcircle(x,y,r){
  const j=jw();
  T.beginPath();
  if(j<0.3){ T.arc(x,y,Math.max(r,0.5),0,TAU); }
  else{
    const n=Math.max(16,Math.round(r/3));
    for(let i=0;i<=n;i++){
      const a=i/n*TAU, rr=r+jrnd(-j,j)*.25;
      const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr;
      i?T.lineTo(px,py):T.moveTo(px,py);
    }
  }
  T.stroke();
}
function jarc(x,y,r,a1,a2){
  const j=jw();
  T.beginPath();
  const span=Math.abs(a2-a1);
  const n=Math.max(8,Math.round(span*r/30));
  for(let i=0;i<=n;i++){
    const a=a1+(a2-a1)*i/n, rr=r+jrnd(-j,j)*.25;
    const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr;
    i?T.lineTo(px,py):T.moveTo(px,py);
  }
  T.stroke();
}
function dashLine(x1,y1,x2,y2){
  T.save(); T.setLineDash([7,6]); jline(x1,y1,x2,y2); T.restore();
}
function arrowHead(x,y,ang,size){
  const s=size||10;
  T.beginPath();
  T.moveTo(x,y); T.lineTo(x-Math.cos(ang-0.42)*s,y-Math.sin(ang-0.42)*s);
  T.moveTo(x,y); T.lineTo(x-Math.cos(ang+0.42)*s,y-Math.sin(ang+0.42)*s);
  T.stroke();
}
function faint(alpha,fn){ T.save(); T.globalAlpha=alpha; fn(); T.restore(); }
const LETTERS="ABCDEFGHLMNPRSTUVWXYZ";
function label(x,y,txt,off){
  if(!state.labels||suppressLabels) return;
  const o=off||12;
  T.save();
  T.font=`${Math.round(Math.min(W,H)*0.016)}px "SF Mono",Menlo,monospace`;
  T.fillText(txt,x+o,y-o*0.6);
  T.restore();
}
function pointDot(x,y){
  T.save(); T.beginPath(); T.arc(x,y,Math.max(2,state.lineWidth*1.6),0,TAU); T.fill(); T.restore();
}
function randLabel(){
  let t=pick(LETTERS);
  if(chance(.35)) t+="′";
  else if(chance(.25)) t+=pick(["₁","₂","₃"]);
  return t;
}

/* ============================================================
   通用构件：星形多边形 {m/k} —— 永远规则闭合
============================================================ */
function starPolygon(cx,cy,r,m,k,a0){
  const pts=[];
  for(let i=0;i<m;i++){
    const a=a0+i/m*TAU;
    pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]);
  }
  for(let i=0;i<m;i++){
    const p1=pts[i], p2=pts[(i+k)%m];
    jline(p1[0],p1[1],p2[0],p2[1]);
  }
  return pts;
}
function regularRing(cx,cy,r,m,a0){
  const pts=[];
  for(let i=0;i<m;i++){
    const a=a0+i/m*TAU;
    pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]);
  }
  return pts;
}
function polygon(cx,cy,r,m,a0){
  const p=regularRing(cx,cy,r,m,a0);
  for(let j=0;j<m;j++) jline(p[j][0],p[j][1],p[(j+1)%m][0],p[(j+1)%m][1]);
}
function diamond(x,y,r){
  jline(x,y-r,x+r,y); jline(x+r,y,x,y+r); jline(x,y+r,x-r,y); jline(x-r,y,x,y-r);
}

/* 约定：
   1. 每个生成器返回 true 表示画面关于竖直中轴左右对称（供“镜像”改用上下镜像）。
   2. 所有随机决定都先取数、再判断开关（箭头/标注/辅助线），开关与笔触参数不改变构图。
   3. 成对出现的图形共用同一份随机结果，不各自掷骰。 */

/* ============================================================
   生成器 1：网格构图（规则面板研究稿）
   版面关于竖直中轴对称：左半边的每一格决定一次，右半边取其镜像；
   每格内部的构造也左右对称
============================================================ */
function genGrid(bx,by,bw,bh){
  const n=state.gridSize;
  const cw=bw/n, ch=bh/n;
  const comp=state.complexity, dens=state.density/12, curv=state.curvature;
  const coin=chance(.5);
  const uniform=state.symmetry>=1||coin;      // 整幅同一种构造（像研究稿），或每格独立但同族
  const motifPool=["star","nest","arcs","vesica","star","arcs","vesica","nest","diag"];   // diag 概率压低
  function makeSpec(){
    const m=rndi(5,6+comp*2);
    let k=rndi(2,Math.floor((m-1)/2));
    while(gcd(m,k)!==1&&k>2) k--;
    const still=chance(.5), turn=rnd(Math.PI/12,Math.PI/6);
    return {
      on:chance(0.35+dens*0.55), lab:chance(.7), f:pickRatio(), motif:pick(motifPool), m, k,
      ring:chance(.5),
      nestRatio:pick([1/PHI,0.7,2/3]), nestStep:still?0:turn,
      nestRound:Array.from({length:14},()=>chance(curv*0.8)),
      soft:chance(curv*0.9),
      rTop:pickRatio(), rBot:pickRatio(), topOn:chance(.3+dens*.55), botOn:chance(.3+dens*.55),
      asArc:chance(curv*0.85), four:chance(.5), arrow:chance(.6), second:chance(.5),
    };
  }
  const one=makeSpec();
  const half=Math.ceil(n/2);
  const specs=[];
  for(let gy=0;gy<n;gy++){ specs.push([]); for(let gx=0;gx<half;gx++) specs[gy].push(makeSpec()); }

  for(let gy=0;gy<n;gy++)for(let gx=0;gx<n;gx++){
    const mi=Math.min(gx,n-1-gx);
    const sp=uniform?one:specs[gy][mi];
    const flip=gx>n-1-gx?-1:1;                // 右半边：把带方向的元素左右翻转
    if(!uniform&&!sp.on) continue;
    const x=bx+gx*cw, y=by+gy*ch;
    const s=Math.min(cw,ch)*0.84;
    const cx=x+cw/2, cy=y+ch/2, hs=s/2;
    const L=cx-hs,Tp=cy-hs,Rr=cx+hs,B=cy+hs;
    faint(0.9,()=>T.strokeRect(L,Tp,s,s));    // 面板边框
    if(sp.lab) faint(.55,()=>label(L,Tp,LETTERS[(gy*n+gx)%LETTERS.length]+(gy*n+gx+1),6));
    // 淡构造线：中线 + 一对对称的比例线
    if(state.construction) faint(0.3,()=>{
      jline(cx,Tp,cx,B); jline(L,cy,Rr,cy);
      if(sp.f<1&&sp.f!==.5){ jline(L+s*sp.f,Tp,L+s*sp.f,B); jline(Rr-s*sp.f,Tp,Rr-s*sp.f,B); }
    });
    // 四角弧：上面一对、下面一对各用同一个半径；弧恰好是从一条边到另一条边的四分之一圆
    const cornerArcs=(rT,rB,top,bot,asArc)=>{
      [[L,Tp,rT,top],[Rr,Tp,rT,top],[L,B,rB,bot],[Rr,B,rB,bot]].forEach(([px,py,rr,show])=>{
        if(!show) return;
        const r=s*rr, a0=Math.atan2(cy-py,cx-px);
        if(asArc) jarc(px,py,r,a0-Math.PI/4,a0+Math.PI/4);
        else jline(px+Math.cos(a0-Math.PI/4)*r,py+Math.sin(a0-Math.PI/4)*r, px+Math.cos(a0+Math.PI/4)*r,py+Math.sin(a0+Math.PI/4)*r);
      });
    };
    const motif=sp.motif;
    if(motif==="diag"&&sp.soft){
      // 高曲率：对角线降级为辅助线，四角改为弧
      faint(.35,()=>{jline(L,Tp,Rr,B); jline(L,B,Rr,Tp);});
      cornerArcs(sp.rTop,sp.rBot,true,true,true);
    }else if(motif==="star"){
      starPolygon(cx,cy,hs*0.92,sp.m,sp.k,-Math.PI/2);
      if(state.construction&&sp.ring) faint(.35,()=>jcircle(cx,cy,hs*0.92));
    }else if(motif==="nest"){
      // 螺旋嵌套方：每层按固定比例缩小、固定角度旋转
      const q=Math.min(14,2+comp);
      let cs=s*0.92, ca=0;
      for(let i=0;i<q;i++){
        if(sp.nestRound[i]) jcircle(cx,cy,cs/2);
        else{
          // 正中一列没有镜像格，旋转的方形正反各画一次，保持自身对称
          (mi===n-1-gx&&ca?[1,-1]:[flip]).forEach(sg=>{
            T.save(); T.translate(cx,cy); T.rotate(ca*sg);
            T.strokeRect(-cs/2,-cs/2,cs,cs);
            T.restore();
          });
        }
        if(state.construction){ const r=cs/2, a=ca; faint(.3,()=>{ jline(cx,cy,cx+Math.cos(a)*r*flip,cy+Math.sin(a)*r); if(mi===n-1-gx&&a) jline(cx,cy,cx-Math.cos(a)*r*flip,cy+Math.sin(a)*r); }); }
        cs*=sp.nestRatio; ca+=sp.nestStep;
      }
    }else if(motif==="arcs"){
      // 两条对角线 + 四角谐波弧（曲率低时弧换成弦）
      const centre=mi===n-1-gx;
      const main=()=>flip>0?jline(L,B,Rr,Tp):jline(Rr,B,L,Tp), other=()=>flip>0?jline(L,Tp,Rr,B):jline(Rr,Tp,L,B);
      main();
      if(sp.second||centre) other(); else faint(.35,other);
      cornerArcs(sp.rTop,sp.rBot,sp.topOn||!sp.botOn,sp.botOn,sp.asArc);
    }else if(motif==="vesica"){
      // 标准维西卡：两圆心距 = 半径
      const r=s/2;
      jcircle(cx-r/2,cy,r);
      jcircle(cx+r/2,cy,r);
      if(sp.four){
        jcircle(cx,cy-r/2,r);
        jcircle(cx,cy+r/2,r);
      }
      if(state.construction) faint(.3,()=>{jline(cx-r/2,cy,cx+r/2,cy); pointDot(cx-r/2,cy); pointDot(cx+r/2,cy);});
    }else{
      // 对角线族 + 底角一对等半径的弧（箭头开关控制端部箭头）
      jline(L,Tp,Rr,B); jline(L,B,Rr,Tp);
      if(state.arrows&&sp.arrow){
        arrowHead(Rr,B,Math.PI/4,8+state.lineWidth*2);
        arrowHead(L,B,Math.PI*0.75,8+state.lineWidth*2);
      }
      cornerArcs(sp.rBot,sp.rBot,sp.second,true,true);
    }
  }
  return true;
}

/* ============================================================
   生成器 2：黄金圆阵
   在居中的正方形里按 φ 反复分割得到格点（0.236 / 0.382 / 0.5 / 0.618 / 0.764），
   圆心只落在格点上，半径只取边长 × φ⁻ᵏ，且圆必须完整落在正方形内。
   格点间距本身是 φ 的幂，所以这些圆会自然地与格线、边框和彼此相切。
   每个圆都带一个关于竖直中轴的镜像，二者共用同一份参数
============================================================ */
function genGolden(bx,by,bw,bh){
  const comp=state.complexity, dens=state.density/12, curv=state.curvature;
  const S=Math.min(bw,bh), ox=bx+(bw-S)/2, oy=by+(bh-S)/2;
  const cx=ox+S/2, cy=oy+S/2;
  const LAT=[G3,G2,.5,G1,1-G3];
  if(state.construction){
    faint(.4,()=>{
      T.strokeRect(ox,oy,S,S);
      [G2,G1].forEach(f=>{ jline(ox+S*f,oy,ox+S*f,oy+S); jline(ox,oy+S*f,ox+S,oy+S*f); });
    });
    faint(.22,()=>{
      [G3,1-G3].forEach(f=>{ jline(ox+S*f,oy,ox+S*f,oy+S); jline(ox,oy+S*f,ox+S,oy+S*f); });
      jline(ox,oy,ox+S,oy+S); jline(ox,oy+S,ox+S,oy);      // 两条对角线
      jcircle(cx,cy,S/2);                                   // 内切圆
      dashLine(cx,oy,cx,oy+S); dashLine(ox,cy,ox+S,cy);     // 中轴
    });
  }
  // 中央维西卡组：半径 = 半边长 / φ，逐层再按 1/φ 收缩
  const vSets=1+Math.floor(comp/4);
  for(let vs=0;vs<vSets;vs++){
    const four=chance(.5);
    const vr=S/2/PHI*Math.pow(1/PHI,vs);
    jcircle(cx-vr/2,cy,vr);
    jcircle(cx+vr/2,cy,vr);
    if(four){ jcircle(cx,cy-vr/2,vr); jcircle(cx,cy+vr/2,vr); }
    if(vs===0&&state.construction) faint(.4,()=>{
      pointDot(cx-vr/2,cy); pointDot(cx+vr/2,cy);
      jline(cx-vr/2,cy,cx+vr/2,cy);
    });
  }
  // 候选圆：左半边（含中轴）的格点 × φ 半径数列，只保留完整落在正方形内的
  const RAD=[G2,G3,G3/PHI,G3/PHI/PHI,G3/PHI/PHI/PHI];
  const kMax=Math.min(RAD.length,2+Math.round(comp/3));
  const cand=[];
  for(let i=0;i<=2;i++)for(let j=0;j<LAT.length;j++)for(let k=0;k<kMax;k++){
    const fx=LAT[i], fy=LAT[j], r=RAD[k];
    if(r>Math.min(fx,1-fx,fy,1-fy)+1e-9) continue;
    cand.push({fx,fy,r,big:k===0});
  }
  for(let i=cand.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); const t=cand[i]; cand[i]=cand[j]; cand[j]=t; }
  const nCirc=Math.min(cand.length,20,Math.round(state.circleCount*(0.4+dens*0.6)));
  cand.forEach((c,idx)=>{
    // 每个候选固定取 5 个随机数，保证圆数量、曲率、开关变化时其余圆不变
    const asPoly=R()<(1-curv)*0.5, m=pick([3,4,6,8]), mark=chance(.4), lb=randLabel(), spoke=chance(.3);
    if(idx>=nCirc) return;
    const px=ox+S*c.fx, py=oy+S*c.fy, r=S*c.r;
    const twin=c.fx!==.5;
    const draw1=qx=>{
      const go=()=>{ if(asPoly) polygon(qx,py,r,m,-Math.PI/2); else jcircle(qx,py,r); };
      if(c.big) faint(.55,go); else go();      // 最大一档降为次级层，避免线条挤在一起
    };
    draw1(px); if(twin) draw1(2*cx-px);
    if(state.construction&&mark) faint(.5,()=>{
      pointDot(px,py); if(twin) pointDot(2*cx-px,py);
      label(px,py,lb);
    });
    if(state.construction&&spoke) faint(.25,()=>{ dashLine(cx,cy,px,py); if(twin) dashLine(cx,cy,2*cx-px,py); });
  });
  // 顶边比例刻度
  if(state.labels&&!suppressLabels){
    T.save(); T.font=`${Math.round(Math.min(W,H)*0.014)}px Menlo,monospace`;
    const ty=oy+Math.round(Math.min(W,H)*0.022);
    [["1/φ³",G3],["1/φ²",G2],["1/2",.5],["1/φ",G1]].forEach(([t,f])=>{
      T.fillText(t,ox+S*f+6,ty);
      faint(.4,()=>jline(ox+S*f,oy,ox+S*f,oy+6));
    });
    T.restore();
  }
  return true;
}

/* ============================================================
   生成器 3：相切圆链（两种严格结构）
   · 中轴堆叠：单圆与镜像圆对交替，相邻两层按勾股关系求出间距，保证真正相切；
     整组先算出总高再缩放居中，外接大圆恰好切于首末两圆
   · 对数螺旋：圆心落在对数螺线上，半径与到中心的距离成正比。
     每个圆与前后两圆外切，并与里外相邻两圈、同一条射线上的圆相切
============================================================ */
function genTangent(bx,by,bw,bh){
  const cx=bx+bw/2, cy=by+bh/2;
  const dens=state.density/12, curv=state.curvature;
  const n=Math.round(state.circleCount*(0.5+dens*0.7));
  const owlLike=chance(.5);

  if(owlLike){
    const rho=pick([0.72,0.78,0.84]);         // 层间收缩比
    const levels=Math.max(5,Math.round(n*0.8));
    const rs=[], ys=[], round=[], lbs=[];
    let y=0;
    for(let i=0;i<levels;i++){
      const r=Math.pow(rho,i);
      if(i>0){
        // 相邻两层必有一层是圆对：圆对的圆心偏离中轴一个自身半径，
        // 所以竖直间距 = √((R+r)² − 偏移²)，两圆才恰好外切
        const off=i%2===1?r:rs[i-1];
        y+=Math.sqrt((rs[i-1]+r)*(rs[i-1]+r)-off*off);
      }
      rs.push(r); ys.push(y);
      round.push(chance(0.2+curv*0.8)); lbs.push(randLabel());
    }
    const total=ys[levels-1]+rs[levels-1]+rs[0];          // 首圆顶到末圆底
    const widest=Math.max(rs[0],levels>1?2*rs[1]:0);
    // 外接大圆半径 = 总高的一半；它与最宽一层取大者决定缩放
    const u=Math.min(bh*0.94/total, bw*0.94/Math.max(2*widest,total));
    const top=cy-total*u/2;
    const yAt=i=>top+(rs[0]+ys[i])*u;
    if(state.construction) faint(.45,()=>{
      dashLine(cx,by+bh*0.02,cx,by+bh*0.98);
      if(state.arrows) arrowHead(cx,by+bh*0.98,Math.PI/2,10+state.lineWidth*2);
    });
    const bubble=(qx,qy,qr,isRound)=>{ if(isRound) jcircle(qx,qy,qr); else diamond(qx,qy,qr); };
    for(let i=0;i<levels;i++){
      const r=rs[i]*u, yy=yAt(i);
      if(r<1.2) break;
      if(i%2===1){
        bubble(cx-r,yy,r,round[i]); bubble(cx+r,yy,r,round[i]);
        if(state.construction) faint(.6,()=>{
          jline(cx-r,yy,cx+r,yy); pointDot(cx,yy); pointDot(cx-r,yy); pointDot(cx+r,yy);
          // 与上一层单圆的连心线：经过切点
          const py=yAt(i-1);
          jline(cx,py,cx-r,yy); jline(cx,py,cx+r,yy);
          if(i+1<levels&&rs[i+1]*u>=1.2){ const ny=yAt(i+1); jline(cx,ny,cx-r,yy); jline(cx,ny,cx+r,yy); }
        });
      }else{
        bubble(cx,yy,r,round[i]);
        if(state.construction) faint(.6,()=>{pointDot(cx,yy); label(cx,yy,lbs[i]);});
      }
    }
    // 外接大圆：直径 = 堆叠总高，恰好切于首圆顶与末圆底
    if(state.construction) faint(.35,()=>{
      const bigR=total*u/2;
      jcircle(cx,cy,bigR);
      dashLine(cx-bigR,cy-bigR,cx+bigR,cy-bigR);
      dashLine(cx-bigR,cy+bigR,cx+bigR,cy+bigR);
    });
    return true;
  }

  /* —— 对数螺旋切圆链 —— */
  const spokes=pick([5,6,8,10,12]);           // 每圈圆数
  const dir=pick([1,-1]);
  const alpha=TAU/spokes;
  const cOf=k=>Math.sqrt(1+k*k-2*k*Math.cos(alpha))/(1+k);   // 半径 / 圆心距中心的距离
  // 求每步收缩比 k：让第 i 个圆与一整圈之后的第 i+spokes 个圆（同一条射线上）也外切
  let lo=0.3, hi=0.9999;
  for(let it=0;it<60;it++){
    const mid=(lo+hi)/2, c=cOf(mid);
    if(Math.pow(mid,spokes)-(1-c)/(1+c)>0) hi=mid; else lo=mid;
  }
  const k=(lo+hi)/2, c=cOf(k);
  const d0=Math.min(bw,bh)*0.48/(1+c);
  const count=Math.max(spokes+2,Math.round(n*2.2));
  const useDiamond=curv<0.25;
  const pts=[];
  for(let i=0;i<count;i++){
    const d=d0*Math.pow(k,i), r=d*c, a=-Math.PI/2+dir*i*alpha;
    if(r<1.2) break;
    pts.push({x:cx+Math.cos(a)*d, y:cy+Math.sin(a)*d, r, a});
  }
  if(state.construction) faint(.3,()=>{
    for(let s=0;s<spokes;s++){
      const a=-Math.PI/2+s*alpha;
      dashLine(cx,cy,cx+Math.cos(a)*d0*(1+c),cy+Math.sin(a)*d0*(1+c));
    }
    jcircle(cx,cy,d0*(1+c));
  });
  pts.forEach((p,i)=>{
    if(useDiamond){
      // 低曲率：内接正方形，一条对角线沿射线方向
      T.save(); T.translate(p.x,p.y); T.rotate(p.a); diamond(0,0,p.r); T.restore();
    }else jcircle(p.x,p.y,p.r);
    if(i>0&&state.construction) faint(.55,()=>{
      const q=pts[i-1];
      jline(q.x,q.y,p.x,p.y);                                 // 圆心连线
      const ta=Math.atan2(p.y-q.y,p.x-q.x);
      pointDot(q.x+Math.cos(ta)*q.r, q.y+Math.sin(ta)*q.r);   // 切点
    });
  });
  if(state.construction&&pts.length){
    faint(.7,()=>{ pointDot(cx,cy); pointDot(pts[0].x,pts[0].y); label(pts[0].x,pts[0].y,"c₀"); });
    if(state.arrows&&pts.length>2){
      const p=pts[pts.length-1], q=pts[pts.length-2];
      faint(.55,()=>arrowHead(p.x,p.y,Math.atan2(p.y-q.y,p.x-q.x),8+state.lineWidth*2));
    }
  }
  return false;
}

/* ============================================================
   生成器 4：场线
   极点对称布置（偶极 / 四极）。每个极点的出射角是 4 的倍数条并均布，
   左右、上下、对角的镜像角都在集合内；从正极顺着场积分、从负极逆着场积分，
   离开画面的线在两侧成对出现 → 力线整体严格对称
============================================================ */
function genField(bx,by,bw,bh){
  const cx=bx+bw/2, cy=by+bh/2;
  const comp=state.complexity, dens=state.density/12;
  const S=Math.min(bw,bh);
  const d=S*pick([G3,G2/2,0.25]);
  const round=chance(.5), quadCoin=chance(.4), same=chance(.5);
  // 构图骨架：外接圆或方形约束（把力线收进一个几何秩序里）
  if(state.construction) faint(.3,()=>{
    if(round) jcircle(cx,cy,S*0.48);
    else{ const s=S*0.94; T.strokeRect(cx-s/2,cy-s/2,s,s); }
  });
  const quad=comp>=4&&quadCoin;
  let poles;
  if(quad){
    poles=[
      {x:cx-d,y:cy-d,q:1},{x:cx+d,y:cy-d,q:-1},
      {x:cx-d,y:cy+d,q:-1},{x:cx+d,y:cy+d,q:1},
    ];
  }else{
    poles=[{x:cx-d,y:cy,q:1},{x:cx+d,y:cy,q:same?1:-1}];
  }
  function fieldAt(x,y){
    let ex=0,ey=0;
    for(const p of poles){
      const dx=x-p.x, dy=y-p.y, r2=dx*dx+dy*dy+40;
      const inv=p.q/(r2*Math.sqrt(r2));
      ex+=dx*inv; ey+=dy*inv;
    }
    return[ex,ey];
  }
  // 等势环：半径按 φ 等比展开（圆数量 + 疏密共同驱动）
  const rings=Math.round(state.circleCount*0.4+dens*4);
  if(state.construction) faint(0.55,()=>{
    for(const p of poles){
      let rr=d*G3;
      for(let i=0;i<rings;i++){
        jcircle(p.x,p.y,rr);
        rr*=PHI;
        if(rr>Math.max(bw,bh)) break;
      }
    }
  });
  const lines=Math.max(8,4*Math.round((6+comp*3)/4));   // 4 的倍数
  const offset=(!quad&&same)?0.5:0;                     // 同性偶极错开半步，避免正对鞍点
  const step=Math.min(W,H)/260, capR=14;
  // 力线一直画到画布之外才停：以画布外接圆为界，边距、整体旋转或对称副本下线条都能顶到画面边缘
  const reach=Math.hypot(W,H)/2+step*2;
  const positives=poles.filter(p=>p.q>0);
  const negatives=poles.filter(p=>p.q<0);
  // 中点法积分一条力线；sign=+1 顺场（从正极出发），−1 逆场（从负极出发）
  function trace(sx,sy,sign){
    const pts=[[sx,sy]]; let x=sx,y=sy,end="max";
    const targets=sign>0?negatives:positives;
    for(let s=0;s<1600;s++){
      let[ex,ey]=fieldAt(x,y), m=Math.hypot(ex,ey);
      if(m<1e-12){end="stall";break;}
      const hx=x+sign*ex/m*step/2, hy=y+sign*ey/m*step/2;
      [ex,ey]=fieldAt(hx,hy); m=Math.hypot(ex,ey);
      if(m<1e-12){end="stall";break;}
      x+=sign*ex/m*step; y+=sign*ey/m*step; pts.push([x,y]);
      if(targets.some(p=>Math.hypot(x-p.x,y-p.y)<capR)){end="pole";break;}
      if(Math.hypot(x-W/2,y-H/2)>reach){end="out";break;}
    }
    return{pts,end};
  }
  function drawLine(pts,sign){
    T.beginPath(); T.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++) T.lineTo(pts[i][0],pts[i][1]);
    T.stroke();
    if(state.arrows&&pts.length>14){
      const i=Math.floor(pts.length/2), a=pts[i-1], b=pts[i];
      arrowHead(b[0],b[1],Math.atan2((b[1]-a[1])*sign,(b[0]-a[0])*sign),9+state.lineWidth*3);
    }
  }
  for(const src of positives) for(let i=0;i<lines;i++){
    const a0=(i+offset)/lines*TAU;
    drawLine(trace(src.x+Math.cos(a0)*capR,src.y+Math.sin(a0)*capR,1).pts,1);
  }
  // 负极：只补画“从画面外进来”的线；连到正极的线已经画过
  for(const src of negatives) for(let i=0;i<lines;i++){
    const a0=(i+offset)/lines*TAU;
    const t=trace(src.x+Math.cos(a0)*capR,src.y+Math.sin(a0)*capR,-1);
    if(t.end!=="pole") drawLine(t.pts,-1);
  }
  // 中轴构造线
  if(state.construction) faint(.5,()=>{
    if(!quad){ dashLine(cx-d,cy,cx+d,cy); dashLine(cx,cy-d,cx,cy+d); }
    else{ dashLine(cx-d,cy-d,cx+d,cy+d); dashLine(cx+d,cy-d,cx-d,cy+d); }
  });
  poles.forEach(p=>{ pointDot(p.x,p.y); label(p.x,p.y,p.q>0?"+":"−"); });
  return true;
}

/* ============================================================
   生成器 5：投影几何
   点集落在同心圆的规则角度上，点数恒为偶数，奇偶交错落在内外两环；
   弦、标注点的取舍按“镜像对”一起决定，弓弧一律向外鼓 → 关于竖直中轴对称
============================================================ */
function genProjection(bx,by,bw,bh){
  const comp=state.complexity, dens=state.density/12, curv=state.curvature;
  const cx=bx+bw/2;
  const axisY=by+bh*pick([1/2,1/PHI,2/3]);
  // 主投影轴（箭头开关控制轴端箭头）
  jline(bx-30,axisY,bx+bw+30,axisY);
  if(state.arrows){
    arrowHead(bx-30,axisY,Math.PI,10+state.lineWidth*2);
    arrowHead(bx+bw+30,axisY,0,10+state.lineWidth*2);
  }
  label(bx-24,axisY,"X",-6);
  label(bx+bw+24,axisY,"Y",6);
  // 同心圆系：整组共用一个公比
  const cy=by+bh*pick([0.35,1/PHI*0.7,0.42]);
  const ratio=pick([1.4,1.5,PHI]);
  const nC=Math.round(2+state.circleCount*0.3+dens*2);
  let rr=Math.min(bw,bh)*0.12;
  const ringRadii=[];
  for(let i=0;i<nC;i++){
    const whole=chance(0.15+curv*0.85);
    if(whole){
      jcircle(cx,cy,rr);                      // 曲率高：整圆
    }else{
      // 曲率低：环变成 4 段对称弦（直线感）
      for(let q=0;q<4;q++){
        const a0=q/4*TAU+Math.PI/4;
        jline(cx+Math.cos(a0-0.5)*rr, cy+Math.sin(a0-0.5)*rr,
              cx+Math.cos(a0+0.5)*rr, cy+Math.sin(a0+0.5)*rr);
      }
    }
    ringRadii.push(rr);
    rr*=ratio;
    if(cx+rr>bx+bw*0.98||cy-rr<by) break;
  }
  // 规则角度点集：点数取偶数，第 i 点与第 m−i 点互为镜像且落在同一环上
  const m=Math.min(36,2*Math.round((pick([6,8,10,12])+comp*1.5)/2));
  const outerR=ringRadii[ringRadii.length-1]||Math.min(bw,bh)*0.3;
  const innerR=ringRadii[Math.max(0,ringRadii.length-2)]||outerR*0.6;
  const pts=[], coinChord=[], coinDot=[], lbs=[];
  for(let i=0;i<m;i++){
    const a=i/m*TAU-Math.PI/2;
    const r=i%2===0?outerR:innerR;
    pts.push({x:cx+Math.cos(a)*r, y:cy+Math.sin(a)*r});
    coinChord.push(R()); coinDot.push(R()); lbs.push(randLabel());
  }
  // 垂直投影器（虚线到轴）
  if(state.construction) faint(.55,()=>{
    pts.forEach(p=>{
      if(p.y<axisY-4||p.y>axisY+4) dashLine(p.x,p.y,p.x,axisY);
    });
  });
  // 规则弦：每个点连第 k 个点。弦 i→i+k 的镜像是 (m−i−k)→(m−i)，两者共用一次取舍
  const k=pick([2,3,Math.max(2,m/2-1)]);
  const bow=curv>=0.6;                         // 曲率高：弦换成向外鼓的弓弧
  faint(0.85,()=>{
    for(let i=0;i<m;i++){
      const twin=((m-i-k)%m+m)%m;
      if(coinChord[Math.min(i,twin)]>=.25+dens*.6) continue;
      const p1=pts[i], p2=pts[(i+k)%m];
      if(!bow){ jline(p1.x,p1.y,p2.x,p2.y); continue; }
      const mx=(p1.x+p2.x)/2, my=(p1.y+p2.y)/2;
      const dx=p2.x-p1.x, dy=p2.y-p1.y, L=Math.hypot(dx,dy);
      if(L<=4) continue;
      // 弧心放在弦朝向环心的一侧，弓弧就向外鼓
      let nx=-dy/L, ny=dx/L;
      if(nx*(cx-mx)+ny*(cy-my)<0){ nx=-nx; ny=-ny; }
      const h=L*0.9, ccx=mx+nx*h, ccy=my+ny*h, cr=Math.hypot(L/2,h);
      const a1=Math.atan2(p1.y-ccy,p1.x-ccx);
      let sw=Math.atan2(p2.y-ccy,p2.x-ccx)-a1;
      while(sw>Math.PI) sw-=TAU;
      while(sw<-Math.PI) sw+=TAU;
      jarc(ccx,ccy,cr,a1,a1+sw);
    }
  });
  // 灭点射线：灭点在中轴上，连向偶数序号的点（它们左右成对）
  const vp={x:cx, y:by+bh*0.94};
  const vpCoin=chance(.6), vpName=pick(["H₁","V","Π₁"]);
  if(state.construction||vpCoin){
    faint(.65,()=>{
      pts.forEach((p,i)=>{
        if(i%2===0){
          jline(vp.x,vp.y,p.x,p.y);
          if(state.arrows) arrowHead(p.x,p.y,Math.atan2(p.y-vp.y,p.x-vp.x),8+state.lineWidth*2);
        }
      });
    });
    pointDot(vp.x,vp.y); label(vp.x,vp.y,vpName);
  }
  // 点与标注：镜像的两点同时出现
  pts.forEach((p,i)=>{
    if(coinDot[Math.min(i,(m-i)%m)]<.3+dens*.55){ pointDot(p.x,p.y); label(p.x,p.y,lbs[i]); }
  });
  // 轴上刻度
  if(state.labels&&!suppressLabels){
    faint(.7,()=>{
      [1/4,1/2,3/4].forEach(f=>{
        jline(bx+bw*f,axisY-6,bx+bw*f,axisY+6);
      });
    });
  }
  return true;
}

/* ============================================================
   生成器 6：黄金螺旋（斐波那契矩形分割）
   黄金矩形按 1/φ 递归切成正方形序列，每个正方形内接四分之一圆弧，
   首尾相接连成黄金螺旋。弧 / 弦的取舍对整条螺旋统一决定，螺旋不会断开；
   两条辅助对角线取“外框”和“切掉第一个正方形后的余下矩形”的对角线，
   它们互相垂直并交于螺旋的极点
============================================================ */
function genFibonacci(bx,by,bw,bh){
  const comp=state.complexity, dens=state.density/12, curv=state.curvature;
  // 构造起始黄金矩形（长边贴合画布）
  let rx,ry,rw,rh;
  if(bw>=bh){ rh=bh; rw=bh*PHI; if(rw>bw){rw=bw;rh=bw/PHI;} }
  else{ rw=bw; rh=bw*PHI; if(rh>bh){rh=bh;rw=bh/PHI;} }
  rx=bx+(bw-rw)/2; ry=by+(bh-rh)/2;
  const flipH=chance(.5), flipV=chance(.5);
  const rcx=rx+rw/2, rcy=ry+rh/2, notes=[];
  T.save();
  T.translate(rcx,rcy); T.scale(flipH?-1:1,flipV?-1:1); T.translate(-rcx,-rcy);
  T.strokeRect(rx,ry,rw,rh);
  // 递归分割：dir 0=切左,1=切上,2=切右,3=切下。多切几十层只为求出极点位置
  const levels=Math.max(4,Math.min(14,3+comp));
  const squares=[];
  let x=rx,y=ry,w=rw,h=rh;
  let dir = w>=h ? 0 : 1;
  for(let i=0;i<48;i++){
    const s=Math.min(w,h);
    let sq;
    if(dir===0){ sq={x:x,y:y,s:s,dir:dir}; x+=s; w-=s; }
    else if(dir===1){ sq={x:x,y:y,s:s,dir:dir}; y+=s; h-=s; }
    else if(dir===2){ sq={x:x+w-s,y:y,s:s,dir:dir}; w-=s; }
    else{ sq={x:x,y:y+h-s,s:s,dir:dir}; h-=s; }
    if(i<levels&&s>=2) squares.push(sq);
    dir=(dir+1)%4;
  }
  const pole=[x+w/2,y+h/2];
  // 正方形分割线：前面清晰、深处渐淡
  squares.forEach((sq,i)=>{
    T.save(); T.globalAlpha=i<4?0.9:0.55;
    T.strokeRect(sq.x,sq.y,sq.s,sq.s);
    T.restore();
  });
  // 曲率决定整条螺旋的画法：低 → 只画弦；中 → 弧为主、弦为辅；高 → 只画弧
  const showArc=curv>=0.25, showChord=curv<0.6;
  const centerMap={0:[1,1],1:[0,1],2:[0,0],3:[1,0]};  // dir→圆心所在的角(边长系数)
  const fibs=[1,1]; while(fibs.length<squares.length) fibs.push(fibs[fibs.length-1]+fibs[fibs.length-2]);
  const unit=Math.min(rw,rh);
  squares.forEach((sq,i)=>{
    const s=sq.s;
    if(s<4) return;
    const X=sq.x, Y=sq.y;
    const[fx,fy]=centerMap[sq.dir];
    const center=[X+fx*s, Y+fy*s];
    // 弧的两个端点 = 与圆心相邻的两个角
    const c1=[X+(1-fx)*s, Y+fy*s], c2=[X+fx*s, Y+(1-fy)*s];
    const a1=Math.atan2(c1[1]-center[1],c1[0]-center[0]);
    let sweep=Math.atan2(c2[1]-center[1],c2[0]-center[0])-a1;
    while(sweep>Math.PI) sweep-=TAU;
    while(sweep<-Math.PI) sweep+=TAU;
    if(showArc) jarc(center[0],center[1],s,a1,a1+sweep);
    if(showChord){ const go=()=>jline(c1[0],c1[1],c2[0],c2[1]); if(showArc) faint(.45,go); else go(); }
    // 疏密驱动附加元素：从最大的正方形起，依次加内切圆、对角线、φ 细分、斐波那契数
    if(s>unit*0.02){
      if(i<Math.round(dens*5)) faint(.8,()=>jcircle(X+s/2,Y+s/2,s/2));
      if(state.construction&&i<Math.round(dens*7)) faint(.35,()=>{
        if(sq.dir%2===0){ jline(X,Y,X+s,Y+s); }
        else{ jline(X+s,Y,X,Y+s); }
        pointDot(X+s/2,Y+s/2);
      });
      if(i<Math.min(3,Math.round(dens*4))) faint(.3,()=>{
        jline(X+s*G1,Y,X+s*G1,Y+s);
        jline(X,Y+s*G1,X+s,Y+s*G1);
      });
      if(i<8) notes.push([X+s/2,Y+s/2,String(fibs[squares.length-1-i])]);   // 最大的正方形对应最大的数
    }
  });
  // 过极点的两条对角线
  if(state.construction&&squares.length){
    const through=(ax,ay,aw,ah)=>{
      // 矩形的两条对角线里，取经过极点的那一条
      const off=(x1,y1,x2,y2)=>Math.abs((x2-x1)*(pole[1]-y1)-(y2-y1)*(pole[0]-x1));
      return off(ax,ay,ax+aw,ay+ah)<=off(ax,ay+ah,ax+aw,ay)?[ax,ay,ax+aw,ay+ah]:[ax,ay+ah,ax+aw,ay];
    };
    const s0=squares[0].s;
    const d1=through(rx,ry,rw,rh);
    const d2=rw>=rh?through(rx+s0,ry,rw-s0,rh):through(rx,ry+s0,rw,rh-s0);
    faint(.28,()=>{
      jline(d1[0],d1[1],d1[2],d1[3]);
      jline(d2[0],d2[1],d2[2],d2[3]);
      pointDot(pole[0],pole[1]);
    });
  }
  T.restore();
  notes.forEach(([nx,ny,t])=>faint(.6,()=>label(flipH?2*rcx-nx:nx,flipV?2*rcy-ny:ny,t,4)));
  // 边长标注：长边 φ、短边 1
  if(state.labels&&!suppressLabels){
    T.save(); T.font=`${Math.round(Math.min(W,H)*0.015)}px Menlo,monospace`;
    const wide=rw>=rh;
    T.fillText(wide?"φ":"1",rx+rw/2-6,ry+rh+22);
    T.fillText(wide?"1":"φ",rx+rw+8,ry+rh/2+6);
    T.restore();
  }
  return false;
}

/* ============================================================
   SVG 记录上下文：实现 canvas 2D 的子集接口，
   把绘制指令记录为矢量路径（坐标经 CTM 变换后写入）
============================================================ */
class SVGCtx{
  constructor(){
    this.ctm=[1,0,0,1,0,0];
    this.stack=[];
    this.strokeStyle="#000"; this.fillStyle="#000";
    this.lineWidth=1; this.lineCap="round"; this.lineJoin="round";
    this.globalAlpha=1; this.font="16px monospace";
    this.dash=[];
    this.path=[];
    this.elems=[];
  }
  save(){ this.stack.push({ctm:this.ctm.slice(),strokeStyle:this.strokeStyle,fillStyle:this.fillStyle,
    lineWidth:this.lineWidth,globalAlpha:this.globalAlpha,dash:this.dash.slice(),font:this.font}); }
  restore(){ const s=this.stack.pop(); if(!s)return;
    this.ctm=s.ctm; this.strokeStyle=s.strokeStyle; this.fillStyle=s.fillStyle;
    this.lineWidth=s.lineWidth; this.globalAlpha=s.globalAlpha; this.dash=s.dash; this.font=s.font;
  }
  _mul(m){
    const[a,b,c,d,e,f]=this.ctm,[g,h,i,j,k,l]=m;
    this.ctm=[a*g+c*h, b*g+d*h, a*i+c*j, b*i+d*j, a*k+c*l+e, b*k+d*l+f];
  }
  setTransform(a,b,c,d,e,f){ this.ctm=[a,b,c,d,e,f]; }
  translate(x,y){ this._mul([1,0,0,1,x,y]); }
  rotate(a){ const c=Math.cos(a),s=Math.sin(a); this._mul([c,s,-s,c,0,0]); }
  scale(x,y){ this._mul([x,0,0,y===undefined?x:y,0,0]); }
  _pt(x,y){ const[a,b,c,d,e,f]=this.ctm; return [a*x+c*y+e, b*x+d*y+f]; }
  beginPath(){ this.path=[]; }
  moveTo(x,y){ this.path.push(["M",...this._pt(x,y)]); }
  lineTo(x,y){ this.path.push(["L",...this._pt(x,y)]); }
  arc(x,y,r,a1,a2){
    let sweep=a2-a1;
    if(Math.abs(sweep)<1e-6) return;
    const n=Math.max(24,Math.round(Math.abs(sweep)*r/6));
    for(let i=0;i<=n;i++){
      const a=a1+sweep*i/n;
      const p=this._pt(x+Math.cos(a)*r,y+Math.sin(a)*r);
      this.path.push([i?"L":"M",...p]);
    }
    if(Math.abs(sweep)>=TAU-0.01) this.path.push(["Z"]);
  }
  _d(){
    return this.path.map(c=>c[0]==="Z"?"Z":`${c[0]}${c[1].toFixed(2)} ${c[2].toFixed(2)}`).join("");
  }
  _alpha(){ return this.globalAlpha<1?` opacity="${this.globalAlpha.toFixed(3)}"`:""; }
  stroke(){
    if(this.path.length<2) return;
    let a=`fill="none" stroke="${this.strokeStyle}" stroke-width="${(+this.lineWidth).toFixed(2)}"`+
          ` stroke-linecap="${this.lineCap}" stroke-linejoin="${this.lineJoin}"`+this._alpha();
    if(this.dash.length) a+=` stroke-dasharray="${this.dash.join(" ")}"`;
    this.elems.push(`<path d="${this._d()}" ${a}/>`);
  }
  fill(){
    if(this.path.length<2) return;
    this.elems.push(`<path d="${this._d()}" fill="${this.fillStyle}" stroke="none"${this._alpha()}/>`);
  }
  strokeRect(x,y,w,h){
    this.beginPath();
    this.moveTo(x,y); this.lineTo(x+w,y); this.lineTo(x+w,y+h); this.lineTo(x,y+h);
    this.path.push(["Z"]);
    this.stroke();
  }
  fillRect(x,y,w,h){
    this.beginPath();
    this.moveTo(x,y); this.lineTo(x+w,y); this.lineTo(x+w,y+h); this.lineTo(x,y+h);
    this.path.push(["Z"]);
    this.fill();
  }
  setLineDash(arr){ this.dash=arr; }
  clearRect(){ /* SVG 无需清除 */ }
  fillText(t,x,y){
    const esc=String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const size=parseFloat(this.font)||16;
    const[a,b,c,d,e,f]=this.ctm;
    this.elems.push(`<text transform="matrix(${a.toFixed(4)} ${b.toFixed(4)} ${c.toFixed(4)} ${d.toFixed(4)} ${e.toFixed(2)} ${f.toFixed(2)})"`+
      ` x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family="Menlo,monospace" font-size="${size}"`+
      ` fill="${this.fillStyle}"${this._alpha()}>${esc}</text>`);
  }
  toSVG(w,h){
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n`+
      this.elems.join("\n")+`\n</svg>`;
  }
}

/* ============================================================
   渲染主流程：对称通过「种子重绘 + 几何变换」实现，
   每个副本都是真实矢量，canvas / SVG 通用
============================================================ */
const GENS={grid:genGrid,golden:genGolden,fibonacci:genFibonacci,tangent:genTangent,field:genField,projection:genProjection};

function runGenerators(bx,by,bw,bh){
  let mode=state.mode;
  if(mode==="mix"){
    const keys=Object.keys(GENS);
    const first=pick(keys), layered=chance(.4), second=pick(keys);
    let bilateral=GENS[first](bx,by,bw,bh);
    if(state.symmetry===0&&layered){
      T.save(); T.globalAlpha=0.4;             // 第二层淡化为陪衬
      bilateral=GENS[second](bx,by,bw,bh)&&bilateral;
      T.restore();
    }
    return bilateral;
  }
  return GENS[mode](bx,by,bw,bh);
}

function drawScene(target,scaleFactor){
  T=target;
  T.setTransform(scaleFactor,0,0,scaleFactor,0,0);
  T.fillStyle=bg(); T.fillRect(0,0,W,H);
  T.fillStyle=fg(); T.strokeStyle=fg();
  T.lineWidth=state.lineWidth*(W/1600);
  T.lineCap="round"; T.lineJoin="round";
  const m=state.margin*Math.min(W,H);
  const rot=state.rotation*Math.PI/180;
  const sym=state.symmetry;
  // 旋转对称在居中的正方形里构图，转过去的副本才不会被画幅裁掉
  let bx=m, by=m, bw=W-2*m, bh=H-2*m;
  if(sym>=2){ const S=Math.min(bw,bh); bx=(W-S)/2; by=(H-S)/2; bw=bh=S; }
  // 每个副本都用同一个种子重画、同一个透明度：副本之间严格全等，对称才成立
  function pass(angle,mx,my,alpha,labels){
    reseed(seed);
    suppressLabels=!labels;
    T.save();
    T.globalAlpha=alpha;
    T.translate(W/2,H/2); T.rotate(angle);
    if(mx||my) T.scale(mx?-1:1,my?-1:1);
    T.translate(-W/2,-H/2);
    const bilateral=runGenerators(bx,by,bw,bh);
    T.restore();
    return bilateral;
  }
  if(sym===0){
    pass(rot,false,false,1,true);
  }else if(sym===1){
    // 镜像：本身已左右对称的构图改做上下镜像，否则做左右镜像
    const bilateral=pass(rot,false,false,1,true);
    pass(rot,!bilateral,bilateral,1,false);
  }else{
    const n=sym===2?4:sym===3?6:8;
    const a=n===4?0.8:n===6?0.6:0.5;           // 份数越多整体越淡，但各份一致
    for(let k=0;k<n;k++) pass(rot+k*TAU/n,false,false,a,false);
    if(sym>=3) for(let k=0;k<n;k++) pass(rot+(k+0.5)*TAU/n,true,false,a,false);
  }
  suppressLabels=false;
}

function render(){
  drawScene(ctx,1);
  document.getElementById("canvasMeta").textContent=W+" × "+H;
  // 仅在非聚焦时刷新种子框，避免覆盖用户输入
  const si=document.getElementById("seedInput");
  if(document.activeElement!==si) si.value=seed;
}

/* ============================================================
   控制面板 UI
============================================================ */
const panel=document.getElementById("panel");
const tabsEl=document.getElementById("modeTabs");

MODES.forEach(m=>{
  const b=document.createElement("button");
  b.textContent=m.label;
  b.dataset.id=m.id;
  if(m.id===state.mode)b.classList.add("active");
  b.onclick=()=>{
    state.mode=m.id;
    tabsEl.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.id===m.id));
    buildPanel();
    render();
  };
  tabsEl.appendChild(b);
});

function makeGroup(title,parent){
  const g=document.createElement("div");
  g.className="group";
  g.innerHTML=`<div class="group-title">${title}</div>`;
  (parent||panel).appendChild(g);
  return g;
}
function sliderCtrl(parent,p){
  const div=document.createElement("div");
  div.className="ctrl";
  div.innerHTML=`<label>${p.label}<span class="val">${state[p.key]}</span></label>`;
  const inp=document.createElement("input");
  inp.type="range"; inp.min=p.min; inp.max=p.max; inp.step=p.step; inp.value=state[p.key];
  inp.oninput=()=>{
    state[p.key]=parseFloat(inp.value);
    div.querySelector(".val").textContent=inp.value;
    render();
  };
  div.appendChild(inp);
  parent.appendChild(div);
  return inp;
}
function toggleCtrl(parent,lbl,key){
  const div=document.createElement("div");
  div.className="toggle-row";
  div.innerHTML=`<span>${lbl}</span>
    <label class="switch"><input type="checkbox" ${state[key]?"checked":""}><span class="slider-sw"></span></label>`;
  div.querySelector("input").onchange=e=>{ state[key]=e.target.checked; render(); };
  parent.appendChild(div);
  return div.querySelector("input");
}

/* ---- 动态参数区（随模式重建；操作/模式/种子区为静态 HTML） ---- */
const dynPanel=document.getElementById("dynPanel");
const aspSel=document.getElementById("aspSel");

function buildPanel(){
  dynPanel.innerHTML="";
  const cfg=MODE_CONFIG[state.mode];
  // 结构/笔触/构图滑杆（按 show 白名单 + range 覆盖量程）
  const byGroup={};
  PARAMS.forEach(p=>{
    if(!cfg.show.includes(p.key)) return;
    const ov=cfg.range[p.key]||{};
    const eff=Object.assign({},p,ov);
    // 值夹取到有效量程
    if(state[p.key]<eff.min) state[p.key]=eff.min;
    if(state[p.key]>eff.max) state[p.key]=eff.max;
    if(!byGroup[p.group]) byGroup[p.group]=makeGroup(p.group,dynPanel);
    sliderCtrl(byGroup[p.group],eff);
  });
  // 元素开关（按 hide 黑名单）
  const gSw=makeGroup("元素",dynPanel);
  const toggles=[["箭头","arrows"],["字母标注","labels"],["辅助虚线","construction"]];
  toggles.forEach(([lbl,key])=>{
    if(cfg.hide.includes(key)) return;
    toggleCtrl(gSw,lbl,key);
  });
}

/* ============================================================
   事件
============================================================ */
function randomizeParams(){
  const cfg=MODE_CONFIG[state.mode];
  PARAMS.forEach(p=>{
    if(!cfg.show.includes(p.key)) return;   // 只随机当前模式真实生效的参数
    const ov=cfg.range[p.key]||{};
    const mn=(ov.min!==undefined?ov.min:p.min), mx=(ov.max!==undefined?ov.max:p.max);
    const v=mn+R()*(mx-mn);
    state[p.key]=p.step>=1?Math.round(v):+(Math.round(v/p.step)*p.step).toFixed(2);
  });
  // 随机限幅：防止极限组合糊成一团（同时不超过模式量程）
  const clamp=(k,c)=>{const ov=cfg.range[k]||{};const mx=(ov.max!==undefined?ov.max:PARAMS.find(p=>p.key===k).max);state[k]=Math.max(ov.min!==undefined?ov.min:PARAMS.find(p=>p.key===k).min,Math.min(state[k],c,mx));};
  if(cfg.show.includes("complexity")) clamp("complexity",9);
  if(cfg.show.includes("density"))    clamp("density",9);
  if(cfg.show.includes("circleCount"))clamp("circleCount",26);
  if(cfg.show.includes("symmetry"))   clamp("symmetry",2);   // 高对称留手动
  if(cfg.show.includes("jitter"))     clamp("jitter",0.35);
  if(cfg.show.includes("lineWidth"))  clamp("lineWidth",3);
  buildPanel();   // 重建滑杆以刷新显示值
}
document.getElementById("btnRandom").onclick=()=>{
  reseed((Math.random()*1e9)|0);
  randomizeParams();
  render();
};
document.getElementById("btnReseed").onclick=()=>{
  reseed((Math.random()*1e9)|0);
  render();
};
document.getElementById("btnDice").onclick=()=>{
  reseed((Math.random()*1e9)|0);
  render();
};
document.getElementById("seedInput").onchange=e=>{
  const v=parseInt(e.target.value);
  if(!isNaN(v)){ reseed(v); render(); }
};
document.getElementById("btnInvert").onclick=()=>{
  state.dark=!state.dark;
  document.getElementById("invertTxt").textContent=state.dark?"黑底白线":"白底黑线";
  render();
};
aspSel.onchange=()=>{ setAspect(aspSel.value); render(); };
document.getElementById("btnExportPNG").onclick=()=>{
  const s=parseInt(document.getElementById("scaleSel").value)||1;
  const c2=document.createElement("canvas");
  c2.width=W*s; c2.height=H*s;
  const c2x=c2.getContext("2d");
  drawScene(c2x,s);
  const a=document.createElement("a");
  a.download=`geometry-${state.mode}-${seed}-${s}x.png`;
  a.href=c2.toDataURL("image/png");
  a.click();
};
document.getElementById("btnExportSVG").onclick=()=>{
  const s=new SVGCtx();
  drawScene(s,1);
  const blob=new Blob([s.toSVG(W,H)],{type:"image/svg+xml;charset=utf-8"});
  const a=document.createElement("a");
  a.download=`geometry-${state.mode}-${seed}.svg`;
  a.href=URL.createObjectURL(blob);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),8000);
};

/* 首次渲染 */
const urlMode=new URLSearchParams(location.search).get("mode");
if(urlMode&&MODES.some(m=>m.id===urlMode)){
  state.mode=urlMode;
  tabsEl.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.id===urlMode));
}
setAspect("1:1");
buildPanel();   // 首次按当前模式构建专属参数面板
render();
