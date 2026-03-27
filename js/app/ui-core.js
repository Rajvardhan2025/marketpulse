// ========== MOBILE SIDEBAR TOGGLE ==========
function toggleSidebar(){
  const sb=document.getElementById('sidebar');
  const ov=document.getElementById('sidebar-overlay');
  const fab=document.getElementById('mobile-menu-fab');
  const open=sb.classList.contains('-translate-x-full');
  sb.classList.toggle('-translate-x-full',!open);
  sb.classList.toggle('translate-x-0',open);
  ov.classList.toggle('hidden',!open);
  if(fab) fab.classList.toggle('hidden',open);
}

// ========== SIDEBAR NAV ==========
function navClick(el){
  document.querySelectorAll('.sidebar-link').forEach(a=>{
    a.classList.remove('active');
    a.querySelector('.sidebar-icon').classList.remove('text-blue-500');
    a.querySelector('.sidebar-icon').classList.add('text-gray-400');
    a.classList.add('text-gray-500');
  });
  el.classList.add('active');
  el.classList.remove('text-gray-500');
  el.querySelector('.sidebar-icon').classList.remove('text-gray-400');
  el.querySelector('.sidebar-icon').classList.add('text-blue-500');
  const target=el.getAttribute('data-target');
  if(target){
    const sec=document.getElementById(target);
    if(sec) sec.scrollIntoView({behavior:'smooth',block:'start'});
  }
  // Close sidebar on mobile after nav click
  if(window.innerWidth<1024){
    const sb=document.getElementById('sidebar');
    sb.classList.add('-translate-x-full');
    sb.classList.remove('translate-x-0');
    document.getElementById('sidebar-overlay').classList.add('hidden');
  }
}

// ========== CLOCK ==========
function updateClock(){
  const n=new Date();
  document.getElementById('clock').textContent=n.toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
}
updateClock();setInterval(updateClock,1000);

// ========== GLOBAL TABS ==========
function switchG(id,btn){
  ['jp','in','cn'].forEach(k=>{
    document.getElementById('gp-'+k).classList.toggle('hidden',k!==id);
  });
  document.querySelectorAll('.tab-btn-g').forEach(b=>{
    b.classList.remove('tab-active','text-blue-600','font-semibold');
    b.classList.add('text-gray-400','border-transparent');
  });
  btn.classList.add('tab-active');
  btn.classList.remove('text-gray-400','border-transparent');
}

// ========== CHARTS (stored for updating) ==========
const yieldChart = new Chart(document.getElementById('yieldChart'),{
  type:'line',
  data:{
    labels:['1M','3M','6M','1Y','2Y','3Y','5Y','7Y','10Y','20Y','30Y'],
    datasets:[{
      label:'Current',data:[3.52,3.48,3.50,3.55,3.78,3.95,4.08,4.18,4.27,4.62,4.90],
      borderColor:'#2563eb',backgroundColor:'rgba(37,99,235,0.15)',fill:true,tension:0.35,
      pointRadius:4,pointBackgroundColor:'#2563eb',pointBorderColor:'#fff',pointBorderWidth:2,borderWidth:2.5
    },{
      label:'1 Month Ago',data:[3.55,3.52,3.49,3.50,3.62,3.78,3.90,4.02,4.08,4.45,4.72],
      borderColor:'#4b5563',backgroundColor:'transparent',borderDash:[5,5],tension:0.35,pointRadius:0,borderWidth:1.5
    }]
  },
  options:{
    responsive:true,maintainAspectRatio:false,
    plugins:{legend:{display:true,position:'top',align:'end',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:6,font:{family:'Inter',size:11},color:'#9ca3af',padding:16}}},
    scales:{
      x:{grid:{color:'rgba(255,255,255,0.06)'},ticks:{color:'#9ca3af',font:{family:'JetBrains Mono',size:10}}},
      y:{grid:{color:'rgba(255,255,255,0.06)'},ticks:{color:'#9ca3af',font:{family:'JetBrains Mono',size:10},callback:v=>v.toFixed(1)+'%'},min:3.2,max:5.2}
    },
    interaction:{intersect:false,mode:'index'}
  }
});

function makeIntradayChart(canvasId, color){
  return new Chart(document.getElementById(canvasId),{
    type:'line',
    data:{labels:[],datasets:[{
      data:[],
      borderColor:color,
      backgroundColor:'transparent',
      fill:true,tension:0.3,pointRadius:0,borderWidth:2
    }]},
    options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false}},
      scales:{
        x:{grid:{display:false},ticks:{color:'#9ca3af',font:{family:'JetBrains Mono',size:9},maxTicksLimit:8}},
        y:{grid:{color:'rgba(255,255,255,0.06)'},ticks:{color:'#9ca3af',font:{family:'JetBrains Mono',size:10},callback:v=>v.toLocaleString()}}
      },
      interaction:{intersect:false,mode:'index'}
    }
  });
}
const spChart = makeIntradayChart('spChart','#10b981');
const nasdaqChart = makeIntradayChart('nasdaqChart','#8b5cf6');
const niftyChart = makeIntradayChart('niftyChart','#f59e0b');

