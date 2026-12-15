import cv2,numpy as np,json
PX_PER_M=33.1
im=cv2.imread('planritning.jpg'); g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
m=(g<=178).astype(np.uint8); m[960:,:]=0; m[:60,:]=0
m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(m)
W=np.zeros_like(m)
for i in range(1,n):
    x,y,w,h,a=st[i]
    if a>=80 and max(w,h)>=18: W[lab==i]=1
# 324 är delat i två rum enligt den detaljerade ritningen (324 = västra halvan, ca 2,5 m)
cv2.line(W,(931,772),(933,904),1,5)
K=64
def gaps(kern,thin_axis):
    c=cv2.morphologyEx(W,cv2.MORPH_CLOSE,kern)
    d=(c&(1-W)).astype(np.uint8)
    n,l,s,_=cv2.connectedComponentsWithStats(d)
    out=np.zeros_like(W)
    for i in range(1,n):
        x,y,w,h,a=s[i]
        th = h if thin_axis=='h' else w
        ln = w if thin_axis=='h' else h
        if 3<=th<=30 and ln<=K and a>=15: out[l==i]=1
    return out
O=gaps(np.ones((1,K),np.uint8),'h')|gaps(np.ones((K,1),np.uint8),'v')
O&=(1-W)
closed=W|O
big=cv2.morphologyEx(closed,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_RECT,(45,45)))
ff=big.copy()*255
mask=np.zeros((ff.shape[0]+2,ff.shape[1]+2),np.uint8)
cv2.floodFill(ff,mask,(0,0),128)
outside=(ff==128).astype(np.uint8)
interior=((ff!=128)&(closed==0)).astype(np.uint8)
footprint=(ff!=128).astype(np.uint8)
# classify openings
n,l,s,_=cv2.connectedComponentsWithStats(O)
outd=cv2.dilate(outside,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
win=np.zeros_like(W); door=np.zeros_like(W)
for i in range(1,n):
    comp=(l==i)
    if (outd[comp]).any(): win[comp]=1
    else: door[comp]=1
vis=im.copy()
vis[W==1]=(90,90,90); vis[win==1]=(255,160,0); vis[door==1]=(0,0,255)
cv2.imwrite('vis.png',vis)
np.savez_compressed('masks.npz',W=W,win=win,door=door,interior=interior,outside=outside,footprint=footprint,closed=closed)
print('ok', win.sum(), door.sum())
