import { RequestHandler } from "express";
import { HttpError } from "../errors/http";
import { matchEndpoint } from "../helpers/endpoint";
import { prisma } from "../services/prisma";
import { getFile } from "../services/s3";
import { executeUntrustedCode } from "../services/vm";

export const useMock: RequestHandler = async (req, res) => {
  const path = "/" + ((req.params.route as string[]) ?? []).join("/");

  const token = await prisma.token.findUnique({
    where: { token: String(req.params.token) },
  });
  if (!token) throw new HttpError(401, "Invalid token");

  const routes = await prisma.route.findMany({
    where: {
      projectId: token.projectId,
      endpoint: { not: null },
      enabled: true,
    },
    orderBy: { order: "asc" },
  });

  const found = routes
    .values()
    .filter(({ method }) => method === req.method)
    .map(({ id, endpoint }) => {
      const result = endpoint && matchEndpoint(endpoint, path);
      return result ? { id, params: result.params } : undefined;
    })
    .find((match) => match !== undefined);
  if (!found)
    throw new HttpError(404, "Route not found with that endpoint and method");

  const response = await prisma.response.findFirst({
    where: { routeId: found.id, enabled: true },
    include: { headers: true },
  });
  if (!response)
    throw new HttpError(404, "No enabled response found for that endpoint");

  const file = response.file
    ? await getFile(response.body).then((file) =>
        file?.Body?.transformToByteArray(),
      )
    : undefined;

  const code = !file
    ? await prisma.processor.findFirst({
        where: { responseId: response.id, enabled: true },
      })
    : undefined;

  res.setHeaders(
    new Headers(
      Object.fromEntries(
        response.headers.map((header) => [header.key, header.value]),
      ),
    ),
  );

  if (file) {
    if (!res.getHeader("content-type"))
      res.setHeader("content-type", "application/octet-stream");

    return res.status(response.status).send(file);
  } else if (code) {
    if (!res.getHeader("content-type"))
      res.setHeader("content-type", "application/json");

    try {
      const result = await executeUntrustedCode(code.code, {
        params: found.params,
        queryParams: req.query ?? {},
        content: response.body,
        url: path,
        headers: req.headers,
      });

      return res.status(response.status).send(result);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new HttpError(400, `Custom code is throwing errors: ${message}`);
    }
  } else {
    if (!res.getHeader("content-type"))
      res.setHeader("content-type", "application/json");

    return res.status(response.status).send(response.body);
  }
};
