"""Optional real openEMS bridge for the Archipelago physical federate.

The bridge builds a small 3-D microstrip fixture with material, topology and
attack parameters. It runs openEMS when the native Python bindings are present,
then stores S11/S21 and a calibration factor that the HELICS adapter can consume.
No reduced-model result is labeled as an openEMS result.
"""
from __future__ import annotations
from pathlib import Path
import json, math, os, tempfile, traceback
import numpy as np
HERE=Path(__file__).resolve().parent
MATERIALS={
    'fr4':(4.2,0.02), 'ceramic':(9.8,0.001), 'polyimide':(3.4,0.008),
    'graphene_composite':(12.0,0.08), 'copper':(1.0,5.8e7), 'aluminum':(1.0,3.5e7),
}
TOPOLOGIES={'microstrip':1.0,'serpentine':1.35,'split_ground':1.18,'coax':0.92}
ATTACKS={'near_field_probe':1.0,'thermal_gradient':0.85,'laser_thermal':1.25,'adaptive_multichannel':1.4}

def _import_solver():
    try:
        from CSXCAD import ContinuousStructure
        from openEMS import openEMS
        return ContinuousStructure, openEMS, None
    except Exception as exc:
        return None, None, f'{type(exc).__name__}: {exc}'

def run_case(material='fr4', topology='microstrip', attack='near_field_probe', sim_path=None, nr_ts=12000):
    ContinuousStructure, openEMS, error=_import_solver()
    if error:
        out={'engine':'openEMS','available':False,'passed':False,'error':error,'material':material,'topology':topology,'attack':attack}
        (HERE/'openems-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
        return out
    eps,sigma=MATERIALS.get(material,MATERIALS['fr4'])
    topology_factor=TOPOLOGIES.get(topology,1.0); attack_factor=ATTACKS.get(attack,1.0)
    sim_path=Path(sim_path or tempfile.mkdtemp(prefix='archipelago-openems-'))
    sim_path.mkdir(parents=True,exist_ok=True)
    try:
        csx=ContinuousStructure()
        mesh=csx.GetGrid(); mesh.SetDeltaUnit(1e-3)
        mesh.SetLines('x',np.arange(-45,46,1.0)); mesh.SetLines('y',np.arange(-12,13,1.0)); mesh.SetLines('z',np.arange(-2,4,0.5))
        substrate=csx.AddMaterial(f'material_{material}',epsilon=eps,kappa=sigma)
        substrate.AddBox([-40,-10,0],[40,10,1.6])
        metal=csx.AddMetal('copper_trace')
        width=2.0*topology_factor
        metal.AddBox([-35,-width/2,1.6],[35,width/2,1.7])
        ground=csx.AddMetal('ground_plane')
        if topology=='split_ground':
            ground.AddBox([-40,-10,-0.1],[-1,-width,-0.0]); ground.AddBox([1,-width,-0.1],[40,10,0.0])
        else:
            ground.AddBox([-40,-10,-0.1],[40,10,0.0])
        fdtd=openEMS(NrTS=int(nr_ts),EndCriteria=1e-4)
        fdtd.SetCSX(csx); fdtd.SetBoundaryCond(['PML_8']*6); fdtd.SetGaussExcite(1.5e9,1.5e9)
        p1=fdtd.AddLumpedPort(1,50,[-35,-width/2,0],[-35,width/2,1.7],'z',1.0*attack_factor,priority=10)
        p2=fdtd.AddLumpedPort(2,50,[35,-width/2,0],[35,width/2,1.7],'z',0.0,priority=10)
        fdtd.Run(str(sim_path),cleanup=True)
        freq=np.linspace(0.8e9,2.2e9,9)
        p1.CalcPort(str(sim_path),freq); p2.CalcPort(str(sim_path),freq)
        s11=np.asarray(p1.uf_ref/p1.uf_inc); s21=np.asarray(p2.uf_ref/p1.uf_inc)
        finite=bool(np.isfinite(s11).all() and np.isfinite(s21).all())
        gain=float(np.clip(np.mean(np.abs(s21)),1e-6,1.0)) if finite else 0.0
        out={'engine':'openEMS','available':True,'passed':finite,'version':'runtime','material':material,'topology':topology,'attack':attack,'grid':{'dx_mm':1.0,'dy_mm':1.0,'dz_mm':0.5},'freq_hz':freq.tolist(),'s11_abs':np.abs(s11).tolist(),'s21_abs':np.abs(s21).tolist(),'calibration_factor':gain,'sim_path':str(sim_path)}
    except Exception as exc:
        out={'engine':'openEMS','available':True,'passed':False,'material':material,'topology':topology,'attack':attack,'error':f'{type(exc).__name__}: {exc}','traceback':traceback.format_exc(limit=4)}
    (HERE/'openems-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
    return out

class OpenEMSAdapter:
    def __init__(self,path=HERE/'openems-results.json'):
        self.path=Path(path); self.data={}
        if self.path.exists():
            try:self.data=json.loads(self.path.read_text())
            except Exception:self.data={}
        self.available=bool(self.data.get('available') and self.data.get('passed'))
    def factor(self, force=0.0, velocity=0.0, power=0.0):
        if not self.available:return 1.0
        base=float(self.data.get('calibration_factor',1.0))
        return float(np.clip(base*(1+0.02*abs(float(force))+0.01*abs(float(velocity))),0.05,1.5))

if __name__=='__main__':
    print(json.dumps(run_case(material=os.getenv('OPENEMS_MATERIAL','fr4'),topology=os.getenv('OPENEMS_TOPOLOGY','microstrip'),attack=os.getenv('OPENEMS_ATTACK','near_field_probe')),ensure_ascii=False))
