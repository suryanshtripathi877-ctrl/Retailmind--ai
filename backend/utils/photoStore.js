const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
const MAX_BYTES = 2 * 1024 * 1024;

// Checks the real file type from its first bytes, not the file name, so renamed files are rejected.
function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

async function saveProductPhoto(businessId, productId, buf) {
  const ext = detectImageType(buf);
  if (!ext) throw new Error("Sirf JPG, PNG ya WEBP photo upload karein.");
  if (buf.length > MAX_BYTES) throw new Error("Photo 2 MB se chhoti honi chahiye.");

  const dir = path.join(UPLOAD_ROOT, "products", String(businessId));
  fs.mkdirSync(dir, { recursive: true });
  const name = `${String(productId)}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return `/uploads/products/${businessId}/${name}`;
}

// Deletes an old photo file. Only paths inside uploads/products are ever touched.
function removeStoredPhoto(url) {
  if (!url || !url.startsWith("/uploads/products/")) return;
  const abs = path.join(UPLOAD_ROOT, url.replace("/uploads/", ""));
  if (!abs.startsWith(UPLOAD_ROOT + path.sep)) return;
  fs.rm(abs, { force: true }, () => {});
}

module.exports = { detectImageType, saveProductPhoto, removeStoredPhoto, MAX_BYTES, UPLOAD_ROOT };
