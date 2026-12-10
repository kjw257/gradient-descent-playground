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
const LOSS_THRESHOLD=1e-6;

function formatLoss(l){
  if(!Number.isFinite(l)) return String(l);
  if(l<=LOSS_THRESHOLD) return '0';
  if(l<0.0001) return l.toExponential(3);
  return l.toFixed(4);
}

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
  $('loss').textContent=formatLoss(loss(point));
  $('px').textContent=point.x.toFixed(2);
  $('py').textContent=point.y.toFixed(2);
  const l=loss(point);
  let msg;
  if(!Number.isFinite(l)||l>1e8){
    msg='The loss is exploding: the chosen step size is unstable.';
    stop();
  }
  else if(l<=LOSS_THRESHOLD){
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

// Guided experiments: select one compact preset and choose its GD or momentum run.
// Existing gradient descent mathematics, draw(), reset(), and step() stay unchanged.
const experiments={
  1:{
    title:'01 — Momentum helps a lot',
    description:'At α = 1.95, plain GD oscillates for many steps; a little momentum helps.',
    alpha:1.95,gdBeta:0.00,momentumBeta:0.20,
    gdLabel:'GD · 157 steps',momentumLabel:'Momentum · 10 steps'
  },
  2:{
    title:'02 — Momentum can be slower',
    description:'At α = 0.20, retaining earlier gradients can slow convergence.',
    alpha:0.20,gdBeta:0.00,momentumBeta:0.80,
    gdLabel:'GD · 37 steps',momentumLabel:'Momentum · 46 steps'
  },
  3:{
    title:'03 — A step too large',
    description:'At α = 2.10, plain GD diverges while this momentum configuration converges.',
    alpha:2.10,gdBeta:0.00,momentumBeta:0.20,
    gdLabel:'GD · diverges',momentumLabel:'Momentum · 11 steps'
  }
};

function clearPresetSelection(){
  document.querySelectorAll('.preset-buttons .selected').forEach(button=>{
    button.classList.remove('selected');
    button.setAttribute('aria-pressed','false');
  });
}

function loadPreset(newAlpha,newBeta){
  alpha=newAlpha;
  beta=newBeta;

  $('lr').value=alpha.toFixed(2);
  $('beta').value=beta.toFixed(2);
  $('lrval').textContent=alpha.toFixed(2);
  $('betaval').textContent=beta.toFixed(2);

  document.querySelectorAll('[data-alpha][data-beta]').forEach(button=>{
    const matches=Number(button.dataset.alpha)===alpha && Number(button.dataset.beta)===beta;
    button.classList.toggle('selected',matches);
    button.setAttribute('aria-pressed',String(matches));
  });
  reset();
}

function chooseExperiment(number){
  const e=experiments[number];
  $('preset-selector-label').textContent=e.title;
  $('preset-description').textContent=e.description;

  const gd=$('preset-gd');
  const momentum=$('preset-momentum');
  gd.dataset.alpha=String(e.alpha);
  gd.dataset.beta=String(e.gdBeta);
  gd.textContent=e.gdLabel;
  momentum.dataset.alpha=String(e.alpha);
  momentum.dataset.beta=String(e.momentumBeta);
  momentum.textContent=e.momentumLabel;

  document.querySelectorAll('[data-experiment]').forEach(button=>{
    button.setAttribute('aria-current',String(button.dataset.experiment===String(number)));
  });

  $('preset-selector').open=false;
  clearPresetSelection();
}

function showExperimentTab(tab){
  const guided=tab==='presets';
  $('preset-panel').hidden=!guided;
  $('manual-intro').hidden=guided;
  $('tab-manual').classList.toggle('active',!guided);
  $('tab-presets').classList.toggle('active',guided);
  $('tab-manual').setAttribute('aria-selected',String(!guided));
  $('tab-presets').setAttribute('aria-selected',String(guided));
  if(!guided) $('preset-selector').open=false;
}

$('tab-manual').addEventListener('click',()=>showExperimentTab('manual'));
$('tab-presets').addEventListener('click',()=>showExperimentTab('presets'));

document.querySelectorAll('[data-experiment]').forEach(button=>{
  button.addEventListener('click',()=>chooseExperiment(button.dataset.experiment));
});

document.querySelectorAll('[data-alpha][data-beta]').forEach(button=>{
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{
    loadPreset(Number(button.dataset.alpha),Number(button.dataset.beta));
  });
});

chooseExperiment(1);

$('lr').addEventListener(
  'input',e=>{
    alpha=Number(e.target.value);
    clearPresetSelection();
    $('lrval').textContent=alpha.toFixed(2);
    reset();
  }
);
$('beta').addEventListener(
  'input',e=>{
    beta=Number(e.target.value);
    clearPresetSelection();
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
