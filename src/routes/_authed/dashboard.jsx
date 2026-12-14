import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/routes/_authed/index";

export const Route = createFileRoute("/_authed/dashboard")({
  component: Home,
});