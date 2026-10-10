/**
 * OMC HUD - Model Element
 *
 * Renders the current model name.
 */

import { cyan } from '../colors.js';
import { truncateToWidth } from '../../utils/string-width.js';
import { DEFAULT_HUD_LABELS, type HudLabels, type ModelFormat } from '../types.js';

/**
 * Widest model name rendered before it is cut with an ellipsis. Gateway and
 * third-party display names such as "GPT-6-astra-ultrafast (Codex)" run past
 * 20 columns, so raw IDs and unrecognized names share one limit.
 */
const MAX_MODEL_NAME_WIDTH = 40;

/**
 * Extract version from a model ID string.
 * E.g., 'claude-opus-4-8-20260528' -> '4.8'
 *       'claude-sonnet-4-6-20260217' -> '4.6'
 *       'claude-haiku-4-5-20251001' -> '4.5'
 *       'claude-3-5-sonnet-20241022' -> '3.5'
 *       'claude-3-opus-20240229' -> '3'
 *       'claude-sonnet-5' -> '5'
 */
function extractVersion(modelId: string): string | null {
  // Match hyphenated ID patterns like opus-4-6, sonnet-4-5, haiku-4-5
  const idMatch = modelId.match(/(?:opus|sonnet|haiku)-(\d+)-(\d+)/i);
  if (idMatch) {
    // A date after the major version, as in sonnet-4-20250514, is not a minor version.
    return idMatch[2].length === 8 ? idMatch[1] : `${idMatch[1]}.${idMatch[2]}`;
  }

  // Match Claude family IDs with a single trailing numeric version like claude-sonnet-5
  const singleSegmentIdMatch = modelId.match(/(?:^|[.-])claude-(?:opus|sonnet|haiku)-(\d+)$/i);
  if (singleSegmentIdMatch) return singleSegmentIdMatch[1];

  // Match legacy raw ID patterns like claude-3-5-sonnet-20241022 and claude-3-opus-20240229
  const legacyIdMatch = modelId.match(/claude-(\d+)(?:-(\d+))?-(?:opus|sonnet|haiku)/i);
  if (legacyIdMatch) {
    return legacyIdMatch[2] ? `${legacyIdMatch[1]}.${legacyIdMatch[2]}` : legacyIdMatch[1];
  }

  // Match display name patterns like "Sonnet 4.5", "Opus 4.8"
  const displayMatch = modelId.match(/(?:opus|sonnet|haiku)\s+(\d+(?:\.\d+)?)/i);
  if (displayMatch) return displayMatch[1];

  return null;
}

/**
 * Format model name for display.
 * Converts model IDs to friendly names based on the requested format.
 */
export function formatModelName(modelId: string | null | undefined, format: ModelFormat = 'short'): string | null {
  if (!modelId) return null;

  if (format === 'full') {
    return truncateToWidth(modelId, MAX_MODEL_NAME_WIDTH);
  }

  const id = modelId.toLowerCase();
  let shortName: string | null = null;

  if (id.includes('opus')) shortName = 'Opus';
  else if (id.includes('sonnet')) shortName = 'Sonnet';
  else if (id.includes('haiku')) shortName = 'Haiku';

  if (!shortName) {
    // Return original if not recognized (CJK-aware truncation)
    return truncateToWidth(modelId, MAX_MODEL_NAME_WIDTH);
  }

  if (format === 'versioned') {
    const version = extractVersion(id);
    if (version) return `${shortName} ${version}`;
  }

  return shortName;
}

/**
 * Render model element.
 */
export function renderModel(
  modelId: string | null | undefined,
  format: ModelFormat = 'versioned',
  labels: Pick<HudLabels, 'model'> = DEFAULT_HUD_LABELS,
): string | null {
  const name = formatModelName(modelId, format);
  if (!name) return null;
  return cyan(`${labels.model}:[${name}]`);
}
