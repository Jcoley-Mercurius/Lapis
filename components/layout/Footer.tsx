export function Footer() {
  return (
    <footer
      className="py-4 px-6 mt-auto"
      style={{ borderTop: "1px solid hsl(var(--border))" }}
    >
      <p className="text-xs text-[hsl(var(--muted-foreground))] text-center">
        Powered by{" "}
        <span className="gradient-text font-semibold">Mercurius</span>
      </p>
    </footer>
  );
}
