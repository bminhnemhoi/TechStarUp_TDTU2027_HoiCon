"""Ghép nhiều trang PDF thành một ảnh để xem nhanh. python look.py a.pdf out.png cols dpi [trang...]"""
import sys, pymupdf
from PIL import Image
pdf,out,cols,dpi,*pp=sys.argv[1:]; cols=int(cols); d=pymupdf.open(pdf)
pp=[int(p) for p in pp] or range(len(d))
ims=[]
for p in pp:
    x=d[p].get_pixmap(dpi=int(dpi)); ims.append(Image.frombytes('RGB',(x.width,x.height),x.samples))
W=max(i.width for i in ims)+8; H=max(i.height for i in ims)+8
s=Image.new('RGB',(W*cols,H*-(-len(ims)//cols)),(90,90,90))
for k,i in enumerate(ims): s.paste(i,((k%cols)*W,(k//cols)*H))
s.save(out); print(len(d),'trang',s.size)
