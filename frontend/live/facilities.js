/* Directory entries are a separate layer. Nothing here changes a historical risk or ETA calculation. */
const SafeHerFacilities=(()=>{
  const checked='2026-12-05';
  const entries=[
    {type:'Hospital',name:'Bowring Hospital',location:'Lady Curzon Road, Shivaji Nagar',phone:'08025591362',source:'https://bengaluruurban.nic.in/en/public-utility/bowringhospital/',publisher:'Bengaluru Urban District',pin:[12.983341,77.604686],pinSource:'Approximate pin · OpenStreetMap'},
    {type:'Hospital',name:'St. Martha’s Hospital',location:'5 Nrupathunga Road, opposite RBI',phone:'08040128200',source:'https://stmarthas.in/contact-us',publisher:'St. Martha’s Hospital',pin:[12.9711072,77.5865145],pinSource:'Pin from the hospital’s contact page'},
    {type:'Police station',name:'Cubbon Park Police Station',location:'Central Division',phone:'08022942591',source:'https://bcp.karnataka.gov.in/24/law-&-order-/en',publisher:'Bengaluru City Police',pin:[12.976242,77.598345],pinSource:'Approximate pin · OpenStreetMap'},
    {type:'Traffic police station',name:'Shivajinagar Traffic Police Station',location:'Traffic East Division · traffic queries',phone:'08022942920',source:'https://btp.gov.in/Contactus.aspx',publisher:'Bengaluru Traffic Police',pin:[12.987957,77.603565],pinSource:'Approximate pin · OpenStreetMap'}
  ];
  function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
  function link(text,href,external=false){const el=node('a',text);el.href=href;if(external){el.target='_blank';el.rel='noopener noreferrer';}return el;}
  function details(e){
    const box=document.createElement('div');
    box.append(node('strong',e.name),node('p',`${e.type} · ${e.location}`),node('p',`Source checked ${checked} · ${e.pinSource}.`));
    const actions=document.createElement('div');actions.className='sh-facility-actions';
    actions.append(link(`Call ${e.phone}`,`tel:${e.phone}`),link(e.publisher,e.source,true));box.append(actions);return box;
  }
  function mount(map){
    const layer=L.layerGroup();const toggle=document.getElementById('shFacilityToggle');const list=document.getElementById('shFacilityList');
    if(!toggle||!list||list.childNodes.length)return;
    for(const e of entries){
      const icon=L.divIcon({className:`sh-facility-marker ${e.type==='Hospital'?'sh-hospital':'sh-police'}`,html:e.type==='Hospital'?'H':'P',iconSize:[24,24],iconAnchor:[12,12]});
      const marker=L.marker(e.pin,{icon,title:e.name,bubblingMouseEvents:false}).bindPopup(()=>details(e)).addTo(layer);
      const card=details(e);card.className='sh-facility-card';
      const show=node('button','Show on map');show.type='button';show.onclick=()=>{
        toggle.checked=true;if(!map.hasLayer(layer))layer.addTo(map);
        map.setView(e.pin,17,{animate:false});marker.openPopup();map.getContainer().scrollIntoView({block:'nearest'});
      };
      card.append(show);list.append(card);
    }
    toggle.onchange=()=>toggle.checked?layer.addTo(map):layer.remove();
  }
  return {mount};
})();
