#!/usr/bin/env python3
"""Build the source ZIP and audit both native distributions against this checkout."""
from __future__ import annotations

import argparse
import hashlib
import os
from pathlib import Path
import plistlib
import re
import shutil
import stat
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ANDROID = "{http://schemas.android.com/apk/res/android}"
metadata = plistlib.loads((ROOT / "ios/Info.plist").read_bytes())
APP = metadata["CFBundleDisplayName"]
VERSION = metadata["CFBundleShortVersionString"]
BUILD = metadata["CFBundleVersion"]
LABEL = f"{APP} v{VERSION}"
IDENTIFIER = metadata["CFBundleIdentifier"]
DIST = Path(os.environ.get("DIST_DIR", ROOT / "outputs" / LABEL)).resolve()


def require(test, message):
    if not test:
        raise SystemExit(f"检查失败　{message}")


def source_files():
    patterns = [
        ".gitignore", "CHANGELOG.md", "README.md", "诗词来源.md", "验证记录.txt",
        "1.1-升级说明.md", "1.2-升级说明.md", "icon.svg", "release/" + LABEL + ".md",
        "test-*.cjs", "tests/*.js", "scripts/*.sh", "scripts/*.py",
        "web/*.js", "web/*.css", "web/*.html", "web/*.svg", "web/*.txt",
        "ios/main.swift", "ios/Info.plist", "ios/icons/*.png",
        "ios/Shike.xcodeproj/project.pbxproj", "android/AndroidManifest.xml",
        "android/res/**/*.xml", "android/src/**/*.java",
    ]
    files = {}
    for pattern in patterns:
        entries = list(ROOT.glob(pattern))
        require(entries, f"缺失 {pattern}")
        for file in entries:
            require(file.is_file() and not file.is_symlink(), f"异常文件 {file.name}")
            rel = file.relative_to(ROOT).as_posix()
            raw = file.read_bytes()
            if file.suffix != ".png":
                sensitive = rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|--(?:ks|key)-pass\s+pass:[^\s]+"
                require(not re.search(sensitive, raw), f"不应包含私密配置 {rel}")
            files[rel] = raw
    return dict(sorted(files.items()))


def audit_version(files):
    require(APP == "kinfood" and IDENTIFIER == "app.shike.meals", "原应用标识或名称有变化")
    require(re.fullmatch(r"\d+\.\d+\.\d+", VERSION), "版本格式")
    manifest = ET.fromstring(files["android/AndroidManifest.xml"])
    require(manifest.get("package") == IDENTIFIER and
            manifest.get(ANDROID + "versionName") == VERSION and
            manifest.get(ANDROID + "versionCode") == BUILD and
            manifest.find("application").get(ANDROID + "label") == APP, "Android 版本配置")
    pbx = files["ios/Shike.xcodeproj/project.pbxproj"].decode()
    for key, expected in [("MARKETING_VERSION", VERSION), ("CURRENT_PROJECT_VERSION", BUILD),
                          ("PRODUCT_BUNDLE_IDENTIFIER", IDENTIFIER)]:
        require(re.findall(rf"{key}\s*=\s*([^;]+);", pbx) == [expected, expected], f"iOS {key}")
    for name in ("scripts/build-ios.sh", "scripts/build-android.sh"):
        require(f'LABEL="{LABEL}"' in files[name].decode(), name)
    require(f'const VERSION = "{VERSION}"' in files["web/app.js"].decode(), "设置页版本")
    for name in ("README.md", "验证记录.txt"):
        require(LABEL in files[name].decode().splitlines()[0], name)
    headings = re.findall(r"^## (.+) · (\d{4}-\d\d-\d\d)$",
                          files["CHANGELOG.md"].decode(), re.MULTILINE)
    require(headings and headings[0][0] == LABEL and
            len(set(x[0] for x in headings)) == len(headings), "更新日志版本")
    require(len(headings) >= 5, "更新日志不完整")
    notes = files["release/" + LABEL + ".md"].decode()
    require(notes.startswith("# " + LABEL + "\n") and f"构建号 {BUILD}。" in notes, "交付说明")
    print(f"版本一致　{LABEL}（{BUILD}）　{IDENTIFIER}")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def audit_native(files, previous):
    sdk = os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME", "")
    tools = Path(os.environ.get("BUILD_TOOLS_DIR", Path(sdk) / "build-tools/36.0.0"))
    def run(*args):
        return subprocess.check_output(list(map(str, args)), text=True)
    def signer(apk):
        result = run(tools / "apksigner", "verify", "--verbose", "--print-certs", apk)
        match = re.search(r"Signer #1 certificate SHA-256 digest: ([0-9a-f]+)", result)
        require(match and all(re.search(f"Verified using v{v} .*: true", result) for v in (2, 3)),
                "APK v2/v3 签名")
        return match.group(1)

    apk = DIST / (LABEL + ".apk")
    ipa = DIST / (LABEL + ".ipa")
    cert = signer(apk)
    if previous:
        require(cert == signer(previous), "新旧 APK 签名证书不一致")
    run(tools / "zipalign", "-c", "4", apk)
    info = run(tools / "aapt2", "dump", "badging", apk)
    for line in [f"name='{IDENTIFIER}'", f"versionCode='{BUILD}'", f"versionName='{VERSION}'",
                 f"application-label:'{APP}'", "targetSdkVersion:'34'"]:
        require(line in info, f"APK {line}")
    require("android.permission.INTERNET" not in info, "APK 网络权限")
    print(f"APK 签名和对齐通过　证书 SHA-256 {cert}")

    wanted = {name: raw for name, raw in files.items() if name.startswith("web/")}
    for archive, prefix in [(apk, "assets/"), (ipa, "Payload/Shike.app/")]:
        with zipfile.ZipFile(archive) as bundle:
            names = bundle.namelist()
            require(not bundle.testzip() and len(names) == len(set(names)), archive.name)
            resources = {n[len(prefix):]: bundle.read(n) for n in names
                         if n.startswith(prefix + "web/") and not n.endswith("/")}
            require(resources == wanted, archive.name + " 与 web 目录不一致")
            if archive == apk:
                require("classes.dex" in names and "AndroidManifest.xml" in names, archive.name)
            else:
                config = plistlib.loads(bundle.read(prefix + "Info.plist"))
                for key in ["CFBundleDisplayName", "CFBundleIdentifier", "CFBundleVersion",
                            "CFBundleShortVersionString", "CFBundleExecutable", "MinimumOSVersion"]:
                    require(config[key] == metadata[key], f"IPA {key}")
                require(config["CFBundleSupportedPlatforms"] == ["iPhoneOS"], "需要 iPhone 真机包")
                require(config["UIApplicationSceneManifest"] == metadata["UIApplicationSceneManifest"],
                        "缺少 UIScene 配置")
                require(not any("_CodeSignature/" in name or name.endswith(".mobileprovision")
                                for name in names), "检查 IPA 签名状态")
                for factor in [2, 3]:
                    require(prefix + f"AppIcon60x60@{factor}x.png" in names, "IPA 图标")
                executable = bundle.getinfo(prefix + config["CFBundleExecutable"])
                require(executable.external_attr >> 16 & stat.S_IXUSR, "iOS 可执行权限")
                with tempfile.TemporaryDirectory() as tmp:
                    binary = Path(bundle.extract(executable, tmp))
                    require("arm64" in run("file", binary), "IPA 需要 arm64 可执行文件")
                    if shutil.which("lipo"):
                        require(run("lipo", "-archs", binary).strip() == "arm64", "IPA 混入其他架构")
            print(f"{archive.name} 完整，{len(wanted)} 个离线资源与源码逐字节一致")


