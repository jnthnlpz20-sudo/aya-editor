#!/usr/bin/env python3
"""Builder tool: make an Aya Editor update file (.ayapack).
Usage: python3 tools/make_pack.py pack.json out.ayapack
pack.json fields (all optional except name/version):
  name, version, message, minApp,
  templates {name: settings}, defaultTemplate,
  checklist [..], replaceChecklist bool, inspo [{l,n,g}], defaults {settings}
Settings keys: see aya-ai-editor references/project-schema.md (settings) plus music, voice."""
import json, sys
src, out = sys.argv[1], sys.argv[2]
p = json.load(open(src, encoding="utf-8"))
p["type"] = "aya-pack"
assert p.get("name") and p.get("version"), "name and version are required"
json.dump(p, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote", out)
