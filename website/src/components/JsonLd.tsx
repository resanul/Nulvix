import { serializeJsonLd, type JsonLdDocument } from '../seo/schema.ts';

export interface JsonLdProps {
  schemas: JsonLdDocument | readonly JsonLdDocument[];
}

export function JsonLd({ schemas }: JsonLdProps) {
  const list = Array.isArray(schemas) ? schemas : [schemas];

  return (
    <>
      {list.map((schema, index) => (
        <script
          key={`${schema['@type']}-${index}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}
    </>
  );
}
