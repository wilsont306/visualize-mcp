# batch.py out.png id:step:Title … : today's picture beside the new one. Pictures in $S/eighteen/<id>-1.png and $S/show/new-<id>-<step>.png
import sys, os
from PIL import Image, ImageDraw, ImageFont
S=os.environ['S']; f=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',n)
W=1000; G=30; rows=[]
for a in sys.argv[2:]:
    i,s,t=a.split(':'); p=[Image.open(f'{S}/eighteen/{i}-1.png').convert('RGB'),Image.open(f'{S}/show/new-{i}-{s}.png').convert('RGB')]
    rows.append((t,[q.resize((W,q.height*W//q.width),Image.LANCZOS) for q in p]))
h=80+sum(80+max(q.height for q in p) for _,p in rows)+20
o=Image.new('RGB',(2*W+3*G,h),'white'); d=ImageDraw.Draw(o); y=20
for k,t in enumerate(['Today','New']): d.text((G+k*(W+G),y),t,font=f(34),fill='#444')
y=80
for t,p in rows:
    d.text((G,y+8),t,font=f(34),fill='black')
    for k,q in enumerate(p): o.paste(q,(G+k*(W+G),y+58))
    y+=80+max(q.height for q in p)
o.save(sys.argv[1]); j=os.environ.get('JPG')
if j: o.resize((1500,o.height*1500//o.width),Image.LANCZOS).save(j,quality=82)
