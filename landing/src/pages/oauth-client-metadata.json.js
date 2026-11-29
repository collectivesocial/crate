import metadata from '../oauth-client-metadata.json';

export function GET() {
  return Response.json(metadata);
}
