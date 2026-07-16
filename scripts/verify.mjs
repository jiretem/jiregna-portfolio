import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const required = [
  "index.html", "styles.css", "app.js", "manifest.webmanifest", "service-worker.js",
  "privacy.html", "support.html", "legal.css", "assets/icon-192.png", "assets/icon-512.png",
  "assets/icon-maskable-512.png", "netlify.toml", "capacitor.config.json",
  "android/app/src/main/AndroidManifest.xml", "ios/App/App/Info.plist"
];

await Promise.all(required.map((file) => access(resolve(root, file))));
JSON.parse(await readFile(resolve(root, "manifest.webmanifest"), "utf8"));
JSON.parse(await readFile(resolve(root, "capacitor.config.json"), "utf8"));

const html = await readFile(resolve(root, "index.html"), "utf8");
for (const reference of ["manifest.webmanifest", "styles.css", "app.js", "privacy.html", "support.html"]) {
  if (!html.includes(reference)) throw new Error(`index.html is missing ${reference}`);
}

const androidManifest = await readFile(resolve(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
if (!androidManifest.includes("android.permission.CAMERA")) throw new Error("Android camera permission is missing");

const iosInfo = await readFile(resolve(root, "ios/App/App/Info.plist"), "utf8");
if (!iosInfo.includes("NSCameraUsageDescription")) throw new Error("iOS camera usage description is missing");
console.log("Paperly source verification passed");
