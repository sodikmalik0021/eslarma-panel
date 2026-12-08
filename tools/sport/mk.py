import numpy as np, sys, cv2, io, json, struct
from glb import *
from sport import joints, texel_maps, lum
from PIL import Image
REPO='m/people/'
def seg_near(v, A, B):
    d=B-A; t=np.clip(((v-A)@d)/(d@d),0,1); return A+t[:,None]*d
def chain_near(v, pts):
    best=None; bd=None
    for A,B in zip(pts[:-1],pts[1:]):
        c=seg_near(v,A,B); dd=np.linalg.norm(v-c,axis=1)
        if best is None: best,bd=c,dd
        else: m=dd<bd; best[m]=c[m]; bd[m]=dd[m]
    return best
def deform(P,VW,names,JP,sex):
    g=lambda *n: sum(VW[:,names.index(x)] for x in n)
    hip=JP['L Thigh'][1]
    out=P.copy(); disp=np.zeros_like(P)
    # arms
    for s in 'LR':
        w=g(s+' UpperArm',s+' Forearm'); c=chain_near(P,[JP[s+' UpperArm'],JP[s+' Forearm'],JP[s+' Hand']])
        k=0.80 if sex=='m' else 0.76; disp+=w[:,None]*(1-k)*(c-P)
        # legs
        wt=g(s+' Thigh'); wc=g(s+' Calf'); c=chain_near(P,[JP[s+' Thigh'],JP[s+' Calf'],JP[s+' Foot']])
        kt,kc=(0.92,0.74) if sex=='m' else (0.80,0.74)
        disp+=wt[:,None]*(1-kt)*(c-P)+wc[:,None]*(1-kc)*(c-P)
    # torso: xz only, stronger at the jacket hem under the waist
    wtor=g('Pelvis','Spine','Spine1','Spine2')
    c=P.copy(); c[:,0]=0; c[:,2]=JP['Spine1'][2]
    y=P[:,1]; kt=np.where(y<hip+0.06, 0.74 if sex=='f' else 0.8, np.where(y<hip+0.2, 0.9, 0.96 if sex=='m' else 0.94))
    disp+=wtor[:,None]*(1-kt)[:,None]*(c-P)
    return P+disp
