# Prépare les photos des fiches : recadrées en 480 x 320, allégées, sans aucune donnée cachée, avec l'auteur et la licence de chacune.
# C:/Cairn-IA/venv/Scripts/python outils/poissons-ia/fiches.py C:/Cairn-IA/photos
import io, json, sys, urllib.request
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps
d = Path(sys.argv[1]); liste = {x['id']: x for x in json.loads((d / 'liste.json').read_text(encoding='utf8'))}
CHOIX = json.loads(Path('outils/poissons-ia/fiches.json').read_text(encoding='utf8'))  # poisson : [numéro de la photo, cadre gauche, haut, droite, bas de 0 à 1]
Path('app/photos').mkdir(exist_ok=True); lignes = []
for nom, (n, *cadre) in sorted(CHOIX.items()):
    x = liste[n]; assert x['classe'] == nom and x['licence'] in ('cc0', 'cc-by'), nom
    r = urllib.request.Request(x['url'].replace('/square.', '/large.'), headers={'User-Agent': 'fish-guide/1.0'})
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=30).read()))).convert('RGB')
    if cadre: g, h, dr, b = cadre; im = im.crop((int(g * im.width), int(h * im.height), int(dr * im.width), int(b * im.height)))
    if im.width / im.height > 1.6:  # très allongée : le poisson en entier, sur sa propre photo floutée
        fond = ImageOps.fit(im, (480, 320)).filter(ImageFilter.GaussianBlur(24)); p = ImageOps.contain(im, (480, 320), Image.LANCZOS); fond.paste(p, (0, (320 - p.height) // 2)); im = fond
    im = ImageOps.fit(im, (480, 320), Image.LANCZOS); propre = Image.new('RGB', im.size); propre.paste(im); propre.save(f'app/photos/{nom}.webp', quality=72, method=6)
    auteur = x['nom'].replace("'", '’'); lignes.append(f"  '{nom}': ['{auteur}', '{'CC0' if x['licence'] == 'cc0' else 'CC BY'}', {x['observation']}],")
Path('app/js/config/photos-poissons.js').write_text("// Écrit par outils/poissons-ia/fiches.py. Photos libres trouvées sur iNaturalist : [auteur, licence, numéro de l'observation].\nexport const PHOTOS_POISSONS = {\n" + '\n'.join(lignes) + '\n};\n', encoding='utf8', newline='\n')
print(len(lignes), 'photos', sum(p.stat().st_size for p in Path('app/photos').glob('*.webp')) // 1000, 'ko')
