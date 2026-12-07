export function CheckoutButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      style={{ background: "#3b82f6", color: "#fff", padding: "14px 22px", borderRadius: 7 }}
    >
      Checkout
    </button>
  );
}
