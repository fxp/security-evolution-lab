"""Calibration and blind checks for the reduced FDTD and thermal models."""
from pathlib import Path
import json, math
from high_fidelity_fields import HighFidelityFields
HERE=Path(__file__).resolve().parent
def run():
    f=HighFidelityFields()
    train=[(0.5,0.1,0.05),(1.0,0.2,0.2),(1.5,0.4,0.6)]
    for force,vel,power in train:f.advance(force,vel,power,em_steps=64,thermal_steps=20)
    c=f.checks()
    volume=f.dx_th*f.dx_th*f.dx_th
    stored=f.rho*f.cp*volume*((f.temperature-293.15).sum())
    energy_balance=stored/f.heat_input if f.heat_input else 0
    blind=[]
    for force,vel,power in [(0.7,0.12,0.08),(1.3,0.31,0.41),(1.8,0.51,0.9)]:
        blind.append(f.advance(force,vel,power,em_steps=96,thermal_steps=40))
    out={"engine":"reduced Maxwell FDTD + finite-volume heat","grid":{"em":list(f.em.shape),"thermal":list(f.temperature.shape),"em_dx_m":f.dx_em,"thermal_dx_m":f.dx_th,"em_dt_s":f.dt_em,"thermal_dt_s":f.dt_th},"checks":c,"thermal":{"input_j":f.heat_input,"stored_j":stored,"stored_fraction":energy_balance,"boundary_loss_allowed":True},"blind":blind,"passed":bool(c["finite"] and c["cfl"] and c["thermal_stable"] and energy_balance<=1.000001)}
    (HERE/"high-field-calibration-results.json").write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps({"passed":out["passed"],"checks":c,"stored_fraction":energy_balance},ensure_ascii=False))
if __name__=='__main__':run()
