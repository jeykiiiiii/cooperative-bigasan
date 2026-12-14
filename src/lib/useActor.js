import { useRouteContext } from "@tanstack/react-router";
export function useActor() {
  const { actor } = useRouteContext({ from: "/_authed" });
  return {
    ...actor,
    isOfficer: actor.position !== "member",
    displayName: actor.member.full_name,
  };
}
