// Puts encoded pictures and sound into an ordinary MP4 that every player can read.
// Kept self-contained: the trailer script copies this one function into the page it films.
export function mp4({ width, height, fps, video, avcC, audio, asc, rate }) {
  const bytes = (n, size = 4) => Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (size - 1 - i)) % 256);
  const text = (s) => [...s].map((c) => c.charCodeAt(0));
  const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
  const box = (type, ...parts) => { const body = join(parts.map((p) => (p instanceof Uint8Array ? p : new Uint8Array(p)))); return join([new Uint8Array([...bytes(body.length + 8), ...text(type)]), body]); };
  const full = (type, flags, ...parts) => box(type, bytes(flags), ...parts);
  const matrix = [1, 0, 0, 0, 1, 0, 0, 0, 0x4000].flatMap((n, i) => bytes(i === 8 ? 0x40000000 : n * 0x10000));
  const ftyp = box('ftyp', text('isom'), bytes(512), text('isomiso2avc1mp41'));
  const all = [...video.map((s) => s.data), ...audio.map((s) => s.data)];
  let at = ftyp.length + 8;
  const offsets = all.map((d) => { const o = at; at += d.length; return o; });
  const mdat = box('mdat', ...all);
  const seconds = Math.max(video.length / fps, (audio.length * 1024) / (rate || 1));
  const track = (id, kind, samples, first, scale, step, entry) => {
    const long = Math.round(seconds * 1000), isVideo = kind === 'vide';
    const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
    const stbl = box('stbl',
      full('stsd', 0, bytes(1), entry),
      full('stts', 0, bytes(1), bytes(samples.length), bytes(step)),
      ...(isVideo ? [full('stss', 0, bytes(keys.length), keys.flatMap((k) => bytes(k)))] : []),
      full('stsc', 0, bytes(1), bytes(1), bytes(1), bytes(1)),
      full('stsz', 0, bytes(0), bytes(samples.length), samples.flatMap((s) => bytes(s.data.length))),
      full('stco', 0, bytes(samples.length), offsets.slice(first, first + samples.length).flatMap((o) => bytes(o))));
    return box('trak',
      full('tkhd', 3, bytes(0), bytes(0), bytes(id), bytes(0), bytes(long), bytes(0, 8), bytes(0, 4), bytes(isVideo ? 0 : 0x0100, 2), bytes(0, 2), matrix, bytes(isVideo ? width * 0x10000 : 0), bytes(isVideo ? height * 0x10000 : 0)),
      box('mdia',
        full('mdhd', 0, bytes(0), bytes(0), bytes(scale), bytes(samples.length * step), bytes(0x55c40000)),
        full('hdlr', 0, bytes(0), text(kind), bytes(0, 12), [0]),
        box('minf', isVideo ? full('vmhd', 1, bytes(0, 8)) : full('smhd', 0, bytes(0)), box('dinf', full('dref', 0, bytes(1), full('url ', 1))), stbl)));
  };
  const avc1 = box('avc1', bytes(0, 6), bytes(1, 2), bytes(0, 16), bytes(width, 2), bytes(height, 2), bytes(0x480000), bytes(0x480000), bytes(0), bytes(1, 2), bytes(0, 32), bytes(24, 2), bytes(0xffff, 2), box('avcC', avcC));
  const desc = (tag, ...body) => { const b = body.flatMap((x) => [...x]); return [tag, b.length, ...b]; };
  const esds = full('esds', 0, desc(3, bytes(0, 2), [0], desc(4, [0x40, 0x15], bytes(0, 3), bytes(0), bytes(0), desc(5, asc)), desc(6, [2])));
  const mp4a = box('mp4a', bytes(0, 6), bytes(1, 2), bytes(0, 8), bytes(2, 2), bytes(16, 2), bytes(0), bytes(rate * 0x10000), esds);
  const moov = box('moov',
    full('mvhd', 0, bytes(0), bytes(0), bytes(1000), bytes(Math.round(seconds * 1000)), bytes(0x10000), bytes(0x0100, 2), bytes(0, 10), matrix, bytes(0, 24), bytes(3)),
    track(1, 'vide', video, 0, fps * 1000, 1000, avc1),
    ...(audio.length ? [track(2, 'soun', audio, video.length, rate, 1024, mp4a)] : []));
  return join([ftyp, mdat, moov]);
}
