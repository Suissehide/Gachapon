#!/usr/bin/env python3
"""
Détoure le personnage de chaque carte pour le plateau de combat.

Convention côté front (combat/cutout.ts) : pour `cards/<slug>/XXX-001.png`,
l'image détourée est `cards/<slug>/XXX-001-cut.webp`, rognée au plus près. Une
carte sans image détourée s'affiche entière sur le plateau.

Le script part des variantes `-640.webp` produites par `cards-webp.py`, et ne
refait pas une image déjà présente dans le dossier de sortie.

Usage :
  pip install openvino pillow numpy scipy
  python3 cards-cutout.py <dossier_cards> <dossier_sortie> <modele.onnx> [ID ...]

  <dossier_cards>  la sortie de cards-webp.py (`…/cards`, un dossier par famille)
  <modele.onnx>    BiRefNet-general-epoch_244.onnx, depuis les « releases » de
                   https://github.com/danielgatis/rembg (environ 1 Go)
  ID               ne traite que ces cartes (`HUM-003 BOSS-010`)

Les sous-dossiers sont gardés tels quels. Attention aux monstres : le jeu les lit
dans `cards/monsters/<type>/` (`monsters/wolves/WOLF-001`, bestiary.definitions.ts),
alors que cards-webp.py les met tous à plat dans `cards/monsters/`. Les ranger par
type avant l'envoi.

Relire chaque image avant l'envoi : ailes, queues et flammes échappent parfois au
modèle, surtout sur fond sombre (une soixantaine reprises à la main sur les 759
premières). Une image corrigée après coup change de nom, le cache est d'un an.
"""
import sys
from pathlib import Path

import numpy as np
import openvino as ov
from PIL import Image
from scipy import ndimage

SIDE = 1024
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
QUALITY = 82
# Une tache plus petite que cette part du personnage est du décor.
MIN_PART = 0.015


def mask_of(model, image: Image.Image) -> np.ndarray:
    """Probabilité, de 0 à 1, que chaque pixel appartienne au personnage."""
    pixels = np.asarray(image.resize((SIDE, SIDE), Image.BILINEAR), np.float32) / 255
    batch = ((pixels - MEAN) / STD).transpose(2, 0, 1)[None]
    raw = model(batch)[model.outputs[-1]][0, 0]
    soft = Image.fromarray((255 / (1 + np.exp(-np.clip(raw, -50, 50)))).astype('uint8'))
    return np.asarray(soft.resize(image.size, Image.BILINEAR), np.float32) / 255


def clean(mask: np.ndarray) -> np.ndarray:
    """Bords francs, sans les taches de décor détachées du personnage."""
    alpha = np.clip((mask - 0.4) / 0.4, 0, 1)
    labels, count = ndimage.label(alpha > 0.3)
    if count == 0:
        return alpha
    sizes = ndimage.sum(alpha > 0.3, labels, range(1, count + 1))
    kept = np.isin(labels, 1 + np.flatnonzero(sizes > MIN_PART * sizes.max()))
    return alpha * ndimage.binary_dilation(kept, iterations=2)


def save_cutout(image: Image.Image, alpha: np.ndarray, out: Path) -> bool:
    layer = Image.fromarray((alpha * 255).astype('uint8'))
    box = layer.point(lambda v: 255 if v > 20 else 0).getbbox()
    if box is None:
        return False
    cut = image.convert('RGBA')
    cut.putalpha(layer)
    out.parent.mkdir(parents=True, exist_ok=True)
    cut.crop(box).save(out, 'WEBP', quality=QUALITY, method=6)
    return True


def main() -> None:
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(1)
    root, out_root, model_path = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    only = set(sys.argv[4:])
    model = ov.Core().compile_model(model_path, 'CPU')
    done = 0
    for src in sorted(root.rglob('*-640.webp')):
        card = src.name.removesuffix('-640.webp')
        out = out_root / 'cards' / src.parent.relative_to(root) / f'{card}-cut.webp'
        if out.exists() or (only and card not in only):
            continue
        image = Image.open(src).convert('RGB')
        if save_cutout(image, clean(mask_of(model, image)), out):
            done += 1
            print(card)
        else:
            print(f'!! {card}: aucun personnage trouvé')
    print(f'\n{done} images détourées dans {out_root / "cards"}')


if __name__ == '__main__':
    main()
