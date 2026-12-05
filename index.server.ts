import type { PluginServerContext } from "@getpaseo/plugin/server";
import { registerTutor } from "./server/tutor.js";

export default function contribute(server: PluginServerContext) {
  return registerTutor(server);
}
