"""Deterministic catalog of the basic Archipelago simulation environments."""
from __future__ import annotations
from pathlib import Path
import json,itertools
from openems_bridge import MATERIALS,TOPOLOGIES,ATTACKS
HERE=Path(__file__).resolve().parent
THERMAL={
 'ambient':{'ambient_c':293.15,'gradient_c':0.0,'pulse_w':0.0},
 'hot_soak':{'ambient_c':333.15,'gradient_c':4.0,'pulse_w':0.0},
 'cold_soak':{'ambient_c':263.15,'gradient_c':-3.0,'pulse_w':0.0},
 'localized_pulse':{'ambient_c':293.15,'gradient_c':8.0,'pulse_w':2.0},
 'enclosure':{'ambient_c':303.15,'gradient_c':12.0,'pulse_w':1.0},
}
NETWORK={
 'clean':{'latency_ms':1.0,'loss':0.0,'jitter_ms':0.0},
 'latent':{'latency_ms':40.0,'loss':0.0,'jitter_ms':8.0},
 'lossy':{'latency_ms':8.0,'loss':0.08,'jitter_ms':3.0},
 'burst_loss':{'latency_ms':20.0,'loss':0.25,'jitter_ms':15.0},
 'partition':{'latency_ms':250.0,'loss':0.65,'jitter_ms':80.0},
}
SENSORS={
 'em_probe':{'channels':['electromagnetic'],'noise':0.01,'sample_hz':1e9},
 'thermal_camera':{'channels':['thermal'],'noise':0.05,'sample_hz':30},
 'vibration':{'channels':['vibration'],'noise':0.02,'sample_hz':20000},
 'acoustic':{'channels':['acoustic'],'noise':0.03,'sample_hz':48000},
 'multimodal':{'channels':['electromagnetic','thermal','vibration','acoustic'],'noise':0.04,'sample_hz':10000},
}

def make_config(material,topology,attack,thermal,network,sensor):
 return {'material':material,'topology':topology,'attack':attack,'thermal':thermal,'network':network,'sensor':sensor,
  'material_params':{'epsilon':MATERIALS[material][0],'conductivity':MATERIALS[material][1]},
  'topology_factor':TOPOLOGIES.get(topology,1.0),'attack_factor':ATTACKS.get(attack,1.0),
  'thermal_params':THERMAL[thermal],'network_params':NETWORK[network],'sensor_params':SENSORS[sensor]}

def env_id(*parts):return 'env-'+'-'.join(parts)
def all_ids():
 return [env_id(*p) for p in itertools.product(MATERIALS,TOPOLOGIES,ATTACKS,THERMAL,NETWORK,SENSORS)]
def main():
 dims={
  'materials':list(MATERIALS), 'topologies':list(TOPOLOGIES), 'attacks':list(ATTACKS),
  'thermal':list(THERMAL), 'network':list(NETWORK), 'sensors':list(SENSORS)
 }
 counts={k:len(v) for k,v in dims.items()}; full_count=1
 for n in counts.values():full_count*=n
 physical_count=len(MATERIALS)*len(TOPOLOGIES)*len(ATTACKS)
 sample=[{'id':env_id(*p),'config':make_config(*p)} for p in itertools.islice(itertools.product(MATERIALS,TOPOLOGIES,ATTACKS,THERMAL,NETWORK,SENSORS),12)]
 engines=[{'domain':'mechanics','adapter':'MuJoCo','status':'connected'},{'domain':'electromagnetics','adapter':'openEMS','status':'adapter_pending_native_solver'},{'domain':'thermal','adapter':'finite-volume-thermal','status':'connected_reduced_order'},{'domain':'network','adapter':'HELICS/ns3-proxy','status':'connected_proxy'},{'domain':'sensors','adapter':'sensor/chrono-fmi-proxy','status':'connected_proxy'},{'domain':'judge','adapter':'sealed-judge','status':'connected'}]
 out={'schema':1,'dimensions':dims,'counts':counts,'full_count':full_count,'physical_combination_count':physical_count,'id_format':'env-material-topology-attack-thermal-network-sensor','engines':engines,'sample':sample,'claim':'目录定义可重放环境，完整物理保真度取决于各适配器和校准状态。'}
 (HERE/'environment-catalog.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps({'full_count':full_count,'physical_combination_count':physical_count,'counts':counts},ensure_ascii=False))
if __name__=='__main__':main()
