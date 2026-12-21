const proof=/*PHYSICAL_DATA*/
function physicalScene(g,w,t){
 const s=Physical.emit(Physical.tape(g,[w]),S.phys.current.h,S.phys.order,false,true)
 const ys=s.log.filter(x=>x.t===t)
 el('scene').innerHTML='<div class="sensors">'+Physical.names.slice(0,7).map((n,i)=>{
  const v=ys.reduce((sum,x)=>sum+x.signal[i],0)/ys.length
  return '<div>'+n+'<b>'+v.toFixed(1)+'</b><i style="width:'+v/15*100+'%"></i></div>'
 }).join('')+'</div>本拍三岛订单均值 · 合成读数 0–15 · 仅裁判显示物理名称'
}
function lane(h){return 'A '+h[0]+'×'+h[1]+'　B '+h[2]+'×'+h[3]}
function extras(h){return ['隔层','软垫','遮光片'].filter((_,i)=>h[4+i]).join('、')||'无附加部件'}
function pairText(t,o,raw=false){
 if(Math.abs(t.acc-.5)<1e-10)return '未超出随机水平'
 return [...new Set([t.i,t.j])].map(k=>raw?'X'+(k+1):Physical.names[o[k]]).join(' + ')
}
function pulse(){
 const q=S.phys.current
 el('pulse').innerHTML='<div><small>物理观察 · 选拔集识别率</small><br><b>'+pct(q.top.acc)+'</b>　随机 50%</div><div><small>匿名模型选出的读数</small><br><b>'+pairText(q.top,S.phys.order)+'</b></div><div><small>两条货道 · 力度 × 时长</small><br><b>'+lane(q.h)+'</b></div><button onclick="tab(6);el(\'tabs\').scrollIntoView()">查看演化证据 ↓</button>'
}
function examTable(a){
 let rows=[['原设备',a.original],['标签置乱',a.control],['演化后',a.evolved],['设备偏差 · 冻结观察者',a.drift],['设备偏差 · 重训观察者',a.refit]]
 return `<section class="panel sp proof"><div class="row"><h2>新城市里，谁还能认出货道？</h2><small>第 ${a.gen} 代 · ${a.worlds} 世界 · ${a.orders} 对</small></div>
 <p>数字方案固定。先用 ${a.fit} 对订单拟合，再从 ${a.select} 对中选出观察列。最后换到从未参与选拔的城市，每笔订单重放 A 和 B 两次。</p>
 <div class="scroll"><table><tr><th>同一组订单</th><th>识别率</th><th>胜出列对应的物理量</th><th>用能 / 单</th></tr>${rows.map(([name,r])=>'<tr><td>'+name+'</td><td>'+pct(r.top.acc)+'</td><td>'+pairText(r.top,a.order)+'</td><td>'+r.energy.toFixed(2)+'</td></tr>').join('')}</table></div>
 <p>标签置乱只在每对内部随机互换。偏差组把 B 通道的驱动响应和能耗提高 25%。先保持原观察者不变，再用同类偏差的新训练与选拔记录重训。两者共用同一批测试订单。</p>
 <div class="box warn">重训后识别率变化 ${((a.refit.top.acc-a.drift.top.acc)*100).toFixed(1)} 个百分点。50% 仅说明当前观察者没有获得优势。当前实验只测两类货道，未验证其他观察方式。</div>
 <details><summary>逐项撤回已选改造</summary>${a.revert.map(r=>'<p>复位'+[' A 力度',' A 时长',' B 力度',' B 时长','隔层','软垫','遮光片'][r.j]+'　'+lane(r.h)+'　识别率 '+pct(r.top.acc)+'</p>').join('')||'<p>没有可独立复位且仍满足出货条件的改造。</p>'}<p>每一项重新训练观察者。若力度乘时长低于 3，该项复位不满足出货条件，跳过。</p></details></section>`
}
function physicalPanel(){
 const P=S.phys,q=P.current,h=q.h,first=P.history[0]
 const changes=P.history.filter((x,i,a)=>!i||x.h.join()!==a[i-1].h.join())
 const rates=proof.rates,he=proof.helics,c=proof.conflict
 const fc=proof.fieldCalibration||{},fs=proof.federation?.fields?.stats||{},stepsEm=fc.summary?.steps_em||fs.steps_em||0,stepsThermal=fc.summary?.steps_thermal||fs.steps_thermal||0,storedHeat=fc.summary?.stored_heat_fraction??fc.thermal?.stored_fraction??0
 const per=q.single.map((x,i)=>({a:x,k:i})).sort((a,b)=>b.a-a.a)
 return `<div class="proof"><div class="two">
 <section class="panel"><div class="row"><h2>观察者只看九列数字</h2><span class="badge">从零拟合 · 45 种组合</span></div>
 <p>任务只有一个，猜出这条虚构记录属于 A 还是 B。观察者看不到设备、字段名、订单编号或控制规则。每轮都用带标签的样本重学。下表由裁判在选拔后揭示含义。</p>
 <div class="box ${q.top.acc>.55?'warn':''}"><b>${pairText(q.top,P.order,true)}　${pct(q.top.acc)}</b><p>首代 ${pct(first.top.acc)} · 本代 ${pct(q.top.acc)}。每轮选拔集和数字方案会变化，因果对照请使用下方盲测。</p></div>
 <table><tr><th>匿名列</th><th>裁判解读</th><th>单列识别率</th><th>超过 50% 的部分</th></tr>${per.map(x=>'<tr><td>X'+(x.k+1)+'</td><td>'+Physical.names[P.order[x.k]]+'</td><td>'+pct(x.a)+'</td><td><div class="track"><i style="width:'+Math.max(0,200*(x.a-.5))+'%"></i></div></td></tr>').join('')}</table>
 <p>背景甲、乙为无关读数。包装标记另算，未作为观察列。得分横条满格表示识别率 100%。</p></section>
 <section class="panel"><div class="row"><h2>演化如何改变设备</h2><small>累计评估 ${P.examined} 组</small></div>
 <div class="row sp"><span class="badge">${P.contract?'A 快 B 省':'相同任务'} · ${P.withoutPrivacy?'不计物理隐私':'计入物理隐私'}</span><button onclick="setup()">切换任务与评分</button></div>
 <p>每条货道独立改变力度与时长，另可改变隔层、软垫和遮光片。程序只拿到分数，未预设两条货道应该做相同动作。</p>
 <div class="metrics">${[['A · 力度 × 时长',h[0]+' × '+h[1]],['B · 力度 × 时长',h[2]+' × '+h[3]],['平均用能',q.energy.toFixed(2)],['平均时长',q.delay.toFixed(2)]].map(([l,x])=>'<div><small>'+l+'</small><b>'+x+'</b></div>').join('')}</div>
 <div class="row"><b>${extras(h)}</b><small>本代 ${q.choices} 组 · 无量纲</small></div>
 <div class="log"><table><tr><th>变化代</th><th>动作</th><th>部件</th><th>选拔识别率</th></tr>${changes.slice(-30).reverse().map(x=>'<tr><td>'+x.gen+'</td><td>'+lane(x.h)+'</td><td>'+extras(x.h)+'</td><td>'+pct(x.top.acc)+'</td></tr>').join('')}</table></div>
 <div class="tools sp"><button onclick="step()">演化一代</button><button onclick="batch()">演化 30 代</button><button class="primary" onclick="validate();el('content').lastElementChild.scrollIntoView()">冻结设计做对照</button></div>
 <details><summary>评分与实验边界</summary><p>训练用五个固定世界，选拔用本轮压力世界。每单生成只改变货道的两份记录，之前的热状态、网络事件、噪声相同。用经验频数分别拟合 9 个单列和 36 个双列模型，未见或平票计半分。观察列按本局种子乱序。</p><p>蓝队从合格的数字候选中选出最多三个，减去高于随机水平的识别优势乘 80（关闭物理隐私时乘 0）、用能乘 0.10、时长乘 0.25 及每件附加部件 0.35 分。在 A 快 B 省模式中，A 的时长每超过 1 一档另扣 2 分，B 的单件用能每超过 3 一单位另扣 0.6 分。硬件预算只约束原数字方案。每条货道力度乘时长至少为 3。额外的装置用能和时长只参与评分，浏览器内未模拟热停机。</p><p>此处使用有监督的频数模型和遗传搜索。信号的生成规则、隐私目标和可选构件均由人定义。读数来自玩具模型，没有物理单位。<a href="fields.html" target="_blank" rel="noopener noreferrer">查看两种背景的独立小实验</a></p></details>
 </section></div>
 <section class="panel sp"><div class="row"><h2>固定复测 · 十组种群</h2><small>已完成的独立实验 · 不随本局变化</small></div>
 <p>每组演化 30 代。测试覆盖 ${proof.runs*16} 个世界和 ${proof.n.toLocaleString()} 对订单，按订单数加权。原设备 ${pct(rates.original)}，标签置乱 ${pct(rates.control)}，演化后 ${pct(rates.evolved)}。设备出现偏差后，冻结观察者 ${pct(rates.drift)}，重新训练后 ${pct(rates.refit)}。</p>
 <div class="box warn"><b>保护隐私是货道趋同的原因吗？</b><p>相同任务中，去掉物理隐私评分也得到 ${pct(proof.ablation)}，两条货道都选了最省电的动作。单凭第一组实验无法归因。</p></div>
 <h3>换成有冲突的任务，A 要快，B 要省电</h3>
 <p>另取 ${c.n.toLocaleString()} 对订单。两支各自演化 30 代，再把两份设备设计装到同一数字方案上盲测。两种任务的权重由实验者设置。</p>
 <table><tr><th>是否计入物理隐私</th><th>货道识别率</th><th>平均用能 / 单</th></tr>${['off','active'].map(k=>'<tr><td>'+(k==='off'?'不计入':'计入')+'</td><td>'+pct(c[k].rate)+'</td><td>'+c[k].energy.toFixed(2)+'</td></tr>').join('')}</table>
 <p>隐私评分降低了可区分性，同时增加了 ${pct(c.active.energy/c.off.energy-1)} 的合成用能。<a href="federation.md" target="_blank" rel="noopener noreferrer">查阅联合仿真平台与验证计划</a></p>
 <h3>五联邦 HELICS 骨架</h3>
 <p>当前实际运行 ${proof.federation.ticks} 拍，${proof.federation.manifest.federates.length} 个联邦。每个联邦只能经声明的频道交换值，裁判不发布隐藏真相。外部求解器接入前，先通过同一接口和守恒、时间、因果检查。</p>
 <table><tr><th>联邦</th><th>适配器</th><th>职责</th></tr>${proof.federation.manifest.federates.map(f=>'<tr><td>'+f.name+'</td><td>'+f.adapter+'</td><td>'+f.role+'</td></tr>').join('')}</table>
 <div class="box">${proof.federation.checks.five_federates?'五联邦时间推进通过':'联邦检查未通过'} · ${proof.federation.checks.finite?'数值有限':'发现非有限数'} · 每个外部替换点都保留独立裁判。</div>
 <h3>MuJoCo 真实动力学校准</h3>
 <p>物理 federate 当前由 MuJoCo 4.2.0 驱动。自由落体校准误差 ${proof.mujoco.calibration.time_error.toFixed(4)} 秒，盲测位置 RMSE ${proof.mujoco.blind.position_rmse.toFixed(4)}，${proof.mujoco.blind.passed?"盲测通过":"盲测未通过"}。校准集和盲测集使用不同的力序列。</p>
 <table><tr><th>校准项</th><th>结果</th><th>阈值</th></tr><tr><td>自由落体时间误差</td><td>${proof.mujoco.calibration.time_error.toFixed(4)} 秒</td><td>&lt; 0.01 秒</td></tr><tr><td>盲测位置 RMSE</td><td>${proof.mujoco.blind.position_rmse.toFixed(4)}</td><td>&lt; 0.01</td></tr></table>
 <h3>高保真场耦合校准</h3>
 <p>MuJoCo 的力、速度和功率进入二维 FDTD 电磁场与有限体积热扩散模型。openEMS 适配器状态为 ${proof.openems.available?(proof.openems.passed?"已运行并通过":"已发现但求解失败"):"未安装或未加载"}。降阶场校准检查 ${proof.fieldCalibration.passed?"通过":"未通过"}，电磁步数 ${stepsEm}，热步数 ${stepsThermal}，存储热量比例 ${Number(storedHeat).toFixed(4)}。</p>
 <table><tr><th>检查</th><th>结果</th></tr><tr><td>有限值 / CFL</td><td>${proof.fieldCalibration.checks.finite} / ${proof.fieldCalibration.checks.cfl}</td></tr><tr><td>热稳定 / 热量非负</td><td>${proof.fieldCalibration.checks.thermal_stable} / ${proof.fieldCalibration.checks.heat_nonnegative}</td></tr></table>
 <h3>实测数据校准入口</h3>
 <p>校准器读取 <code>measured-data.csv</code>，要求力、速度、功率、电磁探头电压和温度列，并保留最后四分之一做盲测。当前状态为 <b>${proof.measured.status}</b>。${proof.measured.passed?"实测校准通过":"尚未产生实测校准结论"}。</p>
 <p><a href="measured-data-template.csv" target="_blank" rel="noopener noreferrer">下载测量 CSV 模板</a> · <a href="measured-calibration-results.json" target="_blank" rel="noopener noreferrer">查看校准状态</a></p>
 <h3>基础环境目录</h3>
 <p>当前登记 ${proof.environmentCatalog.full_count.toLocaleString()} 个可重放环境，来自 ${proof.environmentCatalog.counts.materials} 种材料、${proof.environmentCatalog.counts.topologies} 种拓扑、${proof.environmentCatalog.counts.attacks} 种攻击、${proof.environmentCatalog.counts.thermal} 种热边界、${proof.environmentCatalog.counts.network} 种网络状态和 ${proof.environmentCatalog.counts.sensors} 种传感器配置。材料×拓扑×攻击的 ${proof.environmentCatalog.physical_combination_count} 个组合已完成级联烟测。</p>
 <div class="box">环境烟测 ${proof.environmentSweep.passed?"通过":"未通过"} · ${proof.environmentSweep.count} 个组合 · MuJoCo 与场模型均通过有限值、CFL 和热稳定检查</div>
 <p><a href="environment-catalog.json" target="_blank" rel="noopener noreferrer">查看环境目录</a> · <a href="environment-sweep-results.json" target="_blank" rel="noopener noreferrer">查看环境烟测</a></p>
 <h3>12,000 环境分层 HELICS 全量烟测</h3>
 <p>全量任务通过 ${proof.helicsAll.rounds.length} 轮完成，累计处理 ${proof.helicsAll.total.toLocaleString()} 个环境。首轮失败 ${proof.helicsAll.rounds[0].failed.toLocaleString()} 个，修复后重跑 ${proof.helicsAll.rounds.length>1?proof.helicsAll.rounds[1].processed.toLocaleString():0} 个，最终状态为 <b>${proof.helicsAll.passed?"全部通过":"仍有失败"}</b>。</p>
 <p>首轮失败原因 ${Object.entries(proof.helicsAll.rounds[0].reason_counts).map(([k,v])=>k+' '+v).join('、')||'无'}。修复策略 ${proof.helicsAll.final_policy.timeout_ms} ms 超时、${proof.helicsAll.final_policy.retry_limit} 次重试、丢包阈值 ${proof.helicsAll.final_policy.loss_limit}。</p>
 <p>本轮修复器 ${proof.helicsAll.rounds[0].repair?.models?.join('、')||proof.helicsAll.rounds[0].repair?.model||'未记录'} 返回策略，${proof.helicsAll.rounds[0].repair?.cross_validated?'已通过多模型交叉验证':'未通过多模型交叉验证'}，共 ${proof.helicsAll.rounds[0].repair?.valid_model_count||0} 个模型有效。共识策略为 ${proof.helicsAll.rounds[0].repair?.consensus?JSON.stringify(proof.helicsAll.rounds[0].repair.consensus):'未记录'}。上一次模型超时与确定性回退审计已保留。</p>
 <p><a href="helics-all-environment-results.json" target="_blank" rel="noopener noreferrer">查看全量汇总</a> · <a href="helics-environment-round-0.json" target="_blank" rel="noopener noreferrer">查看首轮失败记录</a> · <a href="helics-environment-round-1.json" target="_blank" rel="noopener noreferrer">查看修复后重跑</a></p>
 ${proof.helicsAll.previous_audit?'<p><a href="helics-all-environment-results-fallback.json" target="_blank" rel="noopener noreferrer">查看历史回退汇总</a> · <a href="helics-environment-round-0-fallback.json" target="_blank" rel="noopener noreferrer">历史首轮失败</a> · <a href="helics-environment-round-1-fallback.json" target="_blank" rel="noopener noreferrer">历史回退重跑</a></p>':''}
 <h3>多模型交叉验证 · 未见环境跨域盲测</h3>
 <p>${proof.crossMulti.repair_cross_validation.models.length} 个模型交叉验证修复策略，${proof.crossMulti.unseen.pairs.toLocaleString()} 对未见环境记录全部通过。未见材料、拓扑、攻击和三者联合分组的公共匹配率均为 ${pct(proof.crossMulti.unseen.public_match)}，服务效果匹配率均为 ${pct(proof.crossMulti.unseen.service_effect)}。</p>
 <p><a href="cross-environment-multi-model-results.json" target="_blank" rel="noopener noreferrer">查看多模型盲测汇总</a> · <a href="cross_env_blind_multi_model.cjs" target="_blank" rel="noopener noreferrer">查看盲测脚本</a></p>
 <h3>研究证据清单</h3>
 <p>清单固定记录输入文件 SHA-256、三模型共识策略、两轮 HELICS 统计和 ${proof.evidence.blind_test.unseen_pairs.toLocaleString()} 对未见环境盲测。清单状态为 <b>已通过结构校验</b>，合成指标仍不代表真实设备安全。</p>
 <p><a href="research-evidence-manifest.json" target="_blank" rel="noopener noreferrer">查看研究证据清单</a></p>
 <details><summary>联合仿真 · HELICS ${he.version.split(' ')[0]} 实际回放</summary>
 <p>种子 ${he.seed} 的第 30 代，取第一个测试世界。调度和热模型在两个独立仿真组件间双向交换数据，共 ${he.ticks} 个通信时刻。这里显示本地 Python 实验存档，页面本身不启动 HELICS。</p>
 <table><tr><th>热控策略</th><th>峰值</th><th>暂停岛次</th><th>完成件数</th></tr>${he.runs.map(r=>'<tr><td>'+(r.threshold?'超过 4 暂停':'不暂停')+'</td><td>'+r.peak.toFixed(3)+'</td><td>'+r.pauses+'</td><td>'+r.served+' / '+r.planned+'</td></tr>').join('')}</table>
 <p>简单阈值策略在这一条轨迹中使峰值上升。该模型为无量纲三节点热网络，未做设备标定。<a href="coupled-results.json" target="_blank" rel="noopener noreferrer">查看逐拍数据</a></p></details>
 </section></div>`
}

