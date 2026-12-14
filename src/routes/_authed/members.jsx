import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/members")({component:MembersPage})
export function MembersPage(){return <Records entity="Member" title="members" params={Route.useParams()}/>}
