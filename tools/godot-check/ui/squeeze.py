# An Android trial made smaller to send: Godot leaves its pictures as they are in the .apk, and most shrink by a third.
#   python3 -I squeeze.py <in.apk> <out.apk>      (then zipalign and sign it: run.js phone does)
# Models stay as they are: they are packed already, and the game reads them back and forth.
import sys, zipfile, zlib

LEAST = 0.9  # what does not shrink below this stays as it is: the phone reads that faster
KINDS = ('.ctex', '.bin', '.sample')

with zipfile.ZipFile(sys.argv[1]) as old, zipfile.ZipFile(sys.argv[2], 'w') as new:
    for one in old.infolist():
        if one.filename.startswith('META-INF/'):
            continue  # (the old signature)
        data = old.read(one)
        to = zipfile.ZipInfo(one.filename, one.date_time)
        to.external_attr = one.external_attr
        to.compress_type = one.compress_type
        if one.compress_type == zipfile.ZIP_STORED and one.filename.endswith(KINDS):
            if len(zlib.compress(data, 9)) < len(data) * LEAST:
                to.compress_type = zipfile.ZIP_DEFLATED
        new.writestr(to, data, compresslevel=9)