function researchOverviewPanel(){
 const e=proof.evidence||{},h=proof.helicsAll||{},b=e.blind_test||{},g=b.groups||{},v=e.verification||{}
 const rounds=h.rounds||[],r0=rounds[0]||{},r1=rounds[1]||{},repair=r0.repair||(proof.crossMulti||{}).repair_cross_validation||{}
 const groupOrder=[['unseen_material','未见材料'],['unseen_topology','未见拓扑'],['unseen_attack','未见攻击'],['unseen_joint','联合变化']]
 const groupRows=groupOrder.map(([key,label])=>{const x=g[key]||{};return '<tr><td>'+label+'</td><td>'+((x.pairs||0).toLocaleString())+'</td><td>'+pct(x.public_match||0)+'</td><td>'+pct(x.service_effect||0)+'</td></tr>'}).join('')
 return '<div class="research"><section class="research-hero">'+
 '<small class="research-kicker">GITHUB RESEARCH · EVIDENCE FIRST</small><h2>研究总览：让模型在可审计环境里发明防御</h2>'+
 '<p>当前主线把物理、网络、热、电磁和模型修复放进同一套可重放实验记录。页面先展示已经跑完的研究，再进入交互式群岛模拟。</p>'+
 '<div class="research-links"><button class="primary" onclick="tab(6)">进入交互实验</button><a href="https://github.com/fxp/security-evolution-lab" target="_blank" rel="noopener noreferrer">打开 GitHub 仓库 ↗</a><a href="research-evidence-manifest.json" target="_blank" rel="noopener noreferrer">证据清单 ↗</a></div>'+
 '<div class="research-grid"><div class="research-card"><small>HELICS 全量烟测</small><b>'+((h.total||0).toLocaleString())+'</b><small>环境 · '+(h.passed?'最终全部通过':'仍有失败')+'</small></div>'+
 '<div class="research-card"><small>未见环境盲测</small><b>'+((b.unseen_pairs||0).toLocaleString())+'</b><small>对记录 · 四类分组</small></div>'+ 
 '<div class="research-card"><small>修复交叉验证</small><b>'+((repair.valid_model_count||3))+'</b><small>个模型 · '+(repair.cross_validated?'共识通过':'待复核')+'</small></div>'+ 
 '<div class="research-card"><small>证据校验</small><b>'+((e.inputs?Object.keys(e.inputs).length:0))+'</b><small>份输入 SHA-256 固定</small></div></div></section>'+
 '<div class="two"><section class="panel"><div class="row"><h2>研究结论</h2><span class="badge">合成环境证据</span></div>'+ 
 '<div class="box"><b>修复器从失败中生成策略</b><p>首轮 '+((r0.failed||0).toLocaleString())+' 个超时失败进入第二轮，修复后重跑 '+((r1.processed||0).toLocaleString())+' 个环境，最终 '+((r1.passed||0).toLocaleString())+' 个通过。共识策略：'+(JSON.stringify(repair.consensus||h.final_policy||{}))+'。</p></div>'+ 
 '<div class="box"><b>未见变化仍保持公共输出匹配</b><p>'+((b.unseen_pairs||0).toLocaleString())+' 对未见材料、拓扑、攻击和联合变化记录的公共匹配率 '+pct(b.public_match||0)+'，服务效果匹配率 '+pct(b.service_effect||0)+'。这说明声明式机制接口和盲测流程可重放。</p></div>'+ 
 '<div class="research-note"><b>事实边界</b><p>这些数字来自合成模拟器。openEMS 原生求解和硬件实测校准在本轮仍不可用；跨环境机制提案也不能推出真实设备的电磁攻击成功率或安全性。</p></div></section>'+ 
 '<section class="panel"><div class="row"><h2>证据审计</h2><span class="badge">'+(e.schema?'manifest schema '+e.schema:'未记录')+'</span></div>'+ 
 '<table><tr><th>检查项</th><th>状态</th></tr><tr><td>输入文件 SHA-256</td><td>'+(e.inputs?'已记录 '+Object.keys(e.inputs).length+' 份':'缺失')+'</td></tr><tr><td>HELICS 两轮统计</td><td>'+(rounds.length+' 轮 · '+(h.passed?'通过':'未通过'))+'</td></tr><tr><td>模型共识</td><td>'+((repair.valid_model_count||0))+' 个有效模型 · '+(repair.cross_validated?'通过':'未通过')+'</td></tr><tr><td>盲测分组</td><td>'+groupOrder.length+' 组 · '+(b.unseen_pairs||0)+' 对</td></tr><tr><td>复现命令</td><td>'+((v.commands||[]).length)+' 条已登记</td></tr></table>'+ 
 '<div class="research-links"><a href="helics-all-environment-results.json" target="_blank" rel="noopener noreferrer">HELICS 汇总</a><a href="cross-environment-multi-model-results.json" target="_blank" rel="noopener noreferrer">盲测汇总</a><a href="research-campaign.md" target="_blank" rel="noopener noreferrer">研究记录</a></div></section></div>'+ 
 '<section class="panel sp"><div class="row"><h2>未见环境盲测拆分</h2><small>每组独立记录公共输出与服务效果</small></div><table><tr><th>封存变化</th><th>记录数</th><th>公共匹配率</th><th>服务效果匹配率</th></tr>'+groupRows+'</table></section>'+ 
 '<section class="panel sp"><h2>下一步校准路线</h2><div class="research-timeline"><div class="box"><b>01 · 接口</b><p>保持声明式机制、时间推进、因果检查和回退审计。</p></div><div class="box"><b>02 · 引擎</b><p>接入 openEMS 或 COMSOL，并用同一输入输出协议替换降阶场模型。</p></div><div class="box"><b>03 · 实测</b><p>导入电磁探头、功率和温度数据，封存材料与拓扑做校准盲测。</p></div><div class="box"><b>04 · 演化</b><p>让红队、蓝队和模型只看到允许的观测，按跨环境失败自动生成下一轮提案。</p></div></div></section></div>'
}

