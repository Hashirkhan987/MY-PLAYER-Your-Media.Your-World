export interface AudioTags {
  title?: string;
  artist?: string;
  album?: string;
  coverArtUrl?: string;
}

function decodeText(bytes: Uint8Array, encodingByte?: number): string {
  try {
    if (encodingByte === 1 || encodingByte === 2) {
      // UTF-16 with or without BOM
      const isLE =
        encodingByte === 1 && bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe;
      const isBE =
        (encodingByte === 1 && bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) ||
        encodingByte === 2;
      const start = encodingByte === 1 && bytes.length >= 2 && (isLE || isBE) ? 2 : 0;
      const decoder = new TextDecoder(isLE ? 'utf-16le' : 'utf-16be');
      return decoder.decode(bytes.subarray(start)).replace(/\0+$/g, '').trim();
    }
    if (encodingByte === 3) {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/g, '').trim();
    }
    // Default ISO-8859-1 or UTF-8 fallback
    return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/g, '').trim();
  } catch {
    return '';
  }
}

function uint8ToDataUrl(bytes: Uint8Array, mime: string): string {
  // Convert safely in chunks to avoid call stack overflow on large images
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  const safeMime = mime && mime.startsWith('image/') ? mime : 'image/jpeg';
  return `data:${safeMime};base64,${btoa(binary)}`;
}

function parseID3v2(buffer: Uint8Array): AudioTags {
  const tags: AudioTags = {};
  if (buffer.length < 10) return tags;
  if (buffer[0] !== 0x49 || buffer[1] !== 0x44 || buffer[2] !== 0x33) return tags; // "ID3"

  const version = buffer[3];
  const tagSize =
    ((buffer[6] & 0x7f) << 21) |
    ((buffer[7] & 0x7f) << 14) |
    ((buffer[8] & 0x7f) << 7) |
    (buffer[9] & 0x7f);

  const end = Math.min(buffer.length, 10 + tagSize);
  let offset = 10;

  // Skip extended header if present (bit 6 of flags)
  if ((buffer[5] & 0x40) !== 0 && offset + 4 <= end) {
    const extSize =
      version === 4
        ? ((buffer[offset] & 0x7f) << 21) |
          ((buffer[offset + 1] & 0x7f) << 14) |
          ((buffer[offset + 2] & 0x7f) << 7) |
          (buffer[offset + 3] & 0x7f)
        : (buffer[offset] << 24) |
          (buffer[offset + 1] << 16) |
          (buffer[offset + 2] << 8) |
          buffer[offset + 3];
    offset += version === 4 ? extSize : extSize + 4;
  }

  while (offset + 10 <= end) {
    const frameId = String.fromCharCode(
      buffer[offset],
      buffer[offset + 1],
      buffer[offset + 2],
      buffer[offset + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      version === 4
        ? ((buffer[offset + 4] & 0x7f) << 21) |
          ((buffer[offset + 5] & 0x7f) << 14) |
          ((buffer[offset + 6] & 0x7f) << 7) |
          (buffer[offset + 7] & 0x7f)
        : (buffer[offset + 4] << 24) |
          (buffer[offset + 5] << 16) |
          (buffer[offset + 6] << 8) |
          buffer[offset + 7];

    offset += 10;
    if (frameSize <= 0 || offset + frameSize > end) break;

    const frameData = buffer.subarray(offset, offset + frameSize);

    if (frameId === 'TIT2' && frameData.length > 1) {
      tags.title = decodeText(frameData.subarray(1), frameData[0]) || tags.title;
    } else if (frameId === 'TPE1' && frameData.length > 1) {
      tags.artist = decodeText(frameData.subarray(1), frameData[0]) || tags.artist;
    } else if (frameId === 'TALB' && frameData.length > 1) {
      tags.album = decodeText(frameData.subarray(1), frameData[0]) || tags.album;
    } else if (frameId === 'APIC' && frameData.length > 4 && !tags.coverArtUrl) {
      const encoding = frameData[0];
      let cursor = 1;
      let mime = '';
      while (cursor < frameData.length && frameData[cursor] !== 0) {
        mime += String.fromCharCode(frameData[cursor]);
        cursor += 1;
      }
      cursor += 1; // null terminator
      cursor += 1; // picture type byte
      // Skip description (1 or 2 null bytes depending on UTF-16)
      if (encoding === 1 || encoding === 2) {
        while (cursor + 1 < frameData.length && !(frameData[cursor] === 0 && frameData[cursor + 1] === 0)) {
          cursor += 2;
        }
        cursor += 2;
      } else {
        while (cursor < frameData.length && frameData[cursor] !== 0) {
          cursor += 1;
        }
        cursor += 1;
      }
      if (cursor < frameData.length && frameData.length - cursor <= 2 * 1024 * 1024) {
        const imgBytes = frameData.subarray(cursor);
        tags.coverArtUrl = uint8ToDataUrl(imgBytes, mime || 'image/jpeg');
      }
    }

    offset += frameSize;
  }

  return tags;
}

function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) >>> 0) +
    (buf[offset + 1] << 16) +
    (buf[offset + 2] << 8) +
    buf[offset + 3]
  );
}

