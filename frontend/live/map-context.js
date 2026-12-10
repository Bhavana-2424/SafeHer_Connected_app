/* Central Bengaluru map context, © OpenStreetMap contributors (ODbL), OpenMapTiles, OpenFreeMap. */
const SafeHerMapContext=(()=>{
 let loaded;
 const source='Context: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a>';
 function load(){
  if(!loaded)loaded=(async()=>{
   const el=document.getElementById('safeher-map-context-data');
   if(!el){const r=await fetch('/app/map-context.json');if(!r.ok)throw Error('Map context unavailable');return r.json();}
   const bytes=Uint8Array.from(atob(el.textContent.trim()),c=>c.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Response(stream).json();
  })().then(d=>{d.tiles.forEach(t=>[t[0],t[1]]=[L.latLngBounds([t[0][1],t[0][0]],[t[0][3],t[0][2]]),t[1]]);return d;});
  return loaded;
 }
 function mount(map,opts={}){
  const host=map.getContainer();host.classList.add('sh-context-map');host.dataset.context='loading';
  const pane=map.createPane('shContextPane');pane.style.zIndex='290';pane.style.pointerEvents='none';
  const canvas=L.DomUtil.create('canvas','sh-context-canvas leaflet-zoom-hide',pane);canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  const attr=opts.attribution||L.control.attribution({prefix:false}).addTo(map);attr.addAttribution(source);
  let frame=0,removed=false,data,lastTier='';
  const schedule=()=>{if(!removed&&!frame)frame=requestAnimationFrame(render);};
  const pickTier=z=>z>=18?'buildings':z>=17?'lanes':z>=16?'streets':'overview';
  function render(){
   frame=0;if(!data||!ctx||!map.getSize().x||!map.getSize().y||!map.getContainer().getClientRects().length)return;
   const size=map.getSize(),w=size.x,h=size.y,z=map.getZoom(),tier=pickTier(z),pad=64,s= Math.min(2,window.devicePixelRatio||1);
   if(!Number.isFinite(z))return;
   host.dataset.contextZoom=String(z);
   if(tier!==lastTier){host.dataset.context=tier;lastTier=tier;}
   const origin=map.containerPointToLayerPoint([-pad,-pad]);
   L.DomUtil.setPosition(canvas,origin);
   const width=w+pad*2,height=h+pad*2;
   if(canvas.width!==Math.round(width*s)||canvas.height!==Math.round(height*s)){canvas.width=Math.round(width*s);canvas.height=Math.round(height*s);canvas.style.width=width+'px';canvas.style.height=height+'px';}
   ctx.setTransform(s,0,0,s,0,0);ctx.clearRect(0,0,width,height);ctx.lineJoin='round';ctx.lineCap='round';
   const view=L.latLngBounds(map.containerPointToLatLng([-pad,height-pad]),map.containerPointToLatLng([width-pad,-pad]));
   const tiles=data.tiles.filter(([box])=>view.intersects(box)).map(t=>t[1]);
   const pix=([lon,lat])=>{const p=map.latLngToLayerPoint([lat,lon]);return [p.x-origin.x,p.y-origin.y];};
   const line=(coords,close=false)=>{let first=true;for(const q of coords){const [x,y]=pix(q);if(first)ctx.moveTo(x,y);else ctx.lineTo(x,y);first=false;}if(close)ctx.closePath();};
   const areas=(type,color)=>{ctx.beginPath();for(const t of tiles)for(const [k,poly] of t.areas)if(k===type)poly.forEach(r=>line(r,true));ctx.fillStyle=color;ctx.fill('nonzero');};
   areas(1,'#d9e9d7');areas(2,'#c7e4ce');areas(0,'#b9ddec');
   let buildingCount=0;
   if(z>=18){ctx.beginPath();for(const t of tiles)for(const poly of t.buildings){buildingCount++;poly.forEach(r=>line(r,true));}ctx.fillStyle='#ded9d4';ctx.fill('nonzero');ctx.strokeStyle='#cfc7bf';ctx.lineWidth=.55;ctx.stroke();}
   const max=z>=17?3:z>=16?2:z>=14?1:0;
   const widthFor=[z>=17?7:z>=15?4.2:2.2,z>=17?5.4:z>=15?3.2:1.35,z>=18?4.4:2.4,z>=18?1.45:.95];
   const ink=['#fff4d7','#fffaf0','#fff','#b2aa9e'];const edge=['#ccac78','#c7b9a5','#ccc1b6','#ebe8e2'];
   let streetCount=0;
   for(let k=max;k>=0;k--){
    ctx.beginPath();let count=0;
    for(const t of tiles)for(const [cls,coords] of t.roads)if(cls===k){line(coords);count++;}
    if(k>=2)streetCount+=count;
    ctx.setLineDash([]);ctx.strokeStyle=edge[k];ctx.lineWidth=widthFor[k]+(k===3?.9:z>=15?1.65:.8);ctx.stroke();
    if(k===3)ctx.setLineDash([2,2.8]);ctx.strokeStyle=ink[k];ctx.lineWidth=widthFor[k];ctx.stroke();ctx.setLineDash([]);
   }
   const labels=[],used=[],recent=new Map();let poiCount=0,streetLabels=0;
   for(const t of tiles)for(const e of t.labels){
    const [name,lat,lon,zoom,type,angle]=e;
    if(z<zoom||opts.skipPlaceNames&&z<16&&type===4||!view.contains([lat,lon]))continue;
    const [x,y]=pix([lon,lat]);if(x<pad+4||x>width-pad-4||y<pad+7||y>height-pad-10)continue;
    labels.push({name,type,zoom,angle,x,y,d:Math.hypot(x-width/2,y-height/2)});
   }
   const priority=[1,4,2,5,0];labels.sort((a,b)=>priority[a.type]-priority[b.type]||a.zoom-b.zoom||a.d-b.d);
   const colors=['#ad334f','#30648b','#39714d','#59514b','#594973'];
   ctx.textAlign='center';ctx.textBaseline='middle';
   for(const {name,type,x,y,angle} of labels){
    const road=type===3,area=type===4;const font=road?10:area?12:10.5;
    ctx.font=`${road?'600':'700'} ${font}px system-ui,sans-serif`;
    const text=ctx.measureText(name).width;if(text>Math.min(160,w*.61))continue;
    const a=(road?angle:0)*Math.PI/180,dy=!road&&!area?-9:0;
    const hw=(Math.abs(Math.cos(a))*text+Math.abs(Math.sin(a))*font)/2+5;
    const hh=(Math.abs(Math.sin(a))*text+Math.abs(Math.cos(a))*font)/2+4;
    const cy=y+dy;
    if(x-hw<pad+3||x+hw>width-pad-3||cy-hh<pad+1||cy+hh>height-pad-5)continue;
    if(used.some(r=>Math.abs(r.x-x)<r.hw+hw&&Math.abs(r.y-cy)<r.hh+hh))continue;
    const record=recent.get(name)||[];if(record.some(q=>Math.hypot(q.x-x,q.y-y)<150))continue;
    record.push({x,y});recent.set(name,record);used.push({x,y:cy,hw,hh});
    if(!road&&!area){ctx.beginPath();ctx.arc(x,y+1,2.7,0,2*Math.PI);ctx.fillStyle=colors[type];ctx.fill();poiCount++;}
    if(road)streetLabels++;
    ctx.save();ctx.translate(x,cy);ctx.rotate(a);ctx.lineWidth=3.2;ctx.strokeStyle='#fcfbf7';ctx.strokeText(name,0,0);ctx.fillStyle=colors[type];ctx.fillText(name,0,0);ctx.restore();
   }
   host.dataset.contextBuildings=String(buildingCount);host.dataset.contextStreets=String(streetCount);
   host.dataset.contextPlaces=String(poiCount);host.dataset.contextRoadLabels=String(streetLabels);
   const centre=map.getCenter(),distance=centre.distanceTo([12.9716,77.5946]);
   host.dataset.contextCoverage=distance>4100?'outside':'central';
  }
  map.on('load moveend zoomend resize',schedule);
  map.once('unload',()=>{removed=true;if(frame)cancelAnimationFrame(frame);map.off('load moveend zoomend resize',schedule);});
  load().then(d=>{
   if(removed)return;
   data=d;opts.onReady?.();schedule();
  }).catch(()=>{if(!removed)host.dataset.context='unavailable';});
 }
 return {mount};
})();
