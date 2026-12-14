import { createFileRoute } from "@tanstack/react-router";
import { CollectionsPage } from "@/routes/_authed/collections";

export const Route = createFileRoute("/_authed/remittance-tracking")({
  component: CollectionsPage,
});