function parseMP4Tags(buffer: Uint8Array): AudioTags {
  const tags: AudioTags = {};
  const viewStr = (o: number, len: number) =>
    String.fromCharCode(...buffer.subarray(o, o + len));

  function scanAtoms(start: number, end: number) {
    let pos = start;
    while (pos + 8 <= end) {
      const size = readUint32BE(buffer, pos);
      const type = viewStr(pos + 4, 4);
      if (size < 8 || pos + size > end) break;

      if (type === 'moov' || type === 'udta' || type === 'ilst') {
        scanAtoms(pos + 8, pos + size);
      } else if (type === 'meta') {
        // meta box has 4-byte version/flags before child atoms
        scanAtoms(pos + 12, pos + size);
      } else if (type === '\xa9nam' || type === '\xa9ART' || type === '\xa9alb' || type === 'covr') {
        // Look inside for 'data' atom
        let inner = pos + 8;
        while (inner + 16 <= pos + size) {
          const dSize = readUint32BE(buffer, inner);
          const dType = viewStr(inner + 4, 4);
          if (dSize < 16 || inner + dSize > pos + size) break;
          if (dType === 'data') {
            const payload = buffer.subarray(inner + 16, inner + dSize);
            if (type === '\xa9nam') tags.title = decodeText(payload, 3) || tags.title;
            if (type === '\xa9ART') tags.artist = decodeText(payload, 3) || tags.artist;
            if (type === '\xa9alb') tags.album = decodeText(payload, 3) || tags.album;
            if (type === 'covr' && !tags.coverArtUrl && payload.length <= 2 * 1024 * 1024) {
              const typeIndicator = readUint32BE(buffer, inner + 8);
              const mime = typeIndicator === 14 ? 'image/png' : 'image/jpeg';
              tags.coverArtUrl = uint8ToDataUrl(payload, mime);
            }
          }
          inner += dSize;
        }
      }
      pos += size;
    }
  }

  scanAtoms(0, buffer.length);
  return tags;
}

function parseFlacTags(buffer: Uint8Array): AudioTags {
  const tags: AudioTags = {};
  if (buffer.length < 8) return tags;
  if (String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]) !== 'fLaC') return tags;

  let offset = 4;
  let isLast = false;
  while (!isLast && offset + 4 <= buffer.length) {
    const header = buffer[offset];
    isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const blockLen = (buffer[offset + 1] << 16) | (buffer[offset + 2] << 8) | buffer[offset + 3];
    offset += 4;
    if (offset + blockLen > buffer.length) break;

    if (blockType === 4) {
      // VORBIS_COMMENT
      let pos = offset;
      const readLE32 = (p: number) =>
        buffer[p] | (buffer[p + 1] << 8) | (buffer[p + 2] << 16) | ((buffer[p + 3] << 24) >>> 0);
      if (pos + 4 <= offset + blockLen) {
        const vendorLen = readLE32(pos);
        pos += 4 + vendorLen;
        if (pos + 4 <= offset + blockLen) {
          const count = readLE32(pos);
          pos += 4;
          for (let i = 0; i < count && pos + 4 <= offset + blockLen; i++) {
            const len = readLE32(pos);
            pos += 4;
            if (pos + len > offset + blockLen) break;
            const comment = new TextDecoder('utf-8').decode(buffer.subarray(pos, pos + len));
            const eq = comment.indexOf('=');
            if (eq > 0) {
              const key = comment.slice(0, eq).toUpperCase();
              const val = comment.slice(eq + 1).trim();
              if (key === 'TITLE' && val) tags.title = val;
              if (key === 'ARTIST' && val) tags.artist = val;
              if (key === 'ALBUM' && val) tags.album = val;
            }
            pos += len;
          }
        }
      }
    } else if (blockType === 6 && !tags.coverArtUrl) {
      // METADATA_BLOCK_PICTURE
      let pos = offset + 4; // skip picture type
      if (pos + 4 <= offset + blockLen) {
        const mimeLen = readUint32BE(buffer, pos);
        pos += 4;
        const mime = new TextDecoder('ascii').decode(buffer.subarray(pos, pos + mimeLen));
        pos += mimeLen;
        if (pos + 4 <= offset + blockLen) {
          const descLen = readUint32BE(buffer, pos);
          pos += 4 + descLen + 16; // skip width, height, depth, colors
          if (pos + 4 <= offset + blockLen) {
            const picLen = readUint32BE(buffer, pos);
            pos += 4;
            if (pos + picLen <= offset + blockLen && picLen <= 2 * 1024 * 1024) {
              tags.coverArtUrl = uint8ToDataUrl(buffer.subarray(pos, pos + picLen), mime);
            }
          }
        }
      }
    }

    offset += blockLen;
  }

  return tags;
}

/**
 * Extracts audio tags and embedded album artwork by reading only a 1.5 MB header slice
 * so large audio files never load fully into memory.
 */
export async function extractAudioMetadata(file: File): Promise<AudioTags> {
  try {
    const headerSlice = file.slice(0, 1536 * 1024);
    const buffer = new Uint8Array(await headerSlice.arrayBuffer());
    if (buffer.length >= 3 && buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
      return parseID3v2(buffer);
    }
    if (buffer.length >= 4 && buffer[0] === 0x66 && buffer[1] === 0x4c && buffer[2] === 0x61 && buffer[3] === 0x43) {
      return parseFlacTags(buffer);
    }
    if (buffer.length >= 8 && String.fromCharCode(...buffer.subarray(4, 8)) === 'ftyp') {
      return parseMP4Tags(buffer);
    }
    return {};
  } catch {
    return {};
  }
}
