let example=null
function evidence(){
 const runs=/*REPLICATES*/
 const nums=i=>runs.reduce((s,r)=>{for(let k in s)s[k]+=r[i][k];return s},{ok:0,miss:0,dup:0,total:0})
 const total=nums(0).total
 return `<h3 class="sp">换十组初始条件再跑一次</h3><p>每条路线都面对同一批 ${total.toLocaleString()} 单，共 160 个合成世界。开放记录的分支在 ${runs.filter(r=>r[2].ok>r[1].ok).length} / 10 组中比只加情境的分支正确交付更多。两者相差 ${nums(2).ok-nums(1).ok} 单。</p><table><tr><th>第 62 代</th><th>正确率</th><th>多发</th><th>漏发</th></tr>${['原世界继续','加入联合失效','再开放发送记录'].map((n,i)=>{let v=nums(i);return '<tr><td>'+n+'</td><td>'+pct(v.ok/total)+'</td><td>'+v.dup+'</td><td>'+v.miss+'</td></tr>'}).join('')}</table><p class="copy">这张表来自已完成的批量复算，训练种子 4101 至 4110，测试种子依次加 6000000。第 32 代均提交同一模型提案，由各自种群决定是否采用。每组分支共享起点，抽样订单按单数合并。结果仅适用于这些规则。</p>`
}
function lesson(){
 if(!example)example=Discovery.reproduce()
 const {s,trials,duplicates,blind:n}=example
 const frozen=trials[2],extended=trials[5]
 const removed=Lab.grade(extended.g.slice(0,11),Lab.check(s,913751).ws,5)
 const initial=Lab.check(s,500170233).v
 return `<div class="panel"><div class="row"><small>可复现实验 01　/　独立副本 · 不改当前进度</small><button onclick="file('paired-913751',{trials:example.trials,removed:Lab.grade(example.trials[5].g.slice(0,11),Lab.check(example.s,913751).ws,5)})">导出对照结果</button></div>
 <h2 class="sp">只多知道一件事，能否改变交付结果？</h2>
 <p>我在第 32 代提交了双中继、称重、统一外观的方案，规定现场状态未知时向邻站补给。固定五世界中，正确交付从 ${trials[1].fixed.ok} 单升到 ${frozen.fixed.ok} 单，均无重复。第一次迁移测试却出现 ${initial.dup} / ${initial.total} 单重复。</p>
 <div class="two sp"><div class="box"><b>世界 A · 从未发出</b><p>本站没有通道或配额。既无回执也无现场读数。邻站可以补给。</p></div><div class="box warn"><b>世界 B · 发出后失去联系</b><p>本站已完成交付。回执和现场读数同时消失。此时转交邻站会让同一人领取两份。</p></div></div>
 <p class="sp">旧决策表把两种情况合成「未知」。我们在模拟器中添加一位可选记录，表明本站是否确定没有派单。种群可以花 1 点为这条记录设计单独的处理方式。模拟器假定该记录完全可靠。</p>
 <h3 class="sp">同一组 ${frozen.shift.total} 单，逐项比较</h3>
 <table><tr><th>方案</th><th>正确率</th><th>多发</th><th>漏发</th></tr>${trials.map(t=>'<tr><td>'+t.label+'</td><td>'+pct(t.shift.ok/t.shift.total)+'</td><td class="'+(t.shift.dup?'red':'teal')+'">'+t.shift.dup+'</td><td>'+t.shift.miss+'</td></tr>').join('')}</table>
 <div class="box"><b>改变了哪一个决定</b><p>第 32 代的 ${duplicates} 笔多发中，有 ${n} 笔落在读数同时缺失且邻站补给的情境。最后一行的新设计在确定没有派单时才启用邻站。保留其他参数、撤掉这位记录，漏发从 ${extended.shift.miss} 单变为 ${removed.miss} 单，多发为 ${removed.dup} 单。</p></div>
 <p class="copy">世界种子 2718，预算 9，暴露上限 5%。首次迁移种子 500170233。后三行从第 32 代分叉，各运行 30 代。第一支延续原规则，第二支追加联合失效，第三支同时开放发送记录。表格统一使用另一测试种子 913751 的 16 个合成世界。三支的选拔压力和随机搜索轨迹不同，单次结果有偶然性。末尾的撤除对照固定其余决策，未重新训练。扩展由设计者提出，程序负责筛选。</p>
 ${evidence()}
 </div>`
}
function expand(kind){
 stop()
 if(!blind||blind.gen!==S.gen)return
 if(kind===2)S.innovation=S.gen+1
 S.revision=S.revision||S.gen+1
 advance()
}
