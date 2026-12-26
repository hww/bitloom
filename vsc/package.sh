#!/usr/bin/env bash
# Собирает VSIX из этой папки. VSIX — это zip, поэтому нужен только python3 (без npm и сети).
#   bash package.sh             -> bitloom-<версия>.vsix
#   bash package.sh --install   то же и установить в VS Code
set -euo pipefail
cd "$(dirname "$0")"

vsix=$(python3 - <<'PY'
import json, zipfile
from xml.sax.saxutils import escape, quoteattr

p = json.load(open("package.json", encoding="utf-8"))
manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id={quoteattr(p["name"])} Version={quoteattr(p["version"])} Publisher={quoteattr(p["publisher"])}/>
    <DisplayName>{escape(p["displayName"])}</DisplayName>
    <Description xml:space="preserve">{escape(p["description"])}</Description>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value={quoteattr(p["engines"]["vscode"])}/>
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value={quoteattr(",".join(p["extensionKind"]))}/>
    </Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
  </Assets>
</PackageManifest>
'''
types = {".json": "application/json", ".js": "application/javascript",
         ".md": "text/markdown", ".css": "text/css", ".vsixmanifest": "text/xml"}
content_types = ('<?xml version="1.0" encoding="utf-8"?>\n'
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + "".join(f'<Default Extension="{e}" ContentType="{t}"/>' for e, t in types.items())
    + "</Types>\n")

out = f'{p["name"]}-{p["version"]}.vsix'
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("extension.vsixmanifest", manifest)
    z.writestr("[Content_Types].xml", content_types)
    for f in ("package.json", "extension.js", "preview.css", "README.md"):
        z.write(f, "extension/" + f)
print(out)
PY
)
echo "готово: $vsix"

if [[ ${1:-} == --install ]]; then
    code --install-extension "$vsix" --force
fi
