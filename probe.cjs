const fs=require('node:fs'),vm=require('node:vm')
const {Lab,Physical}=vm.runInThisContext('(()=>{'+['engine','physical'].map(x=>fs.readFileSync(__dirname+'/'+x+'.js','utf8')).join('\n')+';return {Lab,Physical}})()')
module.exports={Lab,Physical}
if(require.main===module){
const s=Lab.init(2718,9,5);s.phys=Physical.init(2718)
for(let i=0;i<30;i++){Lab.evolve(s);if(i<8||i===29)console.log(s.gen,s.phys.current.h.join(''),s.phys.current.top,s.last.ok,s.champ.join(''))}
console.log(Physical.audit(s,Lab.check(s,7402718).ws))
}
