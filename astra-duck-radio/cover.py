from film import *
setup(1920,1080,1)
stage.power=.8
obj("card",I,"00566a",0,1,-2.6,10,7,1,bg=1)
for j in range(65):
 a=j*2.39;r=1+4*(.5+.5*sin(55.72*j))
 x=r*cos(a);y=r*sin(a)+1.7
 if abs(x)<2.8 and y>1.97:continue
 s=.034+.071*(.5+.5*sin(j*.98))**4
 for l in (0,1):dot(I,"ffd773",x,y,-1.9,s*(.26 if l else 1),s*(1.65 if l else .26),.033,em=2)
for j in [-1,1]:
 obj('cloth',I,'b51634',j*4.18,0,-2.25,5*j,1,1)
 for k in range(17):sm(I,'ffbf57',j*4.18,k*.35-.5,-1.72,.067,em=4)
stage.power=1.
for k,(i,x,y,z) in enumerate([(5,-2.63,-.02,-.56),(2,-1.31,-.17,.12),(8,1.39,-.15,.11),(4,2.68,-.06,-.58),(6,0,-.33,1.18)]):
 duck(i,M(x,y,z,s=1 if i==6 else .96),3.5,tilt=[-.18,.17,-.24,.17,.11][k],turn=-.208*x,arms=.34 if i!=6 else .13,gape=[.48,0,.32,0,.08][k])
im=Image.fromarray(draw_scene(vcam(0,1.54,.14,7.36,0,.63,10.33,9),1))
for x,y,r in [(.138,.349,13),(.86,.29,-14)]:paste(im,letter('?',174,'#ffca31',4,1,r,10),x*1920,y*1080)
paste(im,letter('哪只鸭子',152,'#fffbde',4,0,4,12),949,153)
paste(im,letter('在学猫叫？',201,'#ffcc32',4,0,4,15),1027,363)
im.save('封面.jpg',quality=96,subsampling=0)
im.resize((800,450),Image.Resampling.LANCZOS).save('check/cover.png')