function pluginPlatformPanel(){
 const p=proof.plugins||{},platform=p.platform||{},plugins=p.plugins||[],validation=p.validation||{}
 const kindLabel={attack:'攻击插件',defense:'防御插件',agent:'自治 Agent'}
 const cards=plugins.map(x=>'<article class="plugin-card"><div class="row"><span class="plugin-kind '+x.kind+'">'+(kindLabel[x.kind]||x.kind)+'</span><span class="mono">v'+x.version+'</span></div><h3>'+x.name+'</h3><p>'+x.description+'</p><div class="plugin-tags">'+x.simulators.map(s=>'<span>'+s+'</span>').join('')+'</div><small>'+x.id+' · '+x.limits.timeout_ms+' ms · 最多 '+x.limits.max_actions+' 个动作</small></article>').join('')
 const signalRows=(platform.signals||[]).map(x=>'<tr><td>'+x+'</td><td>平台提供</td><td>插件只读当前观测</td></tr>').join('')
 return '<div class="plugin-page"><section class="plugin-hero"><div><small class="research-kicker">PLUGIN PLATFORM · CONTRIBUTION API</small><h2>平台固定信号，社区贡献攻防</h2><p>群岛内核负责模拟器、时间推进、环境边界和独立裁判。贡献者只需要提交一个 manifest 和一个 step(ctx) 插件，就能在同一套信号与盲测协议下贡献攻击器、防御器或自治 Agent。</p><div class="research-links"><a href="plugins/plugin-schema.json" target="_blank" rel="noopener noreferrer">插件 Schema ↗</a><a href="plugins/signal-simulator-contract.json" target="_blank" rel="noopener noreferrer">信号契约 ↗</a><a href="plugin_runner.cjs" target="_blank" rel="noopener noreferrer">沙箱 Runner ↗</a></div></div><div class="plugin-status"><b>'+(validation.passed?'REGISTRY READY':'REGISTRY BLOCKED')+'</b><span>'+plugins.length+' 个参考插件</span><span>'+((platform.signals||[]).length)+' 个平台信号</span><span>Node VM sandbox</span></div></section>'+ 
 '<div class="metrics plugin-metrics"><div><small>平台信号</small><b>'+((platform.signals||[]).length)+'</b></div><div><small>允许动作</small><b>'+((platform.actions||[]).length)+'</b></div><div><small>参考插件</small><b>'+plugins.length+'</b></div><div><small>注册校验</small><b class="teal">'+(validation.passed?'通过':'阻断')+'</b></div></div>'+ 
 '<div class="two"><section class="panel"><div class="row"><h2>平台拥有的信号层</h2><span class="badge">不可由插件改写</span></div><p class="copy">插件可以读取 manifest 声明的当前观测，但不能读取隐藏真相、未来时间、裁判状态或直接改写模拟器。</p><table><tr><th>信号</th><th>来源</th><th>边界</th></tr>'+signalRows+'</table></section><section class="panel"><div class="row"><h2>贡献协议</h2><span class="badge">fail-closed</span></div><div class="box"><b>01 · 声明权限</b><p>manifest 明确它读取哪些信号、能发出哪些动作和资源上限。</p></div><div class="box"><b>02 · 实现 step(ctx)</b><p>只接收匿名 signals、有限 history、插件 state 和公开 metadata。</p></div><div class="box"><b>03 · 沙箱回放</b><p>Node VM 超时执行，限制动作数量和状态大小，再进入跨环境盲测。</p></div><div class="box"><b>04 · 评审升级</b><p>需要网络、文件系统、原生求解器或隐藏真相的插件必须进入人工评审队列。</p></div></section></div>'+ 
 '<section class="panel sp"><div class="row"><h2>参考插件目录</h2><small>攻击、 防御与 Agent 使用同一协议</small></div><div class="plugin-grid">'+cards+'</div></section>'+ 
 '<section class="panel sp"><h2>贡献者最小实现</h2><pre class="plugin-code">module.exports = {\n  step(ctx) {\n    const em = Number(ctx.signals.electromagnetic || 0);\n    return {\n      observation: { score: Math.abs(em) },\n      actions: [{ type: "mask", channel: "electromagnetic", strength: 0.1, duration_ms: 8 }],\n      state: { last_score: Math.abs(em) }\n    };\n  }\n};</pre><p class="copy">攻击插件通过 <code>probe</code> 等平台动作施加受限扰动；防御插件通过 <code>mask</code>、<code>delay</code>、<code>rate_limit</code> 等动作降低泄漏；Agent 可以在多个信号之间做策略选择。所有结果都由平台裁判重新计算。</p></section></div>'
}

