from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
q=[[23,14,8,12],[35,8,24,16],[17,26,5,11],[42,9,13,7],[28,16,12,9],[19,23,8,14],[48,15,-12],[65,-28,14],[52,19,-16],[74,-36,18],[39,24,-17],[81,-25,13],[27,18,-9,13],[63,-18,24,-12],[46,27,-19,8]]
p='output/pdf/addition-and-subtraction-15-questions.pdf'
c=canvas.Canvas(p,pagesize=A4)
w,h=A4
c.setTitle('Addition and Subtraction - 15 Questions')
c.setFont('Helvetica-Bold',22);c.drawString(40,h-48,'Addition & subtraction')
c.setFont('Helvetica',11);c.drawString(40,h-70,'15 questions | Take your time and show your working.')
c.drawString(40,h-98,'Name: __________________________');c.drawString(345,h-98,'Date: ________________')
c.setFont('Helvetica',10);c.drawString(40,h-121,'Work from top to bottom. Watch each + and - sign carefully!')
for i,nums in enumerate(q):
 col=i%3;row=i//3;x=40+col*176;y=h-155-row*128
 c.setStrokeColor(HexColor('#dddddd'));c.roundRect(x,y-115,163,116,6)
 c.setFillColor(HexColor('#333333'));c.setFont('Helvetica-Bold',10);c.drawString(x+10,y-16,str(i+1)+('. BONUS' if i>=12 else '.'))
 c.setFillColor(HexColor('#000000'));c.setFont('Courier',19)
 for j,n in enumerate(nums):
  yy=y-28-j*20
  c.drawRightString(x+103,yy,str(abs(n)))
  if j:c.drawString(x+54,yy,'+' if n>=0 else '-')
 yy=y-28-(len(nums)-1)*20
 c.setStrokeColor(HexColor('#000000'));c.line(x+51,yy-6,x+109,yy-6)
c.setFont('Helvetica',9);c.drawCentredString(w/2,27,'Keep going - you can do it!  |  Worksheet 1 of 1')
c.showPage()
c.setFont('Helvetica-Bold',22);c.drawString(40,h-50,'Answer key')
c.setFont('Helvetica',11);c.drawString(40,h-75,'For the grown-up - keep this page separate from the worksheet.')
for i,nums in enumerate(q):
 y=h-120-i*39
 expr=str(nums[0])+''.join((' + ' if n>=0 else ' - ')+str(abs(n)) for n in nums[1:])
 c.setFont('Helvetica-Bold',12);c.drawString(45,y,f'{i+1}.')
 c.setFont('Helvetica',12);c.drawString(80,y,expr+' = '+str(sum(nums)))
 assert all(sum(nums[:j])>=0 for j in range(1,len(nums)+1))
c.save()
print(p)
