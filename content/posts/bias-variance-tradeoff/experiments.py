"""The data behind the figures in this post. Writes data.json and thumbnail.png.

uv run --with scikit-learn --with matplotlib python experiments.py
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.tree import DecisionTreeClassifier

HERE = Path(__file__).parent
NOISE = 0.15  # share of labels flipped at random: no model can beat 15% error
DEPTHS = list(range(1, 13))
# One cloud of shots for the bias/variance targets, an illustration rather than data.
SHOTS = [
    [-0.9, 0.35], [-0.62, -0.55], [-0.55, 0.8], [-0.4, 0.1], [-0.28, -0.95], [-0.2, 0.45], [-0.1, -0.3], [0.02, 0.98],
    [0.08, 0.12], [0.15, -0.62], [0.28, 0.55], [0.36, -0.12], [0.45, -0.88], [0.58, 0.3], [0.7, -0.4], [0.94, 0.16],
]


def truth(X):
    return (X[:, 1] > 0.55 * np.sin(np.pi * X[:, 0])).astype(int)


def make(n, seed):
    rng = np.random.default_rng(seed)
    X = rng.uniform(-1, 1, (n, 2))
    y = truth(X)
    return X, np.where(rng.random(n) < NOISE, 1 - y, y)


def tree(d):
    return DecisionTreeClassifier(max_depth=d, random_state=0)


def leaves(model):
    """Leaf rectangles [x0, y0, x1, y1, label] of a fitted 2-D tree."""
    t, out = model.tree_, []

    def walk(i, box):
        if t.children_left[i] == -1:
            out.append([round(float(v), 3) for v in box] + [int(np.argmax(t.value[i][0]))])
            return
        f, c = t.feature[i], t.threshold[i]
        left, right = list(box), list(box)
        left[2 + f] = right[f] = c
        walk(t.children_left[i], left)
        walk(t.children_right[i], right)

    walk(0, [-1, -1, 1, 1])
    return out


def explorer():
    X, y = make(200, 3)
    Xt, yt = make(20000, 999)
    rows = []
    for d in DEPTHS:
        m = tree(d).fit(X, y)
        rows.append({
            "depth": d, "train": 1 - m.score(X, y), "test": 1 - m.score(Xt, yt), "leaves": leaves(m),
            # indices of the plotted points this tree gets wrong
            "points_wrong": np.flatnonzero(m.predict(X) != y).tolist(),
            "fresh_wrong": np.flatnonzero(m.predict(Xt[:200]) != yt[:200]).tolist(),
        })
    pts = lambda X, y: [[round(float(a), 3), round(float(b), 3), int(c)] for (a, b), c in zip(X, y)]
    # "test" uses all 20,000 new points; the first 200 are the ones plotted
    return {"points": pts(X, y), "fresh": pts(Xt[:200], yt[:200]), "depths": rows}


def folds():
    """The five fold errors shown in the cross-validation diagram."""
    X, y = make(200, 3)
    cv = StratifiedKFold(5, shuffle=True, random_state=0)
    return (1 - cross_val_score(tree(3), X, y, cv=cv)).tolist()


def leakage():
    """Accuracy as validation points are copied into the training set of an unpruned tree."""
    rng = np.random.default_rng(0)

    def draw(n):
        X = rng.uniform(-1, 1, (n, 2))
        return X, truth(X) ^ (rng.random(n) < NOISE)

    (X, y), (Xv, yv), (Xn, yn) = draw(200), draw(200), draw(5000)
    rows = []
    for n in range(0, 201, 20):
        m = tree(None).fit(np.vstack([X, Xv[:n]]), np.concatenate([y, yv[:n]]))
        rows.append({"copied": n, "val": m.score(Xv, yv), "fresh": m.score(Xn, yn)})
    return rows


def thumbnail():
    """The bias/variance targets, without labels. Same layout as BiasVarianceTargets in Charts.tsx."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig = plt.figure(figsize=(8, 5.6), dpi=120, facecolor="#f7f6f2")
    ax = fig.add_axes([0, 0, 1, 1])
    for cx, spread in ((-1.12, 0.17), (1.12, 0.52)):
        for cy, (dx, dy) in ((1.12, (0, 0)), (-1.12, (-0.26, 0.46))):
            for r, fill in ((1, "#ffffff"), (0.7, "#e6e1d8"), (0.4, "#ffffff"), (0.17, "#dc9a45")):
                ax.add_patch(plt.Circle((cx, cy), r, fc=fill, ec="#a8a194", lw=0 if r < 0.2 else 1.5))
            for x, y in SHOTS:
                ax.add_patch(plt.Circle((cx + dx + x * spread, cy + dy - y * spread), 0.06, fc="#2f6b4f", ec="#ffffff", lw=1, zorder=3))
    ax.set(xlim=(-3.4, 3.4), ylim=(-2.38, 2.38)); ax.set_aspect("equal"); ax.axis("off")
    fig.savefig(HERE / "thumbnail.png", facecolor=fig.get_facecolor())


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as ex:
        jobs = {f.__name__: ex.submit(f) for f in (explorer, folds, leakage)}
        out = {k: j.result() for k, j in jobs.items()}
    thumbnail()
    out["shots"] = SHOTS
    rnd = lambda o: round(o, 4) if isinstance(o, float) else [rnd(v) for v in o] if isinstance(o, list) else {k: rnd(v) for k, v in o.items()} if isinstance(o, dict) else o
    (HERE / "data.json").write_text(json.dumps(rnd(out), separators=(",", ":")))
    for r in out["explorer"]["depths"]: print(r["depth"], round(r["train"], 3), round(r["test"], 3), len(r["leaves"]))
    print(out["folds"])
    for r in out["leakage"]: print({k: round(v, 3) for k, v in r.items()})
