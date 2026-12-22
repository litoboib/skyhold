"""Makes a light copy of a very detailed model (Tripo's full downloads have a million triangles).

Shrinking such a model the usual way, hundreds of times lighter, has to join triangles across the
cuts in its picture, and the picture is scrambled into veins and stripes. So this makes a new
light shape, cuts a new picture for it, and paints that picture by looking up, for each of its
points, the nearest place on the detailed model. (Not for a rigged model: its skeleton is lost.)

  python3 -m venv .venv && .venv/bin/pip install numpy scipy pillow xatlas fast-simplification
  .venv/bin/python scripts/bake3d.py big.glb tools/greybox/name.glb 3000 1024

The arguments: the download, the copy to write, how many triangles, and the picture's side. The
copy stands where the download stood, so nothing has to be placed again. Then run
scripts/stonebridgedata.mjs and scripts/townpacks.mjs.
"""

import io
import json
import struct
import sys

import fast_simplification
import numpy as np
import xatlas
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree

KINDS = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}


def read(path):
    """The corners, picture places, triangles and picture of a plain GLB with one material."""
    data = open(path, "rb").read()
    size = struct.unpack("<I", data[12:16])[0]
    doc = json.loads(data[20 : 20 + size])
    blob = data[28 + size :]

    def view(i):
        v = doc["bufferViews"][i]
        start = v.get("byteOffset", 0)
        return blob[start : start + v["byteLength"]], v.get("byteStride")

    def accessor(i):
        a = doc["accessors"][i]
        raw, stride = view(a["bufferView"])
        kind, wide = np.dtype(KINDS[a["componentType"]]), WIDTH[a["type"]]
        raw = raw[a.get("byteOffset", 0) :]
        size = kind.itemsize * wide
        rows = np.lib.stride_tricks.as_strided(
            np.frombuffer(raw, np.uint8), (a["count"], size), (stride or size, 1)
        )
        return np.frombuffer(rows.tobytes(), kind).reshape(-1, wide)

    if len(doc["meshes"]) != 1 or len(doc["meshes"][0]["primitives"]) != 1:
        raise SystemExit("bake3d: this model is in several parts; join them first")
    node = next(n for n in doc["nodes"] if "mesh" in n)
    if "matrix" in node or "rotation" in node:
        raise SystemExit("bake3d: this model is turned; apply its turn first")
    prim = doc["meshes"][0]["primitives"][0]
    at = accessor(prim["attributes"]["POSITION"]).astype(np.float64)
    at = at * node.get("scale", [1, 1, 1]) + node.get("translation", [0, 0, 0])
    texture = doc["materials"][prim["material"]]["pbrMetallicRoughness"]["baseColorTexture"]
    image = doc["images"][doc["textures"][texture["index"]]["source"]]
    picture = Image.open(io.BytesIO(view(image["bufferView"])[0])).convert("RGB")
    uv = accessor(prim["attributes"]["TEXCOORD_0"]).astype(np.float64)
    return at, uv, accessor(prim["indices"]).reshape(-1, 3).astype(np.int64), picture


def lighter(at, tri, want):
    """The same shape with `want` triangles, its corners joined across the old picture's cuts."""
    keys = np.round(at / (np.ptp(at, axis=0).max() * 1e-5)).astype(np.int64)
    _, first, same = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    tri = same.reshape(-1)[tri]
    keep = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
    points, faces = fast_simplification.simplify(
        at[first].astype(np.float32), tri[keep].astype(np.int32), target_count=want
    )
    return points.astype(np.float32), faces.astype(np.uint32)


def faces_look(at, tri):
    """The way each triangle faces."""
    out = np.cross(at[tri[:, 1]] - at[tri[:, 0]], at[tri[:, 2]] - at[tri[:, 0]])
    return out / np.maximum(np.linalg.norm(out, axis=1), 1e-12)[:, None]


def lookup(points, look, at, uv, tri, picture):
    """The detailed model's colour at the place on it nearest to each point, on the side that
    faces the same way (look): thin cloth has another colour just behind it."""
    corners = at[tri]
    _, few = cKDTree(corners.mean(axis=1)).query(points, k=8, workers=2)
    same = np.einsum("ijk,ik->ij", faces_look(at, tri)[few], look) > 0.2
    near = few[np.arange(len(few)), np.argmax(same, axis=1)]
    a, b, c = corners[near, 0], corners[near, 1], corners[near, 2]
    u, v, w = b - a, c - a, points - a
    uu, uv_, vv = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1)
    wu, wv = (w * u).sum(1), (w * v).sum(1)
    det = uu * vv - uv_ * uv_
    det[det == 0] = 1
    s = np.clip((vv * wu - uv_ * wv) / det, 0, 1)
    t = np.clip((uu * wv - uv_ * wu) / det, 0, 1 - s)
    spot = uv[tri[near]]
    spot = spot[:, 0] * (1 - s - t)[:, None] + spot[:, 1] * s[:, None] + spot[:, 2] * t[:, None]
    pixels = np.asarray(picture)
    high, wide = pixels.shape[:2]
    x = np.clip((spot[:, 0] * wide).astype(int), 0, wide - 1)
    y = np.clip((spot[:, 1] * high).astype(int), 0, high - 1)
    return pixels[y, x]


