// Files that show the design a customer wants. The storage bucket enforces the types and the size as well.
export const MAX_DESIGNS = 3;
export const DESIGN_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
// The page makes each photo smaller than this.
export const MAX_DESIGN_BYTES = 1_200_000;
// How long a link to a file works. The site makes a new one each time a file is opened.
export const FILE_LINK_SECONDS = 60;