def paint_tex(img,pos,wm,cov,names,JP,sex,top,bottom,skin=None):
    G=lambda *ns: sum(wm[...,names.index(n)] for n in ns)
    X,Y,Z=pos[...,0],pos[...,1],pos[...,2]
    hand=G('L Hand','R Hand')+sum(G(n) for n in names if 'Finger' in n)
    arm=G('L UpperArm','R UpperArm','L Forearm','R Forearm'); neck=G('Neck','Head')
    foot=G('L Foot','R Foot','L Toe0','R Toe0'); calf=G('L Calf','R Calf'); thigh=G('L Thigh','R Thigh')
    knee=JP['L Calf'][1]; ankle=JP['L Foot'][1]; hip=JP['L Thigh'][1]; neckY=JP['Neck'][1]; chest=JP['Spine2'][1]
    isHand=(hand>0.5)&cov
    hcol=np.median(img[isHand],0)
    if skin is None: skin=hcol*1.03
    skin=np.array(skin,np.float32)
    L=lum(img); Lb=cv2.GaussianBlur(L,(0,0),7); out=img.copy()
    def paint(mask,col,detail,sharp=0.0):
        mask=mask&cov
        if not mask.any(): return
        ref=np.median(Lb[mask])+1e-3; sh=1+(np.clip(Lb/ref,0.55,1.3)-1)*detail
        if sharp: r2=np.median(L[mask])+1e-3; sh=sh*(1+(np.clip(L/r2,0.7,1.25)-1)*sharp)
        out[mask]=np.clip(np.array(col,np.float32)[None]*sh[mask][:,None],0,255)
    if not np.allclose(skin,hcol*1.03):  # another person's body: give the hands her skin tone
        r=np.median(L[isHand])+1e-3; out[isHand]=np.clip(skin[None]/1.03*np.clip(L[isHand]/r,0.5,1.4)[:,None],0,255)
    front=Z>0.0
    a=0.115+0.085*np.clip((neckY-0.04-Y)/0.22,0,1)**0.8   # strap edge: narrow on the shoulder, wide armhole lower down
    if sex=='f': a=a+0.0
    lower=(thigh+calf+foot)>0.5
    torso=~isHand&~lower&(Y>hip-0.3)
    scoop=front&(((X/(0.085 if sex=='m' else 0.115))**2+((Y-neckY-0.02)/(0.09 if sex=='m' else 0.17))**2)<1)
    bscoop=~front&(((X/0.09)**2+((Y-neckY-0.02)/0.10)**2)<1)
    skinUp=torso&((arm>0.4)|(neck>0.4)|(np.abs(X)>a)&(Y>hip+0.15)|scoop|bscoop|(Y>neckY+0.01))
    shoeM=~isHand&((foot>0.5)|(Y<ankle-0.05))
    sole=shoeM&(Y<0.032)
    waistY=hip+0.11
    if sex=='m':
        bot=~isHand&~shoeM&(Y<=waistY)&(Y>knee+0.1)
        legSkin=~isHand&~shoeM&(Y<=knee+0.1)&(Y>ankle+0.06)
        sock=~isHand&~shoeM&(Y<=ankle+0.06)
    else:
        bot=~isHand&~shoeM&(Y<=waistY)&(Y>ankle+0.03)
        legSkin=np.zeros_like(bot); sock=~isHand&~shoeM&(Y<=ankle+0.03)
    topM=torso&~skinUp&(Y>waistY)
    paint(skinUp&~bot,skin,0.55); paint(legSkin,skin,0.55)
    paint(topM,top,0.8,0.18); paint(bot,bottom,0.75,0.2)
    band=~isHand&(np.abs(Y-waistY)<0.018)&(bot|topM)
    paint(band,np.array(bottom)*0.8+35 if sex=='f' else np.array(bottom)*0.7+80,0.4)
    if sex=='m':  # a thin side stripe on the shorts
        st=bot&(np.abs(np.abs(X)-0.16)<0.008)&(np.abs(Z)<0.03)
        paint(st,[238,238,238],0.3)
    paint(sock,[242,242,240],0.4); paint(shoeM&~sole,[246,246,244],0.45); paint(sole,[120,124,130],0.3)
    # trim edges of the top a little darker so it reads as fabric
    edge=cv2.dilate((skinUp&cov).astype(np.uint8),np.ones((3,3)))&topM
    out[edge.astype(bool)]*=0.88
    return out
def dilate_fill(res,cov,img):
    dil=res.copy(); m=cov.copy()
    for _ in range(8):
        dm=cv2.dilate(m.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool); nm=dm&~m
        s=cv2.blur((dil*m[...,None]).astype(np.float32),(3,3)); c=cv2.blur(m.astype(np.float32),(3,3))
        dil[nm]=(s[nm]/np.maximum(c[nm,None],1e-6)); m=dm
    return np.where(cov[...,None],res,np.where(m[...,None],dil,img))
