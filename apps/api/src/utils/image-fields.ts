/**
 * Every field that can hold an uploaded file's address, read from the Prisma
 * schema's text: text fields named ...Url, ...Urls or ...Images. Media itself
 * is left out: it lists the uploads, it doesn't use them.
 */
export const imageFields = (schema: string): Array<{ model: string; fields: string[] }> =>
  [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].flatMap(([, model = "", body = ""]) => {
    const fields = [...body.matchAll(/^\s*(\w+(?:Url|Urls|Images))\s+String/gm)].map(([, field = ""]) => field);
    return model !== "Media" && fields.length ? [{ model, fields }] : [];
  });
