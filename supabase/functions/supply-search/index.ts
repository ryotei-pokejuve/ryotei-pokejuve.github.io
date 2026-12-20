import { createHandler } from "./service.ts";
Deno.serve(createHandler((name) => Deno.env.get(name)));