// ========== HISTORICAL INDEX CHARTS (Yahoo Finance data via yfinance) ==========
const INDEX_DATA = {"NASDAQ":{"5y":[{"date":"2021-04-01","close":13962.68},{"date":"2021-05-01","close":13748.74},{"date":"2021-06-01","close":14503.95},{"date":"2021-07-01","close":14672.68},{"date":"2021-08-01","close":15259.24},{"date":"2021-09-01","close":14448.58},{"date":"2021-10-01","close":15498.39},{"date":"2021-11-01","close":15537.69},{"date":"2021-12-01","close":15644.97},{"date":"2022-01-01","close":14239.88},{"date":"2022-02-01","close":13751.4},{"date":"2022-03-01","close":14220.52},{"date":"2022-04-01","close":12334.64},{"date":"2022-05-01","close":12081.39},{"date":"2022-06-01","close":11028.74},{"date":"2022-07-01","close":12390.69},{"date":"2022-08-01","close":11816.2},{"date":"2022-09-01","close":10575.62},{"date":"2022-10-01","close":10988.15},{"date":"2022-11-01","close":11468.0},{"date":"2022-12-01","close":10466.48},{"date":"2023-01-01","close":11584.55},{"date":"2023-02-01","close":11455.54},{"date":"2023-03-01","close":12221.91},{"date":"2023-04-01","close":12226.58},{"date":"2023-05-01","close":12935.29},{"date":"2023-06-01","close":13787.92},{"date":"2023-07-01","close":14346.02},{"date":"2023-08-01","close":14034.97},{"date":"2023-09-01","close":13219.32},{"date":"2023-10-01","close":12851.24},{"date":"2023-11-01","close":14226.22},{"date":"2023-12-01","close":15011.35},{"date":"2024-01-01","close":15164.01},{"date":"2024-02-01","close":16091.92},{"date":"2024-03-01","close":16379.46},{"date":"2024-04-01","close":15657.82},{"date":"2024-05-01","close":16735.02},{"date":"2024-06-01","close":17732.6},{"date":"2024-07-01","close":17599.4},{"date":"2024-08-01","close":17713.62},{"date":"2024-09-01","close":18189.17},{"date":"2024-10-01","close":18095.15},{"date":"2024-11-01","close":19218.17},{"date":"2024-12-01","close":19310.79},{"date":"2025-01-01","close":19627.44},{"date":"2025-02-01","close":18847.28},{"date":"2025-03-01","close":17299.29},{"date":"2025-04-01","close":17446.34},{"date":"2025-05-01","close":19113.77},{"date":"2025-06-01","close":20369.73},{"date":"2025-07-01","close":21122.45},{"date":"2025-08-01","close":21455.55},{"date":"2025-09-01","close":22660.01},{"date":"2025-10-01","close":23724.96},{"date":"2025-11-01","close":23365.69},{"date":"2025-12-01","close":23241.99},{"date":"2026-01-01","close":23461.82},{"date":"2026-02-01","close":22668.21},{"date":"2026-03-01","close":21647.61}],"4y":[{"date":"2022-04-01","close":12334.64},{"date":"2022-05-01","close":12081.39},{"date":"2022-06-01","close":11028.74},{"date":"2022-07-01","close":12390.69},{"date":"2022-08-01","close":11816.2},{"date":"2022-09-01","close":10575.62},{"date":"2022-10-01","close":10988.15},{"date":"2022-11-01","close":11468.0},{"date":"2022-12-01","close":10466.48},{"date":"2023-01-01","close":11584.55},{"date":"2023-02-01","close":11455.54},{"date":"2023-03-01","close":12221.91},{"date":"2023-04-01","close":12226.58},{"date":"2023-05-01","close":12935.29},{"date":"2023-06-01","close":13787.92},{"date":"2023-07-01","close":14346.02},{"date":"2023-08-01","close":14034.97},{"date":"2023-09-01","close":13219.32},{"date":"2023-10-01","close":12851.24},{"date":"2023-11-01","close":14226.22},{"date":"2023-12-01","close":15011.35},{"date":"2024-01-01","close":15164.01},{"date":"2024-02-01","close":16091.92},{"date":"2024-03-01","close":16379.46},{"date":"2024-04-01","close":15657.82},{"date":"2024-05-01","close":16735.02},{"date":"2024-06-01","close":17732.6},{"date":"2024-07-01","close":17599.4},{"date":"2024-08-01","close":17713.62},{"date":"2024-09-01","close":18189.17},{"date":"2024-10-01","close":18095.15},{"date":"2024-11-01","close":19218.17},{"date":"2024-12-01","close":19310.79},{"date":"2025-01-01","close":19627.44},{"date":"2025-02-01","close":18847.28},{"date":"2025-03-01","close":17299.29},{"date":"2025-04-01","close":17446.34},{"date":"2025-05-01","close":19113.77},{"date":"2025-06-01","close":20369.73},{"date":"2025-07-01","close":21122.45},{"date":"2025-08-01","close":21455.55},{"date":"2025-09-01","close":22660.01},{"date":"2025-10-01","close":23724.96},{"date":"2025-11-01","close":23365.69},{"date":"2025-12-01","close":23241.99},{"date":"2026-01-01","close":23461.82},{"date":"2026-02-01","close":22668.21},{"date":"2026-03-01","close":21647.61}],"3y":[{"date":"2023-04-01","close":12226.58},{"date":"2023-05-01","close":12935.29},{"date":"2023-06-01","close":13787.92},{"date":"2023-07-01","close":14346.02},{"date":"2023-08-01","close":14034.97},{"date":"2023-09-01","close":13219.32},{"date":"2023-10-01","close":12851.24},{"date":"2023-11-01","close":14226.22},{"date":"2023-12-01","close":15011.35},{"date":"2024-01-01","close":15164.01},{"date":"2024-02-01","close":16091.92},{"date":"2024-03-01","close":16379.46},{"date":"2024-04-01","close":15657.82},{"date":"2024-05-01","close":16735.02},{"date":"2024-06-01","close":17732.6},{"date":"2024-07-01","close":17599.4},{"date":"2024-08-01","close":17713.62},{"date":"2024-09-01","close":18189.17},{"date":"2024-10-01","close":18095.15},{"date":"2024-11-01","close":19218.17},{"date":"2024-12-01","close":19310.79},{"date":"2025-01-01","close":19627.44},{"date":"2025-02-01","close":18847.28},{"date":"2025-03-01","close":17299.29},{"date":"2025-04-01","close":17446.34},{"date":"2025-05-01","close":19113.77},{"date":"2025-06-01","close":20369.73},{"date":"2025-07-01","close":21122.45},{"date":"2025-08-01","close":21455.55},{"date":"2025-09-01","close":22660.01},{"date":"2025-10-01","close":23724.96},{"date":"2025-11-01","close":23365.69},{"date":"2025-12-01","close":23241.99},{"date":"2026-01-01","close":23461.82},{"date":"2026-02-01","close":22668.21},{"date":"2026-03-01","close":21647.61}],"2y":[{"date":"2024-04-01","close":15657.82},{"date":"2024-05-01","close":16735.02},{"date":"2024-06-01","close":17732.6},{"date":"2024-07-01","close":17599.4},{"date":"2024-08-01","close":17713.62},{"date":"2024-09-01","close":18189.17},{"date":"2024-10-01","close":18095.15},{"date":"2024-11-01","close":19218.17},{"date":"2024-12-01","close":19310.79},{"date":"2025-01-01","close":19627.44},{"date":"2025-02-01","close":18847.28},{"date":"2025-03-01","close":17299.29},{"date":"2025-04-01","close":17446.34},{"date":"2025-05-01","close":19113.77},{"date":"2025-06-01","close":20369.73},{"date":"2025-07-01","close":21122.45},{"date":"2025-08-01","close":21455.55},{"date":"2025-09-01","close":22660.01},{"date":"2025-10-01","close":23724.96},{"date":"2025-11-01","close":23365.69},{"date":"2025-12-01","close":23241.99},{"date":"2026-01-01","close":23461.82},{"date":"2026-02-01","close":22668.21},{"date":"2026-03-01","close":21647.61}],"1y":[{"date":"2025-04-01","close":17446.34},{"date":"2025-05-01","close":19113.77},{"date":"2025-06-01","close":20369.73},{"date":"2025-07-01","close":21122.45},{"date":"2025-08-01","close":21455.55},{"date":"2025-09-01","close":22660.01},{"date":"2025-10-01","close":23724.96},{"date":"2025-11-01","close":23365.69},{"date":"2025-12-01","close":23241.99},{"date":"2026-01-01","close":23461.82},{"date":"2026-02-01","close":22668.21},{"date":"2026-03-01","close":21647.61}],"6m":[{"date":"2025-09-15","close":22631.48},{"date":"2025-09-22","close":22484.07},{"date":"2025-09-29","close":22780.51},{"date":"2025-10-06","close":22204.43},{"date":"2025-10-13","close":22679.97},{"date":"2025-10-20","close":23204.87},{"date":"2025-10-27","close":23724.96},{"date":"2025-11-03","close":23004.54},{"date":"2025-11-10","close":22900.59},{"date":"2025-11-17","close":22273.08},{"date":"2025-11-24","close":23365.69},{"date":"2025-12-01","close":23578.13},{"date":"2025-12-08","close":23195.17},{"date":"2025-12-15","close":23307.62},{"date":"2025-12-22","close":23593.1},{"date":"2025-12-29","close":23235.63},{"date":"2026-01-05","close":23671.35},{"date":"2026-01-12","close":23515.39},{"date":"2026-01-19","close":23501.24},{"date":"2026-01-26","close":23461.82},{"date":"2026-02-02","close":23031.21},{"date":"2026-02-09","close":22546.67},{"date":"2026-02-16","close":22886.07},{"date":"2026-02-23","close":22668.21},{"date":"2026-03-02","close":22387.68},{"date":"2026-03-09","close":22105.36},{"date":"2026-03-16","close":21647.61}],"3m":[{"date":"2025-12-22","close":23593.1},{"date":"2025-12-29","close":23235.63},{"date":"2026-01-05","close":23671.35},{"date":"2026-01-12","close":23515.39},{"date":"2026-01-19","close":23501.24},{"date":"2026-01-26","close":23461.82},{"date":"2026-02-02","close":23031.21},{"date":"2026-02-09","close":22546.67},{"date":"2026-02-16","close":22886.07},{"date":"2026-02-23","close":22668.21},{"date":"2026-03-02","close":22387.68},{"date":"2026-03-09","close":22105.36},{"date":"2026-03-16","close":21647.61}],"30d":[{"date":"2026-02-19","close":22682.73},{"date":"2026-02-20","close":22886.07},{"date":"2026-02-23","close":22627.27},{"date":"2026-02-24","close":22863.68},{"date":"2026-02-25","close":23152.08},{"date":"2026-02-26","close":22878.38},{"date":"2026-02-27","close":22668.21},{"date":"2026-03-02","close":22748.86},{"date":"2026-03-03","close":22516.69},{"date":"2026-03-04","close":22807.48},{"date":"2026-03-05","close":22748.99},{"date":"2026-03-06","close":22387.68},{"date":"2026-03-09","close":22695.95},{"date":"2026-03-10","close":22697.1},{"date":"2026-03-11","close":22716.13},{"date":"2026-03-12","close":22311.98},{"date":"2026-03-13","close":22105.36},{"date":"2026-03-16","close":22374.18},{"date":"2026-03-17","close":22479.53},{"date":"2026-03-18","close":22152.42},{"date":"2026-03-19","close":22090.69},{"date":"2026-03-20","close":21647.61}]},"SP500":{"5y":[{"date":"2021-04-01","close":4181.17},{"date":"2021-05-01","close":4204.11},{"date":"2021-06-01","close":4297.5},{"date":"2021-07-01","close":4395.26},{"date":"2021-08-01","close":4522.68},{"date":"2021-09-01","close":4307.54},{"date":"2021-10-01","close":4605.38},{"date":"2021-11-01","close":4567.0},{"date":"2021-12-01","close":4766.18},{"date":"2022-01-01","close":4515.55},{"date":"2022-02-01","close":4373.94},{"date":"2022-03-01","close":4530.41},{"date":"2022-04-01","close":4131.93},{"date":"2022-05-01","close":4132.15},{"date":"2022-06-01","close":3785.38},{"date":"2022-07-01","close":4130.29},{"date":"2022-08-01","close":3955.0},{"date":"2022-09-01","close":3585.62},{"date":"2022-10-01","close":3871.98},{"date":"2022-11-01","close":4080.11},{"date":"2022-12-01","close":3839.5},{"date":"2023-01-01","close":4076.6},{"date":"2023-02-01","close":3970.15},{"date":"2023-03-01","close":4109.31},{"date":"2023-04-01","close":4169.48},{"date":"2023-05-01","close":4179.83},{"date":"2023-06-01","close":4450.38},{"date":"2023-07-01","close":4588.96},{"date":"2023-08-01","close":4507.66},{"date":"2023-09-01","close":4288.05},{"date":"2023-10-01","close":4193.8},{"date":"2023-11-01","close":4567.8},{"date":"2023-12-01","close":4769.83},{"date":"2024-01-01","close":4845.65},{"date":"2024-02-01","close":5096.27},{"date":"2024-03-01","close":5254.35},{"date":"2024-04-01","close":5035.69},{"date":"2024-05-01","close":5277.51},{"date":"2024-06-01","close":5460.48},{"date":"2024-07-01","close":5522.3},{"date":"2024-08-01","close":5648.4},{"date":"2024-09-01","close":5762.48},{"date":"2024-10-01","close":5705.45},{"date":"2024-11-01","close":6032.38},{"date":"2024-12-01","close":5881.63},{"date":"2025-01-01","close":6040.53},{"date":"2025-02-01","close":5954.5},{"date":"2025-03-01","close":5611.85},{"date":"2025-04-01","close":5569.06},{"date":"2025-05-01","close":5911.69},{"date":"2025-06-01","close":6204.95},{"date":"2025-07-01","close":6339.39},{"date":"2025-08-01","close":6460.26},{"date":"2025-09-01","close":6688.46},{"date":"2025-10-01","close":6840.2},{"date":"2025-11-01","close":6849.09},{"date":"2025-12-01","close":6845.5},{"date":"2026-01-01","close":6939.03},{"date":"2026-02-01","close":6878.88},{"date":"2026-03-01","close":6506.48}],"4y":[{"date":"2022-04-01","close":4131.93},{"date":"2022-05-01","close":4132.15},{"date":"2022-06-01","close":3785.38},{"date":"2022-07-01","close":4130.29},{"date":"2022-08-01","close":3955.0},{"date":"2022-09-01","close":3585.62},{"date":"2022-10-01","close":3871.98},{"date":"2022-11-01","close":4080.11},{"date":"2022-12-01","close":3839.5},{"date":"2023-01-01","close":4076.6},{"date":"2023-02-01","close":3970.15},{"date":"2023-03-01","close":4109.31},{"date":"2023-04-01","close":4169.48},{"date":"2023-05-01","close":4179.83},{"date":"2023-06-01","close":4450.38},{"date":"2023-07-01","close":4588.96},{"date":"2023-08-01","close":4507.66},{"date":"2023-09-01","close":4288.05},{"date":"2023-10-01","close":4193.8},{"date":"2023-11-01","close":4567.8},{"date":"2023-12-01","close":4769.83},{"date":"2024-01-01","close":4845.65},{"date":"2024-02-01","close":5096.27},{"date":"2024-03-01","close":5254.35},{"date":"2024-04-01","close":5035.69},{"date":"2024-05-01","close":5277.51},{"date":"2024-06-01","close":5460.48},{"date":"2024-07-01","close":5522.3},{"date":"2024-08-01","close":5648.4},{"date":"2024-09-01","close":5762.48},{"date":"2024-10-01","close":5705.45},{"date":"2024-11-01","close":6032.38},{"date":"2024-12-01","close":5881.63},{"date":"2025-01-01","close":6040.53},{"date":"2025-02-01","close":5954.5},{"date":"2025-03-01","close":5611.85},{"date":"2025-04-01","close":5569.06},{"date":"2025-05-01","close":5911.69},{"date":"2025-06-01","close":6204.95},{"date":"2025-07-01","close":6339.39},{"date":"2025-08-01","close":6460.26},{"date":"2025-09-01","close":6688.46},{"date":"2025-10-01","close":6840.2},{"date":"2025-11-01","close":6849.09},{"date":"2025-12-01","close":6845.5},{"date":"2026-01-01","close":6939.03},{"date":"2026-02-01","close":6878.88},{"date":"2026-03-01","close":6506.48}],"3y":[{"date":"2023-04-01","close":4169.48},{"date":"2023-05-01","close":4179.83},{"date":"2023-06-01","close":4450.38},{"date":"2023-07-01","close":4588.96},{"date":"2023-08-01","close":4507.66},{"date":"2023-09-01","close":4288.05},{"date":"2023-10-01","close":4193.8},{"date":"2023-11-01","close":4567.8},{"date":"2023-12-01","close":4769.83},{"date":"2024-01-01","close":4845.65},{"date":"2024-02-01","close":5096.27},{"date":"2024-03-01","close":5254.35},{"date":"2024-04-01","close":5035.69},{"date":"2024-05-01","close":5277.51},{"date":"2024-06-01","close":5460.48},{"date":"2024-07-01","close":5522.3},{"date":"2024-08-01","close":5648.4},{"date":"2024-09-01","close":5762.48},{"date":"2024-10-01","close":5705.45},{"date":"2024-11-01","close":6032.38},{"date":"2024-12-01","close":5881.63},{"date":"2025-01-01","close":6040.53},{"date":"2025-02-01","close":5954.5},{"date":"2025-03-01","close":5611.85},{"date":"2025-04-01","close":5569.06},{"date":"2025-05-01","close":5911.69},{"date":"2025-06-01","close":6204.95},{"date":"2025-07-01","close":6339.39},{"date":"2025-08-01","close":6460.26},{"date":"2025-09-01","close":6688.46},{"date":"2025-10-01","close":6840.2},{"date":"2025-11-01","close":6849.09},{"date":"2025-12-01","close":6845.5},{"date":"2026-01-01","close":6939.03},{"date":"2026-02-01","close":6878.88},{"date":"2026-03-01","close":6506.48}],"2y":[{"date":"2024-04-01","close":5035.69},{"date":"2024-05-01","close":5277.51},{"date":"2024-06-01","close":5460.48},{"date":"2024-07-01","close":5522.3},{"date":"2024-08-01","close":5648.4},{"date":"2024-09-01","close":5762.48},{"date":"2024-10-01","close":5705.45},{"date":"2024-11-01","close":6032.38},{"date":"2024-12-01","close":5881.63},{"date":"2025-01-01","close":6040.53},{"date":"2025-02-01","close":5954.5},{"date":"2025-03-01","close":5611.85},{"date":"2025-04-01","close":5569.06},{"date":"2025-05-01","close":5911.69},{"date":"2025-06-01","close":6204.95},{"date":"2025-07-01","close":6339.39},{"date":"2025-08-01","close":6460.26},{"date":"2025-09-01","close":6688.46},{"date":"2025-10-01","close":6840.2},{"date":"2025-11-01","close":6849.09},{"date":"2025-12-01","close":6845.5},{"date":"2026-01-01","close":6939.03},{"date":"2026-02-01","close":6878.88},{"date":"2026-03-01","close":6506.48}],"1y":[{"date":"2025-04-01","close":5569.06},{"date":"2025-05-01","close":5911.69},{"date":"2025-06-01","close":6204.95},{"date":"2025-07-01","close":6339.39},{"date":"2025-08-01","close":6460.26},{"date":"2025-09-01","close":6688.46},{"date":"2025-10-01","close":6840.2},{"date":"2025-11-01","close":6849.09},{"date":"2025-12-01","close":6845.5},{"date":"2026-01-01","close":6939.03},{"date":"2026-02-01","close":6878.88},{"date":"2026-03-01","close":6506.48}],"6m":[{"date":"2025-09-15","close":6664.36},{"date":"2025-09-22","close":6643.7},{"date":"2025-09-29","close":6715.79},{"date":"2025-10-06","close":6552.51},{"date":"2025-10-13","close":6664.01},{"date":"2025-10-20","close":6791.69},{"date":"2025-10-27","close":6840.2},{"date":"2025-11-03","close":6728.8},{"date":"2025-11-10","close":6734.11},{"date":"2025-11-17","close":6602.99},{"date":"2025-11-24","close":6849.09},{"date":"2025-12-01","close":6870.4},{"date":"2025-12-08","close":6827.41},{"date":"2025-12-15","close":6834.5},{"date":"2025-12-22","close":6929.94},{"date":"2025-12-29","close":6858.47},{"date":"2026-01-05","close":6966.28},{"date":"2026-01-12","close":6940.01},{"date":"2026-01-19","close":6915.61},{"date":"2026-01-26","close":6939.03},{"date":"2026-02-02","close":6932.3},{"date":"2026-02-09","close":6836.17},{"date":"2026-02-16","close":6909.51},{"date":"2026-02-23","close":6878.88},{"date":"2026-03-02","close":6740.02},{"date":"2026-03-09","close":6632.19},{"date":"2026-03-16","close":6506.48}],"3m":[{"date":"2025-12-22","close":6929.94},{"date":"2025-12-29","close":6858.47},{"date":"2026-01-05","close":6966.28},{"date":"2026-01-12","close":6940.01},{"date":"2026-01-19","close":6915.61},{"date":"2026-01-26","close":6939.03},{"date":"2026-02-02","close":6932.3},{"date":"2026-02-09","close":6836.17},{"date":"2026-02-16","close":6909.51},{"date":"2026-02-23","close":6878.88},{"date":"2026-03-02","close":6740.02},{"date":"2026-03-09","close":6632.19},{"date":"2026-03-16","close":6506.48}],"30d":[{"date":"2026-02-19","close":6861.89},{"date":"2026-02-20","close":6909.51},{"date":"2026-02-23","close":6837.75},{"date":"2026-02-24","close":6890.07},{"date":"2026-02-25","close":6946.13},{"date":"2026-02-26","close":6908.86},{"date":"2026-02-27","close":6878.88},{"date":"2026-03-02","close":6881.62},{"date":"2026-03-03","close":6816.63},{"date":"2026-03-04","close":6869.5},{"date":"2026-03-05","close":6830.71},{"date":"2026-03-06","close":6740.02},{"date":"2026-03-09","close":6795.99},{"date":"2026-03-10","close":6781.48},{"date":"2026-03-11","close":6775.8},{"date":"2026-03-12","close":6672.62},{"date":"2026-03-13","close":6632.19},{"date":"2026-03-16","close":6699.38},{"date":"2026-03-17","close":6716.09},{"date":"2026-03-18","close":6624.7},{"date":"2026-03-19","close":6606.49},{"date":"2026-03-20","close":6506.48}]},"NIFTY50":{"5y":[{"date":"2021-04-01","close":14631.1},{"date":"2021-05-01","close":15582.8},{"date":"2021-06-01","close":15721.5},{"date":"2021-07-01","close":15763.05},{"date":"2021-08-01","close":17132.2},{"date":"2021-09-01","close":17618.15},{"date":"2021-10-01","close":17671.65},{"date":"2021-11-01","close":16983.2},{"date":"2021-12-01","close":17354.05},{"date":"2022-01-01","close":17339.85},{"date":"2022-02-01","close":16793.9},{"date":"2022-03-01","close":17464.75},{"date":"2022-04-01","close":17102.55},{"date":"2022-05-01","close":16584.55},{"date":"2022-06-01","close":15780.25},{"date":"2022-07-01","close":17158.25},{"date":"2022-08-01","close":17759.3},{"date":"2022-09-01","close":17094.35},{"date":"2022-10-01","close":18012.2},{"date":"2022-11-01","close":18758.35},{"date":"2022-12-01","close":18105.3},{"date":"2023-01-01","close":17662.15},{"date":"2023-02-01","close":17303.95},{"date":"2023-03-01","close":17359.75},{"date":"2023-04-01","close":18065.0},{"date":"2023-05-01","close":18534.4},{"date":"2023-06-01","close":19189.05},{"date":"2023-07-01","close":19753.8},{"date":"2023-08-01","close":19253.8},{"date":"2023-09-01","close":19638.3},{"date":"2023-10-01","close":19079.6},{"date":"2023-11-01","close":20133.15},{"date":"2023-12-01","close":21731.4},{"date":"2024-01-01","close":21725.7},{"date":"2024-02-01","close":21982.8},{"date":"2024-03-01","close":22326.9},{"date":"2024-04-01","close":22604.85},{"date":"2024-05-01","close":22530.7},{"date":"2024-06-01","close":24010.6},{"date":"2024-07-01","close":24951.15},{"date":"2024-08-01","close":25235.9},{"date":"2024-09-01","close":25810.85},{"date":"2024-10-01","close":24205.35},{"date":"2024-11-01","close":24131.1},{"date":"2024-12-01","close":23644.8},{"date":"2025-01-01","close":23508.4},{"date":"2025-02-01","close":22124.7},{"date":"2025-03-01","close":23519.35},{"date":"2025-04-01","close":24334.2},{"date":"2025-05-01","close":24750.7},{"date":"2025-06-01","close":25517.05},{"date":"2025-07-01","close":24768.35},{"date":"2025-08-01","close":24426.85},{"date":"2025-09-01","close":24611.1},{"date":"2025-10-01","close":25722.1},{"date":"2025-11-01","close":26202.95},{"date":"2025-12-01","close":26129.6},{"date":"2026-01-01","close":25320.65},{"date":"2026-02-01","close":25178.65},{"date":"2026-03-01","close":23114.5}],"4y":[{"date":"2022-04-01","close":17102.55},{"date":"2022-05-01","close":16584.55},{"date":"2022-06-01","close":15780.25},{"date":"2022-07-01","close":17158.25},{"date":"2022-08-01","close":17759.3},{"date":"2022-09-01","close":17094.35},{"date":"2022-10-01","close":18012.2},{"date":"2022-11-01","close":18758.35},{"date":"2022-12-01","close":18105.3},{"date":"2023-01-01","close":17662.15},{"date":"2023-02-01","close":17303.95},{"date":"2023-03-01","close":17359.75},{"date":"2023-04-01","close":18065.0},{"date":"2023-05-01","close":18534.4},{"date":"2023-06-01","close":19189.05},{"date":"2023-07-01","close":19753.8},{"date":"2023-08-01","close":19253.8},{"date":"2023-09-01","close":19638.3},{"date":"2023-10-01","close":19079.6},{"date":"2023-11-01","close":20133.15},{"date":"2023-12-01","close":21731.4},{"date":"2024-01-01","close":21725.7},{"date":"2024-02-01","close":21982.8},{"date":"2024-03-01","close":22326.9},{"date":"2024-04-01","close":22604.85},{"date":"2024-05-01","close":22530.7},{"date":"2024-06-01","close":24010.6},{"date":"2024-07-01","close":24951.15},{"date":"2024-08-01","close":25235.9},{"date":"2024-09-01","close":25810.85},{"date":"2024-10-01","close":24205.35},{"date":"2024-11-01","close":24131.1},{"date":"2024-12-01","close":23644.8},{"date":"2025-01-01","close":23508.4},{"date":"2025-02-01","close":22124.7},{"date":"2025-03-01","close":23519.35},{"date":"2025-04-01","close":24334.2},{"date":"2025-05-01","close":24750.7},{"date":"2025-06-01","close":25517.05},{"date":"2025-07-01","close":24768.35},{"date":"2025-08-01","close":24426.85},{"date":"2025-09-01","close":24611.1},{"date":"2025-10-01","close":25722.1},{"date":"2025-11-01","close":26202.95},{"date":"2025-12-01","close":26129.6},{"date":"2026-01-01","close":25320.65},{"date":"2026-02-01","close":25178.65},{"date":"2026-03-01","close":23114.5}],"3y":[{"date":"2023-04-01","close":18065.0},{"date":"2023-05-01","close":18534.4},{"date":"2023-06-01","close":19189.05},{"date":"2023-07-01","close":19753.8},{"date":"2023-08-01","close":19253.8},{"date":"2023-09-01","close":19638.3},{"date":"2023-10-01","close":19079.6},{"date":"2023-11-01","close":20133.15},{"date":"2023-12-01","close":21731.4},{"date":"2024-01-01","close":21725.7},{"date":"2024-02-01","close":21982.8},{"date":"2024-03-01","close":22326.9},{"date":"2024-04-01","close":22604.85},{"date":"2024-05-01","close":22530.7},{"date":"2024-06-01","close":24010.6},{"date":"2024-07-01","close":24951.15},{"date":"2024-08-01","close":25235.9},{"date":"2024-09-01","close":25810.85},{"date":"2024-10-01","close":24205.35},{"date":"2024-11-01","close":24131.1},{"date":"2024-12-01","close":23644.8},{"date":"2025-01-01","close":23508.4},{"date":"2025-02-01","close":22124.7},{"date":"2025-03-01","close":23519.35},{"date":"2025-04-01","close":24334.2},{"date":"2025-05-01","close":24750.7},{"date":"2025-06-01","close":25517.05},{"date":"2025-07-01","close":24768.35},{"date":"2025-08-01","close":24426.85},{"date":"2025-09-01","close":24611.1},{"date":"2025-10-01","close":25722.1},{"date":"2025-11-01","close":26202.95},{"date":"2025-12-01","close":26129.6},{"date":"2026-01-01","close":25320.65},{"date":"2026-02-01","close":25178.65},{"date":"2026-03-01","close":23114.5}],"2y":[{"date":"2024-04-01","close":22604.85},{"date":"2024-05-01","close":22530.7},{"date":"2024-06-01","close":24010.6},{"date":"2024-07-01","close":24951.15},{"date":"2024-08-01","close":25235.9},{"date":"2024-09-01","close":25810.85},{"date":"2024-10-01","close":24205.35},{"date":"2024-11-01","close":24131.1},{"date":"2024-12-01","close":23644.8},{"date":"2025-01-01","close":23508.4},{"date":"2025-02-01","close":22124.7},{"date":"2025-03-01","close":23519.35},{"date":"2025-04-01","close":24334.2},{"date":"2025-05-01","close":24750.7},{"date":"2025-06-01","close":25517.05},{"date":"2025-07-01","close":24768.35},{"date":"2025-08-01","close":24426.85},{"date":"2025-09-01","close":24611.1},{"date":"2025-10-01","close":25722.1},{"date":"2025-11-01","close":26202.95},{"date":"2025-12-01","close":26129.6},{"date":"2026-01-01","close":25320.65},{"date":"2026-02-01","close":25178.65},{"date":"2026-03-01","close":23114.5}],"1y":[{"date":"2025-04-01","close":24334.2},{"date":"2025-05-01","close":24750.7},{"date":"2025-06-01","close":25517.05},{"date":"2025-07-01","close":24768.35},{"date":"2025-08-01","close":24426.85},{"date":"2025-09-01","close":24611.1},{"date":"2025-10-01","close":25722.1},{"date":"2025-11-01","close":26202.95},{"date":"2025-12-01","close":26129.6},{"date":"2026-01-01","close":25320.65},{"date":"2026-02-01","close":25178.65},{"date":"2026-03-01","close":23114.5}],"6m":[{"date":"2025-09-15","close":25327.05},{"date":"2025-09-22","close":24654.7},{"date":"2025-09-29","close":24894.25},{"date":"2025-10-06","close":25285.35},{"date":"2025-10-13","close":25709.85},{"date":"2025-10-20","close":25795.15},{"date":"2025-10-27","close":25722.1},{"date":"2025-11-03","close":25492.3},{"date":"2025-11-10","close":25910.05},{"date":"2025-11-17","close":26068.15},{"date":"2025-11-24","close":26202.95},{"date":"2025-12-01","close":26186.45},{"date":"2025-12-08","close":26046.95},{"date":"2025-12-15","close":25966.4},{"date":"2025-12-22","close":26042.3},{"date":"2025-12-29","close":26328.55},{"date":"2026-01-05","close":25683.3},{"date":"2026-01-12","close":25694.35},{"date":"2026-01-19","close":25048.65},{"date":"2026-01-26","close":24825.45},{"date":"2026-02-02","close":25693.7},{"date":"2026-02-09","close":25471.1},{"date":"2026-02-16","close":25571.25},{"date":"2026-02-23","close":25178.65},{"date":"2026-03-02","close":24450.45},{"date":"2026-03-09","close":23151.1},{"date":"2026-03-16","close":23114.5}],"3m":[{"date":"2025-12-22","close":26042.3},{"date":"2025-12-29","close":26328.55},{"date":"2026-01-05","close":25683.3},{"date":"2026-01-12","close":25694.35},{"date":"2026-01-19","close":25048.65},{"date":"2026-01-26","close":24825.45},{"date":"2026-02-02","close":25693.7},{"date":"2026-02-09","close":25471.1},{"date":"2026-02-16","close":25571.25},{"date":"2026-02-23","close":25178.65},{"date":"2026-03-02","close":24450.45},{"date":"2026-03-09","close":23151.1},{"date":"2026-03-16","close":23114.5}],"30d":[{"date":"2026-02-19","close":25454.35},{"date":"2026-02-20","close":25571.25},{"date":"2026-02-23","close":25713.0},{"date":"2026-02-24","close":25424.65},{"date":"2026-02-25","close":25482.5},{"date":"2026-02-26","close":25496.55},{"date":"2026-02-27","close":25178.65},{"date":"2026-03-02","close":24865.7},{"date":"2026-03-04","close":24480.5},{"date":"2026-03-05","close":24765.9},{"date":"2026-03-06","close":24450.45},{"date":"2026-03-09","close":24028.05},{"date":"2026-03-10","close":24261.6},{"date":"2026-03-11","close":23866.85},{"date":"2026-03-12","close":23639.15},{"date":"2026-03-13","close":23151.1},{"date":"2026-03-16","close":23408.8},{"date":"2026-03-17","close":23581.15},{"date":"2026-03-18","close":23777.8},{"date":"2026-03-19","close":23002.15},{"date":"2026-03-20","close":23114.5}]}};

