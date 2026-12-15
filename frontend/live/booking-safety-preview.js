/* Booking opens the existing Module B explorer in place. No duplicate maps or route engines. */
(() => {
  'use strict';
  const $id=id=>document.getElementById(id);
  const booking=$id('page-booking'), safety=$id('page-safety'), pickup=$id('bPickup'), drop=$id('bDrop');
  if(!booking||!safety||!pickup||!drop)return;
  // Only offer the separate booking form when the inline comparison is unavailable.
  const bookingForm=$id('formBooking');
  const setFallback=visible=>{booking.dataset.bspFallback=visible?'shown':'hidden';};
  setFallback(false);
  bookingForm.addEventListener('submit',event=>{
    if(booking.dataset.bspFallback!=='shown'){
      // Enter in a trip field must not silently confirm the default route.
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  const home=document.createComment('Module B standalone position');safety.before(home);
  const host=document.createElement('div');host.id='bspPanel';host.hidden=true;booking.append(host);
  const back=safety.querySelector('.route-back');
  const explanation=document.createElement('p');explanation.className='bsp-explanation';
  const section=document.createElement('div');section.className='bsp-entry';
  const copy=document.createElement('small');
  const toggle=document.createElement('button');toggle.type='button';toggle.id='bspToggle';toggle.className='btn btn-ghost btn-sm';
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',host.id);
  const inline=document.createElement('section');inline.id='bspInline';inline.setAttribute('aria-labelledby','bspInlineTitle');
  const heading=document.createElement('h3');heading.id='bspInlineTitle';
  const status=document.createElement('p');status.className='bsp-inline-status';status.setAttribute('role','status');
  const cards=document.createElement('div');cards.className='bsp-cards';
  inline.append(heading,status,cards);section.append(toggle,copy,inline);drop.closest('.field').after(section);
  const i18n=(en,kn)=>document.documentElement.lang==='kn'?kn:en;
  const labels=()=>{
    heading.textContent=i18n('Route comparison','ಮಾರ್ಗಗಳ ಹೋಲಿಕೆ');
    toggle.textContent=i18n('Preview route safety','ಮಾರ್ಗದ ಸುರಕ್ಷತೆ ನೋಡಿ');
    copy.textContent=i18n('Compare below, then confirm on the route you want. The review shows the fare estimate before you book.','ಕೆಳಗಿನ ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಿ ಮತ್ತು ಬೇಕಾದ ಮಾರ್ಗವನ್ನು ದೃಢೀಕರಿಸಿ. ಬುಕಿಂಗ್‌ಗೆ ಮೊದಲು ಅಂದಾಜು ದರವನ್ನು ನೋಡಿ.');
    explanation.textContent=i18n('Shortest prioritizes distance. Balanced weighs distance and historical risk. Lower Estimated Risk weighs historical risk more. If the paths match, there is no different route to choose among those results. For a different example, tap Try sample route.','ಕಡಿಮೆ ದೂರದ ಆಯ್ಕೆಯು ದೂರಕ್ಕೆ ಆದ್ಯತೆ ನೀಡುತ್ತದೆ. ಸಮತೋಲನವು ದೂರ ಮತ್ತು ಐತಿಹಾಸಿಕ ಅಪಾಯವನ್ನು ಪರಿಗಣಿಸುತ್ತದೆ. ಕಡಿಮೆ ಅಂದಾಜು ಅಪಾಯದ ಆಯ್ಕೆಯು ಐತಿಹಾಸಿಕ ಅಪಾಯಕ್ಕೆ ಹೆಚ್ಚು ಮಹತ್ವ ನೀಡುತ್ತದೆ. ಮಾರ್ಗಗಳು ಒಂದೇ ಆಗಿದ್ದರೆ ಬೇರೆ ಆಯ್ಕೆ ಇಲ್ಲ. ಬೇರೆ ಉದಾಹರಣೆಗಾಗಿ ಮಾದರಿ ಮಾರ್ಗವನ್ನು ಪ್ರಯತ್ನಿಸಿ.');
  };
  labels();new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const close=()=>{
    if(host.hidden)return;
    home.after(safety);safety.classList.remove('on');host.hidden=true;explanation.remove();
    toggle.setAttribute('aria-expanded','false');
  };
  const go=App.go;
  App.go=function(...args){close();return go.apply(this,args);};
  // In the embedded view, return focus to the booking form without re-preparing it.
  back?.addEventListener('click',event=>{if(!host.hidden){event.preventDefault();event.stopImmediatePropagation();close();toggle.focus();toggle.scrollIntoView({block:'center'});}},true);
  let focusRoute=null;
  $id('routes').addEventListener('safeher:routes',()=>{
    if(host.hidden||!focusRoute)return;
    const type=focusRoute;focusRoute=null;
    host.querySelector(`.route-card[data-route="${type}"] .cs-open-map`)?.click();
  });
  function openExplorer(type=null){
    focusRoute=type;
    if(!host.hidden&&!type){host.scrollIntoView({block:'start'});return;}
    host.hidden=false;safety.classList.add('on');host.append(safety);
    safety.querySelector('.cs-note')?.after(explanation);
    toggle.setAttribute('aria-expanded','true');openSafeHerRouteMap();
    const pairs=[[$id('location'),pickup.value.trim()],[$id('destination'),drop.value.trim()]];
    for(const [el,value] of pairs){el.value=value;el.dispatchEvent(new Event('input'));}
    const date=$id('bDate').value,time=$id('bTime').value;
    if(date&&time)$id('time').value=`${date}T${time.slice(0,5)}`;
    host.scrollIntoView({block:'start'});
    if(pairs.every(([,value])=>value)&&!$id('searchBtn').disabled)$id('searchBtn').click();
  }
  toggle.addEventListener('click',()=>openExplorer());

  const review=document.createElement('dialog');review.id='bspBookingReview';review.className='ops-dialog';review.setAttribute('aria-labelledby','bspReviewTitle');document.body.append(review);
  const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
  let reviewBusy=false;
  review.addEventListener('cancel',event=>{if(reviewBusy)event.preventDefault();});
  function reviewBooking(selected,origin,destination){
    if(review.open||Booking.sending||pickup.value.trim()!==origin||drop.value.trim()!==destination)return;
    DemoClock.fill();
    review.innerHTML=`<div class="ops-dialog-head"><h2 id="bspReviewTitle">${i18n('Review booking','ಬುಕಿಂಗ್ ಪರಿಶೀಲಿಸಿ')}</h2><button type="button" id="bspReviewClose" class="btn btn-ghost btn-sm">${i18n('Back','ಹಿಂದೆ')}</button></div>
      <strong id="bspReviewRoute"></strong><p class="ops-meta" id="bspReviewTrip"></p><p class="ops-meta" id="bspReviewDetails"></p>
      <form id="bspReviewForm" class="bsp-review-form"><label for="bspReviewTier">${i18n('Ride category','ಸವಾರಿಯ ವರ್ಗ')}</label><select id="bspReviewTier" class="input"></select>
      <p class="ops-meta" id="bspReviewCategoryNote" hidden></p>
      <label id="bspReviewVehicleLabel" for="bspReviewVehicle">${i18n('Vehicle','ವಾಹನ')}</label>
      <button id="bspReviewVehicle" type="button" class="input bsp-vehicle-toggle" aria-labelledby="bspReviewVehicleLabel bspReviewVehicleText" aria-expanded="false" aria-controls="bspReviewVehicleList"><span id="bspReviewVehicleText"></span><span aria-hidden="true">▾</span></button>
      <div id="bspReviewVehicleList" class="bsp-vehicle-list" role="group" aria-labelledby="bspReviewVehicleLabel" hidden></div>
      <label for="bspReviewFor">${i18n('Booking for','ಯಾರಿಗಾಗಿ ಬುಕಿಂಗ್')}</label><select id="bspReviewFor" class="input" required><option value="">${i18n('Choose one','ಆಯ್ಕೆಮಾಡಿ')}</option><option value="self">${i18n('Myself','ನನಗಾಗಿ')}</option><option value="other">${i18n('Someone else','ಬೇರೆಯವರಿಗಾಗಿ')}</option></select>
      <label for="bspReviewPay">${i18n('Payment preference','ಪಾವತಿ ಆದ್ಯತೆ')}</label><select id="bspReviewPay" class="input" required></select>
      <p class="ops-meta" id="bspReviewFare" aria-live="polite"></p><p class="ops-error" id="bspReviewError" role="alert"></p>
      <button id="bspReviewRetry" type="button" class="btn btn-ghost btn-sm" hidden>${i18n('Retry availability','ಲಭ್ಯತೆ ಮರುಪರಿಶೀಲಿಸಿ')}</button>
      <button id="bspReviewConfirm" type="submit" class="btn btn-primary" disabled>${i18n('Confirm booking','ಬುಕಿಂಗ್ ದೃಢೀಕರಿಸಿ')}</button></form>`;
    const get=id=>review.querySelector(`#${id}`), form=get('bspReviewForm'), tier=get('bspReviewTier'), vehicle=get('bspReviewVehicle');
    const pay=get('bspReviewPay'), bookedFor=get('bspReviewFor'), payField=$id('bPay');
    for(const option of payField.options)pay.add(new Option(option.text,option.value));
    pay.value=payField.value;
    const fare=get('bspReviewFare'), error=get('bspReviewError'), close=get('bspReviewClose'), confirm=get('bspReviewConfirm');
    const seats=Number($id('bSeats').value), day=$id('bDate').value, time=$id('bTime').value;
    get('bspReviewRoute').textContent=`${selected.name} · ${selected.distance.toFixed(3)} km`;
    get('bspReviewTrip').textContent=`${origin} → ${destination}`;
    get('bspReviewDetails').textContent=`${day} · ${time.slice(0,5)} IST · ${seats} ${i18n(seats===1?'passenger':'passengers','ಪ್ರಯಾಣಿಕರು')}`;
    for(const [id,kind] of Object.entries(DemoFleet.kinds))tier.add(new Option(kind.name,id));
    tier.value=Booking.ride;bookedFor.value=$id('bFor').value;
    close.onclick=()=>{if(!reviewBusy)review.close();};
    const list=get('bspReviewVehicleList'), vehicleText=get('bspReviewVehicleText'), retry=get('bspReviewRetry');
    let rateByType={}, rateState='loading', selectedVehicle='';
    const choices=()=>DemoFleet.vehicles.filter(v=>v.group===tier.value);
    const rateFor=v=>v&&v.seats>=seats&&rateState==='ready'?rateByType[LiveTrip.vehicleType(v.id)]:null;
    const active=()=>review.open&&get('bspReviewForm')===form;
    function showVehicles(open){
      list.hidden=!open;vehicle.setAttribute('aria-expanded',String(open));
      if(open)list.scrollTop=0;
    }
    function refreshFare(){
      const current=choices().find(v=>v.id===selectedVehicle), rate=rateFor(current);
      confirm.disabled=reviewBusy||rate==null;
      vehicleText.textContent=current?.name||i18n('Choose a vehicle','ವಾಹನ ಆಯ್ಕೆಮಾಡಿ');
      fare.textContent=rate!=null?`${i18n('Estimated fare','ಅಂದಾಜು ದರ')}: ${currency.format(rate*selected.distance)} · ${i18n('Matched fare saved at booking.','ಬುಕಿಂಗ್ ಸಮಯದಲ್ಲಿ ದರವನ್ನು ಉಳಿಸಲಾಗುತ್ತದೆ.')}`:
        rateState==='loading'?i18n('Checking driver availability…','ಚಾಲಕರ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…'):
        rateState!=='ready'?'':
        !choices().some(v=>v.seats>=seats)?i18n('No vehicle in this category has enough seats. Try another category.','ಈ ವರ್ಗದಲ್ಲಿ ಸಾಕಷ್ಟು ಆಸನಗಳಿರುವ ವಾಹನಗಳಿಲ್ಲ. ಬೇರೆ ವರ್ಗವನ್ನು ಆರಿಸಿ.'):
        i18n('No approved driver is available for this category and pickup time. Try another category.','ಈ ವರ್ಗ ಮತ್ತು ಪಿಕಪ್ ಸಮಯಕ್ಕೆ ಅನುಮೋದಿತ ಚಾಲಕರು ಲಭ್ಯವಿಲ್ಲ. ಬೇರೆ ವರ್ಗವನ್ನು ಆರಿಸಿ.');
    }
    function refreshVehicles(preferred){
      const note=get('bspReviewCategoryNote');
      note.hidden=tier.value!=='women+';note.textContent=$id('womenNote').textContent;
      const options=choices();
      selectedVehicle=options.find(v=>v.id===preferred&&rateFor(v)!=null)?.id||options.find(v=>rateFor(v)!=null)?.id||'';
      list.replaceChildren();
      for(const v of options){
        const rate=rateFor(v), enough=v.seats>=seats;
        const status=!enough?i18n('Too few seats','ಆಸನಗಳು ಸಾಲುವುದಿಲ್ಲ'):
          rate!=null?`${currency.format(rate)}/km`:
          rateState==='ready'?i18n('No driver available','ಚಾಲಕರು ಲಭ್ಯವಿಲ್ಲ'):
          rateState==='loading'?i18n('Checking availability…','ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…'):i18n('Availability not checked','ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ');
        const button=document.createElement('button');button.type='button';button.className='vehicle-row';button.dataset.reviewVehicle=v.id;
        button.setAttribute('aria-pressed',String(v.id===selectedVehicle));button.disabled=reviewBusy||rate==null;
        button.innerHTML=`<span class="vehicle-art">${DemoFleet.portrait(v,v.group)}</span><span class="vehicle-body"><strong>${esc(v.name)}</strong><small>${esc(v.info)} · ${v.seats} ${i18n(v.seats===1?'seat':'seats','ಆಸನಗಳು')}</small><small>${esc(status)}</small></span>${rate!=null?`<span class="vehicle-price"><strong>${currency.format(rate*selected.distance)}</strong><small>${i18n('Estimate','ಅಂದಾಜು')}</small></span>`:''}`;
        button.onclick=()=>{
          if(reviewBusy||rate==null)return;
          selectedVehicle=v.id;
          for(const row of list.children)row.setAttribute('aria-pressed',String(row===button));
          refreshFare();showVehicles(false);vehicle.focus();
        };
        list.append(button);
      }
      refreshFare();
    }
    async function loadAvailability(){
      if(!day||!time){
        rateState='error';refreshVehicles();
        error.textContent=i18n('Set a pickup date and time in Book a ride, then reopen this review.','ಸವಾರಿಯ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನಮೂದಿಸಿ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ.');return;
      }
      const preferred=selectedVehicle||Booking.vehicleId;
      rateState='loading';retry.hidden=true;error.textContent='';refreshVehicles(preferred);
      try{
        const slot=new URLSearchParams({date:day,clock:time.slice(0,5)});
        const rates=await API.driverCall(`/trips/rates?${slot}`);
        // A request from a dismissed review must not overwrite a later one.
        if(active()){rateByType=rates;rateState='ready';refreshVehicles(preferred);}
      }catch(e){
        if(!active())return;
        rateState='error';refreshVehicles();
        error.textContent=e.status===401?i18n('Sign in again to check driver availability.','ಚಾಲಕರ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಲು ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.'):
          i18n('Could not check driver availability. Retry to see which vehicles are available.','ಚಾಲಕರ ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.');
        retry.hidden=e.status===401;
      }
    }
    tier.onchange=()=>{refreshVehicles();showVehicles(true);};
    vehicle.onclick=()=>showVehicles(list.hidden);
    review.onkeydown=event=>{if(event.key==='Escape'&&!list.hidden){event.preventDefault();showVehicles(false);vehicle.focus();}};
    retry.onclick=()=>{vehicle.focus();loadAvailability();};
    review.showModal();loadAvailability();
    form.onsubmit=async event=>{
      event.preventDefault();if(reviewBusy||confirm.disabled)return;
      error.textContent='';
      if(pickup.value.trim()!==origin||drop.value.trim()!==destination||Number($id('bSeats').value)!==seats){
        error.textContent=i18n('Trip details changed. Go back and confirm a route again.','ವಿವರಗಳು ಬದಲಾಗಿವೆ. ಹಿಂದಿರುಗಿ ಮತ್ತೆ ಮಾರ್ಗವನ್ನು ದೃಢೀಕರಿಸಿ.');return;
      }
      reviewBusy=true;confirm.disabled=close.disabled=tier.disabled=vehicle.disabled=bookedFor.disabled=pay.disabled=true;
      showVehicles(false);
      Booking.ride=tier.value;Booking.vehicleId=selectedVehicle;$id('bFor').value=bookedFor.value;payField.value=pay.value;
      try{
        // Use the existing submit workflow (including rider declaration, matching and errors).
        await Booking.submit({preventDefault(){},target:bookingForm},{mode:selected.mode,day,time});
        if(!booking.classList.contains('on'))review.close();else error.textContent=$id('bkErr').textContent;
      }finally{
        reviewBusy=false;close.disabled=tier.disabled=vehicle.disabled=bookedFor.disabled=pay.disabled=false;
        if(review.open){Booking.list(true);Booking.summary();refreshFare();}
      }
    };

  }

  // Recalculate only when an endpoint changes. This doesn't submit the form or change any field.
  let snapshot,timer,revision=0;
  function refreshInline(){
    if(!booking.classList.contains('on'))return;
    const origin=pickup.value.trim(),destination=drop.value.trim(),next=JSON.stringify([origin,destination]);
    if(next===snapshot)return;
    snapshot=next;const id=++revision;
    clearTimeout(timer);cards.replaceChildren();setFallback(false);
    if(!origin||!destination){status.textContent=i18n('Enter both locations to compare routes here.','ಇಲ್ಲಿ ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಲು ಎರಡೂ ಸ್ಥಳಗಳನ್ನು ನಮೂದಿಸಿ.');return;}
    status.textContent=i18n('Comparing routes…','ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಲಾಗುತ್ತಿದೆ…');
    timer=setTimeout(async()=>{
      const current=()=>id===revision&&booking.classList.contains('on')&&pickup.value.trim()===origin&&drop.value.trim()===destination;
      if(!current()){if(id===revision)snapshot=null;return;}
      try{
        if(!SafeHerBookingCards)openSafeHerRouteMap();
        await SafeHerBookingCards(origin,destination,cards,openExplorer,current,route=>{if(current())reviewBooking(route,origin,destination);});
        if(current())status.textContent=i18n('Historical indicators only. ETA is illustrative, not based on live traffic.','ಐತಿಹಾಸಿಕ ಸೂಚಕಗಳು ಮಾತ್ರ. ಆಗಮನದ ಅಂದಾಜು ನೇರ ಸಂಚಾರದ ಆಧಾರದಲ್ಲಿಲ್ಲ.');
      }catch(e){
        if(!current())return;
        setFallback(true);
        const problem=String(e?.message||'');
        status.textContent=/outside|boundary|study area/i.test(problem)?i18n('Outside the central Bengaluru study area.','ಕೇಂದ್ರ ಬೆಂಗಳೂರು ಅಧ್ಯಯನ ಪ್ರದೇಶದ ಹೊರಗೆ.'):
          /not found|landmark/i.test(problem)?i18n('Choose a listed landmark or enter latitude, longitude.','ಪಟ್ಟಿಯಲ್ಲಿರುವ ಸ್ಥಳ ಅಥವಾ ಅಕ್ಷಾಂಶ, ರೇಖಾಂಶ ನಮೂದಿಸಿ.'):
          /too close/i.test(problem)?i18n('These locations use the same mapped road point. Choose a pickup or drop-off a little farther away.','ಈ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿರುವ ಒಂದೇ ರಸ್ತೆ ಬಿಂದುವನ್ನು ಬಳಸುತ್ತವೆ. ಸ್ವಲ್ಪ ದೂರದ ಪಿಕಪ್ ಅಥವಾ ಇಳಿಯುವ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.'):
          i18n('No route comparison is available for these locations. You can continue booking as before.','ಈ ಸ್ಥಳಗಳಿಗೆ ಮಾರ್ಗ ಹೋಲಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ನೀವು ಎಂದಿನಂತೆ ಬುಕಿಂಗ್ ಮುಂದುವರಿಸಬಹುದು.');
      }
    },300);
  }
  for(const input of [pickup,drop])input.addEventListener('input',refreshInline);
  new MutationObserver(refreshInline).observe(booking,{attributes:true,attributeFilter:['class']});
  // The existing browser-location control can fill the pickup without firing an input event.
  setInterval(refreshInline,500);
  $id('csEtaSpeed').addEventListener('change',()=>{snapshot=null;refreshInline();});
  refreshInline();
})();
