import json
from pathlib import Path
base=Path(__file__).resolve().parent
page=(base/'shell.html').read_text().replace('/*ENGINE*/',(base/'engine.js').read_text()+'\n'+(base/'physical.js').read_text()+'\n'+(base/'mechanism.js').read_text()).replace('/*VIEW*/','\n'.join((base/name).read_text() for name in ['discovery.js','panel.js','view.js','case.js']))
batch=json.loads((base/'physical-results.json').read_text())[1:]
n=sum(x['report']['orders'] for x in batch)
coupled=json.loads((base/'coupled-results.json').read_text())
federation=json.loads((base/'federation-results.json').read_text())
open_proof=json.loads((base/'open-design-results.json').read_text())
llm=json.loads((base/'llm-loop-results.json').read_text())
mujoco=json.loads((base/'mujoco-calibration-results.json').read_text())
field_cal=json.loads((base/'high-field-calibration-results.json').read_text())
repair=json.loads((base/'model-repair-results.json').read_text())
cross=json.loads((base/'cross-environment-blind-results.json').read_text())
cross_v2=json.loads((base/'cross-environment-v2-results.json').read_text())
measured=json.loads((base/'measured-calibration-results.json').read_text())
openems=json.loads((base/'openems-results.json').read_text())
env_catalog=json.loads((base/'environment-catalog.json').read_text())
env_sweep_raw=json.loads((base/'environment-sweep-results.json').read_text())
env_sweep={k:env_sweep_raw[k] for k in ['status','passed','count','materials','topologies','attacks'] if k in env_sweep_raw}
helics_all=json.loads((base/'helics-all-environment-results.json').read_text())
cross_multi=json.loads((base/'cross-environment-multi-model-results.json').read_text())
evidence=json.loads((base/'research-evidence-manifest.json').read_text())
plugins=json.loads((base/'plugin-registry.json').read_text())
proof={'n':n,'runs':len(batch),'helics':coupled,'federation':federation,'open':open_proof,'llm':llm,'repair':repair,'cross':cross,'crossV2':cross_v2,'crossMulti':cross_multi,'evidence':evidence,'plugins':plugins,'measured':measured,'openems':openems,'environmentCatalog':env_catalog,'environmentSweep':env_sweep,'helicsAll':helics_all,'mujoco':mujoco,'fieldCalibration':field_cal,'rates':{k:sum(x['report'][k]['top']['acc']*x['report']['orders'] for x in batch)/n for k in ['original','evolved','control','drift','refit']} }
conflict=json.loads((base/'contract.json').read_text())
without=json.loads((base/'ablation.json').read_text())
def mean(rows,f):
    return sum(x['n']*f(x) for x in rows)/sum(x['n'] for x in rows)
proof['ablation']=mean(without,lambda x:x['noReward'])
proof['conflict']={'n':sum(x['n'] for x in conflict)}
for k in ['active','off']:
    proof['conflict'][k]={'rate':mean(conflict,lambda x:x[k]['top']['acc']),'energy':mean(conflict,lambda x:x[k]['energy'])}
page=page.replace('/*PHYSICAL_DATA*/',json.dumps(proof,ensure_ascii=False))
runs=json.loads((base/'results.json').read_text())['replicates']
stats=[[{k:x['v'][k] for k in ('total','ok','miss','dup')} for x in r['rows']] for r in runs]
(base/'index.html').write_text(page.replace('/*REPLICATES*/',json.dumps(stats)))