const HIST_COLORS = {
  NASDAQ: {line:'#3b82f6',fill:'59,130,246'},
  SP500: {line:'#10b981',fill:'16,185,129'},
  NIFTY50: {line:'#f59e0b',fill:'245,158,11'}
};
const HIST_LABELS = {NASDAQ:'NASDAQ',SP500:'S&P 500',NIFTY50:'NIFTY 50'};
const HIST_TF_MAP = {'5y':'5Y','4y':'4Y','3y':'3Y','2y':'2Y','1y':'1Y','6m':'6M','3m':'3M','30d':'30D'};

let histIndex = 'NASDAQ';
let histTF = '5y';

const histChart = new Chart(document.getElementById('histChart'), {
  type: 'line',
  data: { labels: [], datasets: [] },
  options: {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15,23,42,0.95)',
        borderColor: 'rgba(100,116,139,0.3)',
        borderWidth: 1,
        titleColor: '#9ca3af',
        bodyColor: '#e2e8f0',
        titleFont: { family: 'JetBrains Mono', size: 10 },
        bodyFont: { family: 'JetBrains Mono', size: 11 },
        padding: 10,
        callbacks: {
          label: function(ctx) {
            const name = ctx.dataset.label || '';
            return name + ': ' + ctx.parsed.y.toLocaleString('en-US', {maximumFractionDigits:2});
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255,255,255,0.06)' },
        ticks: { color: '#9ca3af', font: { family: 'JetBrains Mono', size: 10 }, maxTicksLimit: 10 }
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.06)' },
        ticks: { color: '#9ca3af', font: { family: 'JetBrains Mono', size: 10 }, callback: v => v.toLocaleString() }
      }
    },
    interaction: { intersect: false, mode: 'index' }
  }
});