def pack_glb(j,b,pr,Pnew,jpg,out):
    # a GLB with only the body: its skeleton nodes, the skin and the sport texture
    nb=bytearray(); views=[]; accs=[]
    def add(arr,ctype,typ,target=None,normalized=False,minmax=False):
        while len(nb)%4: nb.append(0)
        off=len(nb); raw=np.ascontiguousarray(arr).tobytes(); nb.extend(raw)
        v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        if target: v['target']=target
        views.append(v); a={'bufferView':len(views)-1,'componentType':ctype,'count':int(arr.shape[0]),'type':typ}
        if normalized: a['normalized']=True
        if minmax: a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
        accs.append(a); return len(accs)-1
    A=pr['attributes']
    attrs={'POSITION':add(Pnew.astype(np.float32),5126,'VEC3',34962,minmax=True),
           'NORMAL':add(acc(j,b,A['NORMAL']).astype(np.float32),5126,'VEC3',34962),
           'TEXCOORD_0':add(acc(j,b,A['TEXCOORD_0']).astype(np.float32),5126,'VEC2',34962)}
    jt=acc(j,b,A['JOINTS_0']); attrs['JOINTS_0']=add(jt.astype(np.uint8 if jt.max()<256 else np.uint16),5121 if jt.max()<256 else 5123,'VEC4',34962)
    attrs['WEIGHTS_0']=add(acc(j,b,A['WEIGHTS_0']).astype(np.float32),5126,'VEC4',34962)
    I=acc(j,b,pr['indices']).ravel(); ind=add(I.astype(np.uint16 if I.max()<65536 else np.uint32),5123 if I.max()<65536 else 5125,'SCALAR',34963)
    sk=dict(j['skins'][0]); ibm=acc(j,b,sk['inverseBindMatrices']); sk['inverseBindMatrices']=add(ibm.astype(np.float32),5126,'MAT4')
    while len(nb)%4: nb.append(0)
    io_=jpg; off=len(nb); nb.extend(io_); views.append({'buffer':0,'byteOffset':off,'byteLength':len(io_)})
    mat0=j['materials'][pr['material']]
    J={'asset':{'version':'2.0','generator':'eslarma sport'},'scene':0,'scenes':j['scenes'],'nodes':[],
       'meshes':[{'name':'sport','primitives':[{'attributes':attrs,'indices':ind,'material':0}]}],
       'materials':[{'name':'sport_body','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':0.72}}],
       'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],
       'images':[{'bufferView':len(views)-1,'mimeType':'image/jpeg'}],'skins':[sk],'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':len(nb)}]}
    for n in j['nodes']:
        n=dict(n)
        if 'mesh' in n: n['mesh']=0; n['skin']=0
        J['nodes'].append(n)
    while len(nb)%4: nb.append(0)
    js=json.dumps(J,separators=(',',':')).encode();
    while len(js)%4: js+=b' '
    glb=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(nb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(nb),0x004E4942)+bytes(nb)
    open(out,'wb').write(glb)
def make(model,sex,top,bottom,out_glb,body_from=None,size=1024):
    jo,bo=load(REPO+model+'.glb'); src=body_from or model
    j,b=load(REPO+src+'.glb'); names,JP=joints(j,b)
    pr=[pr for me in j['meshes'] for pr in me['primitives'] if j['materials'][pr['material']]['name'].endswith('_body')][0]
    skin=None
    if body_from:  # the skin tone of the real person
        pro=[p for me in jo['meshes'] for p in me['primitives'] if jo['materials'][p['material']]['name'].endswith('_body')][0]
        ti=jo['materials'][pro['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
        im=np.asarray(image(jo,bo,jo['textures'][ti]['source'])[0])[...,:3].astype(np.float32)
        no,jpo=joints(jo,bo); _,wm2,cov2,*_=texel_maps(jo,bo,pro,im.shape[1],im.shape[0])
        h=sum(wm2[...,no.index(n)] for n in no if 'Hand' in n or 'Finger' in n); skin=np.median(im[(h>0.6)&cov2],0)*1.03
    ti=j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
    img=np.asarray(image(j,b,j['textures'][ti]['source'])[0])[...,:3].astype(np.float32)
    pos,wm,cov,P,VW,I,UV=texel_maps(j,b,pr,img.shape[1],img.shape[0])
    res=paint_tex(img,pos,wm,cov,names,JP,sex,top,bottom,skin)
    res=dilate_fill(res,cov,img).clip(0,255).astype(np.uint8)
    im=Image.fromarray(res)
    if size!=im.width: im=im.resize((size,size),Image.LANCZOS)
    bio=io.BytesIO(); im.save(bio,'JPEG',quality=84,optimize=True,progressive=False)
    Pn=deform(P.astype(np.float64),VW,names,JP,sex)
    pack_glb(j,b,pr,Pn,bio.getvalue(),out_glb)
    return res,Pn
if __name__=='__main__':
    a=json.loads(sys.argv[1]); make(**a)
