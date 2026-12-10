// 流动的颗粒渐变画布：低分辨率 WebGL 片元着色器，CSS 放大；颗粒由样式层叠加。
// WebGL 不可用、着色器失败或上下文丢失时，页面回退到 CSS 静态渐变。
const vertex = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const fragment = `
precision highp float;
uniform vec2 r;
uniform float t;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){
  float a=.5,s=0.;
  for(int i=0;i<3;i++){s+=a*noise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}
  return s/.875;
}
vec3 acc;
float total;
// 一团柔和的色块：中心沿各自的缓慢轨道漂移，沿流向拉长
void blob(vec2 q,vec2 center,vec2 radius,vec3 color,float strength,vec2 rate,float phase){
  float T=t*.14;
  vec2 d=(q-center-.27*vec2(sin(T*rate.x+phase),cos(T*rate.y+phase*1.7)))/radius;
  float w=strength*exp(-dot(d,d));
  acc+=color*w;total+=w;
}
void main(){
  // 两个方向各取固定跨度，窗口比例变化时色块随之伸缩而不会露出空白
  vec2 p=(gl_FragCoord.xy/r-.5)*vec2(1.6,1.);
  float T=t*.085;
  // 先用低频噪声轻轻扭曲坐标，色块边缘才会像绸面一样起伏流动
  vec2 warp=vec2(fbm(p*1.5+vec2(T,-T*.7)),fbm(p*1.5+vec2(6.3-T*.8,2.1+T*.6)))-.5;
  p+=.5*warp;
  float a=.6;
  vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p; // q.x 沿流向（左下到右上）
  vec3 cream=vec3(.961,.925,.835);
  acc=cream*.36;total=.36;
  blob(q,vec2(-.58,.06),vec2(.42,.22),vec3(.961,.690,.150),1.5,vec2(1.,.8),0.);
  blob(q,vec2(.30,-.34),vec2(.58,.26),vec3(.973,.792,.380),1.0,vec2(.7,1.1),1.9);
  blob(q,vec2(.12,.46),vec2(.50,.20),vec3(.973,.812,.440),.85,vec2(.9,.6),3.4);
  blob(q,vec2(-.22,.27),vec2(.56,.10),vec3(.250,.520,.860),1.7,vec2(.8,1.2),.7);
  blob(q,vec2(.56,.02),vec2(.40,.09),vec3(.300,.570,.880),1.35,vec2(1.1,.7),2.6);
  blob(q,vec2(.74,.34),vec2(.46,.20),vec3(.600,.770,.930),.9,vec2(.6,.9),4.4);
  blob(q,vec2(-.40,-.46),vec2(.50,.24),vec3(.850,.885,.905),.8,vec2(.9,1.),5.2);
  blob(q,vec2(.08,.13),vec2(.50,.09),vec3(.985,.975,.955),.9,vec2(1.2,.9),1.2);
  gl_FragColor=vec4(acc/total,1.);
}`;

export function startBackdrop(canvas, { isPaused = () => false } = {}) {
  let gl;
  try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); } catch { gl = null; }
  if (!gl) return;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vs = compile(gl.VERTEX_SHADER, vertex);
  const fs = compile(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return;
  const program = gl.createProgram();
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uResolution = gl.getUniformLocation(program, 'r');
  const uTime = gl.getUniformLocation(program, 't');

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const origin = 60; // 起始相位，保证首帧构图饱满
  let elapsed = 0; let last = 0; let frame = 0; let lost = false;
  const resize = () => {
    // 色带本身很柔和，长边约 520px 足够，放大后更平滑也更省电
    const scale = Math.min(1, 520 / Math.max(innerWidth, innerHeight, 1));
    const width = Math.max(2, Math.round(innerWidth * scale));
    const height = Math.max(2, Math.round(innerHeight * scale));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
  };
  const draw = () => {
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uTime, origin + elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('is-live');
  };
  const tick = now => {
    frame = 0;
    if (lost || still.matches || document.hidden) return;
    if (!isPaused() && now - last >= 32) { // 约 30fps
      elapsed += Math.min(now - last, 100) / 1000;
      last = now; draw();
    } else if (isPaused()) last = now;
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    if (lost) return;
    resize(); draw();
    if (!frame && !still.matches && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
  addEventListener('resize', run);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; canvas.classList.remove('is-live'); });
  run();
}
