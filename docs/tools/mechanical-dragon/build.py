"""Rebuild the dedicated server compatibility mod with Python 3."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

source = Path(__file__).resolve().parent
output = source.parents[2] / "mods" / "【服务器】[机械龙兼容] beloong_mechanical_fix-1.0.0.jar"
metadata = """modLoader="lowcodefml"
loaderVersion="[4,)"
license="MIT"
[[mods]]
modId="beloong_mechanical_fix"
version="1.0.0"
displayName="BeLoong Mechanical Dragon Server Fix"
displayTest="IGNORE_SERVER_VERSION"
[[dependencies.beloong_mechanical_fix]]
modId="annihilator_type_a"
type="required"
versionRange="[1.2.9]"
ordering="AFTER"
side="SERVER"
"""
with ZipFile(output, "w") as jar:
    for name, content in {
        "META-INF/MANIFEST.MF": "Manifest-Version: 1.0\r\n\r\n",
        "META-INF/neoforge.mods.toml": metadata,
        "META-INF/coremods.json": '{"beloong_mechanical_fix":"META-INF/network.js"}',
        "META-INF/network.js": (source / "network.js").read_text(encoding="utf-8"),
    }.items():
        jar.writestr(ZipInfo(name), content.encode("utf-8"), compress_type=ZIP_DEFLATED)
