import sys
from PIL import Image
files = sys.argv[2:]; out = sys.argv[1]
w, h = 540, 960
cols = min(4, len(files)); rows = (len(files)+cols-1)//cols
S = Image.new('RGB', (cols*w, rows*h))
for i, f in enumerate(files):
    S.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), ((i%cols)*w, (i//cols)*h))
S.save(out)
