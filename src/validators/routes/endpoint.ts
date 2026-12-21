import { string } from "zod";

export const endpointPattern =
  /^(?!.*\}\{)(?:\/|(?:\/(?!\.{1,2}(?:\/|$))(?:(?:[a-zA-Z0-9_.-]|\{[a-zA-Z_][a-zA-Z0-9_]*\})+|\{\*[a-zA-Z_][a-zA-Z0-9_]*\}$))+)$/;

export const routeEndpointValidator = string(
  "A route must include an endpoint",
).regex(
  endpointPattern,
  "The endpoint must start with / and use named parameters like {id} or a final wildcard like {*path}",
);
