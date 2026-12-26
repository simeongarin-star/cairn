# Apprend à reconnaître les poissons. Écrit modele.pt et examen.pt à côté des photos ; exporter.py en fait ensuite les fichiers de l’appli (app/ia).
# python outils/poissons-ia/apprendre.py C:/Cairn-IA/photos [epoques]
# Coupé en route ? La même commande reprend où il en était (reprise.pt, effacé à la fin).
# Si professeur.pt existe (voir professeur.py), le petit modèle apprend aussi à répondre comme le grand : il devient nettement meilleur.
import sys, time
import torch, timm
import torch.nn.functional as F
from professeur import E, M, Professeur, bilan, charger, dossier, noter, tirage, vues

BASE, DOUCEUR, LOT = 'mobilenetv4_conv_medium.e250_r384_in12k_ft_in1k', 2.0, 96
REGARD = 320  # taille des photos dans l'appli : un peu plus grande qu'à l'entraînement, la note est meilleure (70 % au lieu de 66 %)
VITESSE, TETE = 6e-5, 3e-3  # à 1e-3, ce modèle oublie tout ce qu'il savait et ne remonte jamais
class Petit(torch.nn.Module):  # reçoit des valeurs de 0 à 1, comme l'appli
    def __init__(s, n):
        super().__init__(); s.corps = timm.create_model(BASE, pretrained=True, num_classes=n, drop_rate=0.2, drop_path_rate=0.05); [torch.nn.init.zeros_(p) for p in s.corps.classifier.parameters()]; s.register_buffer('m', M); s.register_buffer('e', E)
    def forward(s, x): return s.corps((x - s.m) / s.e)
def main():
    torch.manual_seed(7); epoques = int(sys.argv[2]) if len(sys.argv) > 2 else 60
    classes, im, place, y, exa = charger(); ia, pa, ya, ie, ye = im[~exa], place[~exa], y[~exa], im[exa], y[exa]
    print('apprentissage', len(ia), 'examen', len(ie), 'classes', len(classes), flush=True)
    m = Petit(len(classes)).cuda().to(memory_format=torch.channels_last)
    prof, fichier = None, dossier.parent / 'professeur.pt'
    if fichier.exists():
        prof = Professeur(len(classes)).cuda(); prof.load_state_dict(torch.load(fichier)['poids']); prof.eval(); print('professeur', bilan(noter(prof, ie), ye), flush=True)
    tete = [p for k, p in m.named_parameters() if 'classifier' in k]; reste = [p for k, p in m.named_parameters() if 'classifier' not in k]
    opt = torch.optim.AdamW([{'params': reste, 'lr': VITESSE}, {'params': tete, 'lr': TETE}], weight_decay=0.03); par = len(ia) // LOT
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, [VITESSE, TETE], total_steps=epoques * par, pct_start=0.1); ema = timm.utils.ModelEmaV3(m, decay=0.998); echelle = torch.amp.GradScaler('cuda', enabled=False)
    reprise, depart = dossier.parent / 'reprise.pt', 0; etats = dict(m=m, opt=opt, sch=sch, ema=ema, echelle=echelle)
    if reprise.exists():
        d = torch.load(reprise, weights_only=False)
        if d['base'] == BASE and d['epoques'] == epoques: [x.load_state_dict(d[k]) for k, x in etats.items()]; depart = d['fait']; print('reprise au tour', depart, flush=True)
    for e in range(depart, epoques):
        t0 = time.time(); m.train(); ordre = tirage(ya, len(classes))
        for i in range(par):
            k = ordre[i * LOT:(i + 1) * LOT]; x, v = vues(ia[k].cuda(non_blocking=True), pa[k].cuda()), ya[k].cuda()
            if prof:
                with torch.no_grad(), torch.autocast('cuda', torch.bfloat16): cible = (prof(x).float() / DOUCEUR).softmax(1)
            with torch.autocast('cuda', torch.bfloat16): s = m(x.to(memory_format=torch.channels_last))
            l = F.cross_entropy(s.float(), v, label_smoothing=0.1) if not prof else 0.15 * F.cross_entropy(s.float(), v) + 0.85 * DOUCEUR ** 2 * F.kl_div((s.float() / DOUCEUR).log_softmax(1), cible, reduction='batchmean')
            opt.zero_grad(set_to_none=True); echelle.scale(l).backward(); echelle.unscale_(opt); torch.nn.utils.clip_grad_norm_(m.parameters(), 2.0); echelle.step(opt); echelle.update(); sch.step(); ema.update(m)
        if e % 5 == 4 or e == epoques - 1:
            z = noter(ema.module, ie); print(f'{e + 1}/{epoques}', bilan(z, ye), f'{time.time() - t0:.0f}s', flush=True)
            if e == 4 and float((z.float().mean(1).argmax(1).cpu() == ye.cpu()).float().mean()) < 0.25: reprise.unlink(missing_ok=True); sys.exit('Il n’apprend pas : baisser VITESSE.')
        if e % 2 == 1:
            neuf = reprise.with_suffix('.neuf'); torch.save({k: x.state_dict() for k, x in etats.items()} | dict(base=BASE, epoques=epoques, fait=e + 1), neuf); neuf.replace(reprise)
    r = ema.module.eval(); l, v = noter(r, ie, REGARD), ye  # la photo et son miroir, comme dans l'appli
    T = min((t / 100 for t in range(30, 200, 2)), key=lambda t: float(-((l / t).softmax(2).mean(1)[range(len(v)), v] + 1e-9).log().mean()))  # pour que « 80 % » veuille dire 80 %
    p = (l / T).softmax(2).mean(1); torch.save({'base': BASE, 'poids': r.corps.state_dict(), 'classes': classes, 'temperature': T, 'taille': REGARD}, dossier.parent / 'modele.pt'); torch.save((p, v), dossier.parent / 'examen.pt'); reprise.unlink(missing_ok=True)
    a = classes.index('autre'); print('température', T)
    for s in (0.4, 0.6, 0.75, 0.9):
        q = (p.max(1).values >= s) & (p.argmax(1) != a); print(f"annoncé à {s:.0%} ou plus : {q.float().mean():.0%} des photos, juste {(p.argmax(1) == v)[q].float().mean():.1%}")
    b = p.argmax(1)
    for i, c in enumerate(classes):
        s = v == i; b2 = torch.bincount(b[s], minlength=len(classes)); b2[i] = 0
        print(f"{c:20} {int(s.sum()):4} juste {(b[s] == i).float().mean():.2f} dans les 3 {(p[s].topk(3).indices == i).any(1).float().mean():.2f} confondu {classes[b2.argmax()]} {b2.max()}")
if __name__ == '__main__': main()
