from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
nums=[24,13,-8,16,-12,7,21,-15,9,-18,14,6,-17,23,-11,8,-19,12,-9,15]
p='output/pdf/long-addition-subtraction-20-numbers.pdf'
c=canvas.Canvas(p,pagesize=A4);w,h=A4
c.setTitle('The Long Number Challenge - 20 Numbers')
c.setFont('Helvetica-Bold',23);c.drawString(45,h-50,'The long number challenge!')
c.setFont('Helvetica',11);c.drawString(45,h-74,'20 numbers. One answer. Take your time!')
c.drawString(45,h-104,'Name: _________________________     Date: ______________')
c.setFont('Helvetica',10);c.drawString(45,h-130,'Start at the top. Add or subtract each number as you go.')
c.drawString(45,h-146,'Use the space on the right for your working.')
c.setFont('Helvetica-Bold',10);c.drawString(320,h-179,'MY WORKING')
for j,n in enumerate(nums):
 y=h-187-j*27
 c.setFont('Courier',22);c.drawRightString(219,y,str(abs(n)))
 if j:c.drawString(151,y,'+' if n>=0 else '-')
c.line(147,y-9,225,y-9)
c.setFont('Helvetica',12);c.drawString(140,y-43,'Answer: __________')
c.setStrokeColorRGB(.85,.85,.85)
for j in range(15):
 yy=h-205-j*32;c.line(320,yy,545,yy)
c.setFont('Helvetica',9);c.setFillColorRGB(0,0,0);c.drawCentredString(w/2,28,'Check each sign carefully. You can do it!')
c.showPage();c.setFont('Helvetica-Bold',23);c.drawString(45,h-50,'Answer key')
c.setFont('Helvetica',12);c.drawString(45,h-80,'Keep this page separate from the challenge.')
c.setFont('Helvetica-Bold',18);c.drawString(45,h-122,f'Final answer: {sum(nums)}')
c.setFont('Helvetica',11);c.drawString(45,h-154,'Running totals (to help check the working):')
t=0
for j,n in enumerate(nums):
 t+=n;assert t>=0
 c.drawString(55,h-185-j*27,f'{j+1:2}.   '+('Start with ' if j==0 else ('Add ' if n>=0 else 'Subtract '))+f'{abs(n)}'+f'   →   {t}')
c.save()
