/* Capacity workspace. The chart and module table use the same filtered report. */
const trendDefaults=()=>({key:'high',rank:0,site:-1,weeks:12,metric:'free',order:'tight',more:false});
let trend=trendDefaults(), rangePreview;
const countText=value=>value.toLocaleString('en-US');
const shortDate=date=>new Date(date.slice(6)+'-'+date.slice(0,2)+'-'+date.slice(3,5)+'T12:00:00')
  .toLocaleDateString('en-US',{month:'short',day:'numeric'});
const metricNames={free:'Open spaces',used:'Occupied',demand:'People'};
// Chart coordinates are measured in units of the selected text size. Recompute
// the axis spacing when the panel changes width, preserving the selected week.
let chartSeries;
const chartObserver=new ResizeObserver(([entry])=>drawTrendChart(entry.target));
function watchTrendChart() {
  chartObserver.disconnect();
  const graph=document.querySelector('.trend-graph');
  if(!graph) return;
  drawTrendChart(graph);
  chartObserver.observe(graph);
}
function drawTrendChart(graph) {
  if(!graph.isConnected) return;
  const size=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const width=Math.max(120,Math.round(graph.clientWidth*16/size));
  if(graph.dataset.width===String(width)) return;
  graph.dataset.width=width;
  const previous=graph.querySelector('.active')?.dataset.point;
  const focused=graph.contains(document.activeElement);
  graph.innerHTML=trendChart(chartSeries,width);
  const point=graph.querySelector('[data-point="'+previous+'"]');
  if(point) {
    showChartPoint(point);
    if(focused) point.focus({preventScroll:true});
  }
}
function trendChart(series,width) {
  const {metric}=trend, values=series.map(day=>day[metric]);
  const height=Math.min(216,Math.round(118+width*.24));
  const lo=Math.min(...values),hi=Math.max(...values);
  const step=Math.max(1,Math.ceil((hi-lo||hi||1)/4));
  const scale=10**Math.floor(Math.log10(step));
  const interval=[1,1.5,2,2.5,3,4,5,6,8,10].map(n=>Math.ceil(n*scale)).find(n=>n>=step);
  const bottom=Math.max(0,Math.floor(lo/interval)*interval-(lo===hi?interval:0));
  const top=Math.max(bottom+interval*3,Math.ceil(hi/interval)*interval);
  const ticks=Array.from({length:1+(top-bottom)/interval},(_,i)=>bottom+i*interval);
  const stride=(width-58)/(values.length-1);
  const x=i=>46+stride*i;
  const labelStep=Math.max(1,Math.ceil(61/stride));
  const radius=Math.min(4.5,stride*.34);
  const y=n=>height-30-(height-48)*(n-bottom)/(top-bottom);
  const path=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
  const describe=i=>shortDate(series[i].date)+' · '+countText(values[i])+' '+metricNames[metric].toLowerCase();
  const grid=ticks.map(n=>`<path stroke="var(--chart-grid)" d="M46 ${y(n)}H${width-10}"/><text x="38" y="${y(n)+4}" text-anchor="end">${countText(n)}</text>`).join('');
  const points=values.map((v,i)=>{
    const last=i===values.length-1;
    const show=!i||last||(i%labelStep===0&&width-x(i)>82);
    const labelX=last?width-2:!i&&width<165?25:x(i);
    const label=shortDate(series[i].date);
    return `<g data-point="${i}" data-description="${describe(i)}" tabindex="0" role="img" aria-label="${describe(i)}" class="chart-point ${i===values.length-1?'active':''}">
      ${show?`<text x="${labelX}" y="${height-6}" text-anchor="${last?'end':'middle'}">${label}</text>`:''}
      <circle class="hover-dot" cx="${x(i)}" cy="${y(v)}" r="10" fill="var(--chart)" opacity=".14"/>
      <circle class="dot" cx="${x(i)}" cy="${y(v)}" r="${radius}" stroke="var(--chart)" stroke-width="2.5" fill="var(--surface)"/>
      <rect x="${x(i)-stride/2}" width="${stride}" y="0" height="${height}" fill="transparent"/></g>`;
  }).join('');
  return `<output id="read-week">${describe(values.length-1)}</output>
    <svg viewBox="0 0 ${width} ${height}" aria-label="${metricNames[metric]} over ${series.length} weeks">
      <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="var(--chart-fill)" stop-opacity=".22"/><stop offset="1" stop-color="var(--chart-fill)" stop-opacity=".02"/>
      </linearGradient></defs>${grid}
      <path d="${path} L${x(values.length-1)} ${y(bottom)} H${x(0)} Z" fill="url(#fade)"/>
      <path stroke="var(--chart)" stroke-width="3.2" stroke-linejoin="round" fill="none" d="${path}"/>${points}
    </svg>`;
}
function trendTitle({key,rank}) {
  return escapeText(Trends.label(key))+(rank?' · Class '+rank:'');
}
function trendMenu(reports) {
  const choice=r=>{
    const {key,now,low}=r;
    const [label,graphic]=Trends.types[key];
    const count=now.usable?countText(now.free):'—';
    return button('trend-need:'+key,icon(graphic,18)+`<span>${label}</span><b class="${low?'scarce':''}">${count}</b>`,
      'trend-choice',`aria-label="${label}, ${now.usable?count+' open':'no usable beds'}" aria-pressed="${trend.key===key}"`);
  };
  return `<aside class="trend-nav panel"><div class="menu-head between"><h3>Housing type</h3><span>Open</span></div>
    <div class="type-choices">${reports.map(choice).join('')}</div>
    ${button('other-tags',icon('tag',16)+(trend.key.startsWith('tag/')?escapeText(Trends.label(trend.key)):'More bed tags')+icon('next',14),'trend-choice extra-type',`aria-pressed="${trend.key.startsWith('tag/')}"`)}
    <div class="rank-buttons"><h3>Security class</h3><div role="group" aria-label="Filter by security class">${[0,1,2,3,4,5,6].map(n=>levelButton('trend-class:'+n,n?String(n):'Any',trend.rank===n,n?'Class '+n:'All classes')).join('')}</div></div>
    </aside>`;
}
function trendFocus(r) {
  const {key,rank,now,series,low,rows,pending,matching}=r, {metric}=trend;
  const hasPeople=Trends.demandTracked(key)&&(key!=='all'||rank>0)&&!(key==='high'&&rank&&rank<4)&&
    (key==='all'||key==='high'||!!Demo.hazards[key]);
  const diff=now[metric]-series[0][metric];
  const delta=diff?countText(Math.abs(diff))+(diff>0?' more':' fewer'):'No change';
  const indicator=low?pill(icon('warn',15)+(now.free?'Running low':'Full'),'amber'):'';
  const description=key==='high'?'Dedicated modules with a minimum class of 4 or higher':
    key==='all'?'All usable beds in the selected facilities':'Beds tagged “'+escapeText(Trends.types[key]?.[2]||Trends.label(key))+'”';
  const demandLabel=key==='all'||key==='high'?(rank?'People in class '+rank:'People in classes 4–6'):
    rank?'Class '+rank+' with tag':'People with tag';
  const metricOption=k=>button('metric:'+k,`<span>${k==='demand'?demandLabel:metricNames[k]}</span><b>${countText(now[k])}</b>`,
      'metric-choice',`aria-pressed="${metric===k}"`);
  const cohort=key==='all'||key==='high'?'class '+(rank||'4–6'):(rank?'class '+rank+' and ':'')+'the '+escapeText(Demo.hazards[key]||'')+' hazard';
  const note=metric==='demand'?`Counts everyone housed here with ${cohort}, including people in other housing types.`:
    r.pace&&metric==='free'?`At the recent pace, these spaces could fill in about ${r.pace} week${r.pace===1?'':'s'}.`:
    key==='high'&&(!rank||rank>=4)&&now.demand>matching?`${countText(now.demand-matching)} people in ${cohort} are in mixed-range modules.`:
    hasPeople&&now.used&&now.used!==matching?`${countText(matching)} of the ${countText(now.used)} occupants have ${cohort}.`:
    `${countText(now.usable)} usable spaces in ${rows.filter(r=>r.usable).length} modules.`;
  const change=`${delta} since ${shortDate(series[0].date)}`;
  const modules=r.rows.filter(row=>row.usable).length;
  const jump=modules?button('to-modules',modules+' module'+(modules===1?'':'s')+icon('down',14),'textbutton jump-modules'):'';
  return `<section class="panel trend-focus" aria-live="polite">
    <div class="between wrap"><div class="inline wrap"><h2>${trendTitle(r)}</h2>${indicator}</div>${jump}</div>
    <p>${description}${rank?' · Range includes class '+rank:''}</p>
    <div class="metric-row">${metricOption('free')}${metricOption('used')}${hasPeople?metricOption('demand'):''}</div>
    ${!now.usable && metric!=='demand' ? `<div class="trend-empty">${icon('bed',30)}<h3>No usable spaces here</h3><p>${rows.length?'No in-service space within the module limits.':key==='high'&&rank&&rank<4?'High security starts at class 4.':'No modules match this filter.'}</p>
      ${rank&&key!=='all'?button('trend-need:all','All class '+rank+' housing','textbutton'):''}
      ${rank?button('trend-class:0','Clear class','textbutton'):''}
      ${trend.site!==-1?button('trend-site:-1','See all facilities','textbutton'):''}</div>` :
    `<div class="trend-change">${icon(diff?'trends':'plan',16)}${change}</div>
    <div class="trend-graph"></div>`}
    <div class="trend-foot"><span>${note}</span>
      ${pending.length&&hasPeople?button('pending',pending.length+' staged'+icon('next',14),'textbutton'):''}</div>
  </section>`;
}
function trendModules(report) {
  const {rows}=report;
  const available=rows.filter(row=>row.usable>0);
  if(!available.length) return '';
  const ratio=row=>row.free/row.usable;
  const list=available.sort((a,b)=>trend.order==='open'?b.free-a.free:ratio(a)-ratio(b)||b.used-a.used);
  const summary=list.slice(0,trend.more?undefined:5).map(({m,used,free,usable})=>{
    const percent=100*used/usable;
    return `<div class="trend-unit">
      ${button('trend-board:'+m.uid,`<span><b>${m.facility} · ${m.code}</b><small>Class ${Demo.rankText(m)}</small></span>`,'unit-link')}
      <div class="load-bar"><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" fill="var(--track)"/>
       <rect width="${percent}" height="6" fill="${percent>=95?'var(--meter-high)':'var(--meter)'}"/></svg><small>${used} of ${usable} occupied</small></div>
      <b>${free?free+' open':'Full'}</b>
      ${button('compare:'+m.uid,icon('plan',15)+'Test class range','textbutton')}
      ${button('trend-board:'+m.uid,'Browse'+icon('next',14),'secondary',`aria-label="Browse ${m.facility} ${m.code}"`)}</div>`;
  }).join('');
  return `<section tabindex="-1" class="panel module-report"><div class="between wrap"><h2>${list.length} matching module${list.length===1?'':'s'}</h2>
    <div class="segmented">${segment('order:tight','Fullest first',trend.order==='tight')}${segment('order:open','Most open',trend.order==='open')}</div></div>
    ${summary}
    ${list.length>5?button('more-units',(trend.more?'Show fewer':'Show all '+list.length+' modules')+icon('down',14),'textbutton'):''}
    </section>`;
}
function trendsView() {
  const {key,site,weeks,rank}=trend;
  const reports=Object.keys(Trends.types).map(type=>Trends.report(s,type,site,1,false,rank));
  const report=Trends.report(s,key,site,weeks,true,rank);
  chartSeries=report.series;
  const time=`<div class="segmented">${[4,8,12].map(n=>segment('weeks:'+n,n+' weeks',n===weeks)).join('')}</div>`;
  const bySite=Trends.report(s,key,-1,1,false,rank).rows;
  const tabs=['All facilities',...Demo.facilities].map((f,i)=>{
    const matching=bySite.filter(row=>!i||row.m.site===i-1);
    const open=matching.reduce((n,r)=>n+r.free,0), total=matching.reduce((n,r)=>n+r.usable,0);
    return levelButton('trend-site:'+(i-1),f,i-1===site,'',`<span class="level-note">${!matching.length?'No match':!total?'Offline':open?countText(open)+' open':'Full'}</span>`);
  }).join('');
  return title('Capacity trends','Simulated history · Through Dec 14, 2026',button('trend-help',icon('info',16)+'How it works','textbutton')+time)+
    `<div class="facility-strip" role="group" aria-label="Filter by facility">${tabs}</div>
    <div class="trend-grid">${trendMenu(reports)}${trendFocus(report)}</div>
    ${trendModules(report)}`;
}
function trendHelp() {
  modal('How to read these trends',`<div class="help-copy">
    <h3>Open spaces</h3><p>We count vacant, usable beds up to each module’s remaining capacity. Closed and unverified beds stay out. A particular person may have additional restrictions.</p>
    <h3>Housing types</h3><p>High security covers modules whose minimum class is 4 or higher. Choose a security class to narrow all the counts. Select All housing to include every range that fits. A bed may appear under more than one heading, so the counts overlap.</p>
    <h3>People and occupancy</h3><p>Occupied counts beds in the selected housing type. The people count follows the selected class and hazard across the selected facilities, including people in other types of housing. Staged moves stay separate.</p>
    <h3>Running low</h3><p>The sample alert appears when 5% or less of the usable spaces are open. After three straight weeks of declines, the demo flags a possible fill within three weeks using the average weekly drop. Test a class range to see which occupants would need review.</p>
    <h3>Simulated weeks</h3><p>The chart uses fictional stays, classes and hazard snapshots. Today’s tags, limits and bed status are applied to every week. Approved demo moves update the latest week.</p>
    </div>`,button('close','Got it','primary'));
}
function showRange(uid) {
  const m=s.units[uid], {low,high}=rangePreview;
  const result=Trends.compareRange(s,m,low,high);
  const numbers=[1,2,3,4,5,6];
  const pick=(field,n)=>`<div class="range-line"><b>${field==='low'?'Lowest':'Highest'} class</b><div class="rank-select">
    ${numbers.map(i=>levelButton('range-'+field+':'+i,String(i),n===i)).join('')}</div></div>`;
  const gained=numbers.filter(i=>result.delta[i-1]>0), lost=numbers.filter(i=>result.delta[i-1]<0);
  const rangeChange=(list,text)=>list.length?`<p>${text} class${list.length>1?'es':''} ${list.join(', ')}</p>`:'';
  const count=result.outside.length;
  const comparison=`<div class="range-flow"><span>Current <b>${Demo.rankText(m)}</b></span>${icon('arrow')}<span>Trial <b>${Demo.rankText(rangePreview)}</b></span></div>`;
  modal('Test a class range',`<h3>${m.facility} · Module ${m.code}</h3>
    <p>Preview only. The board and rules stay as they are.</p>
    ${comparison}${pick('low',low)}${pick('high',high)}
    <div class="range-effect">
    ${rangeChange(gained,'Adds')+rangeChange(lost,'Removes')||'<p>Same as the current range</p>'}
    <p>${result.free} open spaces in this module. Changing the range keeps the same number of beds.</p></div>
    ${callout(count?count+' of '+result.used+' occupants would fall outside this range.':'Every current occupant fits the trial range.',count?'warn':'check')}
    ${count?`<details class="review-cells"><summary>Show affected cells</summary>${result.outside.map(b=>button('cell:'+b.id,`Cell ${b.label} · Bed ${b.bed} · Class ${s.ids[s.occupancy[b.id]].rank}`,'pick')).join('')}</details>`:''}`,
    button('close','Done','primary'));
}
function trendAction(action,arg) {
  switch(action) {
    case 'to-modules':{
      const list=$('.module-report');
      list.focus({preventScroll:true});
      list.scrollIntoView({block:'start'});
      return;
    }
    case 'other-tags':{
      const more=allTags().map((t,i)=>({t,i})).filter(({t})=>!Object.values(Trends.types).some(([, ,tag])=>tag===t));
      browseBedTags('More bed tags',more,'trend-tag',Trends.label(trend.key));
      return;
    }
    case 'trend-tag':dialog.close();trend.key='tag/'+allTags()[+arg];trend.more=false;trend.metric='free';break;
    case 'trend-help':trendHelp();return;
    case 'trend-site':trend.site=Number(arg);trend.more=false;break;
    case 'weeks':trend.weeks=Number(arg);break;
    case 'metric':trend.metric=arg;break;
    case 'order':trend.order=arg;break;
    case 'more-units':trend.more=!trend.more;break;
    case 'trend-class':
      trend.rank=Number(arg);trend.more=false;
      if(trend.metric==='demand'&&(!trend.rank&&trend.key==='all'||trend.key==='high'&&trend.rank&&trend.rank<4)) trend.metric='free';
      break;
    case 'trend-need':trend.key=arg;trend.metric='free';trend.more=false;break;
    case 'pending':go('plan');return;
    case 'trend-board':
      moduleCode=arg;site=s.units[arg].site;openOnly=false;compact=false;focusNeed={key:trend.key,rank:trend.rank};go('board');return;
    case 'compare':{
      const {low,high}=s.units[arg];rangePreview={uid:arg,low,high};showRange(arg);return;
    }
    case 'range-low':case 'range-high':{
      const min=action==='range-low';
      rangePreview[min?'low':'high']=Number(arg);
      if(rangePreview.low>rangePreview.high) rangePreview[min?'high':'low']=Number(arg);
      showRange(rangePreview.uid);
      dialog.querySelector('[data-act="'+action+':'+arg+'"]').focus({preventScroll:true});return;
    }
    default:return;
  }
  render();
  const target=action+(arg!==undefined?':'+arg:'');
  document.querySelector('[data-act="'+target+'"]')?.focus({preventScroll:true});
}
function showChartPoint(point) {
  const graph=point.closest('.trend-graph');
  graph.querySelector('.active')?.classList.remove('active');
  point.classList.add('active');
  graph.querySelector('output').textContent=point.dataset.description;
}
for(const event of ['pointerover','focusin','click']) document.addEventListener(event,e=>{
  const point=e.target.closest('[data-point]');
  if(point) showChartPoint(point);
});
