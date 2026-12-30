#!/usr/bin/env bash
set -euo pipefail

# Reusable Maazab Photorealistic Burger Builder Layer Cutout Pipeline
# Uses Apple Neural Engine Vision.framework + smart border flood-fill fallback +
# outer-edge white-halo defringing + tight vertical/horizontal alpha trim + WebP.
#
# Usage: bash scripts/make-builder-layers.sh <raw_input_dir> [output_dir] [max_width]
INPUT_DIR="${1:?Usage: bash scripts/make-builder-layers.sh <raw_input_dir> [output_dir] [max_width]}"
OUTPUT_DIR="${2:-public/images/builder}"
MAX_WIDTH="${3:-440}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

mkdir -p "$OUTPUT_DIR" "$TMP_DIR/vision_png" "$TMP_DIR/final_png"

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
            print("VISION_OK: \(stem).png (instances=\(obs.allInstances.count))")
        }
    } catch {
        fputs("VISION_ERR \(file.lastPathComponent): \(error)\n", stderr)
    }
}
SWIFT

swiftc -O "$TMP_DIR/masker.swift" -o "$TMP_DIR/masker"
"$TMP_DIR/masker" "$INPUT_DIR" "$TMP_DIR/vision_png"

# Step 2: Defringe white halos, fallback to border white-matte if needed, tight-crop, resize to <=440px wide, WebP encode
python3 - "$INPUT_DIR" "$TMP_DIR/vision_png" "$OUTPUT_DIR" "$TMP_DIR/final_png" "$MAX_WIDTH" <<'PYEOF'
import collections, os, subprocess, sys
from PIL import Image, ImageFilter

in_dir, vision_dir, out_dir, final_dir = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
MAX_W = int(sys.argv[5]) if len(sys.argv) > 5 else 440
TRIM_PAD = 2

def flood_white_bg(rgb_im):
    """Fallback border-connected pure-white background removal for pale/thin layers."""
    im = rgb_im.convert("RGBA")
    w, h = im.size
    px = im.load()
    visited = bytearray(w * h)
    q = collections.deque()

    def is_bg(r, g, b):
        mn = min(r, g, b)
        mx = max(r, g, b)
        return mn >= 232 and (mx - mn) <= 22

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (255, 255, 255, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b, _ = px[nx, ny]
                    if is_bg(r, g, b):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Soften boundary by 1px
    r, g, b, a = im.split()
    a = a.filter(ImageFilter.GaussianBlur(radius=0.8))
    return Image.merge("RGBA", (r, g, b, a))

def clean_and_defringe(im):
    """Strip faint background specks & un-premultiply white halo strictly on semi-transparent edges."""
    im = im.convert("RGBA")
    w, h = im.size
    r_ch, g_ch, b_ch, a_ch = im.split()

    # Clean noise & smooth alpha edge gently
    a_clean = a_ch.point(lambda p: 0 if p < 24 else (255 if p > 240 else p))
    a_smooth = a_clean.filter(ImageFilter.GaussianBlur(radius=0.55))
    a_final = a_smooth.point(lambda p: 0 if p < 20 else p)

    out = Image.merge("RGBA", (r_ch, g_ch, b_ch, a_final))
    px = out.load()

    # Unblend white studio halo ONLY on outer semi-transparent pixels (20 <= a < 236)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                px[x, y] = (0, 0, 0, 0)
            elif a < 236:
                # If pixel is nearly pure white on the edge, suppress it further
                if min(r, g, b) > 238 and (max(r, g, b) - min(r, g, b)) < 16:
                    na = max(0, int(a * 0.35))
                    px[x, y] = (r, g, b, na)
                else:
                    af = max(a / 255.0, 0.25)
                    nr = max(0, min(255, int(round((r - 255.0 * (1.0 - af)) / af))))
                    ng = max(0, min(255, int(round((g - 255.0 * (1.0 - af)) / af))))
                    nb = max(0, min(255, int(round((b - 255.0 * (1.0 - af)) / af))))
                    px[x, y] = (nr, ng, nb, a)
    return out

raw_files = sorted(
    f for f in os.listdir(in_dir)
    if f.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))
)

for name in raw_files:
    stem = os.path.splitext(name)[0]
    raw_path = os.path.join(in_dir, name)
    vision_path = os.path.join(vision_dir, f"{stem}.png")

    used_mode = "vision"
    im = None
    if os.path.exists(vision_path):
        cand = Image.open(vision_path).convert("RGBA")
        alpha_bin = cand.split()[3].point(lambda p: 255 if p > 28 else 0)
        bbox = alpha_bin.getbbox()
        if bbox:
            bw = bbox[2] - bbox[0]
            bh = bbox[3] - bbox[1]
            # Sanity check: ensure foreground isn't tiny speck or full unmasked rectangle
            if bw > cand.width * 0.12 and bh > cand.height * 0.04:
                im = cand

    if im is None:
        used_mode = "flood-white"
        im = flood_white_bg(Image.open(raw_path))

    im = clean_and_defringe(im)
    alpha_bin = im.split()[3].point(lambda p: 255 if p > 28 else 0)
    bbox = alpha_bin.getbbox()
    if not bbox:
        print(f"EMPTY_MASK_ERR: {stem}")
        continue

    x0 = max(0, bbox[0] - TRIM_PAD)
    y0 = max(0, bbox[1] - TRIM_PAD)
    x1 = min(im.width, bbox[2] + TRIM_PAD)
    y1 = min(im.height, bbox[3] + TRIM_PAD)
    cropped = im.crop((x0, y0, x1, y1))
    cw, ch = cropped.size

    scale = min(1.0, MAX_W / cw)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    out_png = os.path.join(final_dir, f"{stem}.png")
    out_webp = os.path.join(out_dir, f"{stem}.webp")
    resized.save(out_png, "PNG")
    subprocess.run(
        ["cwebp", "-q", "88", "-alpha_q", "96", "-m", "6", "-quiet", out_png, "-o", out_webp],
        check=True,
    )
    kb = os.path.getsize(out_webp) / 1024
    print(f"LAYER_OK [{used_mode}]: {stem}.webp ({kb:.1f} KB, {nw}x{nh})")
PYEOF
