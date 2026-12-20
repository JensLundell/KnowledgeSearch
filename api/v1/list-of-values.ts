/* Serves the public demo categories and tags independently of the React app's selected mock mode. */

import values from "../../public/api/list-of-values.json" with { type: "json" };
import type { SearchFilterValues } from "../../src/services/interfaces/listOfValuesService";

const filterValues: SearchFilterValues = values;
const methodNotAllowed: number = 405;

export default {
  fetch(request: Request): Response {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: methodNotAllowed, headers: { Allow: "GET, HEAD" } });
    }

    const response: Response = Response.json(filterValues);
    return request.method === "HEAD" ? new Response(null, { headers: response.headers }) : response;
  },
};
