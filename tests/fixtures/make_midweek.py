"""Draws made-up midweek schedules in the layout that the extractor reads."""
import sys
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

WEEKS = [
    ("06 de Janeiro", "ISAÍAS 1-2", "Daniel Moreira", "Otávio Prado", "Marcos Teles", "Fábio Nunes", "Renan Leal",
     [("Renata Alves", "Lúcia Braga"), ("Caio Mendes", "Hugo Sales")], ["Marcos Teles"], "Otávio Prado", "Daniel Moreira", "Hugo Sales"),
    ("13 de Janeiro", "ISAÍAS 3-5", "Fábio Nunes", "Renan Leal", "Daniel Moreira", "Otávio Prado", "Caio Mendes",
     [("Lúcia Braga", "Renata Alves"), ("Renan Leal", None)], ["Visitante Externo", "Fábio Nunes"], "Marcos Teles", "Caio Mendes", "Daniel Moreira"),
    ("20 de Janeiro", "ISAÍAS 6-8", "Marcos Teles", "Hugo Sales", "Fábio Nunes", "Daniel Moreira", "Otavio Prado",
     [("Hugo Sales", "Renan Leal")], ["Daniel Moreira"], "Marcos Teles", "Fabio Nunes", "Renan Leal"),
]

def main(path, final_style):
    c = canvas.Canvas(path, pagesize=A4)
    W, H = A4
    y = H - 50
    def put(x, text, size=10, bold=False):
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size); c.drawString(x, y, text)
    def right(text, size=10):
        c.setFont("Helvetica", size); c.drawString(W - 50 - stringWidth(text, "Helvetica", size), y, text)
    for date, book, chair, prayer, tre, gem, read, ministry, living, cond, reader, final in WEEKS:
        if y < 330: c.showPage(); y = H - 50
        put(50, f"{date} | {book}", 11, True); right(f"Presidente: {chair}"); y -= 18
        put(50, "Cântico 12", 10); y -= 16
        put(50, "Comentários iniciais (1 min)"); right(f"Oração: {prayer}"); y -= 20
        put(50, "TESOUROS DA PALAVRA DE DEUS", 11, True); y -= 18
        put(50, "1. O dia de Jeová virá na hora certa (10 min)"); right(tre); y -= 16
        put(50, "2. Joias espirituais (10 min)"); right(gem); y -= 16
        put(50, "3. Leitura da Bíblia (4 min)"); right(read); y -= 20
        put(50, "FAÇA SEU MELHOR NO MINISTÉRIO", 11, True); y -= 18
        for n, (a, b) in enumerate(ministry):
            put(50, f"{4+n}. Iniciando conversas (3 min)"); put(300, a)
            if b: put(440, b)
            y -= 16
        y -= 4; put(50, "NOSSA VIDA CRISTÃ", 11, True); y -= 18
        put(50, "Cântico 139"); y -= 16
        for n, a in enumerate(living):
            put(50, f"{7+n}. Imagine o resultado (15 min)"); right(a); y -= 16
        put(50, "8. Estudo bíblico de congregação (30 min)"); put(300, cond); put(440, reader); y -= 16
        put(50, "Comentários finais (3 min)"); y -= 16
        if final_style == "song": put(50, f"Cântico 154 e oração {final}")
        else: put(50, "Oração"); right(final)
        y -= 34
    c.save()

main(sys.argv[1], sys.argv[2])
