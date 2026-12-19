#!/usr/bin/env python3
"""Copies the Mac app's translations into js/i18n/strings.js.

The texts are never rewritten by hand here: change them in the Mac app's catalog,
then run this again.   python3 tools/strings.py
"""
import json, os, sys

here = os.path.dirname(os.path.abspath(__file__))
mac_app = os.environ.get("MAC_APP", "/Users/zinz/Dev/FIRE APP")
catalog = json.load(open(os.path.join(mac_app, "Localization", "Localizable.xcstrings"), encoding="utf-8"))

languages = ["en", "it", "es"]
out = {language: {} for language in languages}
missing = []
for key, entry in sorted(catalog["strings"].items()):
    for language in languages:
        unit = entry.get("localizations", {}).get(language, {}).get("stringUnit")
        if unit and unit.get("value") and unit["value"] != key:
            out[language][key] = unit["value"]
        elif language != "en" and not unit and key != "FIRE Planner":
            missing.append(f"{language}: {key}")

target = os.path.join(here, "..", "js", "i18n", "strings.js")
with open(target, "w", encoding="utf-8") as file:
    file.write("// Made by tools/strings.py from the Mac app's catalog. Do not edit by hand.\n")
    file.write("export default " + json.dumps(out, ensure_ascii=False, indent=1, sort_keys=True) + ";\n")

print(f"js/i18n/strings.js: {len(catalog['strings'])} texts")
for line in missing:
    print("  not translated →", line)
