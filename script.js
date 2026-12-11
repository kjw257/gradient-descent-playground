(()=>{'use strict';
const $=id=>document.getElementById(id),can=$('plot'),ctx=can.getContext('2d');
let alpha=0.20,beta=0,point,velocity,path,timer=null;
// Surface definitions. Coordinates on the Canvas depend on the selected surface.
let surfaceKey='round';
let surface;

const surfaces={
  round:{
    name:'A — Round Bowl',
    description:'Same curvature in both directions; compare step sizes.',
    start:{x:3.6,y:2.5},alpha:0.20,
    bounds:{xmin:-6,xmax:6,ymin:-4.3,ymax:4.3},
    levels:[0.25,0.55,1,1.8,3,5,8,12,18,26,38,54],
    minima:[{x:0,y:0}],
    loss:p=>0.5*(p.x*p.x+p.y*p.y),
    gradient:p=>({x:p.x,y:p.y}),
    contour:(level,angle)=>({
      x:Math.sqrt(2*level)*Math.cos(angle),
      y:Math.sqrt(2*level)*Math.sin(angle)
    })
  },
  narrow:{
    name:'B — Narrow Valley',
    description:'The steep y-direction creates zig-zagging; momentum can smooth it.',
    start:{x:3.6,y:2.5},alpha:0.12,
    bounds:{xmin:-6,xmax:6,ymin:-4.3,ymax:4.3},
    levels:[0.25,0.55,1,1.8,3,5,8,12,18,26,38,54],
    minima:[{x:0,y:0}],
    loss:p=>0.5*(p.x*p.x+8*p.y*p.y),
    gradient:p=>({x:p.x,y:8*p.y}),
    contour:(level,angle)=>({
      x:Math.sqrt(2*level)*Math.cos(angle),
      y:Math.sqrt(level/4)*Math.sin(angle)
    })
  },
  rough:{
    name:'C — Irregular Ripples',
    description:'Fixed multi-frequency ripples form irregular traps and steeper patches.',
    start:{x:2.6,y:1.5},alpha:0.14,
    bounds:{xmin:-3.5,xmax:3.5,ymin:-2.8,ymax:2.8},
    levels:[0.08,0.16,0.26,0.4,0.55,0.7,0.9,1.15,1.5,1.9,2.4,3.1],
    minima:[{x:0,y:0}],
    // All terms are nonnegative, so the global minimum is at (0, 0).
    // This is deterministic spatial roughness, not freshly sampled noise per step.
    loss:p=>0.12*(p.x*p.x+p.y*p.y)+0.22*(
      1-Math.cos(3*p.x+0.8*p.y)+
      0.7*(1-Math.cos(2.2*p.y-0.5*p.x))+
      0.45*(1-Math.cos(4.3*p.x-1.3*p.y))
    ),
    gradient:p=>({
      x:0.24*p.x+0.22*(
        3*Math.sin(3*p.x+0.8*p.y)-
        0.35*Math.sin(2.2*p.y-0.5*p.x)+
        1.935*Math.sin(4.3*p.x-1.3*p.y)
      ),
      y:0.24*p.y+0.22*(
        0.8*Math.sin(3*p.x+0.8*p.y)+
        1.54*Math.sin(2.2*p.y-0.5*p.x)-
        0.585*Math.sin(4.3*p.x-1.3*p.y)
      )
    })
  }
};

surface=surfaces[surfaceKey];
const loss=p=>surface.loss(p);
const SX=x=>(x-surface.bounds.xmin)/(surface.bounds.xmax-surface.bounds.xmin)*can.width;
const SY=y=>(surface.bounds.ymax-y)/(surface.bounds.ymax-surface.bounds.ymin)*can.height;

const LOSS_THRESHOLD=1e-6;

function formatLoss(l){
  if(!Number.isFinite(l)) return String(l);
  if(l<=LOSS_THRESHOLD) return '0';
  if(l<0.0001) return l.toExponential(3);
  return l.toFixed(4);
}

function reset(){
  stop();
  point={...surface.start};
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
  else if(Math.hypot(surface.gradient(point).x,surface.gradient(point).y)<1e-5){
    msg='Nearly stationary above the global threshold: this may be a local minimum.';
    stop();
  }
  else if(l>loss(path[0])*1.1){
    msg='The loss is now higher than when you started. This is not guaranteed to recover.';
  }
  else{
    msg='Watch how the steep direction influences each step.';
  }
  $('status').textContent=msg;
}

function step(render=true){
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
  if(render) update();
}

// Non-circular contours: use marching squares on a fixed grid.
// The four edge crossings are interpolated where loss equals the requested level.
let contourCache={};

function sampledContours(){
  if(contourCache[surfaceKey]) return contourCache[surfaceKey];

  const b=surface.bounds,nx=145,ny=115;
  const dx=(b.xmax-b.xmin)/nx,dy=(b.ymax-b.ymin)/ny;
  const values=[];

  for(let j=0;j<=ny;j++){
    const row=[];
    for(let i=0;i<=nx;i++){
      row.push(loss({x:b.xmin+i*dx,y:b.ymin+j*dy}));
    }
    values.push(row);
  }

  const result=[];
  for(const level of surface.levels){
    const segments=[];
    for(let j=0;j<ny;j++){
      for(let i=0;i<nx;i++){
        const x=b.xmin+i*dx,y=b.ymin+j*dy;
        const corners=[
          {x,y,v:values[j][i]},
          {x:x+dx,y,v:values[j][i+1]},
          {x:x+dx,y:y+dy,v:values[j+1][i+1]},
          {x,y:y+dy,v:values[j+1][i]}
        ];
        const crossings=[];
        for(let e=0;e<4;e++){
          const a=corners[e],c=corners[(e+1)%4];
          if((a.v<level)!==(c.v<level)){
            const t=(level-a.v)/(c.v-a.v);
            crossings.push({x:a.x+t*(c.x-a.x),y:a.y+t*(c.y-a.y)});
          }
        }
        if(crossings.length===2){
          segments.push([crossings[0],crossings[1]]);
        }
        else if(crossings.length===4){
          // Ambiguous cells only affect the local line connection.
          segments.push([crossings[0],crossings[1]]);
          segments.push([crossings[2],crossings[3]]);
        }
      }
    }
    result.push(segments);
  }

  contourCache[surfaceKey]=result;
  return result;
}

function draw(){
  const w=can.width,h=can.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#0e192c';
  ctx.fillRect(0,0,w,h);
  ctx.save();
  const levels=surface.levels;
  if(surface.contour){
    for(let i=0;i<levels.length;i++){
      const val=levels[i];
      ctx.beginPath();
      for(let j=0;j<=360;j++){
        const a=2*Math.PI*j/360;
        const contourPoint=surface.contour(val,a);
        const xx=contourPoint.x,yy=contourPoint.y;
        if(j===0) ctx.moveTo(SX(xx),SY(yy));
        else ctx.lineTo(SX(xx),SY(yy));
      }
      ctx.strokeStyle=`rgba(74,151,202,${0.74-i*0.025})`;
      ctx.lineWidth=1.4;
      ctx.stroke();
    }
  }
  else{
    const contourLines=sampledContours();
    for(let i=0;i<contourLines.length;i++){
      ctx.beginPath();
      for(const segment of contourLines[i]){
        ctx.moveTo(SX(segment[0].x),SY(segment[0].y));
        ctx.lineTo(SX(segment[1].x),SY(segment[1].y));
      }
      ctx.strokeStyle=`rgba(74,151,202,${0.74-i*0.025})`;
      ctx.lineWidth=1.4;
      ctx.stroke();
    }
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
  ctx.lineJoin='miter';
  ctx.stroke();
  ctx.fillStyle='#61e1c0';
  for(const minimum of surface.minima){
    ctx.beginPath();
    ctx.arc(SX(minimum.x),SY(minimum.y),6,0,Math.PI*2);
    ctx.fill();
  }
  ctx.fillStyle='#b1d8ff';
  ctx.beginPath();ctx.arc(SX(point.x),SY(point.y),6,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle='#fbbf77';
  ctx.beginPath();
  ctx.arc(SX(path[0].x),SY(path[0].y),4,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

// Surface selector: same details/summary/button structure as the presets.
function chooseSurface(key){
  surfaceKey=key;
  surface=surfaces[key];
  $('surface-selector-label').textContent=surface.name;
  $('surface-description').textContent=surface.description;

  document.querySelectorAll('[data-surface]').forEach(button=>{
    button.setAttribute('aria-current',String(button.dataset.surface===key));
  });

  $('surface-selector').open=false;
  alpha=surface.alpha;
  beta=0;
  $('lr').value=alpha.toFixed(2);
  $('beta').value=beta.toFixed(2);
  $('lrval').textContent=alpha.toFixed(2);
  $('betaval').textContent=beta.toFixed(2);
  populateExperiments();
  reset();
}

document.querySelectorAll('[data-surface]').forEach(button=>{
  button.addEventListener('click',()=>chooseSurface(button.dataset.surface));
});

// Guided experiments: each surface uses the same selector and preset button structure.
// Presets only set alpha and beta. The optimization algorithm is unchanged.
const experiments={
  round:{
    1:{
      title:'01 — Momentum helps a lot',
      description:'At α = 1.95, GD takes 157 steps; a little momentum needs only 10.',
      variants:[
        {label:'GD · 157 steps',alpha:1.95,beta:0},
        {label:'Momentum · 10 steps',alpha:1.95,beta:0.20}
      ]
    },
    2:{
      title:'02 — Momentum can be slower',
      description:'At α = 0.20, more momentum can actually take longer.',
      variants:[
        {label:'GD · 37 steps',alpha:0.20,beta:0},
        {label:'Momentum · 46 steps',alpha:0.20,beta:0.80}
      ]
    },
    3:{
      title:'03 — A step too large',
      description:'At α = 2.10, GD diverges; moderate momentum makes it converge.',
      variants:[
        {label:'GD · diverges',alpha:2.10,beta:0},
        {label:'Momentum · 11 steps',alpha:2.10,beta:0.20}
      ]
    }
  },
  narrow:{
    1:{
      title:'01 — Zig-zag versus momentum',
      description:'At α = 0.24, steep y-gradients make GD zig-zag; momentum damps oscillation.',
      variants:[
        {label:'GD · 103 steps',alpha:0.24,beta:0},
        {label:'Momentum · 24 steps',alpha:0.24,beta:0.30}
      ]
    }
  },
  rough:{
    1:{
      title:'01 — Escaping a local minimum',
      description:'At α = 0.85, more momentum changes the destination from a local minimum to the global one.',
      variants:[
        {label:'β 0.30 · local',alpha:0.85,beta:0.30},
        {label:'β 0.85 · global',alpha:0.85,beta:0.85}
      ]
    },
    2:{
      title:'02 — More is not always better',
      description:'At α = 1.40, momentum β = 0.40, 0.70, 0.95 leads right, center, left respectively. The β = 0.40 path takes about 1,654 steps; use To result to skip the wait.',
      variants:[
        {label:'β 0.40 · right local',alpha:1.40,beta:0.40},
        {label:'β 0.70 · global',alpha:1.40,beta:0.70},
        {label:'β 0.95 · left local',alpha:1.40,beta:0.95}
      ]
    }
  }
};

function clearPresetSelection(){
  document.querySelectorAll('#preset-buttons .selected').forEach(button=>{
    button.classList.remove('selected');
    button.setAttribute('aria-pressed','false');
  });
}

function loadPreset(newAlpha,newBeta,selectedButton){
  alpha=newAlpha;
  beta=newBeta;

  $('lr').value=alpha.toFixed(2);
  $('beta').value=beta.toFixed(2);
  $('lrval').textContent=alpha.toFixed(2);
  $('betaval').textContent=beta.toFixed(2);

  clearPresetSelection();
  selectedButton.classList.add('selected');
  selectedButton.setAttribute('aria-pressed','true');
  reset();
}

function chooseExperiment(number){
  const entries=experiments[surfaceKey];
  const e=entries[number];
  $('preset-selector-label').textContent=e.title;
  $('preset-description').textContent=e.description;

  const variants=$('preset-buttons');
  variants.replaceChildren();

  e.variants.forEach(variant=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=variant.label;
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>loadPreset(variant.alpha,variant.beta,button));
    variants.appendChild(button);
  });

  document.querySelectorAll('[data-experiment]').forEach(button=>{
    button.setAttribute('aria-current',String(button.dataset.experiment===String(number)));
  });

  $('preset-selector').open=false;
}

function populateExperiments(){
  const options=$('experiment-options');
  options.replaceChildren();

  for(const [number,e] of Object.entries(experiments[surfaceKey])){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.experiment=number;
    button.textContent=e.title;
    button.addEventListener('click',()=>chooseExperiment(number));
    options.appendChild(button);
  }

  chooseExperiment(1);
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

chooseSurface('round');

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
// Fast-forward keeps the same step() rule, but redraws only once at the end.
function finishRun(){
  stop();
  for(let i=0;i<2000;i++){
    const l=loss(point);
    if(!Number.isFinite(l)||l>1e8||l<=LOSS_THRESHOLD) break;
    const g=surface.gradient(point);
    if(Math.hypot(g.x,g.y)<1e-5) break;
    if(path.length>2000) break;
    step(false);
  }
  update();
}

$('finish').addEventListener('click',finishRun);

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
