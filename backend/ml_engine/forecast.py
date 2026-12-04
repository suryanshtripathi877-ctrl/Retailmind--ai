"""
RetailMind AI on-demand forecasting engine.

Input JSON:
{
  "history": [{"date":"YYYY-MM-DD","qty": 3}, ...],
  "horizon": 30
}

The engine prefers LightGBM when enough history/features exist, then Prophet,
then a transparent moving-average fallback. It returns JSON only so the
Node API can keep the same frontend contract.
"""
import argparse, json, sys
from datetime import datetime, timedelta
import math

def baseline(history, horizon):
    vals=[float(x.get("qty",0)) for x in history]
    if not vals: return {"method":"baseline","dailyRate":0,"forecast":[0]*horizon,"confidence":0.15}
    last7=vals[-7:] or vals
    last30=vals[-30:] or vals
    r7=sum(last7)/len(last7)
    r30=sum(last30)/len(last30)
    rate=max(0, .6*r7+.4*r30)
    trend=(r7/r30) if r30 else 1
    trend=max(.5,min(1.8,trend))
    rate=max(0,rate*trend)
    coverage=min(0.92,max(.15,(sum(1 for v in vals if v>0)/len(vals))*1.15))
    return {"method":"baseline","dailyRate":rate,"forecast":[round(rate,2)]*horizon,"confidence":round(coverage,2)}

def lightgbm_forecast(history,horizon):
    if len(history)<30: raise RuntimeError("not enough history")
    import numpy as np
    from lightgbm import LGBMRegressor
    dates=[datetime.fromisoformat(x["date"]) for x in history]
    y=np.array([float(x.get("qty",0)) for x in history],dtype=float)
    X=[]
    Y=[]
    for i in range(14,len(y)):
        w=y[max(0,i-14):i]
        d=dates[i]
        X.append([i,d.weekday(),d.month,d.day, float(np.mean(w[-7:])), float(np.mean(w)), float(np.std(w))])
        Y.append(y[i])
    if len(Y)<16: raise RuntimeError("not enough training rows")
    model=LGBMRegressor(n_estimators=180,learning_rate=.04,num_leaves=20,verbosity=-1)
    model.fit(np.array(X),np.array(Y))
    hist=list(y)
    future=[]
    last_date=dates[-1]
    for j in range(1,horizon+1):
        i=len(hist)
        d=last_date+timedelta(days=j)
        w=np.array(hist[max(0,i-14):i],dtype=float)
        feat=[i,d.weekday(),d.month,d.day,float(np.mean(w[-7:])),float(np.mean(w)),float(np.std(w))]
        pred=max(0,float(model.predict([feat])[0]))
        future.append(pred); hist.append(pred)
    recent=np.mean(y[-14:]) if len(y)>=14 else np.mean(y)
    confidence=min(.95,max(.35,1/(1+np.std(y[-30:])/(recent+1))))
    return {"method":"lightgbm","dailyRate":float(np.mean(future[:7])), "forecast":[round(v,2) for v in future],"confidence":round(float(confidence),2)}

def prophet_forecast(history,horizon):
    if len(history)<21: raise RuntimeError("not enough history")
    import pandas as pd
    from prophet import Prophet
    df=pd.DataFrame({"ds":[x["date"] for x in history],"y":[float(x.get("qty",0)) for x in history]})
    model=Prophet(daily_seasonality=False,weekly_seasonality=True,yearly_seasonality=False)
    model.fit(df)
    future=model.make_future_dataframe(periods=horizon,freq="D")
    pred=model.predict(future).tail(horizon)["yhat"].clip(lower=0).tolist()
    return {"method":"prophet","dailyRate":float(sum(pred[:7])/max(1,min(7,len(pred)))), "forecast":[round(float(v),2) for v in pred],"confidence":.65}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",required=True)
    args=parser.parse_args()
    with open(args.input,"r",encoding="utf-8") as f: payload=json.load(f)
    history=payload.get("history",[])
    horizon=max(1,min(90,int(payload.get("horizon",30))))
    for fn in (lightgbm_forecast,prophet_forecast):
        try:
            result=fn(history,horizon)
            print(json.dumps(result)); return
        except Exception:
            pass
    print(json.dumps(baseline(history,horizon)))

if __name__=="__main__":
    try: main()
    except Exception as e:
        print(json.dumps({"error":str(e)})); sys.exit(1)
