"""Fits every painted angle of the car to one smooth turn (used by slice.py).

The painter's frames each have the back, roof and side of the car a little off from where a
steady turn would put them, which shows as wobbles and jumps. A car's `shape` is how much
shows beyond each lamp, the width across the lamps, how far the rear window has swung from
the middle of the lamps, and the lamps' tilt and height off the road. `Turn` is the smooth path of each, and
`redraw` moves a painted car from its own shape to the path's. src/engine/carPose.ts does the
same between frames as the game runs, so keep the two alike.
"""
import numpy as np

FULL = np.radians(42)
BASE, ROOF = 56, 7   # the roof's swing starts at this row and is all there by this one


def rear_window(s, alpha):
    """The middle of the rear window: what the eye follows (the roof's outline takes in the side window too)"""
    top = np.where((alpha > .5).sum(1) > 20)[0][0]; r, g, b = s[..., 0], s[..., 1], s[..., 2]
    glass = (alpha > .5) & (b > r + 25) & (b > 90) & (g > r); at = []
    for y in range(top + 9, top + 24):
        xs, panes = np.where(glass[y])[0], []
        for x in xs:
            if panes and x - panes[-1][1] <= 4: panes[-1][1] = x
            else: panes.append([x, x])
        if panes:
            a, b = max(panes, key=lambda q: q[1] - q[0])
            if b - a > 45: at.append((a + b) / 2)
    return np.median(at)


def shape(m, s, alpha, ground, roof=None):
    l, r = m['left'][0], m['right'][1]; roof = rear_window(s, alpha) if roof is None else roof
    mids = [(min(m['top'][q[0]:q[1]]) + max(m['bot'][q[0]:q[1]])) / 2 for q in (m['left'], m['right'])]
    return dict(left=l - m['c0'], span=r - l, right=m['c1'] + 1 - r, roof=roof - (l + r) / 2, tilt=mids[1] - mids[0], lamp=ground - sum(mids) / 2)


class Turn:
    def __init__(self, yaws, shapes):
        """Each part as start + b * turn + c * turn^2 (turn 0 to 1), the same to both sides"""
        mid = len(yaws) // 2; u = np.abs(yaws) / FULL; side = np.sign(yaws); straight = shapes[mid]
        def fit(start, values):
            M = np.stack([u, u * u], 1)[side != 0]; v = np.array(values, float)[side != 0] - start
            return [float(start), *(float(c) for c in np.linalg.lstsq(M, v, rcond=None)[0])]
        pick = lambda a, b: [s[a if k > 0 else b] for s, k in zip(shapes, side)]
        edge = (straight['left'] + straight['right']) / 2
        self.paths = dict(
            near=fit(edge, pick('left', 'right')), far=fit(edge, pick('right', 'left')),
            span=fit(straight['span'], [s['span'] for s in shapes]), lamp=fit(straight['lamp'], [s['lamp'] for s in shapes]),
            roof=fit(0, [s['roof'] * k for s, k in zip(shapes, side)]), tilt=fit(0, [s['tilt'] * k for s, k in zip(shapes, side)]))

    def at(self, yaw):
        u = abs(yaw) / FULL; p = {k: c[0] + c[1] * u + c[2] * u * u for k, c in self.paths.items()}
        a, b, k = ('near', 'far', 1) if yaw >= 0 else ('far', 'near', -1)
        return dict(left=p[a], span=p['span'], right=p[b], roof=p['roof'] * k, tilt=p['tilt'] * k, lamp=p['lamp'])


def redraw(s, alpha, own, x0, ground, want, W, H, GROUND):
    """`s` is twice the size of the measurements. x0: its left edge, ground: where its tyres stand"""
    ends = lambda q, x: np.cumsum([x, q['left'], q['span'], q['right']])
    e, f = ends(own, x0), ends(want, W / 2 - (want['left'] + want['span'] + want['right']) / 2)
    mid, mid0 = (f[1] + f[2]) / 2, (e[1] + e[2]) / 2
    tall = want['lamp'] / own['lamp']; lean = want['tilt'] / want['span'] - own['tilt'] * tall / want['span']
    swing = mid + want['roof'] - np.interp(mid0 + own['roof'], e, f)
    far = lambda a: np.r_[a[0] - 60, a, a[-1] + 60]
    X, Y = np.meshgrid((np.arange(W * 2) + .5) / 2 - .5, (np.arange(H * 2) + .5) / 2 - .5)
    y = Y - lean * (X - mid)
    x = np.interp(X - swing * np.maximum(0, (BASE - y) / (BASE - ROOF)), far(f), far(e)); y = ground + (y - GROUND) / tall
    c = np.pad(np.dstack([s * alpha[..., None], alpha]), ((4, 4), (4, 4), (0, 0)))
    x, y = x * 2 + .5 + 4, y * 2 + .5 + 4; h, w = alpha.shape
    x, y = np.clip(x, 0, w + 6), np.clip(y, 0, h + 6)
    i, j = x.astype(int), y.astype(int); u, v = (x - i)[..., None], (y - j)[..., None]
    c = (c[j, i] * (1 - u) + c[j, i + 1] * u) * (1 - v) + (c[j + 1, i] * (1 - u) + c[j + 1, i + 1] * u) * v
    c = c.reshape(H, 2, W, 2, 4).mean((1, 3)); k = c[..., 3]
    return np.clip(c[..., :3] / np.maximum(k, .05)[..., None], 0, 255), np.where(k < .08, 0, np.where(k > .94, 1, k))
