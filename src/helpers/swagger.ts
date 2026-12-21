import swagger from "@apidevtools/swagger-parser";
import { load } from "js-yaml";
import { generate, JsonSchema } from "json-schema-faker";
import { OpenAPI, OpenAPIV2, OpenAPIV3, OpenAPIV3_1 } from "openapi-types";
import { HttpError } from "../errors/http";
import { Entries } from "../types/entry";
import { routeEndpointValidator } from "../validators/routes/endpoint";

export const convertContractToRoutes = async (contract: string) => {
  const parsed = await parseOpenApiSchema(contract);

  const paths = (
    Object.entries(parsed.paths ?? {}) as Entries<
      OpenAPIV2.PathsObject | OpenAPIV3.PathsObject | OpenAPIV3_1.PathsObject
    >
  ).filter(([route]) => !route.startsWith("x-"));

  paths.forEach(([route]) => validateContractPath(route));

  const routes = await Promise.all(
    paths.flatMap(([route, routeMethods]) =>
      (["get", "post", "put", "patch", "delete"] as const)
        .filter(
          (method) =>
            Object.keys(routeMethods?.[method]?.responses ?? {}).length
        )
        .map(async (method) => ({
          path: route,
          method: method.toUpperCase() as
            | "GET"
            | "POST"
            | "PUT"
            | "PATCH"
            | "DELETE",
          name: String(
            routeMethods?.[method]?.summary ??
              routeMethods?.[method]?.description ??
              "Generated route from OpenAPI"
          ),
          responses: await Promise.all(
            (
              Object.entries(
                routeMethods?.[method]?.responses ?? {}
              ) as Entries<
                | OpenAPIV3.ResponsesObject
                | OpenAPIV2.ResponsesObject
                | (OpenAPIV3.ResponsesObject & OpenAPIV3_1.ResponsesObject)
              >
            )
              .filter(([code]) => !isNaN(Number(code)))
              .map(async ([code, response]) => ({
                code: Number(code),
                name: parseNameFromResponse(response) ?? `${code} response`,
                example: await parseExampleFromResponse(response),
              }))
          ),
        }))
    )
  );

  return routes;
};

const validateContractPath = (path: string) => {
  const result = routeEndpointValidator.safeParse(path);
  if (!result.success)
    throw new HttpError(
      400,
      'Invalid contract path "' + path + '". ' + result.error.issues[0].message
    );
};

const parseOpenApiSchema = (schema: string) => {
  let api: OpenAPI.Document;

  try {
    api = JSON.parse(schema) as OpenAPI.Document;
  } catch {
    api = load(schema) as OpenAPI.Document;
  }

  return swagger.dereference(api);
};

const parseNameFromResponse = (
  response:
    | OpenAPIV3.ReferenceObject
    | OpenAPIV3.ResponseObject
    | OpenAPIV2.Response
    | ((OpenAPIV3.ReferenceObject | OpenAPIV3.ResponseObject) &
        (OpenAPIV3_1.ReferenceObject | OpenAPIV3_1.ResponseObject))
    | undefined
) => (response && "description" in response ? response.description : undefined);

const parseExampleFromResponse = async (
  response:
    | OpenAPIV3.ReferenceObject
    | OpenAPIV3.ResponseObject
    | OpenAPIV2.Response
    | ((OpenAPIV3.ReferenceObject | OpenAPIV3.ResponseObject) &
        (OpenAPIV3_1.ReferenceObject | OpenAPIV3_1.ResponseObject))
    | undefined
) => {
  if (!response) return undefined;

  if ("examples" in response && response.examples) {
    const example = Object.entries(response.examples)[0];
    if (example) return serializeExample(example[0], example[1]);
  }

  if ("schema" in response && response.schema) {
    return JSON.stringify(await generate(response.schema as JsonSchema));
  }

  if (!("content" in response) || !response.content) return undefined;

  const mediaTypes = Object.entries<
    OpenAPIV3.MediaTypeObject | OpenAPIV3_1.MediaTypeObject
  >(response.content);
  for (const [type, media] of mediaTypes) {
    if (media.example !== undefined)
      return serializeExample(type, media.example);

    for (const example of Object.values(media.examples ?? {})) {
      if ("value" in example && example.value !== undefined)
        return serializeExample(type, example.value);
    }
  }

  const schema = mediaTypes.find(([, media]) => media.schema)?.[1].schema;
  if (schema) return JSON.stringify(await generate(schema as JsonSchema));
};

const serializeExample = (type: string, value: unknown) =>
  typeof value === "string" && !/[/+]json(?:;|$)/i.test(type)
    ? value
    : JSON.stringify(value);
