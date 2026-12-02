import type { SubtitleCue, SubtitleTrack } from '../types/media';
import { createId, getExtension, stripExtension } from './formatters';

/**
 * Parses SRT or WebVTT timestamp strings into seconds.
 * Supports:
 * - HH:MM:SS,mmm (SRT)
 * - HH:MM:SS.mmm (VTT)
 * - MM:SS.mmm (short VTT)
 */
function parseTimestamp(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const hours = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if ([hours, mins, secs].some((v) => !Number.isFinite(v) || v < 0)) return null;
    return hours * 3600 + mins * 60 + secs;
  }
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if ([mins, secs].some((v) => !Number.isFinite(v) || v < 0)) return null;
    return mins * 60 + secs;
  }
  return null;
}

/**
 * Strips HTML / VTT inline formatting tags safely into plain text
 * so no raw HTML is ever injected into the DOM.
 */
function sanitizeCueText(rawText: string): string {
  return rawText
    .replace(/\r/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

export function parseSubtitleContent(
  content: string,
  filename: string
): { track?: SubtitleTrack; error?: string } {
  const ext = getExtension(filename);
  if (ext !== 'srt' && ext !== 'vtt') {
    return {
      error: `Unsupported subtitle format ".${ext || 'unknown'}". MY PLAYER supports .srt and .vtt files.`,
    };
  }

  // Remove UTF-8 BOM and normalize line endings
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) {
    return { error: `Subtitle file "${filename}" is empty.` };
  }

  const lines = normalized.split('\n');
  const cues: SubtitleCue[] = [];
  let i = 0;

  if (ext === 'vtt') {
    // Skip WEBVTT header and optional metadata/STYLE/NOTE blocks until blank line or first cue
    if (!lines[0].trim().startsWith('WEBVTT')) {
      return { error: `"${filename}" is missing a valid WEBVTT header.` };
    }
    i = 1;
    while (i < lines.length && lines[i].trim() !== '') {
      i += 1;
    }
  }

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // Skip WebVTT NOTE or STYLE blocks
    if (ext === 'vtt' && (line.startsWith('NOTE') || line.startsWith('STYLE') || line.startsWith('REGION'))) {
      i += 1;
      while (i < lines.length && lines[i].trim() !== '') {
        i += 1;
      }
      continue;
    }

    // Check if current line is a cue timing line or an index/identifier line before timing
    let timingLine = line;
    if (!timingLine.includes('-->')) {
      if (i + 1 < lines.length && lines[i + 1].includes('-->')) {
        i += 1;
        timingLine = lines[i].trim();
      } else {
        i += 1;
        continue;
      }
    }

    const arrowIdx = timingLine.indexOf('-->');
    if (arrowIdx === -1) {
      i += 1;
      continue;
    }

    const startRaw = timingLine.slice(0, arrowIdx).trim();
    // End timestamp may have VTT cue settings after whitespace (e.g. "00:01:02.000 align:start")
    const endRawWithSettings = timingLine.slice(arrowIdx + 3).trim();
    const endRaw = endRawWithSettings.split(/\s+/)[0] || '';

    const startTime = parseTimestamp(startRaw);
    const endTime = parseTimestamp(endRaw);

    i += 1;
    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '') {
      textLines.push(lines[i]);
      i += 1;
    }

    if (startTime !== null && endTime !== null && endTime >= startTime) {
      const text = sanitizeCueText(textLines.join('\n'));
      if (text) {
        cues.push({
          id: `cue_${cues.length}`,
          startTime,
          endTime,
          text,
        });
      }
    }
  }

  if (cues.length === 0) {
    return {
      error: `No valid subtitle cues were found in "${filename}". Please verify the file is properly formatted.`,
    };
  }

  cues.sort((a, b) => a.startTime - b.startTime);

  return {
    track: {
      id: createId('sub'),
      label: stripExtension(filename),
      format: ext,
      cues,
      addedAt: Date.now(),
    },
  };
}

export async function parseSubtitleFile(file: File): Promise<{ track?: SubtitleTrack; error?: string }> {
  // Guard against unreasonably massive non-subtitle files
  if (file.size > 15 * 1024 * 1024) {
    return { error: `Subtitle file "${file.name}" exceeds the 15 MB safety limit.` };
  }
  try {
    const text = await file.text();
    return parseSubtitleContent(text, file.name);
  } catch {
    return { error: `Failed to read subtitle file "${file.name}".` };
  }
}

export function findActiveCues(
  cues: SubtitleCue[],
  currentTime: number,
  delaySeconds = 0
): SubtitleCue[] {
  if (!cues.length) return [];
  const adjustedTime = currentTime - delaySeconds;
  // Binary search or fast scan (cues are sorted by startTime)
  const active: SubtitleCue[] = [];
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (cue.startTime > adjustedTime) break;
    if (adjustedTime >= cue.startTime && adjustedTime <= cue.endTime) {
      active.push(cue);
    }
  }
  return active;
}

function formatCueTime(seconds: number, format: 'srt' | 'vtt'): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const sep = format === 'srt' ? ',' : '.';
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}${sep}${String(ms).padStart(3, '0')}`;
}

export function serializeSubtitleTrack(track: SubtitleTrack): string {
  const header = track.format === 'vtt' ? 'WEBVTT\n\n' : '';
  const body = track.cues
    .map((cue, idx) => {
      const start = formatCueTime(cue.startTime, track.format);
      const end = formatCueTime(cue.endTime, track.format);
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}`;
    })
    .join('\n\n');
  return `${header}${body}\n`;
}

