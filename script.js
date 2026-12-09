(()=>{'use strict';
const $=id=>document.getElementById(id),can=$('plot'),ctx=can.getContext('2d');
let alpha=0.20,beta=0,point,velocity,path,timer=null;
const XMIN=-6,XMAX=6,YMIN=-4.3,YMAX=4.3;
const SX=x=>(x-XMIN)/(XMAX-XMIN)*can.width;
const SY=y=>(YMAX-y)/(YMAX-YMIN)*can.height;
const surfaces = {
  round: {
    name: "Round Bowl",
    loss: p => 0.5*(p.x*p.x+p.y*p.y),
    gradient: p => ({x:p.x, y:p.y}),
    contour: (level, angle) => ({
      x: Math.sqrt(2*level)*Math.cos(angle),
      y: Math.sqrt(2*level)*Math.sin(angle)
    })
  }
};
const surface=surfaces.round;
const loss=p=>surface.loss(p);

function reset(){
  stop();
  point={x:3.6,y:2.5};
  velocity={x:0,y:0};
  path=[{...point}];
  update();
}

function stop(){
  if(timer!==null){
    clearInterval(timer);
    timer=null;
  } 
  $('run').textContent='▶ Run';
}

function update(){
  draw();
  $('iter').textContent=path.length-1;
  $('loss').textContent=loss(point).toFixed(4);
  $('px').textContent=point.x.toFixed(2);
  $('py').textContent=point.y.toFixed(2);
  const l=loss(point);
  let msg;
  if(!Number.isFinite(l)||l>1e8){
    msg='The loss is exploding: the chosen step size is unstable.';
    stop();
  }
  else if(l<0.000001){
    msg='The parameters have reached the neighborhood of the minimum.';
    stop();
  }
  else if(path.length===1){
    msg='Press Run or Step once to begin.';
  }
  else if(l>loss(path[0])*1.1){
    msg='The loss is now higher than when you started. This is not guaranteed to recover.';
  }
  else{
    msg='Watch how the steep direction influences each step.';
  }
  $('status').textContent=msg;
}

function step(){
  if(path.length>2000){
    stop();
    return;
  }
  const gradient=surface.gradient(point);
  const gx=gradient.x,gy=gradient.y;
  velocity.x=beta*velocity.x+(1-beta)*gx;
  velocity.y=beta*velocity.y+(1-beta)*gy;
  point={x:point.x-alpha*velocity.x,y:point.y-alpha*velocity.y};
  path.push({...point});
  update();
}

function draw(){
  const w=can.width,h=can.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#0e192c';
  ctx.fillRect(0,0,w,h);
  ctx.save();
  const levels=[0.25,0.55,1,1.8,3,5,8,12,18,26,38,54];
  for(let i=0;i<levels.length;i++){
    let val=levels[i];
    ctx.beginPath();
    for(let j=0;j<=360;j++){
      const a=2*Math.PI*j/360;
      const contourPoint=surface.contour(val,a);
      const xx=contourPoint.x,yy=contourPoint.y;
      if(j===0) ctx.moveTo(SX(xx),SY(yy));
      else ctx.lineTo(SX(xx),SY(yy));
    }
    ctx.strokeStyle=`rgba(74,151,202,${0.74-i*0.025})`;
    ctx.lineWidth=1.4;ctx.stroke();
  }
  ctx.strokeStyle='#697fa355';ctx.beginPath();
  ctx.moveTo(SX(0),0);ctx.lineTo(SX(0),h);
  ctx.moveTo(0,SY(0));ctx.lineTo(w,SY(0));
  ctx.stroke();
  ctx.font='14px Consolas, "Courier New", monospace';
  ctx.fillStyle='#9aafca';
  ctx.fillText('parameter x',w-110,h-14);
  ctx.save();
  ctx.translate(20,115);
  ctx.rotate(-Math.PI/2);
  ctx.fillText('parameter y',0,0);
  ctx.restore();
  ctx.beginPath();
  let added=0;
  for(const p of path){
    const xx=SX(p.x),yy=SY(p.y);
    if(!Number.isFinite(xx)||!Number.isFinite(yy)||Math.abs(xx)>1e6||Math.abs(yy)>1e6)break;
    if(added===0)ctx.moveTo(xx,yy);
    else ctx.lineTo(xx,yy);
    added++;
  }
  ctx.strokeStyle='#fbbf77';
  ctx.lineWidth=3;
  ctx.lineJoin='round';
  ctx.stroke();
  ctx.fillStyle='#61e1c0';
  ctx.beginPath();
  ctx.arc(SX(0),SY(0),6,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#b1d8ff';
  ctx.beginPath();ctx.arc(SX(point.x),SY(point.y),6,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#fbbf77';
  ctx.beginPath();
  ctx.arc(SX(path[0].x),SY(path[0].y),4,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

$('lr').addEventListener(
  'input',e=>{
    alpha=Number(e.target.value);
    $('lrval').textContent=alpha.toFixed(2);
    reset();
  }
);
$('beta').addEventListener(
  'input',e=>{
    beta=Number(e.target.value);
    $('betaval').textContent=beta.toFixed(2);
    reset();
  }
);
$('run').addEventListener(
  'click',()=>{
    if(timer!==null){
      stop();
      return;
    }
    timer=setInterval(step,120);
    $('run').textContent='Ⅱ Pause';
  }
);
$('step').addEventListener(
  'click',()=>{
    stop();
    step();
  }
);
$('reset').addEventListener('click',reset);
reset();
})();
