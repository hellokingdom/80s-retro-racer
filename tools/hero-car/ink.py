import numpy as np
from PIL import Image
# Lamp pixels are saved a hair see-through, so the paint shop can tell them from red bodywork
LAMP_ALPHA=254
def dil(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1):
            if dx*dx+dy*dy<=r*r+.5: o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def ink(base,ss=4,pad=8):
    """colour + normals + depth/part at ss x size -> inked sprite"""
    f=lambda k:np.pad(np.array(Image.open(f'{base}_{k}.png').convert('RGBA')).astype(np.float32),((pad,pad),(pad,pad),(0,0)))
    c,n,d=f('c'),f('n'),f('d');a=c[...,3]>128
    dep=(d[...,0]+d[...,1]/255.)/255.*8;part=np.round(d[...,2]/255*64-.5);N=n[...,:3]/127.5-1
    e1=np.zeros_like(a);e2=np.zeros_like(a)
    for ax in(0,1):
        s=lambda x:np.roll(x,-1,ax)
        both=a&s(a)
        jump=both&(np.abs(dep-s(dep))>.07)
        bend=both&((N*s(N)).sum(-1)<.80)
        mat=both&(part!=s(part))&~((part>=30)&(s(part)>=30))
        e1|=(a!=s(a))|jump; e2|=bend|mat
    r=max(1,round(ss*.42));fat=dil(e1,r);thin=dil(e2,max(1,round(ss*.22)))
    k=np.array([26,10,32],np.float32);rgb=c[...,:3]
    rgb=np.where(thin[...,None],rgb*.30+k*.70,rgb);rgb=np.where(fat[...,None],k,rgb)
    al=(a|fat).astype(np.float32)
    pm=np.dstack([rgb*al[...,None],al*255]);H,W=al.shape
    im=[Image.fromarray(pm[...,i]).resize((W//ss,H//ss),Image.BOX) for i in range(4)]
    o=np.dstack([np.array(x) for x in im]);lamp=np.array(Image.fromarray(((part>=30)&a&~fat).astype(np.float32)).resize((W//ss,H//ss),Image.BOX))
    A=o[...,3:]/255
    o[...,:3]=np.where(A>0,o[...,:3]/np.maximum(A,1e-4),0);o=np.clip(o,0,255);o[...,3]=np.where((lamp>.02)&(o[...,3]>250),LAMP_ALPHA,o[...,3])
    p=pad//ss;return Image.fromarray(o[p:H//ss-p,p:W//ss-p].astype(np.uint8),'RGBA')
