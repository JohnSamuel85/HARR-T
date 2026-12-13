// Shared input, URL, and binary file-signature validation helpers

export function sanitizePlainText(input: unknown, maxLength = 300): string {
    return String(input ?? "")
      .replace(/\u0000/g, "")
      .replace(/[<>]/g, "")
      .trim()
      .slice(0, maxLength);
  }
  
  /**
   * Extracts the first https:// URL from a pasted share message (e.g., Uber or Rapido)
   * and rejects javascript:, data:, http:, or malformed URLs.
   */
  export function extractAndSanitizeHttpsUrl(rawInput: unknown): string | null {
    const text = String(rawInput ?? "").trim();
    if (!text) return null;
  
    const match = text.match(/https:\/\/[^\s<>"'`]+/i);
    if (!match) return null;
  
    const candidate = match[0].replace(/[),.;!?]+$/, "");
  
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "https:") return null;
      if (parsed.username || parsed.password) return null;
      if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
      if (parsed.href.length > 500) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }
  
  /**
   * Reads the first 12 bytes of an uploaded image to verify real JPEG, PNG, or WebP
   * file signatures and block disguised scripts or executables.
   */
  export async function validateImageMagicBytes(file: File): Promise<boolean> {
    try {
      const buffer = await file.slice(0, 12).arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (bytes.length < 12) return false;
  
      // JPEG: FF D8 FF
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  
      // PNG: 89 50 4E 47 0D 0A 1A 0A
      const isPng =
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a;
  
      // WebP: "RIFF" at 0..3 and "WEBP" at 8..11
      const isWebp =
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50;
  
      return isJpeg || isPng || isWebp;
    } catch {
      return false;
    }
  }