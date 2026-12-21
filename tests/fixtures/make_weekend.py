"""Draws made-up weekend schedules: a blue bar, the date to its right, the roles below."""
import sys
from PIL import Image, ImageDraw, ImageFont
ROWS = [
    ("09/01", "Daniel Moreira", "Convidado Silva - Congregação Norte", "Fábio Nunes"),
    ("16/01", "Renan Leal", "Marcos Teles - Congregação Central", "Caio Mendes"),
    ("23/01", "Otávio Prado", "Visitante Externo - Congregação Sul", "Hugo Sales"),
    ("30/01", "Hugo Sales", "Daniel Moreira - Congregação Central", "Renan Leal"),
]
def main(path, width, bar, quality, dark_date):
    k = width / 1000
    font = lambda s, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/{'dejavu/DejaVuSans-Bold' if b else 'liberation/LiberationSans-Regular'}.ttf", int(s * k))
    img = Image.new("RGB", (width, int(1180 * k)), "white"); d = ImageDraw.Draw(img)
    d.text((40 * k, 20 * k), "Reunião de fim de semana", fill="black", font=font(28, True))
    y = 80 * k
    for date, chair, speaker, reader in ROWS:
        x1 = 760 * k
        if dark_date: d.rectangle([x1 + 2, y, 960 * k, y + 40 * k], fill=(70, 70, 70))
        d.rectangle([40 * k, y, x1, y + 40 * k], fill=bar)
        d.text((52 * k, y + 8 * k), "Discurso público", fill="white", font=font(20, True))
        d.text((x1 + 24 * k, y + 7 * k), date, fill="white" if dark_date else "black", font=font(22, True))
        yy = y + 52 * k
        for label, name in (("Presidente:", chair), ("Orador:", speaker), ('Leitor de "A Sentinela":', reader)):
            d.text((52 * k, yy), label, fill="black", font=font(20)); d.text((330 * k, yy), name, fill="black", font=font(20)); yy += 42 * k
        y += 260 * k
    img.save(path, quality=quality)
out = sys.argv[1]
main(f"{out}/weekend-large.png", 1600, (31, 78, 121), 95, False)
main(f"{out}/weekend-phone.jpg", 1000, (68, 114, 196), 55, True)
main(f"{out}/weekend-small.jpg", 720, (0, 112, 192), 60, False)
