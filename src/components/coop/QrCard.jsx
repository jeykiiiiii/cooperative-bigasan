import {QRCodeSVG} from "qrcode.react"
export default function QrCard({member}){return <div className="coop-card p-6"><QRCodeSVG value={member.qr_token}/>{member.full_name} · {member.member_id}</div>}
