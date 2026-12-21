"""Offline HELICS proof. Only read this lab's unitless test case."""
from pathlib import Path
import json, math
import helics as h
here=Path(__file__).resolve().parent
src=json.loads((here/'island-input.json').read_text())
broker=h.helicsCreateBroker('inproc','islebroker','--federates=2')
def cohort(name):
    fi=h.helicsCreateFederateInfo()
    h.helicsFederateInfoSetCoreTypeFromString(fi,'inproc')
    h.helicsFederateInfoSetCoreInitString(fi,'--broker=islebroker --federates=1')
    h.helicsFederateInfoSetTimeProperty(fi,h.HELICS_PROPERTY_TIME_PERIOD,1.)
    return h.helicsCreateValueFederate(name,fi)
logic=cohort('delivery')
plant=cohort('thermal')
def connect(a,b,name):
    pub=h.helicsFederateRegisterGlobalTypePublication(a,name,'double','')
    sub=h.helicsFederateRegisterSubscription(b,name,'')
    return pub,sub
power=[connect(logic,plant,'load'+str(i)) for i in range(3)]
heat=[connect(plant,logic,'temperature'+str(i)) for i in range(3)]
h.helicsFederateEnterExecutingModeAsync(logic)
h.helicsFederateEnterExecutingMode(plant)
h.helicsFederateEnterExecutingModeComplete(logic)
def tick(t):
    h.helicsFederateRequestTimeAsync(logic,t)
    assert h.helicsFederateRequestTime(plant,t)==t
    assert h.helicsFederateRequestTimeComplete(logic)==t
def transfer(signals,x,t):
    for (pub,_),v in zip(signals,x):
        h.helicsPublicationPublishDouble(pub,float(v))
    tick(t)
    received=[h.helicsInputGetDouble(sub) for _,sub in signals]
    assert received==x
    return received
# Heat capacity 1 per island. Euler update for a dimensionless three-node RC network.
# The command and response occupy separate communication ticks.
def simulation(limit,offset):
    xs=[0.]*3
    log=[]
    pending=[[] for _ in xs]
    total=served=0
    for step in src['steps']:
        t=step['t']
        for task in step['loads']:
            pending[task['island']].append(task)
            total+=task['deliveries']
        energy=[0.]*3
        blocked=[]
        for i in range(3):
            if limit is not None and xs[i]>limit:
                blocked.append(i)
                continue
            # Up to two jobs per island per step. Carry the rest forward.
            for job in pending[i][:2]:
                energy[i]+=job['energy']
                served+=job['deliveries']
            pending[i]=pending[i][2:]
        u=transfer(power,energy,offset+2*t+1)
        next_x=[.78*x+.04*(sum(xs)-3*x)+.12*u[i] for i,x in enumerate(xs)]
        assert math.isclose(sum(next_x),.78*sum(xs)+.12*sum(u),abs_tol=1e-10)
        xs=transfer(heat,next_x,offset+2*t+2)
        log.append(dict(t=t,energy=u,heat=xs,paused=blocked))
    assert served+sum(j['deliveries'] for p in pending for j in p)==total
    return dict(threshold=limit,planned=total,served=served,deferred=total-served,
                peak=max(max(a['heat']) for a in log),pauses=sum(len(a['paused']) for a in log),log=log)
try:
    runs=[simulation(None,0),simulation(4.,32)]
    assert runs[0]['pauses']==0 and runs[1]['pauses']>0
    out=dict(version=h.helicsGetVersion(),transport='inproc',seed=src['seed'],id=src['id'],ticks=64,runs=runs)
    (here/'coupled-results.json').write_text(json.dumps(out,indent=2))
    for r in runs: print({k:v for k,v in r.items() if k!='log'})
finally:
    h.helicsFederateDisconnectAsync(logic)
    h.helicsFederateDisconnect(plant)
    h.helicsFederateDisconnectComplete(logic)
    h.helicsBrokerDisconnect(broker)
    h.helicsCloseLibrary()
