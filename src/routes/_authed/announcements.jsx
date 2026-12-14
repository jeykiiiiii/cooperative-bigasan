import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/announcements")({component:AnnouncementsPage})
export function AnnouncementsPage(){return <Records entity="Announcement" title="announcements" params={Route.useParams()}/>}
