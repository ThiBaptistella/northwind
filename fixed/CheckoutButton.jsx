import { Button } from "@brandrail/kit";

export function CheckoutButton({ onClick }) {
  return (
    <Button variant="primary" onClick={onClick}>
      Checkout
    </Button>
  );
}
