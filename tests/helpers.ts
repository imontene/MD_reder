import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../src/browser/detect.js";

export const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

export const tempDir = () => mkdtempSync(path.join(os.tmpdir(), "mdrender-test-"));

/** The browser to use for PDF tests, or undefined when none is installed. */
export function testBrowser(): string | undefined {
  try {
    return findBrowser();
  } catch {
    return undefined;
  }
}

/** In CI a browser must be available: PDF tests fail instead of being skipped. */
export const browserRequired =
  process.env.CI === "true" || process.env.MDRENDER_REQUIRE_BROWSER === "1";

/**
 * The header and description of an ICC profile, enough for mdrender to accept it as a printer's
 * profile (it is not usable for colour conversion). Version 2 writes a `desc` tag, version 4 an
 * `mluc` one.
 */
export function iccProfile(
  description: string,
  { version = 2, colourSpace = "CMYK", deviceClass = "prtr" } = {},
): Uint8Array {
  const text =
    version === 4
      ? Buffer.concat([
          Buffer.from("mluc\0\0\0\0", "latin1"),
          u32(1),
          u32(12),
          Buffer.from("enUS", "latin1"),
          u32(description.length * 2),
          u32(28),
          Buffer.from(description, "utf16le").swap16(),
        ])
      : Buffer.concat([
          Buffer.from("desc\0\0\0\0", "latin1"),
          u32(description.length + 1),
          Buffer.from(description + "\0", "latin1"),
        ]);
  const header = Buffer.alloc(128);
  const size = 128 + 4 + 12 + text.length;
  header.writeUInt32BE(size, 0);
  header[8] = version;
  header.write(deviceClass, 12, "latin1");
  header.write(colourSpace.padEnd(4), 16, "latin1");
  header.write("Lab ", 20, "latin1");
  header.write("acsp", 36, "latin1");
  return new Uint8Array(
    Buffer.concat([
      header,
      u32(1),
      Buffer.from("desc", "latin1"),
      u32(144),
      u32(text.length),
      text,
    ]),
  );
}

function u32(value: number): Buffer {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}
