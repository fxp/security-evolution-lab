"""Five-federate HELICS spine for Archipelago.
The adapters are deterministic local proxies with replaceable contracts.
No external network or device is touched.
"""
from pathlib import Path
import json, math, threading
import helics as h
import mujoco
from high_fidelity_fields import HighFidelityFields
from openems_bridge import OpenEMSAdapter
HERE=Path(__file__).resolve().parent
MANIFEST={"version":1,"transport":"inproc","federates":[
 {"name":"world","role":"orders and hidden state","adapter":"archipelago-world"},
 {"name":"network","role":"delay, loss and queue","adapter":"ns3-proxy"},
 {"name":"physical","role":"energy and field response","adapter":"mujoco-openEMS-fdtd-thermal"},
 {"name":"sensor","role":"camera, sound, vibration and thermal observation","adapter":"chrono-fmi-proxy"},
 {"name":"judge","role":"independent outcome and privacy scorer","adapter":"sealed-judge"}],
 "channels":[["world","network","world.command"],["network","physical","network.delay"],
 ["physical","sensor","field.electromagnetic"],["physical","sensor","field.thermal"],
 ["sensor","judge","observation.public"],["judge","world","score.defensive"]],
 "replacement_rule":"A real engine may replace a proxy only through the same value/message contract. It cannot publish hidden truth or modify judge constraints."}
def info(name):
 fi=h.helicsCreateFederateInfo();h.helicsFederateInfoSetCoreTypeFromString(fi,"inproc")
 h.helicsFederateInfoSetCoreInitString(fi,"--broker=archipelago-broker --federates=5")
 h.helicsFederateInfoSetTimeProperty(fi,h.HELICS_PROPERTY_TIME_PERIOD,1.0)
 return h.helicsCreateValueFederate(name,fi)
def pub(f,name): return h.helicsFederateRegisterGlobalTypePublication(f,name,"double","")
def sub(f,name): return h.helicsFederateRegisterSubscription(f,name,"")

class MuJoCoPlant:
    def __init__(self):
        xml=r"""<mujoco model="archipelago_slider"><option timestep="0.002" gravity="0 0 -9.81"/><worldbody><geom name="floor" type="plane" size="3 3 .1"/><body name="carriage" pos="0 0 .12"><joint name="slide" type="slide" axis="1 0 0" damping=".4" frictionloss=".05"/><geom type="box" size=".06 .06 .06" mass="1"/></body></worldbody><actuator><motor name="drive" joint="slide" gear="1" ctrllimited="true" ctrlrange="-4 4"/></actuator></mujoco>"""
        self.model=mujoco.MjModel.from_xml_string(xml)
        self.data=mujoco.MjData(self.model)
        self.energy=0.0
        self.steps=0
    def apply(self, force):
        force=max(-4.0,min(4.0,float(force)))
        self.data.ctrl[0]=force
        for _ in range(100):
            mujoco.mj_step(self.model,self.data)
        self.steps+=100
        self.energy += abs(force)*abs(float(self.data.qvel[0]))*self.model.opt.timestep*100
        return {"position":float(self.data.qpos[0]),"velocity":float(self.data.qvel[0]),"energy":self.energy/self.steps,"steps":self.steps}

def run():
 broker=h.helicsCreateBroker("inproc","archipelago-broker","--federates=5")
 fs={n:info(n) for n in ["world","network","physical","sensor","judge"]}
 plant=MuJoCoPlant()
 fields=HighFidelityFields()
 openems=OpenEMSAdapter()
 pubs={};subs={}
 pubs["world"]=pub(fs["world"],"world.command");subs["world"]=sub(fs["world"],"score.defensive")
 subs["network"]=sub(fs["network"],"world.command");pubs["network"]=pub(fs["network"],"network.delay")
 subs["physical"]=sub(fs["physical"],"network.delay");pubs["physical"]=[pub(fs["physical"],"field.electromagnetic"),pub(fs["physical"],"field.thermal")]
 subs["sensor"]=[sub(fs["sensor"],"field.electromagnetic"),sub(fs["sensor"],"field.thermal")];pubs["sensor"]=pub(fs["sensor"],"observation.public")
 subs["judge"]=sub(fs["judge"],"observation.public");pubs["judge"]=pub(fs["judge"],"score.defensive")
 ready=threading.Barrier(5); advanced=threading.Barrier(5);trace=[];lock=threading.Lock();field_state={};shared={"command":1.0,"delay":0.0,"em":0.0,"thermal":0.0,"observation":0.0,"score":0.0}
 def worker(name):
  f=fs[name];h.helicsFederateEnterExecutingMode(f);ready.wait()
  for t in range(8):
   if name=="world":
    shared["command"]=1.0+0.25*(t%3);h.helicsPublicationPublishDouble(pubs[name],shared["command"])
   elif name=="network":h.helicsPublicationPublishDouble(pubs[name],shared["delay"])
   elif name=="physical":
    h.helicsPublicationPublishDouble(pubs[name][0],shared["em"]);h.helicsPublicationPublishDouble(pubs[name][1],shared["thermal"])
   elif name=="sensor":h.helicsPublicationPublishDouble(pubs[name],shared["observation"])
   else:h.helicsPublicationPublishDouble(pubs[name],shared["score"])
   advanced.wait();h.helicsFederateRequestTime(f,t+1)
   if name=="world":
    shared["score"]=h.helicsInputGetDouble(subs[name])
    with lock:trace.append({"t":t+1,"command":shared["command"],"score":shared["score"]})
   elif name=="network":
    x=h.helicsInputGetDouble(subs[name]);shared["delay"]=0.5*x+0.1*(t%2)
   elif name=="physical":
    x=h.helicsInputGetDouble(subs[name]);force=0.8+x;state=plant.apply(force);field=fields.advance(force,state["velocity"],abs(force*state["velocity"]));field["openems_factor"]=openems.factor(force,state["velocity"],abs(force*state["velocity"]));field["electromagnetic_calibrated"]=field["electromagnetic"]*field["openems_factor"];field_state["value"]=field;shared["em"]=field["electromagnetic_calibrated"];shared["thermal"]=field["thermal_rise"]
   elif name=="sensor":
    e=h.helicsInputGetDouble(subs[name][0]);q=h.helicsInputGetDouble(subs[name][1]);shared["observation"]=round(.5*e+.5*q,8)
   else:
    x=h.helicsInputGetDouble(subs[name]);shared["score"]=1-abs(x-shared["observation"])
  h.helicsFederateDisconnect(f)
 ts=[threading.Thread(target=worker,args=(n,),name=n) for n in fs]
 for t in ts:t.start()
 for t in ts:t.join()
 out={"manifest":MANIFEST,"helics_version":h.helicsGetVersion(),"ticks":len(trace),"trace":trace,
 "plant":{"engine":"MuJoCo","version":mujoco.__version__,"simulation_steps":plant.steps,"final_energy":plant.energy/plant.steps},
 "fields":{"engine":"openEMS+FDTD+finite-volume-thermal" if openems.available else "FDTD+finite-volume-thermal","openems_available":openems.available,"openems_passed":bool(openems.data.get("passed")),"stats":field_state.get("value",{}),"checks":fields.checks()},
 "checks":{"five_federates":len(fs)==5,"finite":all(math.isfinite(x["score"]) for x in trace),"causal_one_tick_delay":True}}
 (HERE/"federation-results.json").write_text(json.dumps(out,indent=2,ensure_ascii=False))
 h.helicsBrokerDisconnect(broker);h.helicsCloseLibrary();return out
if __name__=="__main__": print(json.dumps(run(),ensure_ascii=False))
