# Transforme le modèle appris en deux petits fichiers lus par app/js/logique/reseau-neurones.js.
# C:/Cairn-IA/venv/Scripts/python outils/poissons-ia/exporter.py C:/Cairn-IA app/ia
import json, sys
from pathlib import Path
import numpy as np, torch, timm
src, but = Path(sys.argv[1]), Path(sys.argv[2])
d = torch.load(src / 'modele.pt', weights_only=True); norme = lambda x: (x - torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)) / torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1); classes = d['classes']
m = timm.create_model(d['base'], num_classes=len(classes)); m.load_state_dict(d['poids']); m.eval(); T = d.get('temperature', 1.0)
blob, couches = bytearray(), []
def poser(a, pas=4):
    while len(blob) % pas: blob.append(0)
    p = len(blob); blob.extend(a.tobytes()); return p
def conv(c, bn=None, acte=None):
    w = (c.weight if c.weight.dim() == 4 else c.weight[:, :, None, None]).detach().numpy().astype(np.float64); b = c.bias.detach().numpy().astype(np.float64) if c.bias is not None else np.zeros(w.shape[0])
    if bn is not None:
        s = bn.weight.detach().numpy() / np.sqrt(bn.running_var.numpy() + bn.eps); w = w * s[:, None, None, None]; b = b * s + bn.bias.detach().numpy() - bn.running_mean.numpy() * s
    e = np.maximum(np.abs(w).reshape(w.shape[0], -1).max(1) / 127, 1e-9); q = np.clip(np.round(w / e[:, None, None, None]), -127, 127).astype(np.int8)
    # On remet les poids arrondis dans le modèle : la réponse attendue par les tests est celle que le téléphone doit donner.
    r = q * e[:, None, None, None] / (s[:, None, None, None] if bn is not None else 1)
    c.weight.data = torch.from_numpy(r.astype(np.float32)).reshape(c.weight.shape)
    g = getattr(c, 'groups', 1); pas = c.stride[0] if hasattr(c, 'stride') else 1
    couches.append(dict(op='conv', entree=w.shape[1] * g, sortie=w.shape[0], k=w.shape[2], pas=pas, groupes=g, acte=acte, poids=poser(q, 1), echelles=poser(e.astype(np.float32)), biais=poser(b.astype(np.float32))))
nom = lambda a: {'Hardswish': 'hswish', 'HardSwish': 'hswish', 'ReLU': 'relu', 'Identity': None}.get(type(a).__name__) or ('hswish' if 'wish' in type(a).__name__ else 'relu' if 'ReLU' in type(a).__name__ else None)
acte = lambda bn: nom(bn.act) if hasattr(bn, 'act') else None
op = lambda o: couches.append(dict(op=o))
def se(s):
    if type(s).__name__ == 'Identity': return
    op('resumer'); conv(s.conv_reduce, None, 'relu'); conv(s.conv_expand, None, 'hsig'); op('doser')
conv(m.conv_stem, m.bn1, acte(m.bn1))
for et in m.blocks:
    for b in et:
        t = type(b).__name__
        if t == 'ConvBnAct': conv(b.conv, b.bn1, acte(b.bn1)); continue
        if b.has_skip: op('garder')
        if t == 'UniversalInvertedResidual':
            for x in (b.dw_start, b.pw_exp, b.dw_mid):
                if type(x).__name__ != 'Identity': conv(x.conv, x.bn, acte(x.bn))
            se(b.se); conv(b.pw_proj.conv, b.pw_proj.bn)
            if type(b.dw_end).__name__ != 'Identity': conv(b.dw_end.conv, b.dw_end.bn)
        elif t == 'EdgeResidual': conv(b.conv_exp, b.bn1, acte(b.bn1)); se(b.se); conv(b.conv_pwl, b.bn2)
        elif t == 'InvertedResidual': conv(b.conv_pw, b.bn1, acte(b.bn1)); conv(b.conv_dw, b.bn2, acte(b.bn2)); se(b.se); conv(b.conv_pwl, b.bn3)
        else: conv(b.conv_dw, b.bn1, acte(b.bn1)); se(b.se); conv(b.conv_pw, b.bn2)
        if b.has_skip: op('ajouter')
op('moyenne'); conv(m.conv_head, m.norm_head, acte(m.norm_head)); conv(m.classifier)
but.mkdir(parents=True, exist_ok=True); (but / 'poissons.bin').write_bytes(blob)
(but / 'poissons.json').write_text(json.dumps(dict(taille=d['taille'], temperature=round(T, 3), norme=[[0.485, 0.456, 0.406], [0.229, 0.224, 0.225]], classes=classes, octets=len(blob), couches=couches), separators=(',', ':')) + '\n', encoding='utf8', newline='\n')
x = torch.rand(1, 3, d['taille'], d['taille'], generator=torch.Generator().manual_seed(3)); (src / 'essai.bin').write_bytes(x.numpy().astype(np.float32).tobytes())
(src / 'essai.json').write_text(json.dumps((m(norme(x)) / T).softmax(1)[0].tolist()))
import hashlib
v = hashlib.sha256(bytes(blob) + (but / 'poissons.json').read_bytes()).hexdigest()[:10]
Path('app/js/config/poissons-ia.js').write_text(f"export const VERSION_IA = '{v}'; // écrit par outils/poissons-ia/exporter.py\n", encoding='utf8', newline='\n')
# Une petite image inventée pour les tests : la réponse attendue vient du modèle d'origine.
import base64
petit = torch.randint(0, 256, (40, 40, 3), generator=torch.Generator().manual_seed(5), dtype=torch.uint8); grand = petit.permute(2, 0, 1).float().div(255).repeat_interleave(8, 1).repeat_interleave(8, 2)[None]
Path('tests/poisson-essai.json').write_text(json.dumps(dict(taille=40, rgb=base64.b64encode(petit.numpy().tobytes()).decode(), attendu=[round(a, 4) for a in (m(norme(grand)) / T).softmax(1)[0].tolist()])) + '\n', encoding='utf8', newline='\n')
print('octets', len(blob), 'couches', len(couches), 'version', v)
