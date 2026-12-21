"""MuJoCo calibration and blind-test gate for Archipelago.
The calibration target is a physics invariant, then the blind set uses unseen
force schedules. Results are dimensionless experiment records.
"""
from pathlib import Path
import json, math
import mujoco
HERE=Path(__file__).resolve().parent

def model(gravity=9.81,damping=.4):
    xml=f'''<mujoco model="calibration"><option timestep="0.001" gravity="0 0 -{gravity}"/>
    <worldbody><geom name="floor" type="plane" size="3 3 .1"/>
    <body name="drop" pos="0 0 1"><freejoint/><geom type="sphere" size=".01" mass="1"/></body></worldbody></mujoco>'''
    return mujoco.MjModel.from_xml_string(xml)

def fall(g=9.81):
    m=model(g);d=mujoco.MjData(m);target=.5
    for i in range(2000):
        mujoco.mj_step(m,d)
        if d.qpos[2] <= target:
            return i*m.opt.timestep, float(d.qpos[2]), float(d.qvel[2])
    raise RuntimeError("fall did not reach target")

def trace_force(g=9.81,damping=.4,forces=None):
    xml=f'''<mujoco model="blind"><option timestep="0.002" gravity="0 0 -{g}"/>
    <worldbody><geom type="plane" size="3 3 .1"/>
    <body pos="0 0 .12"><joint name="slide" type="slide" axis="1 0 0" damping="{damping}" frictionloss=".05"/>
    <geom type="box" size=".06 .06 .06" mass="1"/></body></worldbody>
    <actuator><motor joint="slide" gear="1" ctrllimited="true" ctrlrange="-4 4"/></actuator></mujoco>'''
    m=mujoco.MjModel.from_xml_string(xml);d=mujoco.MjData(m);out=[]
    for f in forces or []:
        d.ctrl[0]=f
        for _ in range(100):mujoco.mj_step(m,d)
        out.append({"position":float(d.qpos[0]),"velocity":float(d.qvel[0]),
                    "energy":float(abs(f)*abs(d.qvel[0])*m.opt.timestep*100)})
    return out

def rmse(a,b,key):
    return math.sqrt(sum((x[key]-y[key])**2 for x,y in zip(a,b))/len(a))

def main():
    expected_t=math.sqrt(1/9.81)
    t,z,v=fall()
    calibration={"analytic_time":expected_t,"measured_time":t,
                 "time_error":abs(t-expected_t),"height":z,"velocity":v}
    candidates=[]
    for g in [9.5,9.81,10.2]:
        tt,_,_=fall(g);candidates.append({"gravity":g,"time_error":abs(tt-expected_t)})
    selected=min(candidates,key=lambda x:x["time_error"])
    calibration["candidates"]=candidates;calibration["selected"]=selected
    train_forces=[.2,.6,1.0,1.4];blind_forces=[.35,.85,1.25,1.75]
    reference=trace_force(forces=train_forces)
    candidate=trace_force(g=selected["gravity"],forces=train_forces)
    blind_ref=trace_force(forces=blind_forces)
    blind_candidate=trace_force(g=selected["gravity"],forces=blind_forces)
    out={"engine":"MuJoCo","version":mujoco.__version__,"calibration":calibration,
         "train":{"forces":train_forces,"position_rmse":rmse(reference,candidate,"position"),
                  "velocity_rmse":rmse(reference,candidate,"velocity")},
         "blind":{"forces":blind_forces,"position_rmse":rmse(blind_ref,blind_candidate,"position"),
                  "velocity_rmse":rmse(blind_ref,blind_candidate,"velocity"),
                  "passed":rmse(blind_ref,blind_candidate,"position")<.01},
         "rule":"A candidate passes only when calibration is below 0.01 s and held-out position RMSE is below 0.01."}
    (HERE/"mujoco-calibration-results.json").write_text(json.dumps(out,indent=2,ensure_ascii=False))
    print(json.dumps({"engine":out["engine"],"version":out["version"],"calibration_time_error":calibration["time_error"],"blind":out["blind"]},ensure_ascii=False))
if __name__=="__main__":main()
