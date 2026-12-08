import numpy as np, sys, cv2, io, json
from glb import *
from PIL import Image
REPO='m/people/'
def joints(j,b):
    sk=j['skins'][0]; IBM=acc(j,b,sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    names=[j['nodes'][i]['name'].replace('Bip01 ','') for i in sk['joints']]
    pos={n:np.linalg.inv(M)[:3,3] for n,M in zip(names,IBM)}
    return names,pos
def texel_maps(j,b,pr,TW,TH):
    P=acc(j,b,pr['attributes']['POSITION']).astype(np.float64); UV=acc(j,b,pr['attributes']['TEXCOORD_0']); I=acc(j,b,pr['indices']).reshape(-1,3)
    J=acc(j,b,pr['attributes']['JOINTS_0']).astype(int); Wt=acc(j,b,pr['attributes']['WEIGHTS_0']).astype(np.float64)
    nb=len(j['skins'][0]['joints']); VW=np.zeros((len(P),nb)); 
    for k in range(4): np.add.at(VW,(np.arange(len(P)),J[:,k]),Wt[:,k])
    pos=np.zeros((TH,TW,3)); wmap=np.zeros((TH,TW,nb),np.float32); cov=np.zeros((TH,TW),bool)
    su=UV[:,0]*TW; sv=UV[:,1]*TH
    for t in I:
        x=su[t];y=sv[t]
        x0,x1=int(max(0,np.floor(x.min()))),int(min(TW-1,np.ceil(x.max()))); y0,y1=int(max(0,np.floor(y.min()))),int(min(TH-1,np.ceil(y.max())))
        if x1<x0 or y1<y0: continue
        d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(d)<1e-12: continue
        xx,yy=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
        w0=((y[1]-y[2])*(xx-x[2])+(x[2]-x[1])*(yy-y[2]))/d; w1=((y[2]-y[0])*(xx-x[2])+(x[0]-x[2])*(yy-y[2]))/d; w2=1-w0-w1
        m=(w0>=-0.02)&(w1>=-0.02)&(w2>=-0.02)
        if not m.any(): continue
        ys,xs=np.nonzero(m); ys+=y0; xs+=x0; a,bb,c=w0[m][:,None],w1[m][:,None],w2[m][:,None]
        pos[ys,xs]=a*P[t[0]]+bb*P[t[1]]+c*P[t[2]]
        wmap[ys,xs]=(a*VW[t[0]]+bb*VW[t[1]]+c*VW[t[2]])
        cov[ys,xs]=True
    return pos,wmap,cov,P,VW,I,UV
def lum(a): return a[...,0]*0.299+a[...,1]*0.587+a[...,2]*0.114
def build(name, sex, top, bottom, out):
    j,b=load(REPO+name+'.glb'); names,JP=joints(j,b)
    body=[pr for me in j['meshes'] for pr in me['primitives'] if j['materials'][pr['material']]['name'].endswith('_body')][0]
    ti=j['materials'][body['material']]['pbrMetallicRoughness']['baseColorTexture']['index']; src=j['textures'][ti]['source']
    img=np.asarray(image(j,b,src)[0])[...,:3].astype(np.float32); TH,TW=img.shape[:2]
    pos,wm,cov,*_=texel_maps(j,b,body,TW,TH)
    G=lambda *ns: sum(wm[...,names.index(n)] for n in ns)
    X,Y,Z=pos[...,0],pos[...,1],pos[...,2]
    hand=G('L Hand','R Hand')+sum(G(n) for n in names if 'Finger' in n)
    arm=G('L UpperArm','R UpperArm','L Forearm','R Forearm')
    clav=G('L Clavicle','R Clavicle'); neck=G('Neck','Head')
    foot=G('L Foot','R Foot','L Toe0','R Toe0'); calf=G('L Calf','R Calf'); thigh=G('L Thigh','R Thigh')
    knee=(JP['L Calf'][1]+JP['R Calf'][1])/2; ankle=(JP['L Foot'][1]+JP['R Foot'][1])/2; hip=(JP['L Thigh'][1]+JP['R Thigh'][1])/2
    neckY=JP['Neck'][1]; shX=abs(JP['L UpperArm'][0]); chest=JP['Spine2'][1]
    # skin colour from the hands (palm/back of hand)
    hm=cov&(hand>0.8); skin=np.median(img[hm],0) if hm.sum()>50 else np.array([200,160,130.])
    skin=skin*1.04
    L=lum(img); Lb=cv2.GaussianBlur(L,(0,0),9)
    out_img=img.copy()
    def paint(mask, col, detail=0.35, blurred=True, base=None):
        mask=mask&cov
        if not mask.any(): return
        l=(Lb if blurred else L); ref=np.median(l[mask])+1e-3
        sh=np.clip(l/ref,0.55,1.25); sh=1+(sh-1)*detail
        if not blurred: 
            sh2=np.clip(L/ (np.median(L[mask])+1e-3),0.6,1.3); sh=sh*(1+(np.clip(sh2,0.6,1.3)-1)*0.25)
        out_img[mask]=np.clip(np.array(col,np.float32)[None,:]*sh[mask][:,None],0,255)
    isHand=hand>0.5
    # regions
    legs=(thigh+calf+G('Pelvis')+foot)>0.5
    upper=~legs&~isHand&(neck<0.5)
    # arms: everything outward of the shoulder strap
    armR=(~isHand)&(~legs)&((arm>0.35)|((np.abs(X)>shX*0.78)&(Y>hip+0.1)))
    neckR=(~isHand)&(~legs)&((neck>0.35)|(Y>neckY-0.03))
    # tank-top neckline (scoop) and the bare shoulders around the straps
    front=Z>0.02
    scoop=(~legs)&(Y>neckY-(0.16 if sex=='f' else 0.13))&(np.abs(X)<0.10)&front
    backScoop=(~legs)&(Y>neckY-0.11)&(np.abs(X)<0.08)&(~front)
    strapOut=(~legs)&(Y>chest+0.02)&(np.abs(X)>(0.145 if sex=='m' else 0.15))
    skinM=(armR|neckR|scoop|backScoop|strapOut)&~isHand
    topM=upper&~skinM&(Y>hip+0.03)
    # bottoms
    if sex=='m':
        shorts=(~isHand)&(Y<=hip+0.13)&(Y>knee+0.09)&~(foot>0.5)
        sock=(~isHand)&(Y<=ankle+0.07)&~(foot>0.5)&(Y>ankle-0.06)
        legSkin=(~isHand)&(Y<=knee+0.09)&(Y>ankle+0.07)&~(foot>0.5)
    else:
        shorts=(~isHand)&(Y<=hip+0.13)&(Y>ankle+0.05)&~(foot>0.5)
        sock=(~isHand)&(Y<=ankle+0.05)&~(foot>0.5)&(Y>ankle-0.06)
        legSkin=np.zeros_like(shorts)
    shoe=(~isHand)&((foot>0.5)|(Y<=ankle-0.06))&(Y<hip)
    sole=shoe&(Y<0.035)
    waist=(~isHand)&(np.abs(Y-(hip+0.12))<0.022)
    topM&=~(shorts|shoe|sock|legSkin)
    paint(skinM&~(shorts|shoe|sock), skin, 0.6)
    paint(legSkin, skin, 0.6)
    paint(topM, top, 0.9, blurred=False)
    paint(shorts, bottom, 0.9, blurred=False)
    paint(waist&(shorts|topM), np.array(bottom)*0.75+np.array([30,30,30]), 0.5)
    if sex=='m':
        stripe=shorts&(np.abs(np.abs(X)-np.abs(JP['L Thigh'][0])-0.075)<0.012)&(np.abs(Z)<0.06)
        paint(stripe,[235,235,235],0.4)
    paint(sock,[240,240,238],0.5)
    paint(shoe&~sole,[244,244,242],0.5)
    paint(sole,[150,152,156],0.4)
    # fill the unused texels so mipmaps do not bleed old colours across seams
    res=out_img.astype(np.uint8)
    dil=res.copy(); m=cov.copy()
    for _ in range(6):
        d=cv2.dilate(dil,np.ones((3,3),np.uint8)); dm=cv2.dilate(m.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
        nm=dm&~m; 
        # average of covered neighbours
        s=cv2.blur((dil*m[...,None]).astype(np.float32),(3,3)); c=cv2.blur(m.astype(np.float32),(3,3))
        dil[nm]=(s[nm]/np.maximum(c[nm,None],1e-6)).astype(np.uint8); m=dm
    res=np.where(cov[...,None],res,np.where(m[...,None],dil,img.astype(np.uint8)))
    Image.fromarray(res).save(out,quality=86)
    return res
if __name__=='__main__':
    build(sys.argv[1],sys.argv[2],json.loads(sys.argv[3]),json.loads(sys.argv[4]),sys.argv[5])
