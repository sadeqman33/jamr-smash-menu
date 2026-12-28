#!/usr/bin/env bash
set -euo pipefail

# Reusable Maazab 3D Stage Cutout Pipeline (macOS Vision + Pillow + cwebp)
# Usage: bash scripts/make-cutouts.sh [input_dir] [output_dir] [filter_glob]
INPUT_DIR="${1:-public/images}"
OUTPUT_DIR="${2:-public/images/cutouts}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

mkdir -p "$OUTPUT_DIR" "$TMP_DIR/in" "$TMP_DIR/png"

# Copy candidate dish photos (exclude jamr-logo) into temp input dir
python3 - "$INPUT_DIR" "$TMP_DIR/in" <<'PYEOF'
import os, shutil, sys
from PIL import Image

in_dir, work_in = sys.argv[1], sys.argv[2]
for name in sorted(os.listdir(in_dir)):
    if not name.startswith("jamr-") or name.startswith("jamr-logo"):
        continue
    if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        continue
    src = os.path.join(in_dir, name)
    dst = os.path.join(work_in, name)
    # Special clean source for signature dip: crop the foreground matte-black signature sauce ramekin
    # from jamr-sauce-flight.jpg so there are zero chef hands/aprons in the 3D Stage cutout.
    if name == "jamr-signature-dip.jpg" and os.path.exists(os.path.join(in_dir, "jamr-sauce-flight.jpg")):
        im = Image.open(os.path.join(in_dir, "jamr-sauce-flight.jpg")).convert("RGB")
        w, h = im.size
        crop = im.crop((int(w * 0.04), int(h * 0.56), int(w * 0.34), int(h * 0.96)))
        crop.save(dst, "JPEG", quality=94)
    else:
        shutil.copy2(src, dst)
PYEOF

# Step 1: Apple Neural Engine foreground extraction via Vision.framework
cat > "$TMP_DIR/masker.swift" <<'SWIFT'
import Foundation
import Vision
import CoreImage
import AppKit

let args = CommandLine.arguments
guard args.count >= 3 else {
    fputs("Usage: masker <in_dir> <out_dir>\n", stderr)
    exit(1)
}
let inDir = URL(fileURLWithPath: args[1])
let outDir = URL(fileURLWithPath: args[2])
let fm = FileManager.default
let ciCtx = CIContext(options: [.useSoftwareRenderer: false])

let files = try fm.contentsOfDirectory(at: inDir, includingPropertiesForKeys: nil)
    .filter { ["jpg", "jpeg", "png", "webp"].contains($0.pathExtension.lowercased()) }
    .sorted { $0.lastPathComponent < $1.lastPathComponent }

for file in files {
    let stem = file.deletingPathExtension().lastPathComponent
    let outUrl = outDir.appendingPathComponent("\(stem).png")
    guard let ciImg = CIImage(contentsOf: file) else {
        fputs("SKIP_LOAD: \(file.lastPathComponent)\n", stderr)
        continue
    }
    let req = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(ciImage: ciImg, options: [:])
    do {
        try handler.perform([req])
        guard let obs = req.results?.first, !obs.allInstances.isEmpty else {
            fputs("NO_MASK: \(file.lastPathComponent)\n", stderr)
            continue
        }
        let maskPB = try obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler)
        let maskCI = CIImage(cvPixelBuffer: maskPB)
        let clearBg = CIImage(color: .clear).cropped(to: ciImg.extent)
        guard let blend = CIFilter(name: "CIBlendWithMask") else { continue }
        blend.setValue(ciImg, forKey: kCIInputImageKey)
        blend.setValue(clearBg, forKey: kCIInputBackgroundImageKey)
        blend.setValue(maskCI, forKey: kCIInputMaskImageKey)
        guard let outputCI = blend.outputImage?.cropped(to: ciImg.extent),
              let cgOut = ciCtx.createCGImage(outputCI, from: outputCI.extent) else {
            fputs("RENDER_ERR: \(file.lastPathComponent)\n", stderr)
            continue
        }
        let rep = NSBitmapImageRep(cgImage: cgOut)
        if let pngData = rep.representation(using: .png, properties: [:]) {
            try pngData.write(to: outUrl)
            print("MASKED: \(stem).png (instances=\(obs.allInstances.count))")
        }
    } catch {
        fputs("VISION_ERR \(file.lastPathComponent): \(error)\n", stderr)
    }
}
SWIFT

swiftc -O "$TMP_DIR/masker.swift" -o "$TMP_DIR/masker"
"$TMP_DIR/masker" "$TMP_DIR/in" "$TMP_DIR/png"

# Step 2: Alpha cleanup, tight auto-trim, uniform 560x560 bottom-baseline alignment, and WebP encode
python3 - "$TMP_DIR/png" "$OUTPUT_DIR" "$TMP_DIR/aligned" <<'PYEOF'
import os, subprocess, sys
from PIL import Image, ImageFilter

png_dir, out_dir, aligned_dir = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(aligned_dir, exist_ok=True)
CANVAS = 560
MAX_BOX = 484
BOTTOM_PAD = 16

for name in sorted(os.listdir(png_dir)):
    if not name.endswith(".png"):
        continue
    stem = os.path.splitext(name)[0]
    im = Image.open(os.path.join(png_dir, name)).convert("RGBA")
    r, g, b, a = im.split()
    # Strip faint background alpha noise & soften edge slightly
    a = a.point(lambda p: 0 if p < 18 else (255 if p > 242 else p))
    a_smooth = a.filter(ImageFilter.GaussianBlur(radius=0.6))
    # Preserve solid interior while keeping smooth edges
    a = Image.eval(a_smooth, lambda p: 0 if p < 14 else p)
    im = Image.merge("RGBA", (r, g, b, a))

    # Tight auto-trim using alpha > 20
    mask_bin = a.point(lambda p: 255 if p > 20 else 0)
    bbox = mask_bin.getbbox()
    if not bbox:
        print(f"EMPTY_MASK: {stem}")
        continue
    cropped = im.crop(bbox)
    cw, ch = cropped.size
    scale = min(MAX_BOX / cw, MAX_BOX / ch)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    px = (CANVAS - nw) // 2
    py = CANVAS - BOTTOM_PAD - nh
    canvas.paste(resized, (px, py), resized)

    aligned_png = os.path.join(aligned_dir, f"{stem}.png")
    out_webp = os.path.join(out_dir, f"{stem}.webp")
    canvas.save(aligned_png, "PNG")
    subprocess.run(
        ["cwebp", "-q", "84", "-alpha_q", "95", "-m", "6", "-quiet", aligned_png, "-o", out_webp],
        check=True,
    )
    kb = os.path.getsize(out_webp) / 1024
    print(f"WEBP_OK: {stem}.webp ({kb:.1f} KB, cropped={cw}x{ch} -> {nw}x{nh})")
PYEOF
