#!/usr/bin/env python3
"""scripts/build_thumbs.py - write 240x150 contact-sheet tiles for the hero wall.

The hero backdrop is a wall of real catalogue previews. Full previews are 640-1280px
wide, so they cannot be shown large without upscaling; a small tile is always
downscaled and therefore always sharp.

Inputs : data/catalog-meta.json, assets/previews/*  (local_rel / poster_rel stills)
Output : assets/thumbs/<sanitised id>.webp

Cards whose only preview is a video without a poster are skipped: there is no still
to downscale. The wall picks from whatever exists.

Optional helper, like the other Python tools here: needs Pillow. Run it again after
the catalogue changes; existing tiles are kept unless --force is passed.
"""
import json
import os
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = os.path.join(ROOT, 'data', 'catalog-meta.json')
OUT = os.path.join(ROOT, 'assets', 'thumbs')
SIZE = (240, 150)
QUALITY = 62


def sanitise(card_id):
    return ''.join(c if (c.isalnum() or c in '._-') else '_' for c in card_id)


def still_for(card):
    """Return the best still on disk for a card, or None when it only has a video."""
    for rel in (card.get('poster_rel'), card.get('local_rel')):
        if not rel:
            continue
        ext = os.path.splitext(rel)[1].lower()
        if ext in ('.webp', '.png', '.jpg', '.jpeg', '.gif'):
            abs_path = os.path.join(ROOT, rel)
            if os.path.exists(abs_path):
                return abs_path
    return None


def main():
    force = '--force' in sys.argv
    cards = json.load(open(META, encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)

    written = kept = skipped = failed = 0
    for card in cards:
        target = os.path.join(OUT, sanitise(card['id']) + '.webp')
        if os.path.exists(target) and not force:
            kept += 1
            continue
        src = still_for(card)
        if not src:
            skipped += 1
            continue
        try:
            with Image.open(src) as im:
                tile = ImageOps.fit(im.convert('RGB'), SIZE, Image.LANCZOS)
                tile.save(target, 'WEBP', quality=QUALITY, method=6)
            written += 1
        except Exception as exc:  # a single unreadable preview must not stop the run
            failed += 1
            print('  failed ' + card['id'] + ': ' + str(exc))

    total = len([f for f in os.listdir(OUT) if f.endswith('.webp')])
    size_mb = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1048576
    print('thumbs: wrote %d, kept %d, no still %d, failed %d -> %d files, %.1f MB'
          % (written, kept, skipped, failed, total, size_mb))


if __name__ == '__main__':
    main()
