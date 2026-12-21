"""Smoke-run every material/topology/attack environment through MuJoCo and fields."""
from __future__ import annotations
from pathlib import Path
import json,math,itertools
from environment_catalog import MATERIALS,TOPOLOGIES,ATTACKS,THERMAL,NETWORK,SENSORS,make_config,env_id
from high_fidelity_fields import HighFidelityFields
try:
 import mujoco
except Exception as exc:
 mujoco=None; MUJOCO_ERROR=f'{type(exc).__name__}: {exc}'
HERE=Path(__file__).resolve().parent

def make_plant():
 xml='''<mujoco model="catalog"><option timestep="0.002" gravity="0 0 -9.81"/><worldbody><geom type="plane" size="3 3 .1"/><body pos="0 0 .12"><joint name="slide" type="slide" axis="1 0 0" damping=".4" frictionloss=".05"/><geom type="box" size=".06 .06 .06" mass="1"/></body></worldbody><actuator><motor joint="slide" gear="1" ctrllimited="true" ctrlrange="-4 4"/></actuator></mujoco>'''
 model=mujoco.MjModel.from_xml_string(xml); return model,mujoco.MjData(model)
def main():
 if mujoco is None:
  out={'passed':False,'status':'blocked_missing_mujoco','error':MUJOCO_ERROR}
 else:
  rows=[]; model,data=make_plant()
  for material,topology,attack in itertools.product(MATERIALS,TOPOLOGIES,ATTACKS):
   c=make_config(material,topology,attack,'ambient','clean','multimodal')
   force=min(4.0,0.8*c['topology_factor']*c['attack_factor'])
   data.qpos[:]=0;data.qvel[:]=0;data.ctrl[0]=force
   for _ in range(20):mujoco.mj_step(model,data)
   plant={'position':float(data.qpos[0]),'velocity':float(data.qvel[0])}
   fields=HighFidelityFields(); f=fields.advance(force,plant['velocity'],abs(force*plant['velocity']),em_steps=2,thermal_steps=2)
   rows.append({'id':env_id(material,topology,attack,'ambient','clean','multimodal'),'material':material,'topology':topology,'attack':attack,'plant':plant,'fields':f,'checks':fields.checks()})
  out={'status':'smoke_complete','passed':len(rows)==len(MATERIALS)*len(TOPOLOGIES)*len(ATTACKS) and all(r['checks']['finite'] and r['checks']['cfl'] and r['checks']['thermal_stable'] for r in rows),'count':len(rows),'materials':len(MATERIALS),'topologies':len(TOPOLOGIES),'attacks':len(ATTACKS),'rows':rows,'claim':'所有材料、拓扑和攻击组合都经过一拍级联烟测，完整求解仍需真实适配器和实测校准。'}
 (HERE/'environment-sweep-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps({k:out[k] for k in out if k!='rows'},ensure_ascii=False))
if __name__=='__main__':main()
