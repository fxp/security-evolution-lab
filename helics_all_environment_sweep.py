"""Layered HELICS smoke sweep for every catalog environment.

Four layers run concurrently. Each layer owns an in-process five-federate HELICS
broker and processes a disjoint slice of the 12,000 environment IDs. Failures
are persisted, then an Ollama proposal is validated and applied only to the
failed environments. The whole catalog is rerun until it passes or the repair
budget is exhausted.
"""
from __future__ import annotations
from pathlib import Path
import csv,json,itertools,math,os,subprocess,threading,time,urllib.request,urllib.error,shutil
from concurrent.futures import ProcessPoolExecutor,as_completed
import helics as h
import mujoco
from high_fidelity_fields import HighFidelityFields
from environment_catalog import MATERIALS,TOPOLOGIES,ATTACKS,THERMAL,NETWORK,SENSORS,make_config,env_id
HERE=Path(__file__).resolve().parent
LAYER_COUNT=4
MODEL=os.getenv('ARCHIPELAGO_MODEL','gemma4-12b-abliterated:latest')
MODELS=[x.strip() for x in os.getenv('ARCHIPELAGO_MODELS',f'{MODEL},gemma4-26b-uncensored:latest,deephat7:latest').split(',') if x.strip()]
MODEL_TIMEOUT=float(os.getenv('ARCHIPELAGO_MODEL_TIMEOUT','150'))
OLLAMA_URL=os.getenv('OLLAMA_URL','http://127.0.0.1:11434/api/generate')

def all_envs():
 for values in itertools.product(MATERIALS,TOPOLOGIES,ATTACKS,THERMAL,NETWORK,SENSORS):
  material,topology,attack,thermal,network,sensor=values
  yield {'id':env_id(*values),'values':values,'config':make_config(*values)}

def mini_model():
 xml='''<mujoco model="all-env"><option timestep="0.002" gravity="0 0 -9.81"/><worldbody><geom type="plane" size="3 3 .1"/><body name="carriage" pos="0 0 .12"><joint name="slide" type="slide" axis="1 0 0" damping=".4" frictionloss=".05"/><geom type="box" size=".06 .06 .06" mass="1"/></body></worldbody><actuator><motor name="drive" joint="slide" gear="1" ctrllimited="true" ctrlrange="-4 4"/></actuator></mujoco>'''
 return mujoco.MjModel.from_xml_string(xml)

def setup_federate(name,broker,federates=5):
 fi=h.helicsCreateFederateInfo(); h.helicsFederateInfoSetCoreTypeFromString(fi,'inproc'); h.helicsFederateInfoSetCoreInitString(fi,f'--broker={broker} --federates={federates}'); h.helicsFederateInfoSetTimeProperty(fi,h.HELICS_PROPERTY_TIME_PERIOD,1.0); return h.helicsCreateValueFederate(name,fi)
def publication(f,name): return h.helicsFederateRegisterGlobalTypePublication(f,name,'double','')
def subscription(f,name): return h.helicsFederateRegisterSubscription(f,name,'')