def paint(points, faces, uv, side, source):
    """The new picture, `side` points wide, its empty places filled from their neighbours."""
    big = side * 2
    where, colours_at, looks = [], [], []
    ways = faces_look(points.astype(np.float64), faces)
    for corner, place, way in zip(uv[faces] * big - 0.5, points[faces], ways):
        lo = np.maximum(np.floor(corner.min(0)).astype(int), 0)
        hi = np.minimum(np.ceil(corner.max(0)).astype(int), big - 1)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        (ax, ay), (bx, by), (cx, cy) = corner
        area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if area == 0:
            continue
        s = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area
        t = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area
        inside = (s >= -0.05) & (t >= -0.05) & (s + t <= 1.05)
        s, t = s[inside][:, None], t[inside][:, None]
        where.append(np.stack([y[inside], x[inside]], 1))
        colours_at.append(place[0] * s + place[1] * t + place[2] * (1 - s - t))
        looks.append(np.broadcast_to(way, (len(s), 3)))
    where, colours_at = np.concatenate(where), np.concatenate(colours_at)
    out = np.zeros((big, big, 4), np.uint8)
    out[where[:, 0], where[:, 1], :3] = lookup(
        colours_at, np.concatenate(looks), *source
    )
    out[where[:, 0], where[:, 1], 3] = 255
    image = Image.fromarray(out)
    # Round each piece the colours run on outwards, so no dark line shows at its edges.
    for _ in range(12):
        seen = np.asarray(image.getchannel("A")) > 0
        soft = np.asarray(image.convert("RGBa").filter(ImageFilter.BoxBlur(1)).convert("RGBA"))
        both = np.where(seen[..., None], np.asarray(image), soft).copy()
        both[..., 3] = np.where(both[..., 3] > 0, 255, 0)
        image = Image.fromarray(both)
    return image.convert("RGB").resize((side, side), Image.LANCZOS)


def write(path, points, uv, faces, image):
    packed = io.BytesIO()
    image.save(packed, "WEBP", quality=88, method=6)
    parts = [points.astype("<f4"), uv.astype("<f4"), faces.astype("<u4")]
    blob, views = b"", []
    for raw in [p.tobytes() for p in parts] + [packed.getvalue()]:
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw)})
        blob += raw + b"\0" * (-len(raw) % 4)
    lo, hi = points.min(0).tolist(), points.max(0).tolist()
    count = len(points)
    doc = {
        "asset": {"version": "2.0"},
        "extensionsUsed": ["EXT_texture_webp"],
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [
            {
                "primitives": [
                    {"attributes": {"POSITION": 0, "TEXCOORD_0": 1}, "indices": 2, "material": 0}
                ]
            }
        ],
        "materials": [
            {"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}}
        ],
        "textures": [{"extensions": {"EXT_texture_webp": {"source": 0}}}],
        "images": [{"bufferView": 3, "mimeType": "image/webp"}],
        "accessors": [
            {
                "bufferView": 0,
                "componentType": 5126,
                "count": count,
                "type": "VEC3",
                "min": lo,
                "max": hi,
            },
            {"bufferView": 1, "componentType": 5126, "count": count, "type": "VEC2"},
            {"bufferView": 2, "componentType": 5125, "count": faces.size, "type": "SCALAR"},
        ],
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)))
        f.write(struct.pack("<I4s", len(head), b"JSON") + head)
        f.write(struct.pack("<I4s", len(blob), b"BIN\0") + blob)


def main():
    source, target, want, side = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    at, uv, tri, picture = read(source)
    points, faces = lighter(at, tri, want)
    atlas = xatlas.Atlas()
    atlas.add_mesh(points, faces)
    pack = xatlas.PackOptions()
    pack.resolution, pack.padding, pack.bilinear = side, 6, True
    atlas.generate(pack_options=pack)
    came, faces, places = atlas[0]
    points = points[came]
    image = paint(points, faces, places, side, (at, uv, tri, picture))
    write(target, points, places, faces, image)
    print(f"{target}: {len(tri)} -> {len(faces)} triangles, {atlas.chart_count} pieces of picture")


if __name__ == "__main__":
    main()
