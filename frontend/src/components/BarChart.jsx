import {useState} from 'react';
const BAR=40,GAP=14,HEIGHT=150,SCALE=1.6;
export default function BarChart({title,data,format=l=>l}){
const [active,setActive]=useState(null);
const max=Math.max(1,...data.map(d=>d.value));
const width=data.length*(BAR+GAP)+GAP;
return <figure className="chart"><figcaption>{title}</figcaption>
{data.length?<div className="chart-scroll"><svg viewBox={`0 0 ${width} ${HEIGHT+30}`} width={width*SCALE} height={(HEIGHT+30)*SCALE} role="group" aria-label={title}>
{data.map((d,i)=>{
const h=(d.value/max)*HEIGHT,x=GAP+i*(BAR+GAP);
return <g key={d.label} tabIndex="0" role="img" aria-label={`${d.label}: ${d.value}`} onMouseEnter={()=>setActive(d)} onMouseLeave={()=>setActive(null)} onFocus={()=>setActive(d)} onBlur={()=>setActive(null)}>
<rect x={x} y={HEIGHT-h} width={BAR} height={h}/><text x={x+BAR/2} y={HEIGHT+14} textAnchor="middle">{format(d.label)}</text><text x={x+BAR/2} y={HEIGHT-h-4} textAnchor="middle">{d.value}</text></g>;
})}</svg></div>:<p>No data yet.</p>}
<p className="readout" aria-live="polite">{active?`${active.label}: ${active.value}`:'Hover or focus a bar for details.'}</p></figure>;
}