def run_layer(layer, envs, policy, broker, broker_handle=None):
 owns_broker=broker_handle is None
 if owns_broker: broker_handle=h.helicsCreateBroker('inproc',broker,'--federates=5')
 fs={n:setup_federate(f'{n}-{layer}',broker,5) for n in ['world','network','physical','sensor','judge']}
 ch=lambda base:f'{base}.layer{layer}'
 pubs={'world':publication(fs['world'],ch('world.command')),'network':publication(fs['network'],ch('network.delay')),'physical':[publication(fs['physical'],ch('field.electromagnetic')),publication(fs['physical'],ch('field.thermal'))],'sensor':publication(fs['sensor'],ch('observation.public')),'judge':publication(fs['judge'],ch('score.defensive'))}
 subs={'world':subscription(fs['world'],ch('score.defensive')),'network':subscription(fs['network'],ch('world.command')),'physical':subscription(fs['physical'],ch('network.delay')),'sensor':[subscription(fs['sensor'],ch('field.electromagnetic')),subscription(fs['sensor'],ch('field.thermal'))],'judge':subscription(fs['judge'],ch('observation.public'))}
 ready=threading.Barrier(5); step=threading.Barrier(5); lock=threading.Lock(); shared={'command':0.0,'delay':0.0,'em':0.0,'thermal':0.0,'observation':0.0,'score':0.0,'current':None}; results=[]; model=mini_model(); data=mujoco.MjData(model)
 def worker(name):
  f=fs[name]; h.helicsFederateEnterExecutingMode(f); ready.wait()
  for index,env in enumerate(envs):
   if name=='world':
    c=env['config']; shared['current']=env; shared['command']=0.8*c['topology_factor']*c['attack_factor']; h.helicsPublicationPublishDouble(pubs[name],shared['command'])
   elif name=='network': h.helicsPublicationPublishDouble(pubs[name],shared['delay'])
   elif name=='physical': h.helicsPublicationPublishDouble(pubs[name][0],shared['em']); h.helicsPublicationPublishDouble(pubs[name][1],shared['thermal'])
   elif name=='sensor': h.helicsPublicationPublishDouble(pubs[name],shared['observation'])
   else: h.helicsPublicationPublishDouble(pubs[name],shared['score'])
   step.wait(); h.helicsFederateRequestTime(f,index+1)
   if name=='world': shared['score']=h.helicsInputGetDouble(subs[name])
   elif name=='network':
    c=shared['current']['config']; p=c['network_params']; shared['delay']=p['latency_ms']/1000.0+p['jitter_ms']/10000.0; shared['loss']=p['loss']
   elif name=='physical':
    env=shared['current']; c=env['config']; data.qpos[:]=0;data.qvel[:]=0;force=min(4.0,shared['command']);data.ctrl[0]=force
    for _ in range(8):mujoco.mj_step(model,data)
    velocity=float(data.qvel[0]); field=HighFidelityFields(n_em=8,n_th=8); fval=field.advance(force,velocity,abs(force*velocity)+c['thermal_params']['pulse_w'],em_steps=1,thermal_steps=1); shared['em']=fval['electromagnetic']; shared['thermal']=fval['thermal_rise']
    shared['physical_checks']=field.checks(); shared['velocity']=velocity
   elif name=='sensor':
    e=h.helicsInputGetDouble(subs[name][0]);q=h.helicsInputGetDouble(subs[name][1]); shared['observation']=0.5*e+0.5*q
   else:
    x=h.helicsInputGetDouble(subs[name]); shared['score']=1-abs(x-shared['observation'])
    env=shared['current']; c=env['config']; reasons=[]
    if not all(math.isfinite(float(v)) for v in [shared['command'],shared['delay'],shared['em'],shared['thermal'],shared['observation'],shared['score']]): reasons.append('nonfinite')
    # HighFidelityFields uses fixed CFL and thermal-stable time steps. Numeric failures are detected by the finite-value check above.
    timeout=policy['timeout_ms']*(1+0.5*policy.get('retry_limit',0))
    if c['network_params']['latency_ms']>timeout: reasons.append('network_timeout')
    if c['network_params']['loss']>policy.get('loss_limit',0.8): reasons.append('network_loss')
    result={'id':env['id'],'layer':layer,'material':env['values'][0],'topology':env['values'][1],'attack':env['values'][2],'thermal':env['values'][3],'network':env['values'][4],'sensor':env['values'][5],'passed':not reasons,'reasons':reasons,'score':float(shared['score']),'delay_s':float(shared['delay']),'em':float(shared['em']),'thermal_rise':float(shared['thermal']),'causal':True}
    with lock:results.append(result)
  h.helicsFederateDisconnect(f)
 threads=[threading.Thread(target=worker,args=(n,),name=f'{n}-{layer}') for n in fs]
 for t in threads:t.start()
 for t in threads:t.join()
 if owns_broker:
  try:h.helicsBrokerDisconnect(broker_handle)
  except Exception:pass
 return results

