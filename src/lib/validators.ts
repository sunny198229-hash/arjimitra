const CODE = [
  // No answer on a paper form needs these signs.
  /[<>]/,
  /\bjavascript\s*:/i,
  /\bon(?:error|load|click|focus|mouse\w+)\s*=/i,
  /\b(?:drop|truncate|alter)\s+table\b/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\b(?:insert\s+into|delete\s+from)\b.*;/i,
  /&(?:lt|gt|#\d+|#x[\da-f]+);/i,
  /\$\{|\{\{/,
];

/** True when an answer holds HTML, a script or a database command, which never belongs on a paper form. */
export function containsMarkupOrCode(value: string): boolean {
  return CODE.some((pattern) => pattern.test(value));
}
