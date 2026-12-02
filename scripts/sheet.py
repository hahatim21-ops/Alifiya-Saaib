import sys, glob, os
from PIL import Image, ImageDraw
d, start, count, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
files = sorted(glob.glob(os.path.join(d, '*.jpg')))[start:start + count]
ims = [Image.open(f) for f in files]
w = 300; h = int(ims[0].height * w / ims[0].width)
cols = min(len(ims), 4); rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + 6), rows * (h + 22)), 'white')
dr = ImageDraw.Draw(sheet)
for i, (im, f) in enumerate(zip(ims, files)):
    x, y = (i % cols) * (w + 6), (i // cols) * (h + 22)
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y + 20))
    dr.text((x + 2, y + 4), os.path.basename(f), fill=(0, 0, 0))
sheet.save(out, quality=80)