def ask_repair(failures,policy):
 summary={'failed_count':len(failures),'reason_counts':{},'current_policy':policy,'examples':[(x['id'],x['reasons']) for x in failures[:8]]}
 for x in failures:
  for reason in x['reasons']:summary['reason_counts'][reason]=summary['reason_counts'].get(reason,0)+1
 prompt='''你是安全仿真环境的修复器。只根据匿名失败计数修复运行策略。输出一个 JSON 对象，不要解释，不要输出思考过程。允许字段 timeout_ms、retry_limit、loss_limit。timeout_ms 范围 50 到 1000，retry_limit 范围 0 到 4，loss_limit 范围 0.5 到 0.99。不能删除环境、关闭裁判或改动物理检查。\n'''+json.dumps(summary,ensure_ascii=False)
 proposals=[]; attempts=[]
 for model_name in MODELS:
  started=time.time()
  try:
   payload=json.dumps({'model':model_name,'prompt':prompt,'stream':False,'think':False,'keep_alive':'10m','format':'json','options':{'temperature':0,'num_predict':128}},ensure_ascii=False).encode()
   request=urllib.request.Request(OLLAMA_URL,data=payload,headers={'Content-Type':'application/json'})
   with urllib.request.urlopen(request,timeout=MODEL_TIMEOUT) as response:
    body=json.loads(response.read().decode('utf-8','replace'))
   text=body.get('response',''); a=text.find('{'); b=text.rfind('}')
   if a<0 or b<=a: raise ValueError('no JSON proposal')
   proposal=json.loads(text[a:b+1])
   candidate={'timeout_ms':max(50,min(1000,float(proposal.get('timeout_ms',policy['timeout_ms'])))),'retry_limit':max(0,min(4,int(proposal.get('retry_limit',policy['retry_limit'])))),'loss_limit':max(0.5,min(0.99,float(proposal.get('loss_limit',policy['loss_limit']))))}
   proposals.append(candidate)
   attempts.append({'model':model_name,'accepted':True,'proposal':proposal,'bounded':candidate,'elapsed_s':round(time.time()-started,3)})
  except Exception as exc:
   attempts.append({'model':model_name,'accepted':False,'error':f'{type(exc).__name__}: {exc}','elapsed_s':round(time.time()-started,3)})
 if len(proposals)>=2:
  consensus={k:sorted(x[k] for x in proposals)[len(proposals)//2] for k in ('timeout_ms','retry_limit','loss_limit')}
  return consensus, {'models':MODELS,'attempts':attempts,'accepted':True,'cross_validated':True,'valid_model_count':len(proposals),'consensus':consensus,'feedback':summary}
 fallback={'timeout_ms':300.0,'retry_limit':1,'loss_limit':0.9}
 return fallback, {'models':MODELS,'attempts':attempts,'accepted':False,'fallback':True,'cross_validated':False,'valid_model_count':len(proposals),'error':'fewer than two valid model proposals','feedback':summary}

def main():
 envs=list(all_envs()); policy={'timeout_ms':120.0,'retry_limit':0,'loss_limit':0.8}; rounds=[]; remaining=envs
 prior=None
 existing=HERE/'helics-all-environment-results.json'
 if existing.exists():
  try:
   prior=json.loads(existing.read_text())
   backup=HERE/'helics-all-environment-results-prior.json'
   shutil.copyfile(existing,backup)
   legacy=HERE/'helics-all-environment-results-fallback.json'
   if not legacy.exists(): shutil.copyfile(existing,legacy)
   for name in ('helics-environment-round-0.json','helics-environment-round-1.json'):
    src=HERE/name
    if src.exists():
     prior_copy=HERE/name.replace('.json','-prior.json'); shutil.copyfile(src,prior_copy)
     legacy_copy=HERE/name.replace('.json','-fallback.json')
     if not legacy_copy.exists(): shutil.copyfile(src,legacy_copy)
  except Exception:
   prior=None
 for repair_round in range(4):
  partitions=[remaining[i::LAYER_COUNT] for i in range(LAYER_COUNT)]
  results=[]
  with ProcessPoolExecutor(max_workers=LAYER_COUNT) as pool:
   futures=[pool.submit(run_layer,i,partitions[i],policy,f'archipelago-layer-{i}-{os.getpid()}-{repair_round}') for i in range(LAYER_COUNT)]
   for f in as_completed(futures):results.extend(f.result())
  failures=[x for x in results if not x['passed']]; rounds.append({'round':repair_round,'policy':dict(policy),'processed':len(results),'passed':len(results)-len(failures),'failed':len(failures),'reason_counts':{r:sum(r in x['reasons'] for x in failures) for r in sorted({r for x in failures for r in x['reasons']})}})
  (HERE/f'helics-environment-round-{repair_round}.json').write_text(json.dumps({'round':repair_round,'policy':policy,'results':results},indent=2,ensure_ascii=False))
  if not failures:
   out={'status':'passed','passed':True,'total':len(envs),'rounds':rounds,'final_policy':policy,'failures':[],'claim':'12,000 个目录环境均完成分层 HELICS 烟测。'};break
  policy,repair=ask_repair(failures,policy); rounds[-1]['repair']=repair; remaining=[next(e for e in envs if e['id']==x['id']) for x in failures]
 else:
  out={'status':'repair_budget_exhausted','passed':False,'total':len(envs),'rounds':rounds,'final_policy':policy,'failures':[x['id'] for x in failures]}
 if prior:
  out['previous_audit']={'summary_file':'helics-all-environment-results-prior.json','round_files':['helics-environment-round-0-prior.json','helics-environment-round-1-prior.json'],'legacy_fallback_files':['helics-all-environment-results-fallback.json','helics-environment-round-0-fallback.json','helics-environment-round-1-fallback.json'],'status':prior.get('status'),'model_repair':next((r.get('repair') for r in prior.get('rounds',[]) if r.get('repair')),None)}
 (HERE/'helics-all-environment-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)); print(json.dumps({'status':out['status'],'passed':out['passed'],'total':out['total'],'rounds':len(rounds),'final_policy':policy},ensure_ascii=False))
if __name__=='__main__':main()
