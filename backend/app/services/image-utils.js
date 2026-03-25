import zlib from "node:zlib";

import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const PNG_SIGNATURE = Buffer.from([
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
]);

const crcTable = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  crcTable[index] = value >>> 0;
}

function createChunk(type, data = Buffer.alloc(0)) {
  const typeBuffer = Buffer.from(type, "ascii");
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(data.length, 0);

  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(calculateCrc32(typeBuffer, data), 0);

  return Buffer.concat([lengthBuffer, typeBuffer, data, crcBuffer]);
}

function calculateCrc32(...parts) {
  let crc = 0xffffffff;

  for (const part of parts) {
    for (const byte of part) {
      crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function toRgbaBuffer(image) {
  const data = Buffer.from(image.data);

  if (image.kind === pdfjs.ImageKind.RGBA_32BPP) {
    return data;
  }

  if (image.kind === pdfjs.ImageKind.RGB_24BPP) {
    const rgba = Buffer.alloc(image.width * image.height * 4);

    for (let sourceIndex = 0, targetIndex = 0; sourceIndex < data.length; sourceIndex += 3) {
      rgba[targetIndex] = data[sourceIndex];
      rgba[targetIndex + 1] = data[sourceIndex + 1];
      rgba[targetIndex + 2] = data[sourceIndex + 2];
      rgba[targetIndex + 3] = 0xff;
      targetIndex += 4;
    }

    return rgba;
  }

  if (image.kind === pdfjs.ImageKind.GRAYSCALE_1BPP) {
    const rowBytes = Math.ceil(image.width / 8);
    const rgba = Buffer.alloc(image.width * image.height * 4);

    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const byte = data[y * rowBytes + Math.floor(x / 8)];
        const bit = (byte >> (7 - (x % 8))) & 1;
        const value = bit ? 0xff : 0x00;
        const targetIndex = (y * image.width + x) * 4;
        rgba[targetIndex] = value;
        rgba[targetIndex + 1] = value;
        rgba[targetIndex + 2] = value;
        rgba[targetIndex + 3] = 0xff;
      }
    }

    return rgba;
  }

  throw new Error(`Unsupported PDF image kind: ${image.kind}`);
}

export function pdfImageToPngBuffer(image) {
  if (!image?.width || !image?.height || !image?.data) {
    throw new Error("Incomplete PDF image data");
  }

  const rgba = toRgbaBuffer(image);
  const rowLength = image.width * 4;
  const raw = Buffer.alloc((rowLength + 1) * image.height);

  for (let row = 0; row < image.height; row += 1) {
    const rawRowStart = row * (rowLength + 1);
    const imageRowStart = row * rowLength;
    raw[rawRowStart] = 0;
    rgba.copy(raw, rawRowStart + 1, imageRowStart, imageRowStart + rowLength);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    PNG_SIGNATURE,
    createChunk("IHDR", header),
    createChunk("IDAT", zlib.deflateSync(raw)),
    createChunk("IEND"),
  ]);
}
