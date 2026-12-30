/** Makes text safe to put inside HTML: "<b>" shows as those three characters instead of becoming a tag. */
export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