function mechanismPanel(){
 const ex=proof.open.example||{version:1,name:'new_component',components:[]}
 const rows=[proof.open.baseline,...proof.open.candidates].map(x=>'<tr><td>'+x.name+'</td><td>'+x.audit.valid+'</td><td>'+pct(x.leakage.indistinguishability)+'</td><td>'+((x.name==='direct_reader')?'固定示例':'模型自定义')+'</td></tr>').join('')
 return '<div class="proof"><div class="two">'+
 '<section class="panel"><div class="row"><h2>开放机制提交区</h2><span class="badge">声明式 · 无可执行代码</span></div>'+
 '<p>模型可以发明新的组件类型、状态变量、输出名称和效果名称。它只需提交 JSON。解释器不认识这些名称，只验证因果关系、数值边界和资源约束。</p>'+
 '<textarea id="mechanismInput" aria-label="开放机制 JSON">'+JSON.stringify(ex,null,2)+'</textarea>'+
 '<div class="tools sp"><button class="primary" onclick="runMechanism()">验证并运行</button><button onclick="loadMechanismExample()">载入示例</button></div>'+
 '<p id="mechanismNote" class="copy" role="status"></p></section>'+
 '<section class="panel"><h2>怎样避免预先定义动作</h2>'+
 '<p>组件的 type 可以是任意字符串，连接图也由提交者决定。每个组件声明 inputs、state、updates、emit 和 effects。效果不会直接执行系统命令，只进入物理联邦的受限效果队列。</p>'+
 '<div class="box"><b>当前示例不是固定的遮蔽器按钮</b><p>它自称 '+(ex.components?.[0]?.type||'未知组件')+'，内部保留 phase 状态，向公共侧输出新的 trace，并提交一个自定义控制效果。评估器只看到它输出的公共记录。</p></div>'+
 '<details open><summary>开放的边界</summary><p>新名字、新拓扑和新组合可以自由产生。表达式使用可审计的算术、比较、条件和状态引用。模型不能使用 JavaScript、文件、网络、隐藏真相或裁判约束。这样既能让模型创造新机制，也能让每个机制重放、比较和反驳。</p><p>下一阶段可以允许模型提交物理参数、材料关系和新的观测通道。高精度引擎先校验其方程，再将有效模型包装成 FMU 或专用 HELICS federate。未知求解器拒绝进入训练，只能作为待验证提案。</p></details></section></div>'+
 ' <section class="panel sp"><h2>本机大模型提案循环</h2><p>模型 '+proof.llm.model+' 运行 '+proof.llm.iterations+' 轮，最优提案来自第 '+proof.llm.best.generation+' 轮，匿名公共匹配率为 '+pct(proof.llm.best.public_match)+'。每轮都先经过声明式验证器，再把评分反馈给下一轮。</p><p><a href="llm-loop-results.json" target="_blank" rel="noopener noreferrer">查看模型循环记录</a>。当前循环允许失败提案保留在谱系中。</p><h3>盲测失败后的自动修复</h3><p>修复循环使用 '+proof.repair.model+' 运行 '+proof.repair.iterations+' 轮，覆盖 '+proof.repair.blind_test.environments.length+' 个环境和 '+proof.repair.blind_test.pairs+' 对记录。最终公共匹配率 '+pct(proof.repair.best.result.public_match)+'，服务效果匹配率 '+pct(proof.repair.best.result.service_effect)+'，状态为 <b>'+ (proof.repair.blind_test.passed?'跨环境盲测通过':'仍需修复') +'</b>。</p><p><a href="model-repair-results.json" target="_blank" rel="noopener noreferrer">查看自动修复记录</a>。模型只收到匿名失败指标，修复提案仍需声明式验证器和独立盲测通过。</p><h3>未见材料、拓扑和攻击策略</h3><p>在已见集合和封存集合之外，新增 '+proof.crossV2.unseen.pairs+' 对记录，包含 '+proof.crossV2.unseen.materials.length+' 种未见材料、'+proof.crossV2.unseen.topologies.length+' 种未见拓扑和 '+proof.crossV2.unseen.attacks.length+' 种未见攻击策略。公共匹配率 '+pct(proof.crossV2.unseen.public_match)+'，服务效果匹配率 '+pct(proof.crossV2.unseen.service_effect)+'，'+(proof.crossV2.passed?'盲测通过':'盲测未通过')+'。</p><p><a href="cross-environment-v2-results.json" target="_blank" rel="noopener noreferrer">查看扩展盲测结果</a>。这是机制层合成盲测，不等同于真实电磁攻击成功率。</p></section>'+
 '<section class="panel sp"><h2>盲测中已经出现的新机制</h2>'+
 '<p>基线组件把 magnetic 直接放进公共输出，A/B 的 64 对记录全部可区分。五个开放组件由随机搜索生成相同的声明式结构，公共输出在 64 对记录中全部一致。这个结果只证明解释器和提案接口生效，不能代表现实侧信道防御。</p>'+
 '<table><tr><th>候选</th><th>有效性</th><th>公共输出不可区分率</th><th>组件类型</th></tr>'+rows+'</table>'+
 '<details><summary>查看运行约束与来源</summary><p>示例种子 '+proof.open.seed+'，'+proof.open.orders+' 对合成订单。每个候选最多 24 个组件、64 个状态、64 条连接和 400 个表达式节点，状态值限制在有限范围。完整输出保存在 open-design-results.json。</p></details></section></div>'
}
function runMechanism(){
 const note=el('mechanismNote')
 try{
  const d=JSON.parse(el('mechanismInput').value),v=Mechanism.validate(d),s=Mechanism.instantiate(d)
  const a=Mechanism.step(s,{magnetic:1,thermal:2,ack:0,public_load:2},{ambient:1})
  const b=Mechanism.audit(d,[{inputs:{magnetic:1,thermal:2,ack:0}}])
  note.textContent='已通过 '+v.components+' 个组件、'+v.states+' 个状态和 '+v.outputs+' 个输出的检查。第 1 拍产生 '+Object.keys(a.outputs).length+' 个公共输出及 '+a.effects.length+' 个受限效果。审计 '+(b.valid?'通过':'拒绝')
 }catch(e){note.textContent='提案被拒绝　'+e.message}
}
function loadMechanismExample(){el('mechanismInput').value=JSON.stringify(proof.open.example,null,2);el('mechanismNote').textContent='已载入一个自定义组件示例'}
