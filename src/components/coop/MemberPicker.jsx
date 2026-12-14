import { useList } from "@/lib/useList";
export default function MemberPicker({
  value,
  onChange,
  placeholder,
  excludeMemberId,
}) {
  const { rows } = useList(
    "Member",
    { status: "active" },
    { sort: "full_name", limit: 2000 },
  );
  return (
    <select
      className="coop-input"
      value={value?.id || ""}
      onChange={(e) =>
        onChange(rows.find((m) => m.id === e.target.value) || null)
      }
    >
      <option value="">{placeholder}</option>
      {rows
        .filter((m) => m.member_id !== excludeMemberId)
        .map((m) => (
          <option key={m.id} value={m.id}>
            {m.full_name} · {m.member_id}
          </option>
        ))}
    </select>
  );
}
