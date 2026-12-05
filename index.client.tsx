import type { PluginClientContext } from "@getpaseo/plugin/client";
import { TutorCard } from "./client/card.js";
import { TutorSettingsScreen } from "./client/settings.js";
import { cardData } from "./shared/review.js";

export default function contribute(client: PluginClientContext) {
  client.addTimelineRenderer({
    kind: "tutor-review",
    version: 1,
    schema: cardData,
    Component: TutorCard,
  });
  client.addSettingsScreen({
    id: "tutor",
    title: "Grammar tutor",
    icon: "GraduationCap",
    Component: TutorSettingsScreen,
  });
  return () => {};
}
