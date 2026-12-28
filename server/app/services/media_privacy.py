"""Strip identifying metadata from uploaded images.

A photograph from a phone carries the GPS position it was taken at, the device,
its serial number and a timestamp. For a practice photographing private homes,
the coordinates alone disclose an address the website is careful not to print.

This works on the container formats directly and never re-encodes pixels, so
nothing is lost in quality and no imaging library is needed:

* JPEG — drops APP1 (EXIF/XMP), APP13 (IPTC/Photoshop), comments and the
  vendor APP segments. Keeps JFIF, the ICC colour profile and Adobe's APP14,
  which decoders need. The EXIF *orientation* is kept by writing back a minimal
  EXIF block holding only that tag, so portrait phone photos stay upright.
* PNG — drops eXIf, tEXt, iTXt, zTXt and tIME chunks.
* WebP — drops EXIF and XMP chunks and clears their flags in VP8X.

Anything it cannot parse confidently is returned unchanged rather than
corrupted; other formats (SVG, AVIF, PDF) pass through untouched.
"""

from __future__ import annotations

import struct

JPEG_DROP = {0xE1, 0xED, 0xFE} | set(range(0xE3, 0xEE)) | {0xEF}
PNG_DROP = {b"eXIf", b"tEXt", b"iTXt", b"zTXt", b"tIME"}
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def strip_metadata(data: bytes, mime: str) -> bytes:
    try:
        if mime == "image/jpeg":
            return _strip_jpeg(data)
        if mime == "image/png":
            return _strip_png(data)
        if mime == "image/webp":
            return _strip_webp(data)
        if mime == "model/gltf-binary":
            return _strip_glb(data)
    except (IndexError, ValueError, KeyError, struct.error):
        return data
    return data


# -------------------------------------------------------------------- GLB
GLB_MAGIC = b"glTF"
CHUNK_JSON = 0x4E4F534A
NAMED = (
    "accessors",
    "animations",
    "buffers",
    "bufferViews",
    "cameras",
    "images",
    "materials",
    "meshes",
    "nodes",
    "samplers",
    "scenes",
    "skins",
    "textures",
)


def _scrub(value):
    """Remove `extras` at every depth: exporters put custom properties there."""
    if isinstance(value, dict):
        return {k: _scrub(v) for k, v in value.items() if k != "extras"}
    if isinstance(value, list):
        return [_scrub(v) for v in value]
    return value


def _strip_glb(data: bytes) -> bytes:
    """Remove what a 3D model says about who made it and what it depicts.

    A model exported from a client's project carries the exporter and author
    (`asset.generator`, `asset.copyright`), custom properties (`extras`), and a
    name on every object — often the client's name, or a room's ("Sharma
    master bedroom"). The geometry and materials are kept exactly; only those
    labels go. The binary chunk is copied unchanged.
    """
    import json

    if data[:4] != GLB_MAGIC:
        return data
    version, _total = struct.unpack("<II", data[4:12])
    if version != 2:
        return data
    json_len, json_type = struct.unpack("<II", data[12:20])
    if json_type != CHUNK_JSON:
        return data
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    rest = data[20 + json_len :]  # the BIN chunk, header included

    doc = _scrub(doc)
    asset = doc.get("asset", {})
    doc["asset"] = {k: asset[k] for k in ("version", "minVersion") if k in asset} or {
        "version": "2.0"
    }
    for key in NAMED:
        for item in doc.get(key, []):
            if isinstance(item, dict):
                item.pop("name", None)

    body = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    body += b" " * (-len(body) % 4)  # JSON chunks are space-padded to 4 bytes
    out = (
        GLB_MAGIC
        + struct.pack("<II", 2, 12 + 8 + len(body) + len(rest))
        + struct.pack("<II", len(body), CHUNK_JSON)
        + body
        + rest
    )
    return out


