# Étape facultative, avant apprendre.py : un grand modèle libre (DINOv2, Apache 2.0) apprend les mêmes poissons.
# Il est trop lourd pour un téléphone, mais il sert ensuite de professeur au petit. Écrit professeur.pt et images.npy à côté des photos.
# python outils/poissons-ia/professeur.py C:/Cairn-IA/photos
import json, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np, torch, timm
import torch.nn.functional as F
from PIL import Image

COTE, VUE, GRAND = 336, 256, 'vit_base_patch14_reg4_dinov2.lvd142m'
dossier = Path(sys.argv[1])
def lire(x):  # toute la photo dans un carré gris, et la place qu'elle y prend
    f = Image.new('RGB', (COTE, COTE), (128, 128, 128))
    try: im = Image.open(dossier / x['classe'] / f"{x['id']}.jpg").convert('RGB')
    except Exception: return np.asarray(f), (1.0, 1.0)
    e = COTE / max(im.size); im = im.resize((max(1, round(im.width * e)), max(1, round(im.height * e))), Image.BICUBIC)
    f.paste(im, ((COTE - im.width) // 2, (COTE - im.height) // 2)); return np.asarray(f), (im.width / COTE, im.height / COTE)
def charger():
    liste = [x for x in json.loads((dossier / 'liste.json').read_text(encoding='utf8')) if (dossier / x['classe'] / f"{x['id']}.jpg").exists()]
    classes = sorted({x['classe'] for x in liste})
    # Une personne est soit dans l'entraînement, soit dans l'examen, jamais dans les deux : sinon la note serait trop belle.
    examen = np.array([(x['auteur'] * 2654435761 % 2**32) / 2**32 < 0.18 for x in liste])
    cache = dossier.parent / 'images.npy', dossier.parent / 'places.npy'
    if not cache[0].exists() or len(np.load(cache[0], mmap_mode='r')) != len(liste):
        with ProcessPoolExecutor(10) as t: r = list(t.map(lire, liste, chunksize=32))
        np.save(cache[0], np.stack([a for a, _ in r])); np.save(cache[1], np.array([b for _, b in r], np.float32))
    return classes, torch.from_numpy(np.load(cache[0])).permute(0, 3, 1, 2), torch.from_numpy(np.load(cache[1])), torch.tensor([classes.index(x['classe']) for x in liste]), torch.from_numpy(examen)
def vues(im, place, taille=VUE):  # une vue au hasard de chaque photo : zoom, place, rotation, miroir, lumière
    n, d = len(im), im.device; u = lambda a, b: torch.rand(n, device=d) * (b - a) + a
    s = (u(0.3, 1.0)).sqrt(); r = torch.exp(u(-0.3, 0.3)); cadre = torch.where(u(0, 1) < 0.5, torch.ones(n, device=d), place.min(1).values * 1.05)
    sx, sy = (s * r.sqrt() * cadre).clamp(max=1.05), (s / r.sqrt() * cadre).clamp(max=1.05); a = u(-0.35, 0.35) * (u(0, 1) < 0.5)
    lx, ly = (place[:, 0] - sx).clamp(min=0), (place[:, 1] - sy).clamp(min=0); tx, ty = u(-1, 1) * lx, u(-1, 1) * ly; m = torch.where(u(0, 1) < 0.5, 1.0, -1.0)
    th = torch.stack([torch.stack([sx * a.cos() * m, -sy * a.sin(), tx], 1), torch.stack([sx * a.sin() * m, sy * a.cos(), ty], 1)], 1)
    x = im.float() / 255 - 0.502; x = F.grid_sample(x, F.affine_grid(th, (n, 3, taille, taille), align_corners=False), 'bilinear', 'zeros', align_corners=False, ) + 0.502
    g = lambda k: (torch.rand(n, k, 1, 1, device=d) * 2 - 1)
    x = x * (1 + 0.3 * g(1)); mo = x.mean((1, 2, 3), keepdim=True); x = (x - mo) * (1 + 0.3 * g(1)) + mo; gris = x.mean(1, keepdim=True); x = (x - gris) * (1 + 0.35 * g(1)) + gris; return (x * (1 + 0.05 * g(3))).clamp(0, 1)
entier = lambda im, t=VUE: F.interpolate(im.float() / 255, (t, t), mode='bilinear', antialias=True, align_corners=False)
M, E = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1), torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
class Professeur(torch.nn.Module):
    def __init__(s, n, taille=252):
        super().__init__(); s.taille = taille; s.corps = timm.create_model(GRAND, pretrained=True, num_classes=0, img_size=taille, drop_path_rate=0.1); s.tete = torch.nn.Linear(s.corps.num_features * 2, n); s.register_buffer('m', M); s.register_buffer('e', E)
    def forward(s, x):
        if x.shape[-1] != s.taille: x = F.interpolate(x, (s.taille, s.taille), mode='bilinear', align_corners=False)
        f = s.corps.forward_features((x - s.m) / s.e); k = s.corps.num_prefix_tokens; return s.tete(torch.cat([f[:, 0], f[:, k:].mean(1)], 1))
def noter(modele, im, taille=VUE):
    modele.eval(); L = []
    with torch.no_grad(), torch.autocast('cuda'):
        for i in range(0, len(im), 128): x = entier(im[i:i + 128].cuda(), taille); L.append(torch.stack([modele(x).float(), modele(x.flip(3)).float()], 1).cpu())
    return torch.cat(L)
def bilan(l, v): p = l.softmax(2).mean(1); return f"1er choix {(p.argmax(1) == v).float().mean():.3f} dans les 3 {(p.topk(3).indices == v[:, None]).any(1).float().mean():.3f}"
def tirage(v, n):
    w = 1 / torch.bincount(v, minlength=n).float()[v] ** 0.7; return torch.multinomial(w, len(v), replacement=True)

if __name__ == '__main__':
    t0 = time.time(); torch.manual_seed(7); classes, im, place, y, exa = charger(); print(f'images prêtes {time.time() - t0:.0f}s', flush=True)
    ia, pa, ya, ie, ye = im[~exa], place[~exa], y[~exa], im[exa], y[exa]; prof = Professeur(len(classes)).cuda()
    epoques = int(sys.argv[2]) if len(sys.argv) > 2 else 8; lot = 32; pas = epoques * (len(ia) // lot)
    # Les couches du début changent très peu, celles de la fin un peu plus : elles savent déjà beaucoup.
    groupes = [{'params': prof.tete.parameters(), 'lr': 1e-3}] + [{'params': b.parameters(), 'lr': 4e-5 * 0.75 ** (len(prof.corps.blocks) - 1 - i)} for i, b in enumerate(prof.corps.blocks)] + [{'params': prof.corps.norm.parameters(), 'lr': 4e-5}]
    for p in list(prof.corps.patch_embed.parameters()): p.requires_grad = False
    opt = torch.optim.AdamW(groupes, weight_decay=0.05); sch = torch.optim.lr_scheduler.OneCycleLR(opt, [g['lr'] for g in groupes], total_steps=pas, pct_start=0.15); ce = torch.nn.CrossEntropyLoss(label_smoothing=0.1)
    for e in range(epoques):
        prof.train(); ordre = tirage(ya, len(classes)); t0 = time.time()
        for i in range(len(ia) // lot):
            k = ordre[i * lot:(i + 1) * lot]; x = vues(ia[k].cuda(non_blocking=True), pa[k].cuda())
            with torch.autocast('cuda', torch.bfloat16): l = ce(prof(x).float(), ya[k].cuda())
            opt.zero_grad(set_to_none=True); l.backward(); torch.nn.utils.clip_grad_norm_(prof.parameters(), 1.0); opt.step(); sch.step()
        print(f'{e + 1}/{epoques}', bilan(noter(prof, ie), ye), f'{time.time() - t0:.0f}s', flush=True)
    torch.save({'poids': prof.state_dict(), 'classes': classes}, dossier.parent / 'professeur.pt')
