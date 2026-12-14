import { useList } from "@/lib/useList";
import { recordSale } from "@/lib/actions";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
export default function SaleEntryForm({ member, onSaved }) {
  const { rows } = useList("RiceProduct");
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data) => recordSale({ data }),
    onSuccess: () => {
      cache.invalidateQueries();
      toast.success("Sale recorded");
      onSaved?.();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      className="coop-card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate({
          ...Object.fromEntries(new FormData(e.target)),
          member_record_id: member.id,
        });
      }}
    >
      <select required className="coop-input" name="product_id">
        {rows.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <input
        required
        className="coop-input"
        name="quantity"
        type="number"
        min="0.01"
        step="0.01"
        placeholder="Sacks"
      />
      <input
        required
        className="coop-input"
        name="price_per_sack"
        type="number"
        min="0"
        step="0.01"
        placeholder="Price per sack"
      />
      <button
        disabled={mutation.isPending}
        className="coop-tab coop-tab-active"
      >
        Record sale
      </button>
    </form>
  );
}
