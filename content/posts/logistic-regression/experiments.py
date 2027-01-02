"""The data behind the figures in this post. Writes data.json and thumbnail.png.
All points are simulated.

uv run --with scikit-learn --with matplotlib python experiments.py
"""
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression

HERE = Path(__file__).parent
SEED = 13  # students: chosen so that the two groups overlap


def sigmoid(z):
    return 1 / (1 + np.exp(-z))


def students(seed=SEED):
    """Hours studied and pass/fail, the least-squares line, and gradient descent on the log loss."""
    rng = np.random.default_rng(seed)
    x = np.linspace(0.4, 9.6, 24)
    y = (rng.random(24) < sigmoid(1.1 * (x - 5))).astype(int)
    slope, icept = np.polyfit(x, y, 1)
    s = (x - x.mean()) / x.std()
    w = b = 0.0
    path = []
    for step in range(4001):
        p = sigmoid(w * s + b)
        if step in (0, 1, 2, 3, 5, 8, 12, 18, 27, 40, 60, 90, 140, 220, 400, 4000):
            ll = float(np.sum(np.where(y == 1, np.log(p), np.log(1 - p))))
            path.append({"w": w / x.std(), "b": b - w * x.mean() / x.std(), "ll": ll})
        w -= np.mean((p - y) * s)
        b -= np.mean(p - y)
    m = LogisticRegression(alpha=0, tol=1e-10, max_iter=10000).fit(s[:, None], y)
    assert np.allclose([m.coef_[0, 0], m.intercept_[0]], [w, b], atol=1e-3)  # same answer as scikit-learn
    return {"points": [[float(a), int(c)] for a, c in zip(x, y)], "line": [slope, icept], "path": path}


def boundary():
    """Two overlapping classes in the box [-1.5, 1.5] x [-1, 1], and the unpenalized fit."""
    rng = np.random.default_rng(2)
    X = np.vstack([rng.normal((-0.45, -0.2), (0.45, 0.33), (60, 2)), rng.normal((0.45, 0.2), (0.45, 0.33), (60, 2))])
    y = np.repeat([0, 1], 60)
    keep = (np.abs(X) < (1.45, 0.95)).all(1)
    X, y = X[keep], y[keep]
    m = LogisticRegression(alpha=0, tol=1e-10, max_iter=10000).fit(X, y)
    return {"points": pts(X, y), "w": m.coef_[0].tolist(), "b": float(m.intercept_[0])}


def three():
    """Three classes, the softmax fit, and the region where each class has the largest score."""
    rng = np.random.default_rng(1)
    X = np.vstack([rng.normal(c, 0.24, (35, 2)) for c in ((-0.48, -0.3), (0.5, -0.34), (0.02, 0.5))])
    y = np.repeat([0, 1, 2], 35)
    keep = (np.abs(X) < 0.96).all(1)
    X, y = X[keep], y[keep]
    m = LogisticRegression(alpha=1, tol=1e-10, max_iter=10000).fit(X, y)
    W, b = m.coef_, m.intercept_
    regions = []
    for k in range(3):
        poly = [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)]
        for j in range(3):
            if j != k:
                poly = clip(poly, W[k] - W[j], b[k] - b[j])
        regions.append([[float(u), float(v)] for u, v in poly])
    return {"points": pts(X, y), "W": W.tolist(), "b": b.tolist(), "regions": regions}


def clip(poly, n, c):
    """The part of a convex polygon where n.x + c >= 0."""
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        fp, fq = np.dot(n, p) + c, np.dot(n, q) + c
        if fp >= 0:
            out.append(p)
        if fp * fq < 0:
            t = fp / (fp - fq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


def pts(X, y):
    return [[float(a), float(b), int(c)] for (a, b), c in zip(X, y)]


def thumbnail(d):
    """The fitted curve over the students, without labels."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig = plt.figure(figsize=(8, 5.6), dpi=120, facecolor="#f7f6f2")
    ax = fig.add_axes([0, 0, 1, 1])
    fit = d["path"][-1]
    g = np.linspace(-1, 11, 300)
    for v in (0, 1):
        ax.axhline(v, color="#d6d0c4", lw=2)
    for x, y in d["points"]:
        p = sigmoid(fit["w"] * x + fit["b"])
        color = "#2f6b4f" if y else "#dc9a45"
        ax.plot([x, x], [y, p], color=color, lw=3, alpha=0.45)
        ax.plot(x, y, "^" if y else "o", color=color, ms=15, mec="#ffffff", mew=1.5, zorder=3)
    ax.plot(g, sigmoid(fit["w"] * g + fit["b"]), color="#1f1d1a", lw=5)
    ax.set(xlim=(-0.6, 10.6), ylim=(-0.4, 1.4)); ax.axis("off")
    fig.savefig(HERE / "thumbnail.png", facecolor=fig.get_facecolor())


def rnd(o):
    if isinstance(o, dict):
        return {k: rnd(v) for k, v in o.items()}
    if isinstance(o, list):
        return [rnd(v) for v in o]
    return round(float(o), 4) if isinstance(o, float) else o


if __name__ == "__main__":
    out = {"students": students(), "boundary": boundary(), "three": three()}
    thumbnail(out["students"])
    (HERE / "data.json").write_text(json.dumps(rnd(out), separators=(",", ":")))
    s = out["students"]
    print([(round(a, 1), c) for a, c in s["points"]], s["line"])
    for r in s["path"]: print({k: round(v, 3) for k, v in r.items()})
    print({k: v for k, v in out["boundary"].items() if k != "points"})
    print(out["three"]["W"], out["three"]["b"], out["three"]["regions"])