function setHistIndex(idx) {
  histIndex = idx;
  // Update button states
  document.querySelectorAll('.hist-idx-btn').forEach(b => {
    const labels = {'NASDAQ':'NASDAQ','SP500':'S&P 500','NIFTY50':'NIFTY 50'};
    if (labels[idx] === b.textContent) {
      b.classList.add('bg-blue-900/40','text-blue-400','border','border-blue-800/50');
      b.classList.remove('text-gray-500');
    } else {
      b.classList.remove('bg-blue-900/40','text-blue-400','border','border-blue-800/50');
      b.classList.add('text-gray-500');
    }
  });
  renderHistChart();
}

function setHistTF(tf) {
  histTF = tf;
  document.querySelectorAll('.hist-tf-btn').forEach(b => {
    if (HIST_TF_MAP[tf] === b.textContent) {
      b.classList.add('bg-blue-900/40','text-blue-400','border','border-blue-800/50','font-semibold');
      b.classList.remove('text-gray-500','font-medium');
    } else {
      b.classList.remove('bg-blue-900/40','text-blue-400','border','border-blue-800/50','font-semibold');
      b.classList.add('text-gray-500','font-medium');
    }
  });
  renderHistChart();
}

function renderHistChart() {
  const overlay = document.getElementById('hist-overlay-toggle').checked;
  const tf = histTF;

  // Clear datasets
  histChart.data.datasets = [];

  if (overlay) {
    // Overlay mode: show all 3 indices normalized to % change
    const indices = ['NASDAQ','SP500','NIFTY50'];
    let allLabels = [];
    indices.forEach(idx => {
      const pts = INDEX_DATA[idx][tf];
      if (!pts || !pts.length) return;
      const base = pts[0].close;
      const labels = pts.map(p => formatHistDate(p.date, tf));
      if (labels.length > allLabels.length) allLabels = labels;
      const data = pts.map(p => ((p.close - base) / base * 100));
      const c = HIST_COLORS[idx];
      histChart.data.datasets.push({
        label: HIST_LABELS[idx],
        data: data,
        borderColor: c.line,
        backgroundColor: 'transparent',
        fill: false,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 5,
        borderWidth: 2
      });
    });
    histChart.data.labels = allLabels;
    histChart.options.scales.y.ticks.callback = v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';
    histChart.options.plugins.tooltip.callbacks.label = function(ctx) {
      return ctx.dataset.label + ': ' + (ctx.parsed.y >= 0 ? '+' : '') + ctx.parsed.y.toFixed(2) + '%';
    };
    histChart.options.plugins.legend.display = true;
    histChart.options.plugins.legend.position = 'top';
    histChart.options.plugins.legend.align = 'end';
    histChart.options.plugins.legend.labels = {
      usePointStyle: true, pointStyle: 'circle', boxWidth: 6,
      font: { family: 'Inter', size: 11 }, color: '#9ca3af', padding: 16
    };
    // Update stats for primary index
    updateHistStats(INDEX_DATA[histIndex][tf], true);
  } else {
    // Single index mode
    const pts = INDEX_DATA[histIndex][tf];
    if (!pts || !pts.length) return;
    const labels = pts.map(p => formatHistDate(p.date, tf));
    const data = pts.map(p => p.close);
    const c = HIST_COLORS[histIndex];
    const down = data[data.length - 1] < data[0];
    const lineColor = down ? '#ef4444' : c.line;
    const fillRgb = down ? '239,68,68' : c.fill;
    histChart.data.labels = labels;
    histChart.data.datasets.push({
      label: HIST_LABELS[histIndex],
      data: data,
      borderColor: lineColor,
      backgroundColor: function(ctx) {
        const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 320);
        g.addColorStop(0, 'rgba(' + fillRgb + ',0.12)');
        g.addColorStop(1, 'rgba(' + fillRgb + ',0)');
        return g;
      },
      fill: true,
      tension: 0.3,
      pointRadius: 0,
      pointHoverRadius: 5,
      borderWidth: 2
    });
    histChart.options.scales.y.ticks.callback = v => v.toLocaleString();
    histChart.options.plugins.tooltip.callbacks.label = function(ctx) {
      return ctx.dataset.label + ': ' + ctx.parsed.y.toLocaleString('en-US', {maximumFractionDigits:2});
    };
    histChart.options.plugins.legend.display = false;
    updateHistStats(pts, false);
  }

  histChart.options.scales.y.min = undefined;
  histChart.options.scales.y.max = undefined;
  histChart.update();
}

