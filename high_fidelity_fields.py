"""Higher-fidelity field coupling for Archipelago.
Electromagnetics uses a 2-D scalar FDTD wave equation for Ez with physical
constants and a CFL-limited time step. Thermal uses an explicit finite-volume
heat equation with steel material properties. Both are unitful internal
simulations and receive source terms from MuJoCo. They are still a reduced
model and require instrument calibration before real-device claims.
"""
from __future__ import annotations
import math
import numpy as np

class HighFidelityFields:
    def __init__(self,n_em=64,n_th=32):
        self.c=299_792_458.0
        self.eps0=8.854_187_8128e-12
        self.mu0=1/(self.eps0*self.c*self.c)
        self.dx_em=0.01
        self.dt_em=0.95*self.dx_em/(self.c*math.sqrt(2))
        self.em=np.zeros((n_em,n_em),dtype=np.float64)
        self.em_prev=np.zeros_like(self.em)
        self.n_em_steps=0
        self.sensor=(n_em//2,min(n_em//2+10,n_em-2))
        self.dx_th=0.002
        self.rho=7850.0
        self.cp=490.0
        self.k=16.2
        self.alpha=self.k/(self.rho*self.cp)
        self.dt_th=0.05*self.dx_th*self.dx_th/self.alpha
        self.temperature=np.full((n_th,n_th),293.15,dtype=np.float64)
        self.n_th_steps=0
        self.heat_input=0.0
        self.last_em=0.0
        self.last_rise=0.0
    def _em_step(self,source):
        e=self.em
        lap=e[1:-1,2:]+e[1:-1,:-2]+e[2:,1:-1]+e[:-2,1:-1]-4*e[1:-1,1:-1]
        nxt=np.zeros_like(e)
        nxt[1:-1,1:-1]=2*e[1:-1,1:-1]-self.em_prev[1:-1,1:-1]+(self.c*self.dt_em/self.dx_em)**2*lap
        phase=2*math.pi*1.0e9*(self.n_em_steps*self.dt_em)
        nxt[e.shape[0]//2,e.shape[1]//2]+=float(source)*math.sin(phase)
        self.em_prev,self.em=e,nxt
        self.n_em_steps+=1
    def _thermal_step(self,power):
        t=self.temperature
        lap=t[1:-1,2:]+t[1:-1,:-2]+t[2:,1:-1]+t[:-2,1:-1]-4*t[1:-1,1:-1]
        nxt=t.copy()
        nxt[1:-1,1:-1]+=self.alpha*self.dt_th/(self.dx_th*self.dx_th)*lap
        # Power is W deposited into one cell. This term has units K per step.
        cell_volume=self.dx_th**2*self.dx_th
        dT=max(0.0,float(power))*self.dt_th/(self.rho*self.cp*cell_volume)
        nxt[t.shape[0]//2,t.shape[1]//2]+=dT
        # Dirichlet ambient boundary
        nxt[0,:]=293.15;nxt[-1,:]=293.15;nxt[:,0]=293.15;nxt[:,-1]=293.15
        self.temperature=nxt
        self.heat_input+=max(0.0,float(power))*self.dt_th
        self.n_th_steps+=1
    def advance(self,force,velocity,power,em_steps=96,thermal_steps=40):
        current=max(-4.0,min(4.0,float(force)))
        speed=float(velocity)
        watts=max(0.0,float(power))
        source=0.02*current+0.003*speed
        for _ in range(em_steps):self._em_step(source)
        for _ in range(thermal_steps):self._thermal_step(watts)
        self.last_em=float(abs(self.em[self.sensor]))
        self.last_rise=float(self.temperature.max()-293.15)
        return {"electromagnetic":self.last_em,"thermal_rise":self.last_rise,
                "em_energy":float(np.sum(self.em*self.em)*self.dx_em*self.dx_em),
                "heat_input":self.heat_input,"steps_em":self.n_em_steps,
                "steps_thermal":self.n_th_steps}
    def checks(self):
        return {"finite":bool(np.isfinite(self.em).all() and np.isfinite(self.temperature).all()),
                "cfl":float(self.c*self.dt_em/self.dx_em)<1/math.sqrt(2),
                "thermal_stable":float(self.alpha*self.dt_th/(self.dx_th*self.dx_th))<=.25,
                "heat_nonnegative":self.heat_input>=0,
                "temperature_max":float(self.temperature.max()),
                "temperature_min":float(self.temperature.min())}
