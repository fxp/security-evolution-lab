const el=id=>document.getElementById(id),pct=x=>(100*x).toFixed(1)+'%',pad=x=>String(x).padStart(2,'0')
let S,timer=null,film=null,page=8,blind=null,records=[],entry='',proposals=[],tip=''
let fmt=g=>Lab.traits.map((a,i)=>i===2&&g[1]!==2?'':a[g[i]]).filter(Boolean).concat(Lab.extended(g)?['保留发送记录']:[])
const islands=['林湾','白崖','南浦']
function terrain(z,cx,cy,es){
 let r='',rnd=(()=>{let n=654+z;return ()=>((n=n*16807%2147483647)/2147483647)})()
 const block=(x,y,w,h,t,l,d)=>`<g transform="translate(${x},${y})"><path fill="${l}" d="M0 0l${-w} ${-w/2}v${-h}l${w} ${w/2}z"/><path fill="${d}" d="M0 0l${w} ${-w/2}v${-h}l${-w} ${w/2}z"/><path fill="${t}" d="M0 ${-h}l${w} ${-w/2}l${-w} ${-w/2}l${-w} ${w/2}Z"/></g>`
 r+='<g transform="translate('+cx+' '+cy+')"><ellipse cy="1" rx="118" ry="62" fill="none" stroke="#518184" stroke-dasharray="3 6"/>'+block(99*-0,60,104,10,'#5c9e8c','#296366','#234b51')+block(0,49,97,6,'#90bfa0','#577f68','#4d876c')
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  let x=(i-j)*18,y=(i+j)*9+3,q=rnd()
  if(!i||!j){r+=block(x,y+6,17,1,'#cdd3ac','#759580','#759580');continue}
  if(q<.23||j===2&&i>0){
    r+='<path d="M'+x+' '+y+'v-19" stroke="#3a6956" stroke-width="3"/><path d="M'+x+' '+(y-32)+'l-9 24 9 3 9-3z" fill="#26755c"/><path d="M'+x+' '+(y-32)+'l-9 24 9 3z" fill="#408c60"/>'
  }else{
    const h=9+Math.round(rnd()*25)
    r+=block(x,y+5,13,h,q>.7?'#df935f':'#f6e5bd','#e6ca99','#ac8967')+block(x,y+3-h,7,3,'#f5e9c6','#ceae86','#917757')
    r+='<path d="M'+(x+3)+' '+(y-h+7)+'l7 -3" stroke="#416563" stroke-width="3"/>'
  }
 }
 let fine=es.every(x=>x.n===1),bad=es.some(x=>x.n===2)
 const hue=bad?'#ff907a':fine?'#92ebbe':'#ffd07d'
 const msg=es.map(x=>['缺','好','多'][x.n]).join(' · ')
 return r+block(0,10,14,28,'#f3b455','#d88643','#b45e37')+'<path d="M0 -25v-36" stroke="#fff1ca" stroke-width="2"/><circle cy="-61" r="10" fill="'+hue+'" opacity=".25"/><circle cy="-61" r="5" fill="'+hue+'"/><rect x="-67" y="65" width="134" height="29" rx="14" fill="#0b252d"/><text y="85" text-anchor="middle" font-size="16" fill="'+hue+'">'+islands[z]+'　'+msg+'</text></g>'
}
function map(){
 const k=Number(el('world').value),w=k<0?S.stress[0]:S.ref[k],t=Number(el('tick').value)
 if(!w)return
 const g=S.champ,events=Lab.test(g,w,true).events.filter(x=>x.t===t)
 let lanes='',land=''
 const pos=[[154,130],[536,130],[344,297]]
 pos.forEach(([x,y],z)=>{
  let es=events.filter(e=>e.z===z)
  const col=es[0].link?'#8fdfc5':'#fb917f'
  let d='M345 123 Q'+(x+346)/2+' '+(y-70)+' '+x+' '+(y-45)
  if(g[0]!==2)lanes+='<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="2.5" stroke-dasharray="'+(es[0].link?'9 4':'3 8')+'"/>'
  if(g[0]===1)lanes+='<path d="M345 125 Q'+(x+370)/2+' '+(y+35)+' '+x+' '+(y-48)+'" stroke="#a4d4f4" stroke-dasharray="4 5" fill="none" stroke-width="2"/>'
  land+=terrain(z,x,y,es)
 })
 const total=events.length,yes=events.filter(x=>x.n===1).length
 el('canvas').innerHTML=`<svg viewBox="0 0 690 409" role="img" aria-label="三岛本拍交付图，总计 ${total} 单，正确 ${yes} 单"><defs><pattern id="grid" width="62" height="31" patternUnits="userSpaceOnUse"><path d="M0 15.5L31 0 62 15.5 31 31Z" fill="none" stroke="#38616b" opacity=".26"/></pattern><radialGradient id="t"><stop stop-color="#215664"/><stop offset="1" stop-color="#102f38"/></radialGradient></defs><rect width="690" height="409" fill="url(#t)"/><rect width="690" height="409" fill="url(#grid)"/>
 ${Array.from({length:45},(_,i)=>'<path d="M'+((i*173+5*t)%680)+' '+((i*61)%393+5)+'q4 5 9 0q4 5 9 0" stroke="#a4dedc" opacity=".28" fill="none"/>').join('')}
 ${lanes}<g transform="translate(345 119)"><circle r="28" fill="#174451" stroke="#7fbdba" stroke-dasharray="2 4"/><path d="M0 -19l18 10v20L0 21l-18-10V-9Z" fill="#9bd2c9"/><path d="M-18-9L0 1 18-9V11L0 21l-18-10Z" fill="#3e8886"/><path d="M0 1V21l18-10V-9Z" fill="#256565"/><text fill="#def6ec" font-size="16" text-anchor="middle" y="-38">${g[0]===2?'本地自治':'调度中心'}</text></g>${land}
 <g font-size="16" fill="#9ac9c7"><text x="27" y="356">正确交付</text><text x="27" y="386" font-size="25" fill="#e7f5e5">${yes} / ${total} 单</text><text x="660" y="357" text-anchor="end">航路</text><text x="660" y="384" text-anchor="end" fill="#e7f5e5">${Lab.traits[0][g[0]]}</text></g></svg>`
 physicalScene(g,w,t)
 el('moment').textContent=pad(t+1)+' / 16 拍'
 el('worldname').textContent=k<0?'对手挑选的海况':el('world').selectedOptions[0].text
 el('caption').textContent='好 = 一件　缺 = 未收到　多 = 重复交付　·　'+events.filter(e=>!e.link).length+' 单首轮通道不可用，'+events.filter(e=>e.act).length+' 单启动补给。'
}
function curve(){
 const h=S.history.slice(-80),pts=f=>h.map((d,i)=>[12+i*320/Math.max(1,h.length-1),79-70*f(d)].join(',')).join(' ')
 const plot=(f,c)=>'<polyline points="'+pts(f)+'" stroke="'+c+'" fill="none" stroke-width="2.3" stroke-linejoin="round"/><circle cx="'+(h.length>1?332:12)+'" cy="'+(79-70*f(h.at(-1)))+'" r="3" fill="'+c+'"/>'
 return '<div class="chart"><div class="row"><small>固定五世界 · 历代对照</small><span class="tiny"><span class="teal">● 正确</span>　<span class="red">● 重复</span></span></div><svg viewBox="0 0 344 102"><path d="M12 9h320M12 44h320M12 79h320" stroke="#d5e1d5" stroke-dasharray="3 4"/>'+plot(d=>d.ok/d.total,'#14856e')+plot(d=>d.dup/d.total,'#c7543e')+'<g fill="#526661" font-size="11"><text x="9" y="97">第 '+h[0].gen+' 代</text><text x="334" y="97" text-anchor="end">'+(h.length>1?'第 '+S.gen+' 代':'')+'</text></g></svg></div>'
}
function render(){
 const v=S.last
 el('score').innerHTML=`<div class="row"><h2>第 ${pad(S.gen)} 代</h2><span class="badge ${S.train.pass?'':'warn'}">${S.train.pass?'重复与标记达标':'本轮仍有违规'}</span></div>
 <p class="copy">本轮比较 ${S.count} 种设计 · 累计 ${S.trials.toLocaleString()} 次世界推演</p>
 <div class="metrics">${[['正确交付',pct(v.ok/v.total),true],['最差世界交付率',pct(v.worst),v.worst>.7],['重复交付',v.dup+' 单',!v.dup],['标记暴露',pct(v.leak/v.total),v.gap<1e-9]].map(([s,x,ok])=>'<div><small>'+s+'</small><b class="'+(ok?'teal':'red')+'">'+x+'</b></div>').join('')}</div>
 <p class="tiny">固定参照共 ${v.total} 单，未交付 ${v.miss} 单。五个世界参与训练。${S.revision?"已纳入联合失效。":""}${S.innovation?"已开放发送记录。":""}</p>
 <div class="row sp"><h3>本代入选设计</h3><small>成本 ${Lab.cost(S.champ)} / ${S.b} 点</small></div>
 <div class="genes">${fmt(S.champ).map(s=>'<span>'+s+'</span>').join('')}</div>${curve()}`
 el('seed').textContent='种子 '+S.seed
 map();pulse();if(page<2||page===6||page===8)content()
}
function bars(p){return '<div class="bars">'+p.map((x,i)=>'<div><label>'+Lab.weather[i]+'<b>'+x+'%</b></label><i><b style="width:'+x+'%"></b></i></div>').join('')+'</div>'}
function table(a,b){return '<table><tr><th>同一组订单</th><th>起始方案</th><th>本代方案</th></tr>'+[['重复交付',v=>v.dup+' 单'],['未交付',v=>v.miss+' 单'],['正确交付',v=>pct(v.ok/v.total)],['最差世界交付率',v=>pct(v.worst)],['标记暴露',v=>pct(v.leak/v.total)]].map(([s,f])=>'<tr><td>'+s+'</td><td>'+f(a)+'</td><td>'+f(b)+'</td></tr>').join('')+'</table>'}
const nav=['本轮对抗','设计谱系','异地盲测','造物实验','世界规则','复现实验','物理演化','开放机制','研究总览','插件平台']
function tab(i){if(i>=2)stop();page=i;content()}
function content(){
 el('tabs').innerHTML=[8,9,6,0,1,2,3,4,5,7].map(i=>'<button class="'+(i===page?'sel':'')+'" onclick="tab('+i+')">'+nav[i]+'</button>').join('')
 let g=S.champ,w=S.stress[0],v=Lab.test(g,w,true)
 let ex=v.events.find(x=>x.n===2)||v.events.find(x=>!x.n)||v.events.find(x=>x.pub)
 let title=ex?'第 '+(ex.t+1)+' 拍 · '+islands[ex.z]+' · '+['未交付','标记暴露','重复交付'][ex.n]:'此情境暂无失败记录'
 let story=ex?['首轮'+(ex.link?ex.first?'已交付':'未出货':'通道不可用'),ex.ack?'回执到达':'无回执，现场状态'+Lab.senses[ex.s],ex.ack?'结单':Lab.actions[ex.act],'最终 '+ex.n+' 件'].join(' → '):'换一组海况继续验证。'
 let alt=[]
 for(let i=0;i<5;i++){if(!g[i])continue;let c=g.slice();c[i]=0;c=Lab.norm(c);let d=Lab.grade(c,S.worlds,S.limit);alt.push([Lab.traits[i][g[i]],d.dup-S.train.dup,d.miss-S.train.miss,d.leak-S.train.leak])}
 const signed=x=>x>0?'+'+x:x
 let body
 if(page===0)body=`<div class="two"><div class="panel"><div class="row"><h2>红队挑出的情境</h2><small>基于上代设计</small></div><p class="copy">每轮变动海况和运营条件，保留差异较大的压力情境。</p>${bars(w.p)}<div class="box ${ex?'warn':''}"><div class="row"><b>${title}</b>${ex?'<button onclick="jump('+ex.t+')">定位回放</button>':''}</div><div class="copy">${story}</div></div></div>
 <div class="panel"><h2>把设计拆开，重跑同一批订单</h2><p class="copy">每次仅把一项改造复位，并取消随之失效的设置。正数代表复位后增加的事件数。本轮共 ${S.train.total} 单。</p><table class="sp"><tr><th>撤掉的改造</th><th>多发</th><th>漏发</th><th>暴露</th></tr>${alt.map(a=>'<tr><td>'+a[0]+'</td>'+a.slice(1).map(x=>'<td class="'+(x>0?'red':x<0?'teal':'')+'">'+signed(x)+'</td>').join('')+'</tr>').join('')}</table>${!alt.length?'<p>本代还没有选入硬件改造。</p>':''}<p class="copy">该实验只衡量当前组合中的局部贡献。保留原决策表，替代设计没有重新训练。</p></div></div>`
 if(page===1)body=`<div class="two"><section class="panel"><h2>蓝队的决策表</h2><p class="copy">有成功回执时结单，其余情况只使用下列证据。种群无法读取物理真相。</p><table><tr><th>现场状态</th><th>单人</th><th>排队</th></tr>${Lab.senses.map((s,i)=>'<tr><td>'+s+'</td><td>'+Lab.actions[g[5+i]]+'</td><td>'+Lab.actions[g[8+i]]+'</td></tr>').join('')}</table><h3 class="sp">五个参照世界 · 基线对比</h3>${table(Lab.grade(Lab.baseline,S.ref,S.limit),S.last)}</section><section class="panel"><h2>历代入选设计</h2><p class="copy">仅记录变化，包含决策变化。编号对应可复用的设计参数。</p><div class="log">${S.line.slice(-60).reverse().map(d=>'<div class="box"><small>第 '+d.gen+' 代　'+d.g.join('')+'</small><p>'+fmt(d.g).join(' / ')+'</p></div>').join('')}</div></section></div>`
 if(page===2)body=`<div class="panel"><div class="row"><h2>把冻结的设计迁到另一座城市</h2><button class="primary" onclick="validate()">封存本代并盲测</button></div><p>独立种子生成 16 个世界，包含跨岛共同中断和多种读数同时缺失。参照组与本代方案面对完全相同的订单。每代只抽一次，测试订单不参与选拔。</p>
 ${blind?'<div class="two sp"><div><h3>第 '+blind.gen+' 代 · 测试种子 '+blind.nonce+' · '+blind.v.total+' 单</h3>'+table(blind.base,blind.v)+'</div><div><div class="box '+(blind.v.pass?'':'warn')+'"><b>'+(blind.v.pass?'本轮未发现重复或超限暴露':'迁移后发现约束失效')+'</b><p>重复 '+blind.v.dup+' 单，未交付 '+blind.v.miss+' 单。最差世界仅交付正确 '+pct(blind.v.worst)+'。'+(blind.v.dup?'联合失效时，原有决策可能面对无法区分的现场状态。':'仍需评估服务中断与恢复成本。')+'</p></div><p class="copy">入选参数 '+blind.g.join('')+'。分布规则公开，这只是独立样本测试。若人根据结果调整下一代设计，该分布就成为开发数据。</p></div></div>':'<p class="box">尚未抽取异地世界。盲测会暂停演化。</p>'}</div>`
 if(page===3)body=`<div class="two"><section class="panel"><h2>创造自己的世界</h2><p class="copy">从本轮海况出发修改参数。新世界会和其他情境一起进入下一轮选拔。</p><div class="bars">${w.p.map((x,i)=>'<div><label>'+Lab.weather[i]+'<output id="out'+i+'">'+x+'%</output></label><input aria-label="'+Lab.weather[i]+'" type="range" min="0" max="100" value="'+x+'" id="p'+i+'" oninput="el(\'out'+i+'\').textContent=this.value+\'%\'"></div>').join('')}</div><button class="sp" onclick="submitP()">加入这个世界</button></section>
 <section class="panel"><h2>让人或模型提出新设计</h2><p class="copy">载入当前参数，改动后提交。前五位选择结构，第 6 至 11 位是单人、排队各三种状态的动作。${S.innovation?"末尾可加两位未派单规则，0 沿用，1 等待，2 重试，3 邻站。":""}只读数字数组，禁止可执行内容。</p><textarea id="entry" class="sp" aria-label="设计提案" oninput="entry=this.value"></textarea><div class="left"><button onclick="entry=el('entry').value=JSON.stringify({g:S.champ})">载入本代</button><button onclick="submitG()">加入设计</button><button onclick="brief()">下载模型任务书</button></div><p id="note" role="status" class="copy"></p></section></div>`
 if(page===4)body=guide()
 if(page===5)body=lesson()
 if(page===6)body=physicalPanel()
 if(page===7)body=mechanismPanel()
 if(page===8)body=researchOverviewPanel()
 if(page===9)body=pluginPlatformPanel()
 if(page===2&&blind?.physical)body+=examTable(blind.physical)
 if(page===1&&Lab.extended(g))body+='<div class="box">确定没有派单时的专用规则　单人 '+(Lab.actions[g[11]-1]||'沿用未知')+'　排队 '+(Lab.actions[g[12]-1]||'沿用未知')+'</div>'
 if(page===2&&blind&&blind.gen===S.gen&&!S.innovation)body+='<div class="box"><h3>从失败中扩充训练环境</h3><p>后代将用新订单学习这种联合失效。该类情境此后仅用于回归验证。也可让蓝队花 1 点区分从未发出与结果未知。</p><div class="tools sp">'+(S.revision?'':'<button onclick="expand(1)">加入联合失效</button>')+'<button class="primary" onclick="expand(2)">加入联合失效并开放发送记录</button></div></div>'
 el('content').innerHTML=body
 if(page===3){el('entry').value=entry||JSON.stringify({g});el('note').textContent=tip}
}
function guide(){return `<section class="panel"><h2>这座城市如何运转</h2><p>每个世界运行 16 拍，三岛每拍各有一名居民，高峰时加一人。每单目标是一件物资。扩展实验开放发送记录时，末尾可增加两位未派单规则，依次对应单人、排队，0 沿用未知，1 等待，2 原站重试，3 邻站补给，启用成本 1 点。每个动作在本拍结算，居民只等一次补给。公共偏好使用抽象标记，未处理真实隐私数据。</p>
<details open><summary>物理与网络规则</summary><p>单中继要求链路可用，双中继有一条可用即可，但共因中断时同时失效。本地配额允许每岛每拍第一位居民离线领货。设备可能卡顿，成功回执也可能丢失。只有通道可用时才读传感器，称重可能读反，两种读数不一致时回到未知。</p><p>本机记账能阻止原站重复发放，重启会遗忘。专属格口在提前补货时可能复用，多留一拍能阻止复用，代价是本站在高峰时无法接第二人。邻站使用独立库存，不共享本站记录。统一外观在包装上隐藏偏好，分组标记按观察力参数决定是否暴露，明示始终暴露。此处仅统计包装。物理观察另行评分，即使统一外观也可能暴露货道。</p></details>
<details><summary>竞争与选择</summary><p>先在预算内依次减少最差世界的重复比例和超出标记上限的幅度，再按 60% 总体正确率、40% 最差世界正确率计分（百分制），每点硬件成本扣 0.6 分，每单平均补给负担乘 3 后扣除，原站一次计 1，邻站一次计 2。同等约束下，从正确单量至少达到原首选 98% 的前三项数字候选中，再按物理识别、用能、时长与设备成本重排。约束全部失守时也展示相对最优方案。当前预算 ${S.b} 点，暴露上限 ${S.limit}%。</p>
<p>红队尝试约 22 组条件，以往届前列方案的遗漏、五倍重复、超限暴露之和除以订单数，再对方案取均值，保留至多五种高损失且有差异的海况。蓝队保留前八名，交叉、变异产生 40 个后代，剔除重复后再选。每代同时面对固定五世界与最多八个历史压力样本。随机数在方案行动前就已固定。图中回放对应每一拍的订单，无跨拍库存仿真。</p></details>
<details><summary>设计参数与造物规则</summary><p>${Lab.labels.map((s,i)=>s+'　'+Lab.traits[i].map((v,j)=>j+' '+v).join(' / ')).join('<br>')}<br>动作　0 等待 / 1 原站重试 / 2 邻站补给。每组顺序为未知、疑似未取、疑似已取。当前仅专属格口支持保留。成本分别按五项的选项顺序计为 [0,3,2] [0,1,3] [0,1] [0,1,3] [0,1,3]。</p></details>
<details><summary>如何读实验结论</summary><p>合成比例只描述这些条件。盲测用独立样本并追加相关失效，不能证明现实可靠性。红队仅改动抽象环境参数。系统的能力上限受本页预设的结构、动作和计分方法限制。点“导出记录”可保存各代设计、情境、外部提案和盲测结果，文件不包含任何第三方数据。</p></details></section>`}
function propose(a){
 if(S.pending.length>=8)throw Error('这一轮已加入八份提案，请先推进一代。')
 S.pending.push(a);proposals.push({generation:S.gen+1,...a});tip='已加入第 '+(S.gen+1)+' 代，共 '+S.pending.length+' 份。点击「下一代」运行。';el('note').textContent=tip
}
function submitP(){try{propose({p:Lab.weather.map((_,i)=>+el('p'+i).value)})}catch(e){el('note').textContent=e.message}}
function submitG(){
 try{
 const a=JSON.parse(el('entry').value),g=a.g
 if(Object.keys(a).length!==1||!Array.isArray(g)||!(g.length===11||S.innovation&&g.length===13)||!g.every((x,i)=>Number.isInteger(x)&&x>=0&&x<(Lab.ranges[i]||4)))throw Error('请输入只含 g 的对象，g 为 11 位合法整数数组。')
 if(g[2]&&g[1]!==2)throw Error('只有专属格口可以多留一拍。')
 if(Lab.cost(g)>S.b)throw Error('方案需要 '+Lab.cost(g)+' 点，超出预算。')
 propose({g})
 }catch(e){el('note').textContent=e.message}
}
function file(name,data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function brief(){file('island-design-'+S.gen,{task:'在预算内为虚构群岛设计交付机制。只返回一个 JSON 对象，唯一字段 g 为 11 个整数。依次尽量消除重复、降低最坏世界的超限标记暴露，并提高正确交付。',rules:guide().replace(/<[^>]*>/g,' '),choices:Lab.traits,senses:Lab.senses,actions:Lab.actions,incumbent:{g:S.champ.slice(0,11)},training:S.train,worlds:S.worlds.map(w=>w.p),weather:Lab.weather})}
function save(){file('archipelago-'+S.seed+'-g'+S.gen,{version:2,physical:S.phys,seed:S.seed,budget:S.b,privacy:S.limit,generation:S.gen,revision:S.revision,innovation:S.innovation,trialCount:S.trials,proposals,history:S.history,training:S.train,trainingWorlds:S.worlds.map(({p,id})=>({p,id})),champion:S.champ,tests:records})}
function stop(){clearInterval(timer);timer=null;el('play').textContent='▶ 继续演化'}
function run(){if(timer){stop();return}if(page>1&&page!==6&&page!==8)tab(6);el('play').textContent='Ⅱ 暂停演化';advance();timer=setInterval(()=>{if(S.gen>=1000)stop();else advance()},650)}
function advance(n=1){stopFilm();if(page>1&&page!==6&&page!==8)tab(6);for(let i=0;i<n&&S.gen<1000;i++)Lab.evolve(S);tip='';entry='';render();if(S.gen>=1000){stop();el('play').textContent='已达千代 · 可重建世界'}}
function step(){stop();advance()}
function batch(){stop();advance(30)}
function validate(){
 stop()
 if(!blind||blind.gen!==S.gen){
  blind=Lab.check(S,crypto.getRandomValues(new Uint32Array(1))[0])
  blind.physical=Physical.audit(S,blind.ws)
  const {ws,...summary}=blind;records.push(summary)
 }
 tab(2);el('tabs').scrollIntoView({block:'nearest'});el('content').scrollIntoView({block:'nearest'})
}
function jump(t){stop();stopFilm();el('tick').value=t;el('world').value=-1;map();el('canvas').scrollIntoView({block:'center'})}
function stopFilm(){clearInterval(film);film=null;el('replay').textContent='▶ 回放'}
function replay(){if(film){stopFilm();return}stop();el('replay').textContent='Ⅱ 暂停';film=setInterval(()=>{el('tick').value=(+el('tick').value+1)%16;map()},800)}
function setup(){stop();stopFilm();el('num').value=S.seed;el('money').value=S.b;el('limit').value=S.limit;el('mission').value=Number(!!S.phys.contract)*2+Number(!!S.phys.withoutPrivacy);el('config').showModal()}
function reset(){
 if(!el('num').value||!el('num').reportValidity())return
 S=Lab.init(+el('num').value,+el('money').value,+el('limit').value)
 S.phys=Physical.init(S.seed)
 S.phys.contract=+el('mission').value>=2
 S.phys.withoutPrivacy=Boolean(+el('mission').value%2)
 el('config').close();blind=null;records=[];proposals=[];entry='';tip='';page=8;el('world').value=-1;el('tick').value=5;stop();advance()
}
S=Lab.init(2718,9,5);S.phys=Physical.init(S.seed);advance()
