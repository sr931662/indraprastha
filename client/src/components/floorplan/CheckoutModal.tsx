import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Modal } from "@/components/ui/Overlay";
import { Field, TextInput } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { usePurchaseMutation } from "@/hooks";
import { useLicenceStore } from "@/store/licences";
import { toast } from "@/store/toasts";
import { formatINR } from "@/lib/format";
import type { FloorPlan, LicenceTier } from "@/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the name for the licence"),
  email: z.string().trim().email("Enter a valid email address"),
  terms: z.literal(true, { message: "Please accept the licence terms" }),
});

type FormValues = z.input<typeof schema>;

interface CheckoutModalProps {
  plan: FloorPlan;
  tier: LicenceTier;
  price: number;
  open: boolean;
  onClose: () => void;
  onPurchased: () => void;
}

/**
 * Simulated checkout.
 *
 * The licence is minted by the API (mock adapter today, FastAPI tomorrow) and
 * only cached locally — the client never invents entitlement, because the
 * server has to re-verify it on every file download anyway.
 */
export function CheckoutModal({ plan, tier, price, open, onClose, onPurchased }: CheckoutModalProps) {
  const purchase = usePurchaseMutation();
  const grant = useLicenceStore((state) => state.grant);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", terms: false as unknown as true },
  });

  const close = () => {
    onClose();
    window.setTimeout(() => {
      reset();
      purchase.reset();
    }, 260);
  };

  const onSubmit = handleSubmit(async (values) => {
    try {
      const licence = await purchase.mutateAsync({
        planId: plan.id,
        tier: tier.id,
        name: values.name.trim(),
        email: values.email.trim(),
      });

      grant(licence);
      toast.success("Licence issued", "All layers unlocked. Your files are ready to download.");
      close();
      onPurchased();
    } catch {
      toast.error("Payment could not be completed", "No charge was made. Please try again.");
    }
  });

  return (
    <Modal
      open={open}
      onClose={close}
      title={`Unlock ${plan.name}`}
      subtitle={`${plan.code} · ${tier.name} licence`}
    >
      <ul className="aside-list" style={{ marginBottom: 22 }}>
        <li>
          <span className="k">Plan set</span>
          <span className="v">{plan.name}</span>
        </li>
        <li>
          <span className="k">Licence</span>
          <span className="v">{tier.name}</span>
        </li>
        <li>
          <span className="k">Formats</span>
          <span className="v">{plan.formats.join(", ")}</span>
        </li>
        <li>
          <span className="k">Total</span>
          <span className="v" style={{ fontSize: "1.05rem", color: "var(--green-dark)" }}>
            {formatINR(price)}
          </span>
        </li>
      </ul>

      <form className="form" onSubmit={onSubmit} noValidate>
        <Field label="Licensee name" htmlFor="buyName" required error={errors.name?.message}>
          <TextInput
            id="buyName"
            placeholder="Name to print on the licence"
            autoComplete="name"
            error={errors.name?.message}
            {...register("name")}
          />
        </Field>

        <Field label="Email" htmlFor="buyEmail" required error={errors.email?.message}>
          <TextInput
            id="buyEmail"
            type="email"
            placeholder="Where we send the files"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
        </Field>

        <label className="filter-check" style={{ padding: "6px 0" }} htmlFor="buyTerms">
          <input id="buyTerms" type="checkbox" {...register("terms")} />
          <span className="filter-check__box" aria-hidden="true">
            <Icon name="check" />
          </span>
          <span style={{ fontSize: ".84rem" }}>
            I accept the {tier.name} licence terms and understand the files are non-refundable once
            downloaded.
          </span>
        </label>

        {errors.terms ? (
          <span className="field__error" style={{ display: "flex" }} role="alert">
            <Icon name="alert" />
            {errors.terms.message}
          </span>
        ) : null}

        <Button type="submit" variant="primary" size="lg" block icon="arrow-right" loading={purchase.isPending}>
          Pay {formatINR(price)}
        </Button>

        <p className="small text-center" style={{ margin: 0 }}>
          Demonstration prototype — no payment is taken and no data leaves your browser.
        </p>
      </form>
    </Modal>
  );
}
