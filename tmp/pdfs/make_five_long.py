from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
import random
r=random.Random(117)
questions=[]
while len(questions)<5:
 nums=[r.randint(20,35)]
 for j in range(19):
  n=r.randint(5,24)
  if r.random()<.48 and sum(nums)-n>=8:n=-n
  if sum(nums)+n>95:n=-abs(n)
  nums.append(n)
 if 6<=sum(n<0 for n in nums)<=11:questions.append(nums)
base='output/pdf/'
w,h=A4
c=canvas.Canvas(base+'five-long-number-challenges.pdf',pagesize=A4)
c.setTitle('Five Long Number Challenges - 20 Numbers Each')
def header(page):
 c.setFont('Helvetica-Bold',21);c.drawString(38,h-45,'Long number challenges')
 c.setFont('Helvetica',10);c.drawString(38,h-66,'20 numbers in each question. Work from top to bottom and watch the signs!')
 c.drawString(38,h-92,'Name: ___________________________     Date: ________________')
 c.setFont('Helvetica',9);c.drawCentredString(w/2,25,f'Page {page} of 2')
def question(index,x,width):
 c.setFont('Helvetica-Bold',12);c.drawString(x+12,h-128,f'Question {index+1}')
 right=x+width/2+27
 for j,n in enumerate(questions[index]):
  y=h-170-j*25
  c.setFont('Courier',21);c.drawRightString(right,y,str(abs(n)))
  if j:c.drawString(right-70,y,'+' if n>=0 else '-')
 c.line(right-75,y-9,right+6,y-9)
 c.setFont('Helvetica',11);c.drawString(x+12,y-43,'Answer: __________')
header(1)
for i in range(3):question(i,38+i*174,170)
c.setStrokeColorRGB(.8,.8,.8)
for x in (208,382):c.line(x,h-116,x,125)
c.showPage();header(2)
for i in range(2):question(i+3,65+i*260,225)
c.save()
a=canvas.Canvas(base+'five-long-number-challenges-answers.pdf',pagesize=A4)
a.setTitle('Answer Key - Five Long Number Challenges')
a.setFont('Helvetica-Bold',22);a.drawString(38,h-45,'Answer key')
a.setFont('Helvetica',11);a.drawString(38,h-70,'Running totals help you check each step.')
for i,nums in enumerate(questions):
 col=i%3;row=i//3;x=38+col*177;top=h-110-row*350
 a.setFont('Helvetica-Bold',12);a.drawString(x,top,f'Q{i+1}: {sum(nums)}')
 total=0
 for j,n in enumerate(nums):
  total+=n;assert 0<=total<=100
  a.setFont('Helvetica',9);a.drawString(x,top-23-j*14,f'{j+1:2}.  '+('' if j==0 else ('+ ' if n>0 else '- '))+f'{abs(n)}  =  {total}')
a.save()
print('Answers:',[sum(q) for q in questions])
