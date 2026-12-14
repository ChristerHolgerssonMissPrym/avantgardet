import cv2,numpy as np,json
from rooms import ROOMS,RENTED,NICKNAMES,ZONES,POINTS
S=33.1
d=np.load('masks.npz')
W,win,door,interior,footprint=[d[k] for k in ('W','win','door','interior','footprint')]
ys,xs=np.nonzero(footprint); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2
def tom(p): return [round((float(p[0])-cx)/S,3), round(-(float(p[1])-cy)/S,3)]
def polys(mask,eps=1.2,minarea=12):
    cs,_=cv2.findContours(mask.astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
    out=[]
    for c in cs:
        if abs(cv2.contourArea(c))<minarea: continue
        a=cv2.approxPolyDP(c,eps,True).reshape(-1,2)
        if len(a)>=3: out.append([tom(p) for p in a])
    return out
n,lab=cv2.connectedComponents(interior.astype(np.uint8),connectivity=4)
rooms=[]; used=set()
for num,name,x,y in ROOMS:
    l=lab[y,x]
    if l==0:
        rooms.append(dict(num=num,name=NICKNAMES.get(num,name),rented=num in RENTED,pos=tom((x,y)),area=None,floor=[])); continue
    if l in used: print('shared component',num)
    used.add(l)
    comp=cv2.dilate((lab==l).astype(np.uint8),np.ones((3,3),np.uint8))&footprint
    area=(lab==l).sum()/S/S
    rooms.append(dict(num=num,name=NICKNAMES.get(num,name),rented=num in RENTED,
        pos=tom((x,y)),area=round(area,1),floor=polys(comp,eps=1.5)))
    print(num, name, round(area,1),'m2')
H_,W_=footprint.shape
data=dict(px_per_m=S,img_offset=[round((W_/2-cx)/S,3),round(-(H_/2-cy)/S,3)],walls=polys(W),windows=polys(win),doors=polys(door),
          footprint=polys(footprint,eps=1.5),rooms=rooms)
zones={k:[*tom((x0,y1)),*tom((x1,y0))] for k,(x0,y0,x1,y1) in ZONES.items()}  # xmin,ymin,xmax,ymax i meter
for r in rooms:
    if r['rented'] and r['floor'] and r['num'] not in zones:
        xs=[p[0] for q in r['floor'] for p in q]; ys=[p[1] for q in r['floor'] for p in q]
        zones[r['num']]=[min(xs),min(ys),max(xs),max(ys)]
data['zones']=zones
data['points']={k:tom(v) for k,v in POINTS.items()}
json.dump(data,open('plan3.json','w'))
print(len(data['walls']),len(data['windows']),len(data['doors']))
