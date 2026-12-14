import {outcrops,roads,sectors,valleySites} from './land.js';
import {biomes} from './regions.js';
import {classes} from './siege.js';
const color=o=>'#'+biomes[o.theme][3].toString(16).padStart(6,'0');
export function atlas(game){
 const s=game.s,cleared=sectors.filter(o=>s.cleared?.[o.id]).length;
 const card=game.panel('KÜL OVASI   /   '+cleared+' / '+sectors.length+' KAMP GÜVENDE','Bölge haritası','');
 card.classList.add('atlas');
 const layer=document.createElement('div');
 layer.className='routes';
 layer.innerHTML=`<svg viewBox="-270 -448 540 445" aria-label="Bölge yolları">
 <defs><pattern id="mapGrid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#332f35"/></pattern></defs>
 <rect x="-250" y="-428" width="500" height="385" fill="url(#mapGrid)" stroke="#524245"/>
 ${sectors.map(o=>`<circle cx="${o.x}" cy="${o.z}" r="48" fill="${color(o)}" opacity=".08"/>`).join('')}
 ${outcrops.map(o=>`<circle cx="${o.x}" cy="${o.z}" r="${o.r}" fill="#554e55"/>`).join('')}
 ${roads.map(([x,z,u,v])=>`<path d="M${x} ${z} L${u} ${v}" stroke="#af9683" stroke-width="2" stroke-dasharray="6 3"/>`).join('')}
 ${Object.values(valleySites).map(o=>`<g transform="translate(${o.x},${o.z})"><rect x="-4" y="-4" width="8" height="8" fill="#fdd288"/><text y="18">${o.name}</text></g>`).join('')}
 ${sectors.map((o,i)=>`<g transform="translate(${o.x},${o.z})" data-pin="${o.id}"><circle r="20" stroke="${color(o)}" stroke-width="2" fill="#13151d"/><text y="5">${s.cleared?.[o.id]?'✓':String(i+1).padStart(2,'0')}</text></g>`).join('')}
 <g transform="translate(${s.x},${Math.min(-43,s.z)}) rotate(${s.cam*180/Math.PI})" pointer-events="none">
 <circle r="13" fill="#17364e" stroke="white"/><path d="M0 -11L8 8L0 4L-8 8Z" fill="#b0ffff"/></g>
 </svg><div class="places"></div>`;
 card.append(layer);
 const places=layer.lastElementChild;
 for(const [i,o] of sectors.entries()){
   const b=document.createElement('button');
   const title=biomes[o.theme][0],dist=Math.round(Math.hypot(s.x-o.x,s.z-o.z));
   b.dataset.place=o.id;
   b.style.setProperty('--zone',color(o));
   b.innerHTML=`<span>${s.cleared?.[o.id]?'✓':String(i+1).padStart(2,'0')}</span> ${o.name} <small>${title} · ${dist} m · ${'◆'.repeat(o.tier)}</small>`;
   b.title=o.team.map(t=>classes[t].name).join(' · ');
   if(s.waypoint===o.id)b.classList.add('selected');
   b.onclick=()=>{s.waypoint=o.id;game.resume();game.notify(o.name+'  /  '+b.title,3.6);};
   layer.querySelector('[data-pin="'+o.id+'"]').onclick=b.onclick;
   places.append(b);
 }
 game.button('Kapat',()=>game.resume(),true);
 if(s.waypoint)game.button('İşareti kaldır',()=>{s.waypoint=null;game.resume()});
}