function formatHistDate(dateStr, tf) {
  const d = new Date(dateStr + 'T00:00:00');
  if (['5y','4y','3y','2y','1y'].includes(tf)) return d.toLocaleDateString('en-US', {month:'short',year:'2-digit'});
  if (['6m','3m'].includes(tf)) return d.toLocaleDateString('en-US', {month:'short',day:'numeric'});
  return d.toLocaleDateString('en-US', {month:'short',day:'numeric'});
}

function updateHistStats(pts, isOverlay) {
  if (!pts || !pts.length) return;
  const closes = pts.map(p => p.close);
  const first = closes[0];
  const last = closes[closes.length - 1];
  const high = Math.max(...closes);
  const low = Math.min(...closes);
  const change = last - first;
  const changePct = (change / first) * 100;
  const sign = changePct >= 0 ? '+' : '';
  const color = changePct >= 0 ? 'text-emerald-400' : 'text-red-400';

  document.getElementById('hist-stat-current').textContent = last.toLocaleString('en-US', {maximumFractionDigits:2});
  document.getElementById('hist-stat-return').innerHTML =
    '<span class="' + color + '">' + sign + changePct.toFixed(2) + '% <span class="text-gray-500">(' + sign + change.toLocaleString('en-US', {maximumFractionDigits:0}) + ')</span></span>';
  document.getElementById('hist-stat-high').textContent = high.toLocaleString('en-US', {maximumFractionDigits:2});
  document.getElementById('hist-stat-low').textContent = low.toLocaleString('en-US', {maximumFractionDigits:2});
}

// Initialize
renderHistChart();

// ========== CHART RANGE CONFIG ==========
const CHART_CONFIG = {
  sp:{dataKey:'SP500',yahoo:'^GSPC',chart:spChart,color:'16,185,129',colorHex:'#10b981',downColor:'239,68,68',downHex:'#ef4444'},
  nasdaq:{dataKey:'NASDAQ',yahoo:'^IXIC',chart:nasdaqChart,color:'139,92,246',colorHex:'#8b5cf6',downColor:'239,68,68',downHex:'#ef4444'},
  nifty:{dataKey:'NIFTY50',yahoo:'^NSEI',chart:niftyChart,color:'245,158,11',colorHex:'#f59e0b',downColor:'239,68,68',downHex:'#ef4444'}
};

