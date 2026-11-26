#!/usr/bin/env python3
"""Pipeline d'images Kevnoir : PNG bruts (générés par Codex) -> WebP optimisés pour le web/mobile.

Usage : python3 scripts/assets.py <dossier_png_bruts> [--placeholders]
Les noms bruts suivent la convention : p_<suspect>.png, l_<lieu>.png, o_<objet>.png, k_<titre|bureau|liege>.png
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.environ.get('KEVNOIR_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
PERSONS = ['vasseur', 'delorme', 'mbaye', 'carvalho', 'ferrand', 'saintaubin', 'moreau', 'lindqvist', 'cazal', 'diallo', 'brissac', 'marchal']
PLACES = ['salon', 'bibliotheque', 'docks', 'cabaret', 'atelier', 'serre', 'galerie', 'gazette']
ITEMS = ['coupepapier', 'chandelier', 'fiole', 'cordon', 'revolver', 'statuette', 'aiguille', 'cle_molette', 'lettre', 'dette', 'photo',
         'billet', 'megot', 'empreinte', 'bouton', 'mouchoir', 'montre', 'carnet', 'cle', 'cheveu', 'gant', 'boue', 'telegramme', 'verre']
ART = ['titre', 'bureau', 'liege']


def cover(im, w, h):
    r = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    x = (im.width - w) // 2
    y = (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def placeholder(w, h, label, alpha=False):
    im = Image.new('RGBA' if alpha else 'RGB', (w, h), (0, 0, 0, 0) if alpha else (20, 32, 51))
    d = ImageDraw.Draw(im)
    if alpha:
        d.ellipse((w * 0.2, h * 0.2, w * 0.8, h * 0.8), fill=(240, 179, 90, 255))
    else:
        for i in range(h):
            t = i / h
            d.line([(0, i), (w, i)], fill=(int(15 + 30 * t), int(28 + 20 * t), int(45 + 10 * t)))
        d.text((20, 20), label, fill=(255, 208, 138))
    return im


def save(im, path, q=80):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6)


def load(src, name):
    p = os.path.join(src, name + '.png') if src else ''
    if p and os.path.exists(p):
        return Image.open(p)
    return None


def main():
    src = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else None
    allow_ph = '--placeholders' in sys.argv
    missing = []

    def get(name, w, h, alpha=False):
        im = load(src, name)
        if im is None:
            missing.append(name)
            if not allow_ph:
                return None
            return placeholder(w, h, name, alpha)
        return im

    for p in PERSONS:
        im = get('p_' + p, 1024, 1024)
        if im is None: continue
        im = cover(im.convert('RGB'), 1024, 1024)
        save(im.resize((512, 512), Image.LANCZOS), f'{ROOT}/portraits/{p}-512.webp', 82)
        save(im.resize((256, 256), Image.LANCZOS), f'{ROOT}/portraits/{p}-256.webp', 80)
    for l in PLACES:
        im = get('l_' + l, 1920, 1080)
        if im is None: continue
        im = cover(im.convert('RGB'), 1920, 1080)
        save(im, f'{ROOT}/lieux/{l}-1920.webp', 78)
        save(im.resize((960, 540), Image.LANCZOS), f'{ROOT}/lieux/{l}-960.webp', 76)
    for o in ITEMS:
        im = get('o_' + o, 512, 512, alpha=True)
        if im is None: continue
        im = im.convert('RGBA')
        bbox = im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox() or (0, 0, im.width, im.height)
        im = im.crop(bbox)
        side = max(im.width, im.height)
        canvas = Image.new('RGBA', (int(side * 1.08), int(side * 1.08)), (0, 0, 0, 0))
        canvas.paste(im, ((canvas.width - im.width) // 2, (canvas.height - im.height) // 2))
        save(canvas.resize((256, 256), Image.LANCZOS), f'{ROOT}/objets/{o}.webp', 84)
    for a in ART:
        im = get('k_' + a, 1920, 1080)
        if im is None: continue
        im = cover(im.convert('RGB'), 1920, 1080)
        save(im, f'{ROOT}/ui/{a}-1920.webp', 78)
        save(im.resize((960, 540), Image.LANCZOS), f'{ROOT}/ui/{a}-960.webp', 76)
    # Icônes d'application (à partir de l'écran titre recadré)
    title = load(src, 'k_titre')
    base = cover(title.convert('RGB'), 1080, 1080) if title else placeholder(512, 512, 'K')
    for s in (192, 512):
        ic = base.resize((s, s), Image.LANCZOS).filter(ImageFilter.GaussianBlur(s / 160))
        d = ImageDraw.Draw(ic)
        d.rectangle((s * 0.06, s * 0.06, s * 0.94, s * 0.94), outline=(240, 179, 90), width=max(2, s // 64))
        os.makedirs(f'{ROOT}/ui', exist_ok=True)
        ic.save(f'{ROOT}/ui/icone-{s}.png', optimize=True)
    if missing:
        print('MANQUANTS :', ', '.join(missing))
    print('OK')


if __name__ == '__main__':
    main()
