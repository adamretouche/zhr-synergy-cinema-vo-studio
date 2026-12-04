/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Normalizes bracketed vocal delivery tags across all studio modes:
 * - Removes empty brackets like `[   ]`
 * - Trims extra whitespace inside brackets: `[ بصوت حزين ]` -> `[بصوت حزين]`
 * - Ensures a single space after closing bracket before adjacent text: `[بصوت حزين]طارق` -> `[بصوت حزين] طارق`
 */
export function normalizeBracketTags(input: string): string {
  if (!input) return input;

  return input
    .replace(/\[([^\[\]\r\n]*)\]/g, (_match, inner: string) => {
      const cleaned = inner.trim().replace(/\s+/g, ' ');
      return cleaned ? `[${cleaned}]` : '';
    })
    .replace(/\[([^\[\]\r\n]+)\](?=[^\s\n.,!؟:؛،])/g, '[$1] ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^ +| +$/gm, '');
}

/**
 * Inserts a vocal delivery tag at the textarea cursor position.
 * For empty custom tags (`[]`), places the cursor directly inside the brackets.
 */
export function insertTagAtCursor(
  currentText: string,
  tag: string,
  textarea: HTMLTextAreaElement | null
): { nextText: string; cursorPos: number } {
  if (!textarea) {
    const suffix = currentText ? `${currentText} ${tag}` : tag;
    return {
      nextText: tag === '[]' ? suffix : `${suffix} `,
      cursorPos: tag === '[]' ? suffix.length - 1 : suffix.length + 1,
    };
  }

  const start = textarea.selectionStart ?? currentText.length;
  const end = textarea.selectionEnd ?? currentText.length;
  const before = currentText.slice(0, start);
  const after = currentText.slice(end);
  const needsLeadingSpace = before.length > 0 && !/[\s\n]$/.test(before);
  const needsTrailingSpace = after.length > 0 && !/^[\s\n]/.test(after);
  const lead = needsLeadingSpace ? ' ' : '';
  const trail = needsTrailingSpace ? ' ' : tag === '[]' ? '' : ' ';

  const nextText = `${before}${lead}${tag}${trail}${after}`;
  const cursorPos =
    tag === '[]'
      ? start + lead.length + 1
      : start + lead.length + tag.length + trail.length;

  return { nextText, cursorPos };
}