# ------------------------------------------------------------------- JPEG
def _exif_orientation(tiff: bytes) -> int | None:
    """Read tag 0x0112 from IFD0 of a TIFF-structured EXIF payload."""
    if tiff[:2] == b"II":
        order = "<"
    elif tiff[:2] == b"MM":
        order = ">"
    else:
        return None
    (ifd,) = struct.unpack(order + "I", tiff[4:8])
    (count,) = struct.unpack(order + "H", tiff[ifd : ifd + 2])
    for index in range(count):
        start = ifd + 2 + index * 12
        tag, kind = struct.unpack(order + "HH", tiff[start : start + 4])
        if tag == 0x0112 and kind == 3:
            (value,) = struct.unpack(order + "H", tiff[start + 8 : start + 10])
            return value if 1 <= value <= 8 else None
    return None


def _orientation_segment(orientation: int) -> bytes:
    """An APP1 segment whose EXIF holds the orientation and nothing else."""
    tiff = (
        b"MM\x00\x2a\x00\x00\x00\x08"  # big-endian TIFF header, IFD0 at offset 8
        + struct.pack(">H", 1)  # one entry
        + struct.pack(">HHIHH", 0x0112, 3, 1, orientation, 0)
        + struct.pack(">I", 0)  # no next IFD
    )
    payload = b"Exif\x00\x00" + tiff
    return b"\xff\xe1" + struct.pack(">H", len(payload) + 2) + payload


def _strip_jpeg(data: bytes) -> bytes:
    if not data.startswith(b"\xff\xd8"):
        return data

    out = bytearray(b"\xff\xd8")
    orientation: int | None = None
    insert_at = 2
    i = 2
    length = len(data)

    while i < length:
        if data[i] != 0xFF:
            return data  # not where a marker should be: leave the file alone
        while i + 1 < length and data[i + 1] == 0xFF:
            i += 1  # fill bytes
        marker = data[i + 1]

        if marker == 0xDA:  # start of scan: the rest is image data
            out += data[i:]
            break
        if marker in (0x01, 0xD8) or 0xD0 <= marker <= 0xD7:
            out += data[i : i + 2]
            i += 2
            continue

        (seg_len,) = struct.unpack(">H", data[i + 2 : i + 4])
        segment = data[i : i + 2 + seg_len]
        if len(segment) != 2 + seg_len:
            return data

        if marker == 0xE1 and segment[4:10] == b"Exif\x00\x00":
            orientation = _exif_orientation(segment[10:]) or orientation
        if marker not in JPEG_DROP:
            out += segment
            if marker == 0xE0 and insert_at == 2:
                insert_at = len(out)  # keep JFIF first, EXIF right after it
        i += 2 + seg_len
    else:
        return data  # never reached image data: not a JPEG we understand

    if orientation and orientation != 1:
        out[insert_at:insert_at] = _orientation_segment(orientation)
    return bytes(out)


# -------------------------------------------------------------------- PNG
def _strip_png(data: bytes) -> bytes:
    if not data.startswith(PNG_SIGNATURE):
        return data
    out = bytearray(PNG_SIGNATURE)
    i = len(PNG_SIGNATURE)
    while i < len(data):
        (size,) = struct.unpack(">I", data[i : i + 4])
        kind = data[i + 4 : i + 8]
        end = i + 12 + size
        if end > len(data):
            return data
        if kind not in PNG_DROP:
            out += data[i:end]
        i = end
        if kind == b"IEND":
            break
    return bytes(out)


# ------------------------------------------------------------------- WebP
def _strip_webp(data: bytes) -> bytes:
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return data
    chunks = bytearray()
    i = 12
    while i + 8 <= len(data):
        kind = data[i : i + 4]
        (size,) = struct.unpack("<I", data[i + 4 : i + 8])
        end = i + 8 + size + (size & 1)
        if end > len(data):
            return data
        chunk = bytearray(data[i:end])
        if kind in (b"EXIF", b"XMP "):
            i = end
            continue
        if kind == b"VP8X":
            chunk[8] &= ~(0x08 | 0x04) & 0xFF  # clear EXIF and XMP flags
        chunks += chunk
        i = end
    return b"RIFF" + struct.pack("<I", len(chunks) + 4) + b"WEBP" + bytes(chunks)
