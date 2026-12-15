/* Steps 3–6: authenticated, same-origin shared rides. The standalone demo never loads this. */
const LiveTrip = (() => {
  const api = (...args) => API.driverCall(...args);
  const types = {auto:'Auto', bike:'Bike', scooty:'Scooter', mini:'Mini', sedan:'Sedan', suv:'SUV', mpv:'MPV'};
  const states = {waiting:'Waiting for GPS', live:'Live', off_route:'Off route', delayed:'GPS delayed', disconnected:'GPS disconnected'};
  const labels = {pending:'Pending',accepted:'Accepted',in_progress:'In progress',completed:'Completed',cancelled:'Cancelled',rejected:'Rejected'};
  const words = {'Pickup PIN':'ಪಿಕಪ್ ಪಿನ್','PIN locked':'ಪಿನ್ ಲಾಕ್ ಆಗಿದೆ','End ride':'ಸವಾರಿ ಮುಗಿಸಿ','Track live':'ನೇರ ಸ್ಥಳ ನೋಡಿ','Share live location':'ನೇರ ಸ್ಥಳ ಹಂಚಿಕೊಳ್ಳಿ','Safety tools':'ಸುರಕ್ಷತಾ ಆಯ್ಕೆಗಳು','Bookings':'ಕಾಯ್ದಿರಿಸುವಿಕೆಗಳು','In progress':'ಸವಾರಿ ನಡೆಯುತ್ತಿದೆ','Call driver':'ಚಾಲಕರಿಗೆ ಕರೆ ಮಾಡಿ','Call rider':'ಪ್ರಯಾಣಿಕರಿಗೆ ಕರೆ ಮಾಡಿ','Start ride':'ಸವಾರಿ ಪ್ರಾರಂಭಿಸಿ','Enter PIN to start ride':'ಸವಾರಿ ಪ್ರಾರಂಭಿಸಲು ಪಿನ್ ನಮೂದಿಸಿ','Retry GPS':'ಜಿಪಿಎಸ್ ಮರುಪ್ರಯತ್ನಿಸಿ','Live monitoring / incidents':'ನೇರ ಮೇಲ್ವಿಚಾರಣೆ / ಘಟನೆಗಳು','Waiting for GPS':'ಜಿಪಿಎಸ್‌ಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ','GPS delayed':'ಜಿಪಿಎಸ್ ವಿಳಂಬವಾಗಿದೆ','GPS disconnected':'ಜಿಪಿಎಸ್ ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ','Off route':'ಮಾರ್ಗದಿಂದ ಹೊರಗೆ','Live':'ನೇರ ಸ್ಥಳ','Police / Emergency · 112':'ಪೊಲೀಸ್ / ತುರ್ತು ಸೇವೆ · 112','Mahila Helpline · 181':'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ · 181','Women Police Helpline · 1091':'ಮಹಿಳಾ ಪೊಲೀಸ್ ಸಹಾಯವಾಣಿ · 1091','Ride started · Safety tools':'ಸವಾರಿ ಪ್ರಾರಂಭವಾಗಿದೆ · ಸುರಕ್ಷತಾ ಆಯ್ಕೆಗಳು'};
  Object.assign(kn,words,{'Full route':'ಪೂರ್ಣ ಮಾರ್ಗ','Show last fix':'ಕೊನೆಯ ಸ್ಥಳವನ್ನು ತೋರಿಸಿ'});
  const fmt = sec => new Date(sec*1000).toLocaleString();
  const btn = (name, action, primary=false) => `<button type="button" class="btn ${primary?'btn-primary':'btn-ghost'} btn-sm" onclick="${action}">${name}</button>`;
  const phoneLink = (number, title) => /^\+?[0-9]{6,15}$/.test(number||'') ? `<a class="btn btn-ghost btn-sm" href="tel:${number}">${title}</a>` : '<span class="ops-meta">Number not on file</span>';
  const idOf = b => Number(b.id);
  const pill = (name, extra='') => `<span class="ops-status ${extra}">${esc(name)}</span>`;
  const fare = n => n == null ? 'Fare not recorded' : DemoFleet.money(n);
  let rates={}, gps=null, dialogState=null, mapInfo=null, adminSection='bookings', currentlyPolling=false;
  let safetySeen=new Set(), riderState=new Map(), driverState=new Map(), adminSequence=0, shareKey=null, viewerSession=0;
  const dlg=$('#opsDialog');
  const body=$('#opsDialogBody');
  const current = path => document.querySelector(`#page-${path}.on`);
  const T = (id,path) => `/trips/${Number(id)}/${path}`;
  Store.k='safeher.live.memory'; // Approved fixture uses an in-memory store; no PIN or bearer token is persisted.
  function vehicleType(id){return types[DemoFleet.vehicles.find(v=>v.id===id)?.shape];}
  function rateLabel(v){const rate=rates[types[v.shape]];return rate==null ? 'No driver currently available' : `${DemoFleet.money(rate)}/km`;}
  function quote(v, route){const rate=rates[types[v.shape]];return !route.isExample && rate!=null ? DemoFleet.money(rate*route.distance) : '—';}
  async function loadRates(){
    try {rates=await api('/trips/rates');} catch {rates={};}
    if(current('booking')){Booking.list(true);Booking.summary();}
  }
  async function ensureDeclaration(){
    if(Store.user()?.self_declared_woman)return;
    if(!confirm('SafeHer is for women. Do you confirm that you identify as a woman?'))throw Error('Confirm the woman self-declaration to continue.');
    await api('/trips/declaration','POST');
    Store.updateUser({self_declared_woman:true});
  }
  function readImage(file){
    if(!file||file.size>2_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 2 MB.');
    return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Could not open the image.'));r.readAsDataURL(file);});
  }
  DemoLicence.value=()=>readImage($('#daLicence').files[0]);
  $('#daLicence').onchange=()=>{$('#licenceChosen').textContent=$('#daLicence').files.length?'Image selected. It uploads when you submit.':'';};
  DriverApply.replaceLicence=async input=>{
    try{await ensureDeclaration();await api('/providers/me/licence','PUT',{image:await readImage(input.files[0])});toast('Licence submitted. Approval is required before going back online.','ok');DriverPanel.load();}
    catch(e){toast(e.message,'err');}
  };
  function riderActions(b){
    const id=idOf(b);
    if(b.status==='accepted'&&b.managed)return `<div class="ops-row"><span>Pickup PIN</span>${b.pinLocked?pill('PIN locked','off-route'):`<strong class="ops-pin">${esc(b.pickupPin||'—')}</strong>`}</div><p class="ops-meta">Tell the PIN only to your assigned driver at pickup.</p>`;
    if(b.status==='in_progress'&&b.managed)return `<div class="ops-row">${btn('Track live',`LiveTrip.track(${id},'rider')`,true)}${btn('Share live location',`LiveTrip.share(${id})`)}${btn('Safety tools',`LiveTrip.safety(${id},'rider')`)}</div>`;
    if(b.status==='completed')return '<p class="ops-meta">Ride completed. Live tracking is closed.</p>';
    return '';
  }
  function driverActions(b){
    const id=idOf(b);
    if(!b.managed)return '<p class="ops-meta">Legacy booking. No live workflow.</p>';
    if(b.status==='accepted')return b.pin_locked?pill('PIN locked','off-route'):btn('Enter PIN to start ride',`LiveTrip.pin(${id})`,true);
    if(b.status==='in_progress')return `<div class="ops-row">${btn('Track live',`LiveTrip.track(${id},'driver')`)}${btn('Share live location',`LiveTrip.share(${id},'driver')`)}${btn('Safety tools',`LiveTrip.safety(${id},'driver')`)}${btn('Retry GPS',`LiveTrip.startGPS(${id})`)}${btn('End ride',`LiveTrip.end(${id})`,true)}</div><p class="ops-meta" id="opsDriverGps${id}">${esc(gps?.id===id?gps.message:'Once GPS is available, you or your rider can share the vehicle location with a trusted contact.')}</p>`;
    return '';
  }
  function clearMap(){if(mapInfo){mapInfo.map.remove();mapInfo=null;}}
  function open(title, html, kind='other', id=null, side=null){
    clearMap(); dialogState={kind,id,side}; $('#opsDialogTitle').textContent=title;body.innerHTML=html;
    if(!dlg.open)dlg.showModal();
    return dialogState;
  }
  dlg.addEventListener('close',()=>{if(!dlg.open){dialogState=null;clearMap();}});
  function pin(id){
    open('Start ride','<form id="opsPinForm"><p class="ops-meta">Ask the rider for the four-digit PIN. Five wrong attempts lock the trip.</p><label for="opsPinInput">Pickup PIN</label><input class="input" id="opsPinInput" inputmode="numeric" autocomplete="off" pattern="[0-9]{4}" maxlength="4" required><p class="ops-error" id="opsPinError" role="alert"></p><button class="btn btn-primary" type="submit">Verify PIN and start</button></form>','pin',id,'driver');
    $('#opsPinForm').onsubmit=async e=>{
      e.preventDefault();const submit=e.target.querySelector('button'), err=$('#opsPinError'), ctx=dialogState;
      submit.disabled=true;err.textContent='';
      try{await api(T(id,'start'),'POST',{pin:$('#opsPinInput').value});if(!Store.token())return;startGPS(id);safetySeen.add(`driver:${id}`);if(dialogState===ctx)safety(id,'driver');DriverPanel.load();}
      catch(ex){err.textContent=ex.message;if(ex.status===423)DriverPanel.load();else submit.disabled=false;}
    };
  }
  function stopGPS(){
    const old=gps; gps=null;
    if(!old)return;
    if(old.watch!=null)navigator.geolocation.clearWatch(old.watch);
    clearInterval(old.timer);
  }
  function gpsId(){return gps?.id??null;}
  function gpsMessage(session,msg){
    session.message=msg;
    for(const el of [$(`#opsDriverGps${session.id}`),dialogState?.id===session.id?$('#opsTrackDriverGps'):null])if(el&&el.textContent!==msg)el.textContent=msg;
  }
  function startGPS(id){
    if(!navigator.geolocation||!window.isSecureContext){const msg='GPS requires location permission and HTTPS (or localhost).';gpsMessage({id},msg);toast(msg,'err');return;}
    stopGPS();
    const g=gps={id,watch:null,latest:null,lastAt:0,token:Store.token(),timer:null,sending:false,message:''};
    gpsMessage(g,'Waiting for location permission and a fresh GPS fix…');
    async function transmit(){
      if(g!==gps||g.sending||document.hidden)return;
      if(Store.token()!==g.token){stopGPS();return;}
      const p=g.latest;if(!p||p.timestamp<=g.lastAt||Date.now()-p.timestamp>25000)return;
      g.sending=true;
      try{await api(T(id,'gps'),'POST',{lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,recorded_at:p.timestamp/1000});
        if(g===gps){g.lastAt=p.timestamp;gpsMessage(g,`GPS sent at ${new Date().toLocaleTimeString()}. Keep this tab open and visible.`);}}
      catch(e){if(g===gps){gpsMessage(g,e.message);if([401,404,409].includes(e.status))stopGPS();}}
      finally{g.sending=false;}
    }
    g.watch=navigator.geolocation.watchPosition(p=>{g.latest=p;},e=>{
      const msg=e.code===1?'Location permission is blocked. Allow location for this site and in your device settings, then tap Retry GPS.':
        'The browser could not get a location. Turn on device location, keep this window visible, and tap Retry GPS.';
      gpsMessage(g,msg);
    },{enableHighAccuracy:true,maximumAge:0,timeout:15000});
    g.timer=setInterval(transmit,5000);
  }
  async function end(id){
    if(!confirm('End this ride and stop live GPS and all share links?'))return;
    try{await api(T(id,'end'),'POST');if(gps?.id===id)stopGPS();if(dialogState?.id===id)dlg.close();await DriverPanel.load();toast('Ride completed. GPS and live shares have stopped.','ok');}
    catch(e){toast(e.message,'err');}
  }
  async function safety(id, side){
    if(side!=='rider'&&side!=='driver')return;
    safetySeen.add(`${side}:${id}`);
    const ctx=open('Ride started · Safety tools',`<div class="ops-actions"><div id="opsCall">Loading trip contact…</div>${btn('Track live',`LiveTrip.track(${id},'${side}')`,true)}${btn('Share live location',`LiveTrip.share(${id},'${side}')`)}${btn('Police / Emergency · 112',`LiveTrip.helpline(${id},'112')`)}${btn('Mahila Helpline · 181',`LiveTrip.helpline(${id},'181')`)}${btn('Women Police Helpline · 1091',`LiveTrip.helpline(${id},'1091')`)}</div><p class="ops-meta">Helpline taps are logged to the trip with the last available vehicle position. A tap is not a connected call. SafeHer does not dispatch emergency services.</p>`,'safety',id,side);
    try{const contact=await api(T(id,'contacts'));if(ctx===dialogState)$('#opsCall').innerHTML=side==='rider'?phoneLink(contact.driver,'Call driver'):phoneLink(contact.rider,'Call rider');}
    catch(e){if(ctx===dialogState)$('#opsCall').textContent=e.message;}
  }
  function helpline(id, number){
    if(!['112','181','1091'].includes(number))return;
    const side=dialogState?.side;
    const ctx=open('Emergency contacts',`<p class="ops-meta" id="opsHelplineLog" role="status">Recording this helpline selection…</p><div class="ops-row"><a class="btn btn-primary" href="tel:${number}">Open phone dialler · ${number}</a>${['driver','rider'].includes(side)?btn('Back to safety tools',`LiveTrip.safety(${id},'${side}')`):''}</div><p class="ops-meta">For real emergencies only. The app cannot confirm a call was placed or answered.</p>`,'helpline',id,side);
    api(T(id,'helpline'),'POST',{number}).then(()=>{if(ctx===dialogState)$('#opsHelplineLog').textContent='Helpline selection logged. No call has been placed by SafeHer.';}).catch(()=>{if(ctx===dialogState)$('#opsHelplineLog').textContent='Could not log the tap. Your phone dialler is still available below.';});
  }
  const isFresh=t=>t.state==='live'||t.state==='off_route';
  const vehicleArtwork='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M5 15v3m14-3v3M5 11l1.7-5h10.6l1.7 5M4 11h16v6H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 14h2m6 0h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function draw(host,t){
    if(!t.last&&!t.plan?.length)return;
    host.hidden=false;
    if(!mapInfo||mapInfo.host!==host){
      clearMap();const map=L.map(host,{attributionControl:false,scrollWheelZoom:false,maxZoom:19,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false});
      const attribution=L.control.attribution({prefix:false}).addTo(map);
      if(!shareKey||t.plan?.length>1)SafeHerMapContext.mount(map,{attribution,onReady:()=>fallback.remove()});
      else attribution.addAttribution('Road data: © OpenStreetMap contributors');
      const contours=SafeHerRouteData.bundle().edges.filter(e=>e[0]<e[1]).map(e=>e[4]);
      const fallback=L.polyline(contours,{renderer:L.canvas(),color:'#887994',weight:1,opacity:.55,interactive:false}).addTo(map);
      const plan=L.polyline(t.plan||[],{color:'#9151bc',dashArray:'6 5',weight:5}).addTo(map);
      const path=L.polyline([],{color:'#147961',weight:4}).addTo(map);
      const endpoints=t.plan||[];
      if(endpoints.length>1)for(const [point,letter,label,color] of [[endpoints[0],'A','Pickup','#24634c'],[endpoints.at(-1),'B','Destination','#a42258']]){
        const pin=L.divIcon({className:'ops-route-pin',html:`<span style="background:${color}">${letter}</span>`,iconSize:[22,22],iconAnchor:[11,11]});
        L.marker(point,{icon:pin,title:label,keyboard:false,zIndexOffset:400}).addTo(map).bindTooltip(label);
      }
      mapInfo={host,map,path,plan,marker:null,follow:false};
      map.on('dragstart',()=>{if(mapInfo?.map===map){mapInfo.follow=false;refreshFollowUi();}});
      if(plan.getBounds().isValid())fitSharedRoute();else map.setView(t.last,15);
    }
    mapInfo.state=t.state;
    mapInfo.path.setLatLngs(t.path||[]);
    if(t.last){
      if(!mapInfo.marker){
        const icon=L.divIcon({className:'ops-vehicle-marker',html:vehicleArtwork,iconSize:[32,32],iconAnchor:[16,16]});
        mapInfo.marker=L.marker(t.last,{icon,zIndexOffset:600}).addTo(mapInfo.map).bindTooltip('Vehicle position');
      }else if(!mapInfo.marker.getLatLng().equals(L.latLng(t.last)))mapInfo.marker.setLatLng(t.last);
      const fresh=isFresh(t), title=fresh?'Vehicle · latest GPS position':'Vehicle · last known position (GPS not current)';
      const el=mapInfo.marker.getElement();
      el?.classList.toggle('ops-vehicle-stale',!fresh);el?.setAttribute('aria-label',title);
      mapInfo.marker.setTooltipContent(title);
      // Follow centers each fresh fix. Route view keeps the planned path in frame.
      if(mapInfo.follow&&fresh){
        if(!mapInfo.map.getCenter().equals(L.latLng(t.last)))mapInfo.map.panTo(t.last,{animate:false});
      }else if(!t.plan?.length&&!mapInfo.map.getBounds().pad(-0.10).contains(t.last))mapInfo.map.panTo(t.last,{animate:false});
    }
  }
  function fitSharedRoute(){
    if(!mapInfo?.plan.getBounds().isValid())return;
    mapInfo.follow=false;
    const bounds=mapInfo.plan.getBounds();
    mapInfo.map.fitBounds(bounds,{padding:[30,30],maxZoom:16,animate:false});
    refreshFollowUi();
  }
  function mapTools(prefix){
    return `<div id="${prefix}Tools" hidden><p id="${prefix}Route" class="ops-meta" hidden>A: Pickup · B: Destination · Purple dashes: Planned route · Green: Travelled path · Vehicle icon: GPS position</p><p id="${prefix}MapNotice" class="ops-meta" hidden></p><div class="ops-row"><button id="${prefix}Fit" type="button" class="btn btn-ghost btn-sm" hidden>Full route</button><button id="${prefix}Last" type="button" class="btn btn-ghost btn-sm" hidden>Show last fix</button></div><p id="${prefix}FollowStatus" class="ops-meta ops-follow-status" role="status" hidden></p></div>`;
  }
  function refreshFollowUi(){
    if(!mapInfo)return;
    const prefix=mapInfo.host.id==='opsViewerMap'?'opsViewer':'opsTrack', control=$(`#${prefix}Last`), note=$(`#${prefix}FollowStatus`);
    if(!control||!note)return;
    const fresh=isFresh(mapInfo), following=mapInfo.follow;
    control.textContent=fresh?(following?'Stop following':'Follow vehicle'):'Show last fix';
    if(fresh)control.setAttribute('aria-pressed',String(following));else control.removeAttribute('aria-pressed');
    note.hidden=!following;
    const message=fresh?'Following vehicle · the map centers on each new GPS update.':'Follow paused · waiting for a fresh driver GPS update.';
    if(note.textContent!==message)note.textContent=message;
  }
  function wireMapTools(prefix){
    $(`#${prefix}Fit`).onclick=fitSharedRoute;
    $(`#${prefix}Last`).onclick=()=>{
      if(!mapInfo?.marker)return;
      if(isFresh(mapInfo)&&mapInfo.follow){mapInfo.follow=false;refreshFollowUi();return;}
      mapInfo.follow=isFresh(mapInfo);mapInfo.map.setView(mapInfo.marker.getLatLng(),16,{animate:false});refreshFollowUi();
    };
  }
  function updateMapTools(prefix,t){
    const hasPlan=(t.plan?.length||0)>1;
    $(`#${prefix}Tools`).hidden=false;
    $(`#${prefix}Route`).hidden=!hasPlan;
    for(const [suffix,show] of [['Fit',hasPlan],['Last',!!t.last]]){
      const control=$(`#${prefix}${suffix}`);control.hidden=!show;
      // The shared .btn rule sets display explicitly even when the HTML hidden attribute is present.
      control.style.display=show?'':'none';
    }
    refreshFollowUi();
    const notes=[];
    if(!t.last)notes.push('No driver GPS position received yet. The vehicle appears after the driver’s first location update.');
    else if(!isFresh(t))notes.push('GPS has not updated recently. The grey vehicle icon is the last known position, not live.');
    if(t.last&&L.latLng(t.last).distanceTo(L.latLng(12.9716,77.5946))>4100)notes.push('The vehicle’s GPS point is outside the detailed central Bengaluru map. You can still follow the vehicle icon, but streets may not appear. Tap Full route to return to the planned ride if shared.');
    else if(hasPlan&&t.last&&!mapInfo?.map.getBounds().contains(t.last))notes.push(isFresh(t)?'The vehicle is outside this view. Tap Follow vehicle to locate it.':'The last fix is outside this view. Tap Show last fix to locate it.');
    const note=$(`#${prefix}MapNotice`);note.textContent=notes.join(' ');note.hidden=!notes.length;
  }
  async function track(id, side){
    const ctx=open('Track live',`<p id="opsTrackPeople" class="ops-meta"></p><p class="ops-metric" id="opsTrackStatus" role="status">Loading vehicle location…</p><div class="ops-map" id="opsTrackMap" hidden></div>${mapTools('opsTrack')}${side==='driver'?`<p id="opsTrackDriverGps" class="ops-meta" role="status">${esc(gps?.id===id?gps.message:'Tap Retry GPS, allow location when prompted, and keep this window visible.')}</p>`:''}<p class="sh-context-hint">Zoom in for side streets, paths, places and buildings. Central Bengaluru only.</p><div class="ops-row">${['rider','driver'].includes(side)?btn('Share live location',`LiveTrip.share(${id},'${side}')`):''}${side==='driver'?btn('Retry GPS',`LiveTrip.startGPS(${id})`):''}</div>`,'track',id,side);
    wireMapTools('opsTrack');
    await refreshMap(ctx);
  }
  async function refreshMap(ctx){
    if(ctx.loading)return;ctx.loading=true;
    try{
      const data=await api(T(ctx.id,'track'));
      if(dialogState!==ctx||!dlg.open)return;
      const people=data.trip;
      if(people)$('#opsTrackPeople').textContent=`${people.vehicle_name} · Driver: ${people.driver_name} · Rider: ${people.rider_name} · Destination: ${people.destination}`;
      $('#opsTrackStatus').innerHTML=pill(states[data.state]||data.state,data.state.replace('_','-'))+(data.last_at?` <span class="ops-meta">Last fix: ${esc(fmt(data.last_at))}</span>`:'');
      draw($('#opsTrackMap'),data);updateMapTools('opsTrack',data);
    }catch(e){
      if(dialogState!==ctx||!dlg.open)return;
      if([401,404,409].includes(e.status)){clearMap();$('#opsTrackMap').hidden=true;$('#opsTrackTools').hidden=true;}
      $('#opsTrackStatus').textContent=e.message;
    }finally{ctx.loading=false;}
  }
  async function share(id, side='rider'){
    if(!['rider','driver'].includes(side))return;
    const ctx=open('Share live location',`<p class="ops-meta">By default, the link shows only the latest vehicle location, GPS status and fix time. Anyone with the link can view it for up to one hour. Either participant can replace or stop the one active link.</p><label class="ops-route-optin"><input id="opsShareIncludeRoute" type="checkbox"> Include the route and travelled path</label><p class="ops-meta">If checked, anyone with the link can also see the pickup and destination points, the planned route, and the recent GPS trail (including points recorded before sharing). Only send this to someone you trust.</p><div class="ops-row">${btn('Create / replace link',`LiveTrip.makeShare(${id})`,true)}${btn('Stop sharing',`LiveTrip.revoke(${id})`)}</div><div id="opsShareResult" role="status"></div>`,'share',id,side);
    try{const data=await api(T(id,'track'));if(ctx===dialogState&&data.share_active&&!$('#opsShareResult').innerHTML)$('#opsShareResult').textContent='A share link is active. Create a new link to replace it, or stop sharing.';}catch(e){if(ctx===dialogState)$('#opsShareResult').textContent=e.message;}
  }
  // Build composer links only after a participant explicitly requests a share token.
  function shareComposers(link){
    const title='SafeHer live vehicle location';
    const message=`Track my SafeHer ride here. The viewer expires when the ride ends, when the rider or driver stops sharing, or after one hour.\n${link.href}`;
    const whatsapp=new URL('https://wa.me/');whatsapp.searchParams.set('text',message);
    const gmail=new URL('https://mail.google.com/mail/');
    for(const [key,value] of Object.entries({view:'cm',fs:'1',su:title,body:message}))gmail.searchParams.set(key,value);
    const host=$('#opsShareActions');
    const icons={
      WhatsApp:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.05 2a9.65 9.65 0 0 0-8.36 14.46L2.4 21.6l5.2-1.36A9.65 9.65 0 1 0 12.05 2Zm0 1.86a7.79 7.79 0 1 1-3.88 14.55l-.33-.2-2.85.75.76-2.8-.22-.35a7.79 7.79 0 0 1 6.52-11.95Z"/><path fill="currentColor" d="M9.35 7.7c-.2-.44-.37-.45-.55-.46h-.44c-.16 0-.4.06-.6.29-.2.23-.8.78-.8 1.9 0 1.11.82 2.19.94 2.34.11.15 1.61 2.54 3.95 3.45 1.94.76 2.33.58 2.75.54.42-.04 1.36-.56 1.56-1.1.2-.54.2-1 .14-1.1-.06-.1-.22-.16-.46-.28-.24-.11-1.4-.69-1.62-.77-.22-.08-.38-.11-.54.12-.16.23-.62.77-.76.93-.14.15-.28.17-.52.05-.24-.11-1-.37-1.9-1.17-.7-.62-1.18-1.38-1.32-1.61-.14-.24-.01-.36.1-.48.11-.11.24-.27.36-.4.12-.14.16-.23.24-.39.08-.15.04-.29-.02-.4-.06-.12-.52-1.28-.7-1.46Z"/></svg>`,
      Gmail:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M2 7.5v11a1.5 1.5 0 0 0 1.5 1.5H6V10.5z"/><path fill="#34a853" d="M22 7.5v11a1.5 1.5 0 0 1-1.5 1.5H18v-9.5z"/><path fill="#ea4335" d="M6 5.3v5.2l6 4.5 6-4.5V5.3l-6 4.5z"/><path fill="#c5221f" d="M2 7.5V6a2 2 0 0 1 3.2-1.6l.8.9v5.2z"/><path fill="#fbbc04" d="M22 7.5V6a2 2 0 0 0-3.2-1.6l-.8.9v5.2z"/></svg>`
    };
    for(const [label,url] of [['WhatsApp',whatsapp.href],['Gmail',gmail.href]]){
      const a=document.createElement('a');a.className=`btn ops-share-icon ops-share-${label.toLowerCase()}`;
      a.href=url;a.setAttribute('aria-label',label);a.title=label;a.innerHTML=icons[label];
      a.target='_blank';a.rel='noopener noreferrer';host.append(a);
    }
  }
  async function makeShare(id){
    const ctx=dialogState;
    if(ctx?.kind!=='share'||ctx.id!==id)return;
    const include_route=$('#opsShareIncludeRoute').checked;
    try{
      const data=await api(T(id,'share'),'POST',{include_route});if(ctx!==dialogState)return;
      const link=new URL('/app/',location.origin);link.hash=`share=${data.token}`;
      const host=$('#opsShareResult');host.innerHTML='<input class="input" readonly aria-label="Share URL" id="opsShareLink"><div id="opsShareActions" class="ops-row"></div><p class="ops-meta" id="opsShareFeedback"></p><p class="ops-meta ops-share-local" id="opsShareLocal" hidden></p>';
      if(['127.0.0.1','localhost','[::1]'].includes(link.hostname)){
        const note=$('#opsShareLocal');note.textContent='Local test link: works only on the computer running SafeHer. To share to a phone, open SafeHer on a hosted HTTPS address and create a new link.';note.hidden=false;
      }
      $('#opsShareLink').value=link.href;$('#opsShareFeedback').textContent=`${data.include_route?'Location + route link':'Location-only link'}. Expires at ${fmt(data.expires_at)} or when the ride ends. Choose your recipient and send from the app; SafeHer does not send automatically.`;
      const copy=document.createElement('button');copy.type='button';copy.className='btn btn-ghost btn-sm';copy.type='button';copy.textContent='Copy link';copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(link.href);$('#opsShareFeedback').textContent='Link copied.';}catch{$('#opsShareLink')?.select();}
      };$('#opsShareActions').append(copy);
      shareComposers(link);
    }catch(e){if(ctx===dialogState)$('#opsShareResult').textContent=e.message;}
  }
  async function revoke(id){
    const ctx=dialogState;
    try{await api(T(id,'share'),'DELETE');if(ctx===dialogState)$('#opsShareResult').textContent='Sharing stopped. The old link no longer works.';}
    catch(e){if(ctx===dialogState)$('#opsShareResult').textContent=e.message;}
  }
  function showViewer(){
    const key=location.hash.slice(7), session=++viewerSession;
    shareKey=key;clearMap();
    for(const el of ['#auth','#app','#demoLang'])$(el).style.display='none';
    $('#opsSharePage').hidden=false;
    $('#opsShareBody').innerHTML=`<p id="opsViewerStatus">Loading…</p><div id="opsViewerMap" class="ops-map" hidden></div>${mapTools('opsViewer')}`;
    wireMapTools('opsViewer');
    async function refresh(){
      if(session!==viewerSession||!shareKey)return;
      try{
        const res=await fetch('/trips/shared',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:key}),cache:'no-store'});
        if(session!==viewerSession)return;
        if(!res.ok){if([404,422].includes(res.status)){shareKey=null;clearMap();$('#opsViewerMap').hidden=true;$('#opsViewerTools').hidden=true;$('#opsViewerStatus').textContent='This share is invalid, expired, or was stopped.';return;}throw Error('Unavailable');}
        const data=await res.json();if(session!==viewerSession)return;$('#opsViewerStatus').textContent=(states[data.state]||data.state)+(data.last_at?` · Last fix ${fmt(data.last_at)}`:'');draw($('#opsViewerMap'),data);updateMapTools('opsViewer',data);
      }catch{if(session!==viewerSession)return;$('#opsViewerStatus').textContent='Cannot reach SafeHer. Retrying…';}
      if(shareKey)setTimeout(refresh,5000);
    }
    refresh();
  }
  const card=(title,html)=>`<article class="glass card-pad ops-card"><h3>${title}</h3>${html}</article>`;
  function adminTab(next){adminSection=next;admin();}
  async function admin(){
    if(!current('admin')||Store.user()?.role!=='admin')return;
    const seq=++adminSequence, token=Store.token(), mode=adminSection, host=$('#adminMonitor');
    try{
      const rides=await api('/trips/list/admin');
      const active=rides.filter(r=>r.status==='in_progress');
      const [events, positions]=mode==='monitor'?await Promise.all([api('/trips/incidents'),Promise.all(active.map(r=>api(T(r.id,'track')).catch(()=>null)))]):[[],[]];
      if(seq!==adminSequence||Store.token()!==token||!current('admin'))return;
      const rideCard=(r,pos=null)=>card(`Ride #${idOf(r)} · ${esc(r.vehicle_name)}`,`<p class="ops-meta">${esc(r.driver_name)} · ${esc(r.rider_name)} · ${esc(fare(r.total_fare))}</p><p>${esc(r.pickup)} → ${esc(r.destination)}</p><div class="ops-row">${pill(labels[r.status]||r.status)}${pos?pill(states[pos.state],pos.state.replace('_','-')):''}${r.status==='in_progress'?btn('Open live map',`LiveTrip.track(${idOf(r)},'admin')`,true):''}</div>${r.accepted_at?`<p class="ops-meta">Accepted ${esc(fmt(r.accepted_at))}</p>`:''}`);
      const names={gps_lost:'GPS lost',off_route:'Off route',helpline_tap:'Helpline selection'};
      const incidentCard=i=>card(`${names[i.kind]||esc(i.kind)} · Ride #${Number(i.trip_id)}`,`<p class="ops-meta">${esc(fmt(i.at))} · ${esc(i.actor)}${i.number?` selected ${esc(i.number)} · Tap only, not a call confirmation`:''}</p>${i.position?`<p class="ops-meta">Last vehicle position: ${i.position.map(n=>Number(n).toFixed(5)).join(', ')}</p>`:''}${pill(i.status)}${i.resolution?` <span class="ops-meta">${esc(i.resolution)}</span>`:''}<div class="ops-row">${i.status==='open'?btn('Acknowledge',`LiveTrip.incident(${Number(i.id)},'acknowledged')`):''}${i.status!=='resolved'?btn('Contact rider / driver',`LiveTrip.contact(${Number(i.trip_id)})`)+btn('Resolve',`LiveTrip.incident(${Number(i.id)},'resolved')`):''}</div>`);
      const markup=mode==='bookings'?(rides.map(r=>rideCard(r)).join('')||'<p>No bookings yet.</p>'):`<h3>Active trips</h3>${active.map((r,i)=>rideCard(r,positions[i])).join('')||'<p>No active trips.</p>'}<h3>Incidents</h3>${events.sort((a,b)=>Number(a.status==='resolved')-Number(b.status==='resolved')).map(incidentCard).join('')||'<p>No incidents recorded.</p>'}`;
      // Do not move keyboard focus on every poll when the data has not changed.
      if(host.dataset.last!==markup){host.dataset.last=markup;host.innerHTML=markup;}
    }catch(e){if(seq===adminSequence){host.textContent=e.message;delete host.dataset.last;}}
  }
  async function incident(id,status){try{await api(`/trips/incidents/${id}`,'PATCH',{status});await admin();}catch(e){toast(e.message,'err');}}
  async function contact(id){
    const ctx=open('Trip contacts','<p>Loading contacts…</p>','contact',id,'admin');
    try{const data=await api(T(id,'contacts'));if(ctx===dialogState)body.innerHTML=`<div class="ops-row">${phoneLink(data.rider,'Call rider')}${phoneLink(data.driver,'Call driver')}</div>`;}
    catch(e){if(ctx===dialogState)body.textContent=e.message;}
  }
  Admin.monitor=admin;
  async function poll(){
    if(currentlyPolling||document.hidden||!Store.token()||shareKey)return;
    const token=Store.token();currentlyPolling=true;
    try{
      if(dialogState?.kind==='track')refreshMap(dialogState);
      if(current('admin'))admin();
      const results=await Promise.allSettled([api('/trips/list/rider'),api('/trips/list/driver')]);
      if(Store.token()!==token)return;
      for(let j=0;j<results.length;j++){
        if(results[j].status!=='fulfilled')continue;
        const side=j?'driver':'rider',old=j?driverState:riderState;
        const next=new Map(results[j].value.map(b=>[idOf(b),b]));
        const changes=JSON.stringify([...old])!==JSON.stringify([...next]);
        if(j)driverState=next;else riderState=next;
        if(changes){
          if(j&&current('driver-apply'))DriverPanel.load();
          if(!j&&(current('bookings')||current('dashboard')))Bookings.refresh().catch(()=>{});
        }
        if(j&&gps&&next.get(gps.id)?.status!=='in_progress')stopGPS();
        for(const [id,row] of next){
          if(j&&old.size&&row.status==='pending'&&!old.has(id))toast(`New ride request #${id}.`);
          if(!j&&old.get(id)?.status==='pending'&&row.status==='accepted')toast(`Driver accepted ride #${id}. Your pickup PIN is in My bookings.`,'ok');
          if(!j&&row.status==='in_progress'&&!safetySeen.has(`rider:${id}`)&&!dlg.open)safety(id,'rider');
          if(dialogState?.id===id&&dialogState.side===side&&old.get(id)?.status==='in_progress'&&row.status==='completed'){dlg.close();toast('Ride completed. Live location sharing has stopped.','ok');}
        }
      }
    }finally{currentlyPolling=false;}
  }
  const go=App.go.bind(App);App.go=function(page,...args){const v=go(page,...args);if(page==='booking')loadRates();return v;};
  const enter=App.enter.bind(App);App.enter=function(){enter();poll();};
  const logout=Auth.logout.bind(Auth);Auth.logout=function(){
    stopGPS();if(dlg.open)dlg.close();riderState.clear();driverState.clear();safetySeen.clear();rates={};
    Admin.closeLicence();if($('#adminLicenceDialog').open)$('#adminLicenceDialog').close();logout();
  };
  window.addEventListener('pagehide',stopGPS);
  document.addEventListener('visibilitychange',poll);
  setInterval(poll,5000);
  if(location.hash.startsWith('#share='))showViewer();
  addEventListener('hashchange',()=>{
    if(location.hash.startsWith('#share='))showViewer();
    else if(viewerSession)location.reload();
  });
  return {vehicleType,rateLabel,quote,ensureDeclaration,riderActions,driverActions,pin,track,safety,helpline,end,gpsId,stopGPS,startGPS,share,makeShare,revoke,adminTab,incident,contact};
})();
