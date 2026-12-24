const tones = {
  green: "bg-sign-green",
  blue: "bg-sign-blue",
  brown: "bg-sign-brown",
} as const;

export default function Sign({
  tone,
  className = "",
  children,
}: {
  tone: keyof typeof tones;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`sign pointer-events-auto p-7 sm:p-9 ${tones[tone]} ${className}`}>{children}</div>
  );
}
