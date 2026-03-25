import fs from "node:fs/promises";
import crypto from "node:crypto";

import { appConfig } from "../config.js";
import { listPdfFiles } from "./file-store.js";
import { clamp, median, percentile, round } from "./math-utils.js";
import { extractPdfDocument } from "./pdf-extractor.js";

function createDefaultProfile(sampleCount = 0) {
  return {
    name: "default",
    createdAt: new Date().toISOString(),
    sourceSampleCount: sampleCount,
    paper: {
      width: appConfig.defaults.page.width,
      height: appConfig.defaults.page.height,
    },
    layout: { ...appConfig.defaults.layout },
    typography: { ...appConfig.defaults.typography },
    heuristics: { ...appConfig.defaults.heuristics },
  };
}

function analyzeDocuments(documents) {
  const defaults = createDefaultProfile(documents.length);
  const twoColumnPages = documents
    .flatMap((document) => document.pages)
    .filter((page) => page.columnInfo.columns === 2);
  const allLines = documents.flatMap((document) =>
    document.pages.flatMap((page) => page.lines),
  );
  const bodySize = 9;
  const largeSizes = allLines
    .map((line) => line.fontSize)
    .filter((size) => size > bodySize + 0.5);

  const marginLeftValues = twoColumnPages.map((page) => page.columnInfo.marginLeft);
  const marginRightValues = twoColumnPages.map((page) => page.columnInfo.marginRight);
  const columnGapValues = twoColumnPages.map((page) => page.columnInfo.columnGap);

  const lineGapCandidates = [];
  for (const page of documents.flatMap((document) => document.pages)) {
    const ordered = page.readingOrder;
    for (let index = 1; index < ordered.length; index += 1) {
      const currentLine = ordered[index];
      const previousLine = ordered[index - 1];
      const sameColumn =
        page.columnInfo.columns === 1 ||
        (currentLine.x < page.columnInfo.threshold &&
          previousLine.x < page.columnInfo.threshold) ||
        (currentLine.x >= page.columnInfo.threshold &&
          previousLine.x >= page.columnInfo.threshold);

      if (!sameColumn) {
        continue;
      }

      const delta = Math.abs(previousLine.y - currentLine.y);
      const candidate = delta - previousLine.fontSize;
      if (candidate > -1 && candidate < 4) {
        lineGapCandidates.push(candidate);
      }
    }
  }

  const paragraphGap =
    clamp((median(lineGapCandidates) || 1.3) + 2.1, 3.8, 5.4);

  return {
    ...defaults,
    sourceSampleCount: documents.length,
    layout: {
      ...defaults.layout,
      marginLeft: round(
        clamp(percentile(marginLeftValues, 0.5) || defaults.layout.marginLeft, 20, 28),
      ),
      marginRight: round(
        clamp(
          percentile(marginRightValues, 0.5) || defaults.layout.marginRight,
          20,
          28,
        ),
      ),
      columnGap: round(
        clamp(percentile(columnGapValues, 0.5) || defaults.layout.columnGap, 16, 24),
      ),
    },
    typography: {
      ...defaults.typography,
      bodySize: round(bodySize),
      lineGap: round(clamp(median(lineGapCandidates) || 1.3, 1.1, 1.8)),
      paragraphGap: round(paragraphGap),
      headingSize: round(
        clamp(percentile(largeSizes, 0.5) || defaults.typography.headingSize, 10.8, 12.2),
      ),
      titleSize: round(
        clamp(percentile(largeSizes, 0.95) || defaults.typography.titleSize, 14, 16.5),
      ),
      subheadingSize: round(
        clamp(
          percentile(largeSizes, 0.25) || defaults.typography.subheadingSize,
          9.6,
          10.4,
        ),
      ),
    },
  };
}

export async function saveProfile(profile, profilePath = appConfig.paths.defaultProfilePath) {
  await fs.writeFile(profilePath, JSON.stringify(profile, null, 2), "utf8");
  return profilePath;
}

export async function loadProfile(profilePath = appConfig.paths.defaultProfilePath) {
  const rawProfile = await fs.readFile(profilePath, "utf8");
  return JSON.parse(rawProfile);
}

async function dedupeSamplePaths(samplePaths) {
  const uniquePaths = [];
  const seenHashes = new Set();

  for (const samplePath of samplePaths) {
    const buffer = await fs.readFile(samplePath);
    const hash = crypto.createHash("sha1").update(buffer).digest("hex");

    if (seenHashes.has(hash)) {
      continue;
    }

    seenHashes.add(hash);
    uniquePaths.push(samplePath);
  }

  return uniquePaths;
}

export async function buildProfileFromSampleFiles(samplePaths) {
  const uniqueSamplePaths = await dedupeSamplePaths(samplePaths);
  const documents = [];

  for (const samplePath of uniqueSamplePaths) {
    documents.push(await extractPdfDocument(samplePath, { includeImages: false }));
  }

  return analyzeDocuments(documents);
}

export async function rebuildDefaultProfile() {
  const samplePaths = await listPdfFiles(appConfig.paths.styleSamplesDir);

  if (!samplePaths.length) {
    const profile = createDefaultProfile(0);
    await saveProfile(profile);
    return {
      profile,
      samplePaths: [],
    };
  }

  const profile = await buildProfileFromSampleFiles(samplePaths);
  await saveProfile(profile);
  return {
    profile,
    samplePaths,
  };
}
