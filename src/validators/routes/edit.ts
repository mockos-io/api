import z, { boolean, object, string } from "zod";
import { routeEndpointValidator } from "./endpoint";

export const editRouteValidator = object({
  name: string("A name is required"),
  method: z.enum(
    ["GET", "POST", "DELETE", "PATCH", "PUT"],
    "A valid method for your route is required",
  ),
  endpoint: routeEndpointValidator,
  enabled: boolean("You must indicate if the route is enabled"),
});

export const editFolderValidator = object({
  name: string(),
});
