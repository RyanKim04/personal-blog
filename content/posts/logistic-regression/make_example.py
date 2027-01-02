"""Builds the three-feature example: students.csv, the executed example.ipynb, and example.json
(the points, the fitted model and the boundary plane for the 3D figure).

uv run --with nbclient --with ipykernel --with pandas --with scikit-learn python make_example.py
"""
import json
import tempfile
from itertools import product
from pathlib import Path

import nbformat as nbf
import numpy as np
import pandas as pd
from nbclient import NotebookClient

HERE = Path(__file__).parent
BOX = {"hours": (0, 10), "missed": (0, 8), "sleep": (4, 9)}

CELLS = ["""
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

df = pd.read_csv("students.csv")
X = df[["hours", "missed", "sleep"]].to_numpy()
y = df["passed"].to_numpy()
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=100, random_state=0)

df.head()
""", """
def sigmoid(z):
    return 1 / (1 + np.exp(-z))

w, b = np.zeros(3), 0.0

for step in range(200_000):
    p = sigmoid(X_train @ w + b)
    error = p - y_train
    w -= 0.05 * X_train.T @ error / len(y_train)
    b -= 0.05 * error.mean()

print("w =", w.round(2).tolist())
print("b =", b.round(2))
""", """
from sklearn.linear_model import LogisticRegression

model = LogisticRegression().fit(X_train, y_train)

print("w =", model.coef_[0].round(2).tolist())
print("b =", model.intercept_[0].round(2))
""", """
print("odds ratios =", np.exp(w).round(2).tolist())
""", """
p_test = sigmoid(X_test @ w + b)
predicted = p_test >= 0.5

print("accuracy =", (predicted == y_test).mean())
""", """
# hours, missed, sleep
new_students = np.array([[5, 3, 7],
                         [5, 6, 7]])
p_new = sigmoid(new_students @ w + b)

print("probability =", p_new.round(2).tolist())
print("prediction =", (p_new >= 0.5).astype(int).tolist())
""", """
p_new = model.predict_proba(new_students)[:, 1]

print("probability =", p_new.round(2).tolist())
print("prediction =", model.predict(new_students).tolist())
"""]


def students():
    """300 simulated students. The true weights are 1.1, -1.1 and 0.7."""
    rng = np.random.default_rng(7)
    hours = rng.uniform(0, 10, 300).round(1)
    missed = rng.integers(0, 9, 300)
    sleep = rng.uniform(4, 9, 300).round(1)
    z = 1.1 * hours - 1.1 * missed + 0.7 * sleep - 5.65
    passed = (rng.random(300) < 1 / (1 + np.exp(-z))).astype(int)
    pd.DataFrame({"hours": hours, "missed": missed, "sleep": sleep, "passed": passed}).to_csv(HERE / "students.csv", index=False)


def plane(w, b):
    """Where w.x + b = 0 cuts the box, as an ordered polygon."""
    lo, hi = np.array(list(BOX.values()), float).T
    corners = [np.where(c, hi, lo) for c in product((0, 1), repeat=3)]
    cut = []
    for p in corners:
        for q in corners:
            if (p != q).sum() == 1 and tuple(p) < tuple(q):
                fp, fq = w @ p + b, w @ q + b
                if fp * fq < 0:
                    cut.append(p + fp / (fp - fq) * (q - p))
    cut = (np.array(cut) - lo) / (hi - lo)  # unit box, so angles make sense
    mid = cut.mean(0)
    u = cut[0] - mid
    v = np.cross(np.cross(u, cut[1] - mid), u)
    order = np.argsort([np.arctan2((c - mid) @ v / np.linalg.norm(v), (c - mid) @ u / np.linalg.norm(u)) for c in cut])
    return (cut[order] * (hi - lo) + lo).round(4).tolist()


if __name__ == "__main__":
    students()
    nb = nbf.v4.new_notebook(cells=[nbf.v4.new_code_cell(c.strip()) for c in CELLS])
    nb.metadata["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
    nb.metadata["language_info"] = {"name": "python"}
    # Goes through a temporary file: the dev server reloads example.json the moment it changes,
    # so it must only ever be written complete.
    tmp = Path(tempfile.mkdtemp()) / "model.json"
    export = f'import json; json.dump({{"w": w.tolist(), "b": float(b), "points": np.c_[X_train, y_train].tolist()}}, open({str(tmp)!r}, "w"))'
    nb.cells.append(nbf.v4.new_code_cell(export))  # the figure uses the notebook's own model
    NotebookClient(nb, kernel_name="python3", resources={"metadata": {"path": str(HERE)}}).execute()
    nb.cells.pop()
    nb.metadata["language_info"] = {"name": "python"}
    for c in nb.cells:
        c.metadata.pop("execution", None)
    nbf.write(nb, HERE / "example.ipynb")

    out = json.loads(tmp.read_text())
    out |= {"box": list(BOX.values()), "plane": plane(np.array(out["w"]), out["b"])}
    (HERE / "example.json").write_text(json.dumps(out, separators=(",", ":")))
    for c in nb.cells:
        for o in c.outputs:
            print(c.execution_count, o.get("text") or o["data"]["text/plain"])
    print(out["plane"])
