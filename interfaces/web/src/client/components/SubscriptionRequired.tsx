import type { PlanLink } from "../types.js";

interface SubscriptionRequiredProps {
  plan?: PlanLink;
  onLogout(): void;
}

function price(plan: PlanLink): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: plan.currency,
  }).format(plan.price);
}

export function SubscriptionRequired({ plan, onLogout }: SubscriptionRequiredProps) {
  const purchaseUrl =
    plan?.purchaseUrl ?? "https://www.daytradeideas.co.uk/product/ai-mentor/";
  const cadence = plan
    ? `${price(plan)} / ${plan.billingPeriod}`
    : "View current pricing";

  return (
    <section className="subscription-card" aria-labelledby="subscription-title">
      <h1 id="subscription-title">AI Mentor access is not active</h1>
      <p>
        Your email was verified, but this account does not have an active AI
        Mentor subscription.
      </p>
      <div className="subscription-offer">
        <span>{plan?.name ?? "Jason Sen AI Mentor"}</span>
        <strong>{cadence}</strong>
      </div>
      <a
        className="primary-button subscription-link"
        href={purchaseUrl}
        target="_blank"
        rel="noreferrer"
      >
        Subscribe to AI Mentor
      </a>
      <button className="text-button subscription-logout" type="button" onClick={onLogout}>
        Use another account
      </button>
      <p className="subscription-note">
        Already subscribed? Check that your WooCommerce membership is active,
        then reload this page.
      </p>
    </section>
  );
}
