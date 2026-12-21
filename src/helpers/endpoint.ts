import { match } from "path-to-regexp";
import { endpointPattern } from "../validators/routes/endpoint";

export const matchEndpoint = (endpoint: string, path: string) => {
  if (!endpointPattern.test(endpoint)) return false;

  const pattern = endpoint.replace(
    /\{(\*?)(\w+)\}/g,
    (_, wildcard, name) => `${wildcard || ":"}"${name}"`
  );
  try {
    return match(pattern)(path);
  } catch {
    return false;
  }
};
