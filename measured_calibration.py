"""Fit the EM/thermal bridge against instrument data.

Input CSV columns
  timestamp,force_n,velocity_mps,power_w,em_sensor_v,temperature_c
At least 12 rows are required. The final quarter is held out. Missing data
produces a blocked result and never a passing calibration claim.
"""
from __future__ import annotations
from pathlib import Path
import csv,json,math,sys
import numpy as np
HERE=Path(__file__).resolve().parent
DEFAULT=HERE/'measured-data.csv'

def load(path):
 with open(path,newline='') as f:
  rows=list(csv.DictReader(f))
 required={'force_n','velocity_mps','power_w','em_sensor_v','temperature_c'}
 if not rows:return [],'CSV has no data rows'
 if not required.issubset(rows[0]):return [],'missing columns: '+','.join(sorted(required-set(rows[0])))
 try:return [[float(r[k]) for k in ['force_n','velocity_mps','power_w','em_sensor_v','temperature_c']] for r in rows],None
 except Exception as e:return [],f'invalid numeric value: {e}'

def main(path=DEFAULT):
 if not Path(path).exists():
  out={'status':'blocked_missing_measurements','passed':False,'path':str(path),'required_columns':['timestamp','force_n','velocity_mps','power_w','em_sensor_v','temperature_c'],'note':'需要示波器/近场探头/热电偶或红外测温导出的实测 CSV，当前目录未发现实测文件。'}
  (HERE/'measured-calibration-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps(out,ensure_ascii=False));return out
 rows,error=load(path)
 if error:
  out={'status':'blocked_invalid_measurements','passed':False,'path':str(path),'error':error}
  (HERE/'measured-calibration-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps(out,ensure_ascii=False));return out
 if len(rows)<12:
  out={'status':'blocked_too_few_measurements','passed':False,'rows':len(rows),'minimum_rows':12,'path':str(path)}
  (HERE/'measured-calibration-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps(out,ensure_ascii=False));return out
 a=np.asarray(rows,float); x=np.c_[np.ones(len(a)),a[:,:3]]; y=a[:,3:]
 split=max(8,int(len(a)*.75)); beta=np.linalg.lstsq(x[:split],y[:split],rcond=None)[0]; pred=x[split:]@beta; rmse=np.sqrt(np.mean((pred-y[split:])**2,axis=0));
 out={'status':'calibrated','passed':bool(np.isfinite(rmse).all() and rmse[0]<=0.05 and rmse[1]<=0.5),'rows':len(a),'train_rows':split,'holdout_rows':len(a)-split,'holdout_rmse':{'em_sensor_v':float(rmse[0]),'temperature_c':float(rmse[1])},'coefficients':beta.tolist(),'thresholds':{'em_sensor_v':0.05,'temperature_c':0.5},'path':str(path)}
 (HERE/'measured-calibration-results.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps(out,ensure_ascii=False));return out
if __name__=='__main__':main(sys.argv[1] if len(sys.argv)>1 else DEFAULT)
