/* Optional, read-only booking preview. Never writes to the form or calls booking APIs. */
(() => {
  'use strict';
  const connected = document.currentScript.dataset.connected === 'true';
  const byId = id => document.getElementById(id);
  const pickup=byId('bPickup'), drop=byId('bDrop');
  if (!pickup || !drop) return;
  const text = (en,kn) => document.documentElement.lang === 'kn' ? kn : en;
  const node = (tag,value,cls) => {const e=document.createElement(tag);if(value)e.textContent=value;if(cls)e.className=cls;return e;};
  const button = (cls) => {const b=node('button','',cls);b.type='button';return b;};
  const area=node('section','','bsp'); area.setAttribute('aria-labelledby','bspTitle');
  const title=node('h3');title.id='bspTitle';const caption=node('p');
  const toggle=button('btn btn-ghost btn-sm');toggle.id='bspToggle';toggle.setAttribute('aria-controls','bspPanel');toggle.setAttribute('aria-expanded','false');
  const panel=node('div','','bsp-panel');panel.id='bspPanel';panel.hidden=true;
  const status=node('p','','bsp-status');status.id='bspStatus';status.setAttribute('role','status');
  const result=node('div');result.id='bspResult';
  const note=node('p','','bsp-note');
  panel.append(status,result,note);area.append(title,caption,toggle,panel);drop.closest('.field').after(area);
  const modes=[['shortest','Shortest','ಕಡಿಮೆ ದೂರ','#f4b76c'],['balanced','Balanced','ಸಮತೋಲನ','#9cb1ff'],['lower_risk','Lower estimated risk','ಕಡಿಮೆ ಅಂದಾಜು ಅಪಾಯ','#72dbc1']];
  const snapshot = () => JSON.stringify([pickup.value,drop.value]);
  let controller=null, viewed=null, cached=null;
  const labels=()=>{
    title.textContent=text('Safety preview','ಸುರಕ್ಷತಾ ಪೂರ್ವವೀಕ್ಷಣೆ');
    caption.textContent=text('Compare route options before booking. Optional · does not change your booking or fare.','ಬುಕ್ ಮಾಡುವ ಮೊದಲು ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಿ. ಇದು ಐಚ್ಛಿಕ; ಬುಕಿಂಗ್ ಅಥವಾ ದರ ಬದಲಾಗುವುದಿಲ್ಲ.');
    toggle.textContent=panel.hidden ? text('Preview route safety','ಮಾರ್ಗದ ಸುರಕ್ಷತೆ ನೋಡಿ') : text('Refresh safety preview','ಸುರಕ್ಷತಾ ಪೂರ್ವವೀಕ್ಷಣೆ ನವೀಕರಿಸಿ');
    note.textContent=text('Based on historical reported incidents, which may be incomplete or biased. Not a live prediction, a guarantee of safety, or a probability of harm. No live traffic or ETA is used.', 'ಈ ಅಂದಾಜು ಹಿಂದಿನ ವರದಿಯಾದ ಘಟನೆಗಳನ್ನು ಆಧರಿಸಿದೆ. ವರದಿಗಳು ಅಪೂರ್ಣವಾಗಿರಬಹುದು ಅಥವಾ ಪಕ್ಷಪಾತ ಹೊಂದಿರಬಹುದು. ಇದು ನೇರ ಮುನ್ಸೂಚನೆ, ಸುರಕ್ಷತೆಯ ಖಾತರಿ ಅಥವಾ ಹಾನಿಯ ಸಂಭವನೀಯತೆ ಅಲ್ಲ. ನೇರ ಸಂಚಾರ ಅಥವಾ ಆಗಮನದ ಸಮಯ ಬಳಸುವುದಿಲ್ಲ.');
  };
  labels();
  const coords = r => (r?.geometry||[]).map(p=>Array.isArray(p)?p:[p.lat,p.lon]).filter(p=>p.length===2&&p.every(Number.isFinite));
  const shapeKey = g => g.map(([a,b])=>`${a.toFixed(5)},${b.toFixed(5)}`).join(';');
  function sketch(g, ref, color, title){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('bsp-sketch');svg.setAttribute('viewBox','0 0 196 74');svg.setAttribute('role','img');svg.setAttribute('aria-label',title);
    const add=(tag,attrs,value)=>{const el=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(value)el.textContent=value;svg.append(el);};
    const south=Math.min(...ref.map(p=>p[0])),north=Math.max(...ref.map(p=>p[0])),west=Math.min(...ref.map(p=>p[1])),east=Math.max(...ref.map(p=>p[1]));
    const scale=Math.min(166/Math.max(east-west,.00001),45/Math.max(north-south,.00001));
    const project=([lat,lon])=>[98+(lon-(east+west)/2)*scale,37+((north+south)/2-lat)*scale];
    for(let x=14;x<196;x+=14)add('path',{d:`M ${x} 0 v 74`,stroke:'#403456','stroke-opacity':'.55'});
    for(let y=14;y<74;y+=14)add('path',{d:`M 0 ${y} h 196`,stroke:'#403456','stroke-opacity':'.55'});
    const points=g.map(project);
    add('polyline',{points:points.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' '),fill:'none',stroke:color,'stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'});
    for(const [point,label] of [[points[0],'A'],[points.at(-1),'B']]){const [x,y]=point;add('circle',{cx:x,cy:y,r:7,fill:'#1a1528',stroke:color,'stroke-width':1.2});add('text',{x,y:y+2.6,'text-anchor':'middle',fill:'#fff','font-size':'7','font-weight':'800'},label);}
    return svg;
  }
  const format = n => n.toFixed(2);
  const known = n => Number.isFinite(n);
  function render(risk, response){
    result.replaceChildren();
    const level={low:text('Low','ಕಡಿಮೆ'),medium:text('Medium','ಮಧ್ಯಮ'),high:text('High','ಹೆಚ್ಚು')}[risk?.risk_level];
    const badge=node('div','','bsp-risk');
    badge.append(node('span',text('Pickup · historical risk indicator','ಪಿಕಪ್ · ಐತಿಹಾಸಿಕ ಅಪಾಯ ಸೂಚಕ')),node('strong',level || text('Unknown','ತಿಳಿದಿಲ್ಲ')));
    if(known(risk?.risk_score))badge.append(node('small',text('Index: ','ಸೂಚ್ಯಂಕ: ')+format(risk.risk_score)+' / 1'));
    else badge.append(node('small',text('No usable score for this pickup.','ಈ ಪಿಕಪ್‌ಗೆ ಬಳಸಬಹುದಾದ ಅಂಕ ಇಲ್ಲ.')));
    result.append(badge);
    if(!response)return;
    const routes=new Map(response.routes.map(r=>[r.route_type,r]));
    const baseline=routes.get('shortest');
    const all=response.routes.flatMap(coords);
    const list=node('div','','bsp-routes');
    result.append(node('p',text('Route sketches · A: pickup · B: destination','ಮಾರ್ಗ ಚಿತ್ರಗಳು · A: ಪಿಕಪ್ · B: ಗಮ್ಯಸ್ಥಾನ'),'bsp-key'),list);
    const seen=new Map();
    for(const [id,en,kn,color] of modes){
      const name=text(en,kn), route=routes.get(id), card=node('article','','bsp-route');card.dataset.mode=id;
      card.style.setProperty('--bsp-color',color);
      card.append(node('h4',name));list.append(card);
      if(!route){ card.append(node('p',text('Route not available for these locations.','ಈ ಸ್ಥಳಗಳಿಗೆ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ.')));continue; }
      const distance=node('strong',format(route.distance_km)+' km');card.append(distance);
      if(id!=='shortest'&&baseline){const delta=route.distance_km-baseline.distance_km;card.append(node('small',`${delta>=0?'+':'−'}${format(Math.abs(delta))} km ${text('vs shortest','ಕಡಿಮೆ ದೂರದ ಮಾರ್ಗಕ್ಕೆ ಹೋಲಿಕೆ')}`));}
      const g=coords(route);
      if(g.length>1){
        card.append(sketch(g,all,color,`${name}: ${text('route sketch from pickup to destination','ಪಿಕಪ್‌ನಿಂದ ಗಮ್ಯಸ್ಥಾನದ ಮಾರ್ಗ ಚಿತ್ರ')}`));
        const k=shapeKey(g);if(seen.has(k))card.append(node('small',text('Same path as ','ಇದೇ ಮಾರ್ಗ: ')+seen.get(k)));else seen.set(k,name);
      }
      card.append(node('p',known(route.risk_score)?`${text('Historical index','ಐತಿಹಾಸಿಕ ಸೂಚ್ಯಂಕ')}: ${format(route.risk_score)} / 1`:text('Historical index unavailable','ಐತಿಹಾಸಿಕ ಸೂಚ್ಯಂಕ ಲಭ್ಯವಿಲ್ಲ')));
      if(id!=='shortest'&&known(route.risk_score)&&known(baseline?.risk_score)&&baseline.risk_score>0){
        const change=Math.round((route.risk_score-baseline.risk_score)/baseline.risk_score*1000)/10;
        card.append(node('small',change===0?text('Same index as shortest','ಕಡಿಮೆ ದೂರದ ಮಾರ್ಗದಷ್ಟೇ ಸೂಚ್ಯಂಕ'):`${Math.abs(change)}% ${change<0?text('lower index','ಕಡಿಮೆ ಸೂಚ್ಯಂಕ'):text('higher index','ಹೆಚ್ಚು ಸೂಚ್ಯಂಕ')} ${text('vs shortest','ಕಡಿಮೆ ದೂರದ ಮಾರ್ಗಕ್ಕೆ ಹೋಲಿಕೆ')}`));
      }
    }
  }
  const errors={
    both:['Choose both a pickup and a destination first.','ಮೊದಲು ಪಿಕಪ್ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನ ಎರಡನ್ನೂ ಆರಿಸಿ.'],
    place:['Use a listed Bengaluru landmark or enter latitude, longitude.','ಪಟ್ಟಿಯಲ್ಲಿರುವ ಬೆಂಗಳೂರು ಸ್ಥಳ ಅಥವಾ ಅಕ್ಷಾಂಶ, ರೇಖಾಂಶ ನಮೂದಿಸಿ.'],
    area:['Route preview is outside the central Bengaluru study area. You can still use the booking form as before.','ಮಾರ್ಗ ಪೂರ್ವವೀಕ್ಷಣೆ ಕೇಂದ್ರ ಬೆಂಗಳೂರು ಅಧ್ಯಯನ ಪ್ರದೇಶದ ಹೊರಗಿದೆ. ನೀವು ಬುಕಿಂಗ್ ಫಾರ್ಮ್ ಅನ್ನು ಎಂದಿನಂತೆ ಬಳಸಬಹುದು.'],
    near:['Choose two different places with a nearby mapped road.','ಹತ್ತಿರದಲ್ಲಿ ನಕ್ಷೆಯಲ್ಲಿರುವ ರಸ್ತೆ ಹೊಂದಿದ ಎರಡು ಬೇರೆ ಸ್ಥಳಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.'],
    unavailable:['Route preview is unavailable. Try again; the booking form is unchanged.','ಮಾರ್ಗ ಪೂರ್ವವೀಕ್ಷಣೆ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ; ಬುಕಿಂಗ್ ಫಾರ್ಮ್ ಬದಲಾಗಿಲ್ಲ.'],
    partial:['Pickup indicator unavailable. Route options are shown below.','ಪಿಕಪ್ ಸೂಚಕ ಲಭ್ಯವಿಲ್ಲ. ಮಾರ್ಗ ಆಯ್ಕೆಗಳು ಕೆಳಗಿವೆ.'],
    changed:['Locations changed. Refresh the preview for this trip.','ಸ್ಥಳಗಳು ಬದಲಾಗಿವೆ. ಈ ಪ್ರಯಾಣಕ್ಕೆ ಪೂರ್ವವೀಕ್ಷಣೆ ನವೀಕರಿಸಿ.'],
    loading:['Comparing routes…','ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಲಾಗುತ್ತಿದೆ…'],
    ready:[connected?'Comparison ready · historical data only.':'Offline demo · no booking or location is sent by this preview.',connected?'ಹೋಲಿಕೆ ಸಿದ್ಧ · ಐತಿಹಾಸಿಕ ದತ್ತಾಂಶ ಮಾತ್ರ.':'ಆಫ್‌ಲೈನ್ ಡೆಮೊ · ಈ ಪೂರ್ವವೀಕ್ಷಣೆ ಬುಕಿಂಗ್ ಅಥವಾ ಸ್ಥಳವನ್ನು ಕಳುಹಿಸುವುದಿಲ್ಲ.']
  };
  let message=null;
  const say = key=>{message=key;status.textContent=key?text(...errors[key]):'';};
  const change = () => {if(!panel.hidden&&snapshot()!==viewed){clearInterval(timer);viewed=snapshot();controller?.abort();cached=null;result.replaceChildren();say('changed');}};
  pickup.addEventListener('input',change);drop.addEventListener('input',change);
  // Existing geolocation can fill the pickup programmatically without an input event.
  // Only watch while a result or request is displayed, and never trigger a network request.
  let timer;
  document.addEventListener('visibilitychange',change);
  new MutationObserver(()=>{labels();say(message);if(cached)render(...cached);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  async function json(url, options){
    const res=await fetch(url,{...options,cache:'no-store'});
    const body=await res.json();if(!res.ok||body.is_mock)throw Error(typeof body.detail==='string'?body.detail:'Preview unavailable');return body;
  }
  function routeError(e){const s=String(e?.message||'');return /outside the study area/i.test(s)?'area':/nearby road|too close|must be different/i.test(s)?'near':'unavailable';}
  toggle.addEventListener('click',async()=>{
    clearInterval(timer);controller?.abort();const task=new AbortController();controller=task;
    panel.hidden=false;toggle.setAttribute('aria-expanded','true');labels();
    viewed=snapshot();cached=null;result.replaceChildren();
    const a=pickup.value.trim(), b=drop.value.trim();
    if(!a||!b){say('both');return;}
    const origin=DemoFleet.point(a), destination=DemoFleet.point(b);
    if(!origin||!destination){say('place');return;}
    timer=setInterval(change,350);
    say('loading');
    let risk,response,problem;
    if(connected){
      const time=new Date().toISOString(); // Current APIs score a fixed historical dataset, not the selected time.
      const values=await Promise.allSettled([
        json('/risk/?'+new URLSearchParams({...origin,time}),{signal:task.signal}),
        json('/routing/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({origin,destination,time}),signal:task.signal})
      ]);
      risk=values[0].value;response=values[1].value;problem=values[1].reason;
    }else{
      try{risk=SafeHerRouteData.getRisk(origin);}catch{}
      try{response=SafeHerRouteData.calculate({origin,destination,preference:'balanced'});}catch(e){problem=e;}
    }
    if(task.signal.aborted||snapshot()!==viewed)return;
    cached=[risk,response];render(risk,response);
    say(!response?routeError(problem):!risk?'partial':'ready');
  });
})();
