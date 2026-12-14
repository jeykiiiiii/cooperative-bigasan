import {createFileRoute} from "@tanstack/react-router"
import Records from "@/components/coop/Records"
export const Route=createFileRoute("/_authed/my-qr")({component:MyqrPage})
export function MyqrPage(){return <Records entity="QR" title="my qr" params={Route.useParams()}/>}
