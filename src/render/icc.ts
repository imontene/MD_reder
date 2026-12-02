import { OptionsError } from "../options.js";

/**
 * The parts of an ICC profile (ICC.1, versions 2 and 4) that a PDF/X output intent needs: that it
 * is a printer's CMYK profile, and its description, which names the printing condition when
 * --output-condition is not given.
 */
export interface IccProfile {
  /** Major version: 2 or 4. */
  version: number;
  /** Profile/device class, e.g. "prtr" for output devices. */
  deviceClass: string;
  /** Colour space of the data, e.g. "CMYK". */
  colourSpace: string;
  /** The `desc` tag, e.g. "Coated FOGRA39 (ISO 12647-2:2004)"; empty if missing. */
  description: string;
}

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

/** Reads the header and description of an ICC profile; undefined if it is not one. */
export function readIccProfile(bytes: Uint8Array): IccProfile | undefined {
  if (bytes.length < 132 || ascii(bytes, 36, 4) !== "acsp") return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) > bytes.length) return undefined;
  const tags = view.getUint32(128);
  let description = "";
  for (let i = 0; i < tags && 132 + 12 * (i + 1) <= bytes.length; i++) {
    const entry = 132 + 12 * i;
    if (ascii(bytes, entry, 4) !== "desc") continue;
    description = readDescription(
      bytes,
      view,
      view.getUint32(entry + 4),
      view.getUint32(entry + 8),
    );
  }
  return {
    version: bytes[8]!,
    deviceClass: ascii(bytes, 12, 4),
    colourSpace: ascii(bytes, 16, 4).trim(),
    description: description.replace(/\0+$/, "").trim(),
  };
}

/** The text of a `desc` tag: `desc` (version 2, ASCII) or `mluc` (version 4, UTF-16BE). */
function readDescription(bytes: Uint8Array, view: DataView, at: number, size: number): string {
  if (at + size > bytes.length || size < 12) return "";
  const type = ascii(bytes, at, 4);
  if (type === "desc") {
    const length = view.getUint32(at + 8);
    return length > 0 && at + 12 + length <= at + size ? ascii(bytes, at + 12, length - 1) : "";
  }
  if (type === "mluc" && size >= 28) {
    // The first record: language, country, length and offset of its UTF-16BE text.
    const length = view.getUint32(at + 20);
    const offset = view.getUint32(at + 24);
    if (at + offset + length > at + size) return "";
    let text = "";
    for (let i = 0; i + 1 < length; i += 2)
      text += String.fromCharCode(view.getUint16(at + offset + i));
    return text;
  }
  return "";
}

/** The printer's profile for a PDF/X-4 output intent, or a usage error saying what is wrong. */
export function outputProfile(bytes: Uint8Array, file: string): IccProfile {
  const profile = readIccProfile(bytes);
  if (!profile) throw new OptionsError(`--output-profile: ${file} is not an ICC profile`);
  if (profile.colourSpace !== "CMYK" || profile.deviceClass !== "prtr") {
    throw new OptionsError(
      `--output-profile: ${file} is a ${profile.colourSpace} ${profile.deviceClass} profile; ` +
        "the printer's PDF needs the CMYK output profile of the press and paper",
    );
  }
  if (profile.version !== 2 && profile.version !== 4) {
    throw new OptionsError(
      `--output-profile: ${file} is an ICC version ${profile.version} profile`,
    );
  }
  return profile;
}
