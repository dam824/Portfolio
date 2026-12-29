// Only clean up a copied assignment. The server still checks the exact secret.
export function passwordFromInput(value) {
  const match = value.match(/^[ \t]*(?:export[ \t]+)?CV_ADMIN_PASSWORD[ \t]*=[ \t]*([^\r\n]*)/m)
  const text = (match ? match[1] : value).trim()
  const quoted = text.match(/^(["'`])(.*)\1$/)
  return quoted ? quoted[2] : text
}
