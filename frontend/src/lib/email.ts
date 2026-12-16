/**
 * What the browser lets through in an email field and the server refuses: a domain without a dot, and dots in the wrong
 * place. The server keeps the last word; this must never refuse an address it accepts.
 */
export function isCompleteEmail(address: string): boolean {
  const at = address.lastIndexOf("@");
  if (at < 1) return false;
  // The other three are the dots of Chinese and Japanese keyboards.
  const domain = address.slice(at + 1).split(/[.。．｡]/);
  return domain.length > 1 && [...domain, ...address.slice(0, at).split(".")].every((part) => part !== "");
}