def pack(files):
    path = DIST / (LABEL + ".zip")
    with tempfile.TemporaryDirectory(dir=DIST) as tmp:
        new = Path(tmp) / path.name
        with zipfile.ZipFile(new, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            for name, raw in files.items():
                entry = zipfile.ZipInfo(LABEL + "/" + name)
                entry.compress_type = zipfile.ZIP_DEFLATED
                entry.create_system = 3
                entry.external_attr = (stat.S_IFREG | (0o755 if name.startswith("scripts/") else 0o644)) << 16
                archive.writestr(entry, raw)
        new.replace(path)


def release_notes(files, create):
    path = DIST / (LABEL + ".md")
    expected = files["release/" + LABEL + ".md"]
    require(not path.is_symlink(), "交付说明不能是符号链接")
    if create and not path.exists():
        with path.open("xb") as f:
            f.write(expected)
    require(path.is_file() and path.read_bytes() == expected,
            "交付说明与源码 release/ 不一致，请核对并保留需要的版本")


def audit_source(files):
    with zipfile.ZipFile(DIST / (LABEL + ".zip")) as bundle:
        names = bundle.namelist()
        require(bundle.testzip() is None and names == [LABEL + "/" + n for n in files], "源码 ZIP 清单")
        require(all(bundle.read(LABEL + "/" + n) == raw for n, raw in files.items()), "源码 ZIP 字节")
        with tempfile.TemporaryDirectory() as tmp:
            bundle.extractall(tmp)
            result = subprocess.run(["bash", "scripts/test.sh"], cwd=Path(tmp) / LABEL, text=True,
                                    check=True, stdout=subprocess.PIPE)
            print(f"从源码包解压后测试通过　{result.stdout.count('PASS ')} 组")


def checksums(create):
    manifest = DIST / (LABEL + ".sha256")
    files = sorted(f for f in DIST.rglob("*") if f.is_file() and f != manifest and f.name != ".DS_Store")
    require(all(f.stem == LABEL and not f.is_symlink() and
                f.suffix in (".apk", ".ipa", ".md", ".zip", ".png") for f in files), "交付文件名称")
    data = "".join(f"{sha(f.read_bytes())}  {f.relative_to(DIST).as_posix()}\n" for f in files)
    require(not manifest.is_symlink(), "校验文件不能是符号链接")
    if create:
        manifest.write_text(data)
    require(manifest.read_text() == data, "SHA-256 清单")
    print(f"校验通过　{len(files)} 个文件，{manifest.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pack", action="store_true", help="重建源码包与校验清单")
    parser.add_argument("--previous-apk", type=Path, help="核对旧版 Android 签名")
    args = parser.parse_args()
    source = source_files()
    audit_version(source)
    audit_native(source, args.previous_apk)
    release_notes(source, args.pack)
    if args.pack:
        pack(source)
    audit_source(source)
    checksums(args.pack)
